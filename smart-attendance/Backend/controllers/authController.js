const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { Resend } = require("resend");
const dns = require("dns").promises;

const Teacher = require("../models/Teacher");

let resendClient = null;
const getResendClient = () => {
    if (!resendClient) {
        const apiKey = process.env.RESEND_API_KEY;
        if (!apiKey) {
            console.error("Warning: RESEND_API_KEY is not defined in environment variables.");
            throw new Error("Email service is temporarily unavailable. Missing API configuration.");
        }
        resendClient = new Resend(apiKey);
    }
    return resendClient;
};

// =========================
// VALIDATION HELPERS
// =========================

const validateEmailDomain = async (email) => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
        return { valid: false, message: "Please enter a valid email address format (e.g., user@example.com)." };
    }

    const domain = email.split("@")[1]?.trim();
    if (!domain) {
        return { valid: false, message: "Invalid email domain." };
    }

    try {
        // Resolve MX records to ensure the domain can accept emails
        const mxRecords = await dns.resolveMx(domain).catch(() => []);
        if (mxRecords && mxRecords.length > 0) {
            return { valid: true };
        }

        // Fallback: Check for IPv4 A records if MX is absent
        const aRecords = await dns.resolve4(domain).catch(() => []);
        if (aRecords && aRecords.length > 0) {
            return { valid: true };
        }

        return { valid: false, message: `The email domain "${domain}" does not exist or has no mail servers configured.` };
    } catch (err) {
        return { valid: false, message: `The email domain "${domain}" could not be verified.` };
    }
};

const validatePassword = (password) => {
    if (password.length < 8) {
        return { valid: false, message: "Password must be at least 8 characters long." };
    }
    if (!/[A-Z]/.test(password)) {
        return { valid: false, message: "Password must contain at least one uppercase letter (A-Z)." };
    }
    if (!/[a-z]/.test(password)) {
        return { valid: false, message: "Password must contain at least one lowercase letter (a-z)." };
    }
    if (!/[0-9]/.test(password)) {
        return { valid: false, message: "Password must contain at least one number (0-9)." };
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password)) {
        return { valid: false, message: "Password must contain at least one special character (!@#$%^&* etc.)." };
    }
    return { valid: true };
};


// =========================
// REGISTER
// =========================

const registerTeacher = async (req, res) => {
    try {
        const { name, teacherId, email, password, confirmPassword } = req.body;

        // Validate required fields
        if (!name || !teacherId || !email || !password || !confirmPassword) {
            return res.status(400).json({
                status: "error",
                message: "All fields are required."
            });
        }

        // Validate email format and DNS existence
        const emailValidation = await validateEmailDomain(email.trim());
        if (!emailValidation.valid) {
            return res.status(400).json({
                status: "error",
                message: emailValidation.message
            });
        }

        // Validate password match
        if (password !== confirmPassword) {
            return res.status(400).json({
                status: "error",
                message: "Passwords do not match."
            });
        }

        // Validate password strength requirements
        const passwordValidation = validatePassword(password);
        if (!passwordValidation.valid) {
            return res.status(400).json({
                status: "error",
                message: passwordValidation.message
            });
        }

        // Check if teacher ID already exists
        const existingTeacherId = await Teacher.findOne({ teacherId });

        if (existingTeacherId) {
            return res.status(409).json({
                status: "error",
                message: "Teacher ID already exists."
            });
        }

        // Check if email already exists
        const existingEmail = await Teacher.findOne({
            email: email.toLowerCase()
        });

        if (existingEmail) {
            return res.status(409).json({
                status: "error",
                message: "Email already registered."
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create teacher
        const teacher = await Teacher.create({
            teacherId,
            name,
            email,
            passwordHash,
            setupCompleted: false
        });

        // Create JWT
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

        // Validate input
        if (!email || !password) {
            return res.status(400).json({
                status: "error",
                message: "Email and password are required."
            });
        }

        // Find teacher
        const teacher = await Teacher.findOne({
            email: email.toLowerCase()
        });

        if (!teacher) {
            return res.status(401).json({
                status: "error",
                message: "Invalid email or password."
            });
        }

        // Check account status
        if (teacher.status !== "active") {
            return res.status(403).json({
                status: "error",
                message: "Your account is inactive. Please contact the administrator."
            });
        }

        // Compare password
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

        // Update login time
        teacher.lastLoginAt = new Date();
        teacher.save().catch((err) => {
            console.error("Failed to update lastLoginAt:", err.message);
        });

        // Create JWT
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
                lastLoginAt: teacher.lastLoginAt,
                setupCompleted: teacher.setupCompleted,
                googleConnected: teacher.googleConnected,
                connectedSpreadsheetName: teacher.connectedSpreadsheetName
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
        }).select("-passwordHash");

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

        const passwordValidation = validatePassword(newPassword);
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

        // Generate a 32-byte secure random hex token
        const rawToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");

        // Save hashed token and expiry (current time + 15 minutes)
        teacher.resetTokenHash = hashedToken;
        teacher.resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
        await teacher.save();

        // Build reset link using FRONTEND_URL (?token=...)
        const frontendUrl = process.env.FRONTEND_URL || "https://www.smartattendancesystem.in";
        const resetLink = `${frontendUrl}/reset-password?token=${rawToken}`;
        const emailFrom = process.env.EMAIL_FROM || "Smart Attendance <noreply@smartattendancesystem.in>";

        // Send email via Resend with clean HTML and plain-text fallback
        const resend = getResendClient();
        const { data: emailData, error: emailError } = await resend.emails.send({
            from: emailFrom,
            to: [teacher.email],
            subject: "Reset your Smart Attendance password",
            text: `Hi ${teacher.name},\n\nWe received a request to reset your password for Smart Attendance.\nClick the link below to set a new password (valid for 15 minutes):\n\n${resetLink}\n\nIf you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.`,
            html: `
                <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background-color: #0f172a; border-radius: 16px; padding: 40px 32px; color: #f8fafc;">
                    <div style="text-align: center; margin-bottom: 32px;">
                        <div style="display: inline-block; width: 48px; height: 48px; background: linear-gradient(135deg, #0d9488, #14b8a6); border-radius: 12px; line-height: 48px; font-size: 24px; text-align: center;">📋</div>
                        <h1 style="color: #f8fafc; font-size: 22px; font-weight: 700; margin: 16px 0 4px;">Smart Attendance</h1>
                        <p style="color: #94a3b8; font-size: 14px; margin: 0;">Password Reset Request</p>
                    </div>

                    <p style="color: #cbd5e1; font-size: 15px; line-height: 1.6; margin-bottom: 8px;">
                        Hi <strong style="color: #f8fafc;">${teacher.name}</strong>,
                    </p>
                    <p style="color: #cbd5e1; font-size: 15px; line-height: 1.6; margin-bottom: 28px;">
                        We received a request to reset your password. Click the button below to set a new password. This link will expire in <strong style="color: #14b8a6;">15 minutes</strong>.
                    </p>

                    <div style="text-align: center; margin-bottom: 28px;">
                        <a href="${resetLink}" style="display: inline-block; padding: 14px 36px; background: linear-gradient(135deg, #0d9488, #0f766e); color: #ffffff; text-decoration: none; border-radius: 10px; font-weight: 600; font-size: 15px; letter-spacing: 0.3px;">
                            Reset Password
                        </a>
                    </div>

                    <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin-bottom: 4px;">
                        If the button doesn't work, copy and paste this link into your browser:
                    </p>
                    <p style="color: #14b8a6; font-size: 13px; word-break: break-all; background: rgba(13, 148, 136, 0.1); padding: 10px 14px; border-radius: 8px; border: 1px solid rgba(13, 148, 136, 0.2); margin-bottom: 28px;">
                        ${resetLink}
                    </p>

                    <div style="border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 20px;">
                        <p style="color: #64748b; font-size: 12px; line-height: 1.5; margin: 0;">
                            If you didn't request this password reset, you can safely ignore this email. Your password will remain unchanged.
                        </p>
                    </div>
                </div>
            `
        });

        if (emailError) {
            console.error("Resend delivery error:", emailError);
            return res.status(500).json({
                status: "error",
                message: emailError.message || "Failed to send password reset email."
            });
        }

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
        const { token, newPassword } = req.body;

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

        // Validate password complexity rules
        const passwordValidation = validatePassword(newPassword);
        if (!passwordValidation.valid) {
            return res.status(400).json({
                status: "error",
                message: passwordValidation.message
            });
        }

        // Hash the incoming token with SHA-256 to compare with stored resetTokenHash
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

        // Hash new password using bcrypt (salt rounds: 12)
        teacher.passwordHash = await bcrypt.hash(newPassword, 12);

        // Clear reset token and expiry to make the link single-use
        teacher.resetTokenHash = null;
        teacher.resetTokenExpires = null;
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