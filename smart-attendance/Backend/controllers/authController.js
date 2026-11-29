const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const Teacher = require("../models/Teacher");
const {
    SAFE_TEACHER_PROJECTION,
    validateEmailDomain,
    validatePasswordStrength,
    generateUniqueAccountId
} = require("../utils/validation");
const { sendPasswordResetEmail } = require("../utils/emailService");

// =========================
// REGISTER
// =========================

const registerTeacher = async (req, res) => {
    try {
        const { name, teacherId, email, password, confirmPassword } = req.body;

        if (!name || !email || !password || !confirmPassword) {
            return res.status(400).json({
                status: "error",
                message: "All fields are required."
            });
        }

        const emailValidation = await validateEmailDomain(email.trim());
        if (!emailValidation.valid) {
            return res.status(400).json({
                status: "error",
                message: emailValidation.message
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                status: "error",
                message: "Passwords do not match."
            });
        }

        const passwordValidation = validatePasswordStrength(password);
        if (!passwordValidation.valid) {
            return res.status(400).json({
                status: "error",
                message: passwordValidation.message
            });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const existingEmail = await Teacher.exists({ email: normalizedEmail });

        if (existingEmail) {
            return res.status(409).json({
                status: "error",
                message: "Email already registered."
            });
        }

        let assignedAccountId = (teacherId || "").trim();
        if (!assignedAccountId) {
            assignedAccountId = await generateUniqueAccountId(Teacher);
        } else {
            const existingTeacherId = await Teacher.exists({ teacherId: assignedAccountId });
            if (existingTeacherId) {
                return res.status(409).json({
                    status: "error",
                    message: "Account ID already exists."
                });
            }
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const teacher = await Teacher.create({
            teacherId: assignedAccountId,
            name: name.trim(),
            email: normalizedEmail,
            passwordHash,
            setupCompleted: false,
            mustChangePassword: false
        });

        const token = jwt.sign(
            {
                teacherId: teacher.teacherId,
                role: teacher.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        return res.status(201).json({
            status: "success",
            message: "Account created successfully.",
            token,
            teacher: {
                teacherId: teacher.teacherId,
                name: teacher.name,
                email: teacher.email,
                role: teacher.role,
                setupCompleted: false
            }
        });
    } catch (error) {
        console.error("Register error:", error);

        return res.status(500).json({
            status: "error",
            message: "Server error during registration."
        });
    }
};

// =========================
// LOGIN
// =========================

const loginTeacher = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                status: "error",
                message: "Email and password are required."
            });
        }

        const teacher = await Teacher.findOne({
            email: email.toLowerCase().trim()
        });

        if (!teacher) {
            return res.status(401).json({
                status: "error",
                message: "Invalid email or password."
            });
        }

        if (teacher.status !== "active") {
            return res.status(403).json({
                status: "error",
                message: "Your account is inactive. Please contact the administrator."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            teacher.passwordHash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                status: "error",
                message: "Invalid email or password."
            });
        }

        const loginTime = new Date();
        Teacher.updateOne(
            { _id: teacher._id },
            { $set: { lastLoginAt: loginTime } }
        ).catch((err) => {
            console.error("Failed to update lastLoginAt:", err.message);
        });

        const token = jwt.sign(
            {
                teacherId: teacher.teacherId,
                role: teacher.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        return res.status(200).json({
            status: "success",
            message: "Login successful.",
            token,
            teacher: {
                teacherId: teacher.teacherId,
                name: teacher.name,
                email: teacher.email,
                role: teacher.role,
                lastLoginAt: loginTime,
                setupCompleted: teacher.setupCompleted,
                googleConnected: teacher.googleConnected,
                connectedSpreadsheetName: teacher.connectedSpreadsheetName,
                mustChangePassword: !!teacher.mustChangePassword
            }
        });
    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            status: "error",
            message: "Server error during login."
        });
    }
};

// =========================
// PROFILE
// =========================

const getProfile = async (req, res) => {
    try {
        const teacher = await Teacher.findOne({
            teacherId: req.teacher.teacherId
        })
            .select(SAFE_TEACHER_PROJECTION)
            .lean();

        if (!teacher) {
            return res.status(404).json({
                status: "error",
                message: "Teacher not found."
            });
        }

        return res.status(200).json({
            status: "success",
            teacher
        });
    } catch (error) {
        console.error("Get profile error:", error);

        return res.status(500).json({
            status: "error",
            message: "Server error."
        });
    }
};

// =========================
// CHANGE PASSWORD
// =========================

const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword, confirmNewPassword } = req.body;

        if (!currentPassword || !newPassword || !confirmNewPassword) {
            return res.status(400).json({
                status: "error",
                message: "All fields are required."
            });
        }

        if (newPassword !== confirmNewPassword) {
            return res.status(400).json({
                status: "error",
                message: "New passwords do not match."
            });
        }

        const passwordValidation = validatePasswordStrength(newPassword);
        if (!passwordValidation.valid) {
            return res.status(400).json({
                status: "error",
                message: passwordValidation.message
            });
        }

        const teacher = await Teacher.findOne({
            teacherId: req.teacher.teacherId
        });

        if (!teacher) {
            return res.status(404).json({
                status: "error",
                message: "Teacher not found."
            });
        }

        const isMatch = await bcrypt.compare(currentPassword, teacher.passwordHash);
        if (!isMatch) {
            return res.status(401).json({
                status: "error",
                message: "Current password is incorrect."
            });
        }

        teacher.passwordHash = await bcrypt.hash(newPassword, 10);
        teacher.mustChangePassword = false;
        await teacher.save();

        return res.status(200).json({
            status: "success",
            message: "Password changed successfully."
        });
    } catch (error) {
        console.error("Change password error:", error);
        return res.status(500).json({
            status: "error",
            message: "Server error while changing password."
        });
    }
};

// =========================
// FORGOT PASSWORD
// =========================

const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                status: "error",
                message: "Email address is required."
            });
        }

        const teacher = await Teacher.findOne({
            email: email.toLowerCase().trim()
        });

        // Always return success to prevent email enumeration
        if (!teacher) {
            return res.status(200).json({
                status: "success",
                message: "If an account exists, a reset link has been sent."
            });
        }

        const rawToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");

        teacher.resetTokenHash = hashedToken;
        teacher.resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
        await teacher.save();

        const frontendUrl = process.env.FRONTEND_URL || "https://www.smartattendancesystem.in";
        const resetLink = `${frontendUrl}/reset-password?token=${rawToken}`;

        await sendPasswordResetEmail({
            name: teacher.name,
            email: teacher.email,
            resetLink
        });

        return res.status(200).json({
            status: "success",
            message: "If an account exists, a reset link has been sent."
        });
    } catch (error) {
        console.error("Forgot password error:", error);

        return res.status(500).json({
            status: "error",
            message: error.message || "Server error while processing password reset request."
        });
    }
};

// =========================
// RESET PASSWORD
// =========================

const resetPassword = async (req, res) => {
    try {
        const { token, newPassword, confirmNewPassword } = req.body;

        if (!token) {
            return res.status(400).json({
                status: "error",
                message: "Reset token is required."
            });
        }

        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({
                status: "error",
                message: "Password must be at least 8 characters long."
            });
        }

        if (confirmNewPassword !== undefined && newPassword !== confirmNewPassword) {
            return res.status(400).json({
                status: "error",
                message: "Passwords do not match."
            });
        }

        const passwordValidation = validatePasswordStrength(newPassword);
        if (!passwordValidation.valid) {
            return res.status(400).json({
                status: "error",
                message: passwordValidation.message
            });
        }

        const hashedToken = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const teacher = await Teacher.findOne({
            resetTokenHash: hashedToken,
            resetTokenExpires: { $gt: new Date() }
        });

        if (!teacher) {
            return res.status(400).json({
                status: "error",
                message: "Invalid or expired reset link. Please request a new one."
            });
        }

        teacher.passwordHash = await bcrypt.hash(newPassword, 12);
        teacher.resetTokenHash = null;
        teacher.resetTokenExpires = null;
        teacher.mustChangePassword = false;
        await teacher.save();

        return res.status(200).json({
            status: "success",
            message: "Password updated successfully."
        });
    } catch (error) {
        console.error("Reset password error:", error);

        return res.status(500).json({
            status: "error",
            message: "Server error while resetting password."
        });
    }
};

module.exports = {
    registerTeacher,
    loginTeacher,
    getProfile,
    changePassword,
    forgotPassword,
    resetPassword
};
