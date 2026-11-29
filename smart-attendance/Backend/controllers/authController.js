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

        // Validate required fields (teacherId is auto-generated if not supplied)
        if (!name || !email || !password || !confirmPassword) {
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

        // Check if email already exists
        const existingEmail = await Teacher.findOne({
            email: email.toLowerCase().trim()
        });

        if (existingEmail) {
            return res.status(409).json({
                status: "error",
                message: "Email already registered."
            });
        }

        // Auto-generate unique 6-digit Account ID (e.g. ACC-XXXXXX)
        let assignedAccountId = (teacherId || "").trim();
        if (!assignedAccountId) {
            for (let attempts = 0; attempts < 15; attempts++) {
                const randomNum = Math.floor(100000 + Math.random() * 900000);
                const candidate = `ACC-${randomNum}`;
                const exists = await Teacher.findOne({ teacherId: candidate });
                if (!exists) {
                    assignedAccountId = candidate;
                    break;
                }
            }
            if (!assignedAccountId) {
                assignedAccountId = `ACC-${Date.now().toString().slice(-6)}`;
            }
        } else {
            const existingTeacherId = await Teacher.findOne({ teacherId: assignedAccountId });
            if (existingTeacherId) {
                return res.status(409).json({
                    status: "error",
                    message: "Account ID already exists."
                });
            }
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create teacher
        const teacher = await Teacher.create({
            teacherId: assignedAccountId,
            name: name.trim(),
            email: email.toLowerCase().trim(),
            passwordHash,
            setupCompleted: false,
            mustChangePassword: false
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

        // Send email via Resend with formal institutional HTML and plain-text fallback
        const resend = getResendClient();
        const { data: emailData, error: emailError } = await resend.emails.send({
            from: emailFrom,
            to: [teacher.email],
            subject: "Official Security Notice: Password Reset Authorization — Smart Attendance System",
            text: `======================================================================\nSMART ATTENDANCE SYSTEM — SECURITY & IDENTITY OPERATIONS\nPassword Reset Authorization Notice\n======================================================================\n\nDear ${teacher.name},\n\nWe have received an official request to reset the password associated with your Smart Attendance institutional account (${teacher.email}).\n\nTo establish a new confidential password, please access the single-use secure authorization link below:\n\n${resetLink}\n\nSECURITY TIMEOUT:\nThis authorization link is valid for exactly 15 minutes from the time of issuance and may only be utilized once.\n\nIf you did not initiate this request, no further action is required. Your current password remains secure and intact. If you suspect unauthorized access attempts, please immediately notify security@smartattendancesystem.in.\n\nSincerely,\nOffice of Information Security & Access Control\nSmart Attendance System\nhttps://www.smartattendancesystem.in\n\nCONFIDENTIALITY NOTICE: This transmission contains confidential institutional security information intended solely for the authorized recipient.`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Password Reset Authorization</title>
                </head>
                <body style="margin: 0; padding: 24px 12px; background-color: #0b0f19; font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9; -webkit-font-smoothing: antialiased;">
                    <div style="max-width: 600px; margin: 0 auto; background-color: #0f172a; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 12px; overflow: hidden; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);">
                        
                        <!-- Top Accent Bar -->
                        <div style="height: 5px; background: linear-gradient(90deg, #f59e0b 0%, #0d9488 100%);"></div>

                        <!-- Header -->
                        <div style="padding: 32px 32px 24px; border-bottom: 1px solid rgba(255, 255, 255, 0.08); background-color: #0d1527;">
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td>
                                        <h1 style="color: #ffffff; font-size: 20px; font-weight: 700; margin: 0 0 4px;">
                                            Smart Attendance System
                                        </h1>
                                        <p style="color: #94a3b8; font-size: 12px; margin: 0; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 600;">
                                            Security & Access Control Operations
                                        </p>
                                    </td>
                                    <td style="text-align: right;">
                                        <div style="display: inline-block; padding: 6px 12px; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 6px; color: #fbbf24; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; font-family: monospace;">
                                            SECURITY NOTICE
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </div>

                        <!-- Body -->
                        <div style="padding: 32px;">
                            <p style="font-size: 15px; color: #f8fafc; line-height: 1.6; margin: 0 0 16px;">
                                Dear <strong>${teacher.name}</strong>,
                            </p>
                            <p style="font-size: 14px; color: #cbd5e1; line-height: 1.6; margin: 0 0 24px;">
                                An official request was received to reset the authentication password for your Smart Attendance institutional profile (<code style="color: #38bdf8; font-family: monospace;">${teacher.email}</code>).
                            </p>

                            <!-- Directive Card -->
                            <div style="background-color: #1e293b; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 10px; padding: 20px; margin-bottom: 24px;">
                                <p style="font-size: 13px; color: #cbd5e1; line-height: 1.6; margin: 0 0 16px;">
                                    To establish a new, confidential password, click the secure authorization button below:
                                </p>
                                <div style="text-align: center; margin: 8px 0;">
                                    <a href="${resetLink}" style="display: inline-block; background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%); color: #ffffff; text-decoration: none; padding: 13px 36px; border-radius: 8px; font-size: 14px; font-weight: 600; box-shadow: 0 4px 14px rgba(13, 148, 136, 0.35);">
                                        Authorize Password Reset →
                                    </a>
                                </div>
                            </div>

                            <!-- Expiry Callout -->
                            <div style="background: rgba(245, 158, 11, 0.08); border-left: 4px solid #f59e0b; border-radius: 6px; padding: 12px 16px; margin-bottom: 24px;">
                                <p style="color: #fbbf24; font-size: 12px; font-weight: 700; margin: 0 0 4px;">
                                    ⏱ 15-Minute Expiration Window
                                </p>
                                <p style="color: #cbd5e1; font-size: 12px; line-height: 1.5; margin: 0;">
                                    This single-use reset authorization token will expire in exactly <strong>15 minutes</strong> from the time of dispatch.
                                </p>
                            </div>

                            <!-- Fallback Link -->
                            <div style="margin-bottom: 24px;">
                                <p style="font-size: 12px; color: #64748b; margin: 0 0 6px;">
                                    If the button does not open, copy and paste this secure URL directly into your browser:
                                </p>
                                <p style="font-size: 12px; color: #14b8a6; word-break: break-all; background: rgba(15, 23, 42, 0.6); padding: 10px 14px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.08); margin: 0; font-family: monospace;">
                                    ${resetLink}
                                </p>
                            </div>

                            <!-- Sign Off -->
                            <div style="border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 18px; color: #94a3b8; font-size: 13px; line-height: 1.6;">
                                <p style="margin: 0 0 4px;">Sincerely,</p>
                                <p style="margin: 0; color: #f1f5f9; font-weight: 700;">Office of Information Security & Access Control</p>
                                <p style="margin: 0; color: #64748b; font-size: 12px;">Smart Attendance System</p>
                            </div>
                        </div>

                        <!-- Footer -->
                        <div style="background-color: #0b1120; padding: 18px 32px; border-top: 1px solid rgba(255, 255, 255, 0.06); font-size: 11px; color: #64748b; line-height: 1.5;">
                            <p style="margin: 0 0 4px;">
                                If you did not initiate this password reset, please ignore this notice. Your credentials remain safe and no changes have been made.
                            </p>
                            <p style="margin: 0;">
                                © ${new Date().getFullYear()} Smart Attendance System. All rights reserved.
                            </p>
                        </div>
                    </div>
                </body>
                </html>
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