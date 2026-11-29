const bcrypt = require("bcryptjs");
const { Resend } = require("resend");
const Teacher = require("../models/Teacher");

// Resend Email Client
let resendClient = null;
const getResendClient = () => {
    if (!resendClient) {
        const apiKey = process.env.RESEND_API_KEY;
        if (!apiKey) return null;
        resendClient = new Resend(apiKey);
    }
    return resendClient;
};

// ==========================================
// CREATE TEACHER (ADMIN ONLY)
// ==========================================

const createTeacher = async (req, res) => {
    try {
        const {
            teacherId,
            name,
            email,
            password,
            role = "teacher"
        } = req.body;

        let cleanTeacherId = (teacherId || "").trim();
        const cleanName = (name || "").trim();
        const cleanEmail = (email || "").toLowerCase().trim();
        const cleanPassword = (password || "").trim();

        // Check required fields
        if (!cleanName || !cleanEmail || !cleanPassword) {
            return res.status(400).json({
                status: "error",
                message: "Name, email, and password are required."
            });
        }

        // Auto-generate unique Account ID if not supplied
        if (!cleanTeacherId) {
            for (let attempts = 0; attempts < 15; attempts++) {
                const randomNum = Math.floor(100000 + Math.random() * 900000);
                const candidate = `ACC-${randomNum}`;
                const exists = await Teacher.findOne({ teacherId: candidate });
                if (!exists) {
                    cleanTeacherId = candidate;
                    break;
                }
            }
            if (!cleanTeacherId) {
                cleanTeacherId = `ACC-${Date.now().toString().slice(-6)}`;
            }
        }

        // Email format validation
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!emailRegex.test(cleanEmail)) {
            return res.status(400).json({
                status: "error",
                message: "Please enter a valid email address format (e.g. user@university.edu)."
            });
        }

        // Minimum password length check
        if (cleanPassword.length < 8) {
            return res.status(400).json({
                status: "error",
                message: "Initial password must be at least 8 characters long."
            });
        }

        // Check if teacher ID already exists
        const existingTeacherId = await Teacher.findOne({ teacherId: cleanTeacherId });
        if (existingTeacherId) {
            return res.status(409).json({
                status: "error",
                message: `Account ID "${cleanTeacherId}" is already assigned to ${existingTeacherId.name}.`
            });
        }

        // Check if email already exists
        const existingEmail = await Teacher.findOne({ email: cleanEmail });
        if (existingEmail) {
            return res.status(409).json({
                status: "error",
                message: `Email address "${cleanEmail}" is already registered to ${existingEmail.name}.`
            });
        }

        // Hash initial password
        const passwordHash = await bcrypt.hash(cleanPassword, 10);

        // Create teacher with mustChangePassword = true for first login security
        const teacher = await Teacher.create({
            teacherId: cleanTeacherId,
            name: cleanName,
            email: cleanEmail,
            passwordHash,
            role: ["teacher", "admin"].includes(role) ? role : "teacher",
            mustChangePassword: true
        });

        // Send Email with credentials via Resend
        let emailSent = false;
        let emailDeliveryNote = "";

        try {
            const resend = getResendClient();
            if (resend) {
                const emailFrom = process.env.EMAIL_FROM || "Smart Attendance <noreply@smartattendancesystem.in>";
                const frontendUrl = process.env.FRONTEND_URL || "https://www.smartattendancesystem.in";
                const loginUrl = `${frontendUrl}/login`;
                const formattedDate = new Date().toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric"
                });

                const { data: emailData, error: emailError } = await resend.emails.send({
                    from: emailFrom,
                    to: [cleanEmail],
                    subject: "Official Account Provisioning & Access Credentials — Smart Attendance System",
                    text: `======================================================================\nSMART ATTENDANCE SYSTEM — OFFICIAL ACCOUNT PROVISIONING\nInstitutional Identity & Access Management (IAM)\nDocument Ref: ${cleanTeacherId} | Issued: ${formattedDate}\n======================================================================\n\nDear ${cleanName},\n\nWe are pleased to officially inform you that your user profile has been successfully provisioned on the Smart Attendance System by institutional administration.\n\nYour official account credentials and access details are provided below:\n\nOFFICIAL ACCOUNT CREDENTIALS\n----------------------------------------------------------------------\n• Account Holder:         ${cleanName}\n• Permanent Account ID:   ${cleanTeacherId}\n• Registered Login Email: ${cleanEmail}\n• Assigned System Role:   ${role === "admin" ? "System Administrator (Full Permissions)" : "Faculty / Teacher (Standard Academic)"}\n\nTEMPORARY INITIAL PASSWORD (ONE-TIME USE):\n${cleanPassword}\n----------------------------------------------------------------------\n\nMANDATORY SECURITY COMPLIANCE DIRECTIVE:\nIn compliance with institutional security and data protection standards, the initial password provided above is strictly temporary. Upon your initial sign-in, the system will require you to establish your own confidential, permanent password meeting institutional complexity policies.\n\nSTEPS TO ACCESS YOUR ACCOUNT:\n1. Access the institutional portal at:\n   ${loginUrl}\n\n2. Sign in using your registered email address:\n   ${cleanEmail}\n\n3. Enter the temporary password:\n   ${cleanPassword}\n\n4. Follow the automated security prompt to establish your permanent password.\n\nIf you experience any difficulties accessing your account, please contact the administration help desk at support@smartattendancesystem.in.\n\nSincerely,\nOffice of Academic Technology & System Administration\nSmart Attendance System\nhttps://www.smartattendancesystem.in\n\nCONFIDENTIALITY NOTICE: This transmission contains confidential institutional information intended solely for the individual named above. If received in error, please notify support@smartattendancesystem.in and destroy this message immediately.`,
                    html: `
                        <!DOCTYPE html>
                        <html lang="en">
                        <head>
                            <meta charset="utf-8">
                            <meta name="viewport" content="width=device-width, initial-scale=1.0">
                            <meta name="x-apple-disable-message-reformatting">
                            <title>Official Account Provisioning</title>
                            <style>
                                * { box-sizing: border-box; }
                                body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
                                table { border-collapse: collapse; }
                                @media only screen and (max-width: 520px) {
                                    .email-outer-wrapper { padding: 10px 4px !important; }
                                    .email-main-card { width: 100% !important; max-width: 100% !important; border-radius: 8px !important; }
                                    .email-header-padding { padding: 18px 14px 14px !important; }
                                    .email-body-padding { padding: 18px 12px !important; }
                                    .email-footer-padding { padding: 16px 12px !important; }
                                    .badge-dispatch { display: inline-block !important; margin-top: 8px !important; }
                                    .header-table td { display: block !important; width: 100% !important; text-align: left !important; }
                                    .cred-item-box { padding: 10px 12px !important; }
                                    .password-display-text { font-size: 16px !important; letter-spacing: 1px !important; }
                                    .cta-button { display: block !important; width: 100% !important; padding: 14px 16px !important; text-align: center !important; }
                                }
                            </style>
                        </head>
                        <body style="margin: 0; padding: 0; background-color: #0b0f19; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9; -webkit-font-smoothing: antialiased;">
                            <div class="email-outer-wrapper" style="padding: 24px 8px; background-color: #0b0f19;">
                                <div class="email-main-card" style="max-width: 580px; width: 100%; margin: 0 auto; background-color: #0f172a; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 12px; overflow: hidden; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);">
                                    
                                    <!-- Top Institutional Accent Bar -->
                                    <div style="height: 5px; background: linear-gradient(90deg, #0d9488 0%, #14b8a6 50%, #3b82f6 100%);"></div>

                                    <!-- Official Header -->
                                    <div class="email-header-padding" style="padding: 28px 28px 20px; border-bottom: 1px solid rgba(255, 255, 255, 0.08); background-color: #0d1527;">
                                        <table class="header-table" style="width: 100%; border-collapse: collapse;">
                                            <tr>
                                                <td style="vertical-align: middle;">
                                                    <h1 style="color: #ffffff; font-size: 20px; font-weight: 700; margin: 0 0 4px; letter-spacing: -0.01em;">
                                                        Smart Attendance System
                                                    </h1>
                                                    <p style="color: #94a3b8; font-size: 11px; margin: 0; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 600;">
                                                        Identity & Access Management (IAM)
                                                    </p>
                                                </td>
                                                <td style="text-align: right; vertical-align: middle;">
                                                    <div class="badge-dispatch" style="display: inline-block; padding: 5px 11px; background: rgba(13, 148, 136, 0.15); border: 1px solid rgba(13, 148, 136, 0.35); border-radius: 6px; color: #14b8a6; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; font-family: monospace;">
                                                        OFFICIAL DISPATCH
                                                    </div>
                                                </td>
                                            </tr>
                                        </table>
                                    </div>

                                    <!-- Main Content Body -->
                                    <div class="email-body-padding" style="padding: 28px 24px;">
                                        
                                        <!-- Salutation & Notice -->
                                        <p style="font-size: 15px; color: #f8fafc; line-height: 1.6; margin: 0 0 14px;">
                                            Dear <strong>${cleanName}</strong>,
                                        </p>
                                        <p style="font-size: 14px; color: #cbd5e1; line-height: 1.6; margin: 0 0 20px;">
                                            We are pleased to officially inform you that your institutional faculty and administrative profile has been successfully provisioned on the <strong>Smart Attendance System</strong>. Below are your official account details and access credentials:
                                        </p>

                                        <!-- Credentials Data Card (100% Mobile Fluid & Stacked) -->
                                        <div style="background-color: #1e293b; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 10px; overflow: hidden; margin-bottom: 22px;">
                                            
                                            <!-- Card Header -->
                                            <div style="background: rgba(15, 23, 42, 0.85); padding: 10px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.08);">
                                                <span style="font-size: 11px; font-weight: 700; color: #94a3b8; letter-spacing: 0.08em; text-transform: uppercase;">
                                                    Official Credential Summary
                                                </span>
                                            </div>

                                            <!-- Row 1: Account Holder -->
                                            <div class="cred-item-box" style="padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
                                                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;">
                                                    Account Holder
                                                </div>
                                                <div style="font-size: 14px; font-weight: 600; color: #ffffff; word-break: break-all; overflow-wrap: anywhere;">
                                                    ${cleanName}
                                                </div>
                                            </div>

                                            <!-- Row 2: Account ID -->
                                            <div class="cred-item-box" style="padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
                                                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;">
                                                    Account ID
                                                </div>
                                                <div style="font-family: 'JetBrains Mono', Consolas, Monaco, monospace; font-size: 14px; font-weight: 700; color: #38bdf8; word-break: break-all; overflow-wrap: anywhere;">
                                                    ${cleanTeacherId}
                                                </div>
                                            </div>

                                            <!-- Row 3: Login Email (100% visible, wraps safely, never clipped) -->
                                            <div class="cred-item-box" style="padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); background-color: rgba(15, 23, 42, 0.4);">
                                                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;">
                                                    Registered Login Email
                                                </div>
                                                <div style="font-family: 'JetBrains Mono', Consolas, Monaco, monospace; font-size: 14px; font-weight: 700; color: #ffffff; word-break: break-all; overflow-wrap: anywhere; line-height: 1.45;">
                                                    ${cleanEmail}
                                                </div>
                                            </div>

                                            <!-- Row 4: Assigned Role -->
                                            <div class="cred-item-box" style="padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
                                                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;">
                                                    Assigned System Role
                                                </div>
                                                <div style="font-size: 13px; font-weight: 600; color: #a7f3d0; word-break: break-word;">
                                                    ${role === "admin" ? "🛡️ System Administrator (Full Permissions)" : "Faculty / Teacher (Standard Academic)"}
                                                </div>
                                            </div>

                                            <!-- Row 5: Temporary Initial Password (High Contrast Dedicated Full-Width Card) -->
                                            <div class="cred-item-box" style="background: rgba(13, 148, 136, 0.12); padding: 16px; text-align: center;">
                                                <div style="color: #fbbf24; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 8px;">
                                                    🔑 Temporary Initial Password (One-Time Use)
                                                </div>
                                                <div style="background: #090d16; border: 1.5px dashed #14b8a6; border-radius: 8px; padding: 12px 10px; margin-bottom: 8px;">
                                                    <span class="password-display-text" style="display: inline-block; font-family: 'JetBrains Mono', Consolas, Monaco, monospace; font-size: 18px; font-weight: 800; color: #10b981; letter-spacing: 1.5px; word-break: break-all; overflow-wrap: anywhere; user-select: all; -webkit-user-select: all; max-width: 100%;">
                                                        ${cleanPassword}
                                                    </span>
                                                </div>
                                                <p style="color: #94a3b8; font-size: 11px; margin: 0; line-height: 1.45;">
                                                    Tap and hold to copy password. You will be required to change this upon first login.
                                                </p>
                                            </div>

                                        </div>

                                        <!-- Mandatory Security Directive -->
                                        <div style="background: rgba(245, 158, 11, 0.08); border-left: 4px solid #f59e0b; border-radius: 6px; padding: 14px 16px; margin-bottom: 22px;">
                                            <p style="color: #fbbf24; font-size: 13px; font-weight: 700; margin: 0 0 6px;">
                                                🔒 Mandatory Security Compliance Directive
                                            </p>
                                            <p style="color: #cbd5e1; font-size: 12px; line-height: 1.55; margin: 0;">
                                                In compliance with institutional access policies, the password above is <strong>strictly temporary</strong>. Upon your initial sign-in, the system will immediately require you to establish your own confidential permanent password meeting institutional complexity requirements.
                                            </p>
                                        </div>

                                        <!-- Action Steps -->
                                        <div style="margin-bottom: 26px;">
                                            <p style="font-size: 13px; font-weight: 700; color: #e2e8f0; margin: 0 0 10px; text-transform: uppercase; letter-spacing: 0.06em;">
                                                Initial Access Instructions:
                                            </p>
                                            <ol style="margin: 0; padding-left: 20px; font-size: 13px; color: #94a3b8; line-height: 1.6;">
                                                <li style="margin-bottom: 6px;">Access the institutional sign-in portal via the link below.</li>
                                                <li style="margin-bottom: 6px;">Enter your registered email address (<code style="color: #cbd5e1; font-family: monospace; word-break: break-all;">${cleanEmail}</code>) and temporary password.</li>
                                                <li style="margin-bottom: 6px;">Complete the mandatory password setup prompt.</li>
                                                <li>Authorize your connected Google Sheet Add-on to begin recording class rosters.</li>
                                            </ol>
                                        </div>

                                        <!-- CTA Button -->
                                        <div style="text-align: center; margin-bottom: 28px;">
                                            <a href="${loginUrl}" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%); color: #ffffff; text-decoration: none; padding: 14px 34px; border-radius: 8px; font-size: 14px; font-weight: 600; letter-spacing: 0.02em; box-shadow: 0 4px 14px rgba(13, 148, 136, 0.4);">
                                                Sign In to Your Account →
                                            </a>
                                        </div>

                                        <!-- Formal Sign-Off -->
                                        <div style="border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 20px; color: #94a3b8; font-size: 13px; line-height: 1.6;">
                                            <p style="margin: 0 0 4px;">Sincerely,</p>
                                            <p style="margin: 0; color: #f1f5f9; font-weight: 700;">Office of Academic Technology & Identity Administration</p>
                                            <p style="margin: 0; color: #64748b; font-size: 12px;">Smart Attendance System • Institutional Portal</p>
                                            <p style="margin: 6px 0 0; font-size: 12px;">
                                                Support: <a href="mailto:support@smartattendancesystem.in" style="color: #14b8a6; text-decoration: none;">support@smartattendancesystem.in</a>
                                            </p>
                                        </div>

                                    </div>

                                    <!-- Official Disclaimer Footer -->
                                    <div class="email-footer-padding" style="background-color: #0b1120; padding: 18px 24px; border-top: 1px solid rgba(255, 255, 255, 0.06); font-size: 11px; color: #64748b; line-height: 1.5;">
                                        <p style="margin: 0 0 6px;">
                                            <strong>CONFIDENTIALITY NOTICE:</strong> This electronic transmission contains confidential institutional information intended exclusively for the individual identified above. If you are not the intended recipient, any dissemination or copying of this communication is strictly prohibited.
                                        </p>
                                        <p style="margin: 0;">
                                            © ${new Date().getFullYear()} Smart Attendance System. All rights reserved. Document Ref: <span style="font-family: monospace;">${cleanTeacherId}</span>
                                        </p>
                                    </div>

                                </div>
                            </div>
                        </body>
                        </html>
                    `
                });

                if (emailError) {
                    console.error("Resend welcome email error:", emailError);
                    emailDeliveryNote = `Email note: ${emailError.message || "Failed to deliver"}`;
                } else {
                    emailSent = true;
                }
            } else {
                emailDeliveryNote = "Email service not configured (missing RESEND_API_KEY).";
            }
        } catch (err) {
            console.error("Welcome email exception:", err);
            emailDeliveryNote = err.message || "Email delivery failed";
        }

        return res.status(201).json({
            status: "success",
            message: emailSent
                ? `${role === "admin" ? "Admin" : "Teacher"} account created and credentials sent to ${teacher.email}.`
                : `${role === "admin" ? "Admin" : "Teacher"} account created successfully. ${emailDeliveryNote}`,
            emailSent,
            teacher: {
                teacherId: teacher.teacherId,
                name: teacher.name,
                email: teacher.email,
                role: teacher.role,
                status: teacher.status,
                mustChangePassword: teacher.mustChangePassword
            }
        });

    } catch (error) {
        console.error("Create teacher error:", error);

        return res.status(500).json({
            status: "error",
            message: "Server error while creating teacher."
        });
    }
};

// ==========================================
// GET ALL TEACHERS (ADMIN ONLY)
// ==========================================

const getAllTeachers = async (req, res) => {
    try {
        const teachers = await Teacher.find()
            .select("-passwordHash -resetTokenHash -connectionTokenHash -pairingCodeHash")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            status: "success",
            count: teachers.length,
            teachers
        });
    } catch (error) {
        console.error("Get all teachers error:", error);
        return res.status(500).json({
            status: "error",
            message: "Server error while fetching teachers."
        });
    }
};

// ==========================================
// UPDATE ROLE (ADMIN ONLY)
// ==========================================

const updateTeacherRole = async (req, res) => {
    try {
        const { teacherId } = req.params;
        const { role } = req.body;

        if (!["teacher", "admin"].includes(role)) {
            return res.status(400).json({
                status: "error",
                message: "Role must be 'teacher' or 'admin'."
            });
        }

        // Prevent admin from demoting their own account
        if (req.teacher?.teacherId === teacherId && role !== "admin") {
            return res.status(400).json({
                status: "error",
                message: "You cannot demote your own admin account."
            });
        }

        const teacher = await Teacher.findOneAndUpdate(
            { teacherId },
            { role },
            { new: true }
        ).select("-passwordHash");

        if (!teacher) {
            return res.status(404).json({
                status: "error",
                message: "Teacher not found."
            });
        }

        return res.status(200).json({
            status: "success",
            message: `Role updated to ${role}.`,
            teacher
        });
    } catch (error) {
        console.error("Update teacher role error:", error);
        return res.status(500).json({
            status: "error",
            message: "Server error while updating role."
        });
    }
};

// ==========================================
// UPDATE STATUS (ADMIN ONLY)
// ==========================================

const updateTeacherStatus = async (req, res) => {
    try {
        const { teacherId } = req.params;
        const { status } = req.body;

        if (!["active", "inactive"].includes(status)) {
            return res.status(400).json({
                status: "error",
                message: "Status must be 'active' or 'inactive'."
            });
        }

        // Prevent admin from deactivating their own account
        if (req.teacher?.teacherId === teacherId && status !== "active") {
            return res.status(400).json({
                status: "error",
                message: "You cannot deactivate your own account."
            });
        }

        const teacher = await Teacher.findOneAndUpdate(
            { teacherId },
            { status },
            { new: true }
        ).select("-passwordHash");

        if (!teacher) {
            return res.status(404).json({
                status: "error",
                message: "Teacher not found."
            });
        }

        return res.status(200).json({
            status: "success",
            message: `Account status updated to ${status}.`,
            teacher
        });
    } catch (error) {
        console.error("Update teacher status error:", error);
        return res.status(500).json({
            status: "error",
            message: "Server error while updating status."
        });
    }
};

module.exports = {
    createTeacher,
    getAllTeachers,
    updateTeacherRole,
    updateTeacherStatus
};
