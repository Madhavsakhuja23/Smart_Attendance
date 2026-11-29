const { Resend } = require("resend");

let resendClient = null;

const getResendClient = () => {
    if (!resendClient) {
        const apiKey = process.env.RESEND_API_KEY;
        if (!apiKey) return null;
        resendClient = new Resend(apiKey);
    }
    return resendClient;
};

const escapeHtml = (value) =>
    String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const wrapEmailLayout = ({
    title,
    accentGradient,
    departmentSubtitle,
    badgeLabel,
    badgeColor,
    badgeBg,
    badgeBorder,
    bodyHtml,
    footerHtml
}) => `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="x-apple-disable-message-reformatting">
    <title>${escapeHtml(title)}</title>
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
            <div style="height: 5px; background: ${accentGradient};"></div>
            <div class="email-header-padding" style="padding: 28px 28px 20px; border-bottom: 1px solid rgba(255, 255, 255, 0.08); background-color: #0d1527;">
                <table class="header-table" style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td style="vertical-align: middle;">
                            <h1 style="color: #ffffff; font-size: 20px; font-weight: 700; margin: 0 0 4px; letter-spacing: -0.01em;">
                                Smart Attendance System
                            </h1>
                            <p style="color: #94a3b8; font-size: 11px; margin: 0; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 600;">
                                ${escapeHtml(departmentSubtitle)}
                            </p>
                        </td>
                        <td style="text-align: right; vertical-align: middle;">
                            <div class="badge-dispatch" style="display: inline-block; padding: 5px 11px; background: ${badgeBg}; border: 1px solid ${badgeBorder}; border-radius: 6px; color: ${badgeColor}; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; font-family: monospace;">
                                ${escapeHtml(badgeLabel)}
                            </div>
                        </td>
                    </tr>
                </table>
            </div>
            <div class="email-body-padding" style="padding: 28px 24px;">
                ${bodyHtml}
            </div>
            <div class="email-footer-padding" style="background-color: #0b1120; padding: 18px 24px; border-top: 1px solid rgba(255, 255, 255, 0.06); font-size: 11px; color: #64748b; line-height: 1.5;">
                ${footerHtml}
            </div>
        </div>
    </div>
</body>
</html>
`;

const sendProvisioningEmail = async ({ name, email, teacherId, password, role }) => {
    const resend = getResendClient();
    if (!resend) {
        return {
            sent: false,
            note: "Email service not configured (missing RESEND_API_KEY)."
        };
    }

    const emailFrom = process.env.EMAIL_FROM || "Smart Attendance <noreply@smartattendancesystem.in>";
    const frontendUrl = process.env.FRONTEND_URL || "https://www.smartattendancesystem.in";
    const loginUrl = `${frontendUrl}/login`;
    const formattedDate = new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
    });

    const roleLabel =
        role === "admin"
            ? "System Administrator (Full Permissions)"
            : "Faculty / Teacher (Standard Academic)";

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeTeacherId = escapeHtml(teacherId);
    const safePassword = escapeHtml(password);

    const bodyHtml = `
        <p style="font-size: 15px; color: #f8fafc; line-height: 1.6; margin: 0 0 14px;">
            Dear <strong>${safeName}</strong>,
        </p>
        <p style="font-size: 14px; color: #cbd5e1; line-height: 1.6; margin: 0 0 20px;">
            We are pleased to officially inform you that your institutional faculty and administrative profile has been successfully provisioned on the <strong>Smart Attendance System</strong>. Below are your official account details and access credentials:
        </p>

        <div style="background-color: #1e293b; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 10px; overflow: hidden; margin-bottom: 22px;">
            <div style="background: rgba(15, 23, 42, 0.85); padding: 10px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.08);">
                <span style="font-size: 11px; font-weight: 700; color: #94a3b8; letter-spacing: 0.08em; text-transform: uppercase;">
                    Official Credential Summary
                </span>
            </div>

            <div class="cred-item-box" style="padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;">
                    Account Holder
                </div>
                <div style="font-size: 14px; font-weight: 600; color: #ffffff; word-break: break-all; overflow-wrap: anywhere;">
                    ${safeName}
                </div>
            </div>

            <div class="cred-item-box" style="padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;">
                    Account ID
                </div>
                <div style="font-family: 'JetBrains Mono', Consolas, Monaco, monospace; font-size: 14px; font-weight: 700; color: #38bdf8; word-break: break-all; overflow-wrap: anywhere;">
                    ${safeTeacherId}
                </div>
            </div>

            <div class="cred-item-box" style="padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); background-color: rgba(15, 23, 42, 0.4);">
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;">
                    Registered Login Email
                </div>
                <div style="font-family: 'JetBrains Mono', Consolas, Monaco, monospace; font-size: 14px; font-weight: 700; color: #ffffff; word-break: break-all; overflow-wrap: anywhere; line-height: 1.45;">
                    ${safeEmail}
                </div>
            </div>

            <div class="cred-item-box" style="padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;">
                    Assigned System Role
                </div>
                <div style="font-size: 13px; font-weight: 600; color: #a7f3d0; word-break: break-word;">
                    ${roleLabel}
                </div>
            </div>

            <div class="cred-item-box" style="background: rgba(13, 148, 136, 0.12); padding: 16px; text-align: center;">
                <div style="color: #fbbf24; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 8px;">
                    Temporary Initial Password (One-Time Use)
                </div>
                <div style="background: #090d16; border: 1.5px dashed #14b8a6; border-radius: 8px; padding: 12px 10px; margin-bottom: 8px;">
                    <span class="password-display-text" style="display: inline-block; font-family: 'JetBrains Mono', Consolas, Monaco, monospace; font-size: 18px; font-weight: 800; color: #10b981; letter-spacing: 1.5px; word-break: break-all; overflow-wrap: anywhere; user-select: all; -webkit-user-select: all; max-width: 100%;">
                        ${safePassword}
                    </span>
                </div>
                <p style="color: #94a3b8; font-size: 11px; margin: 0; line-height: 1.45;">
                    Tap and hold to copy password. You will be required to change this upon first login.
                </p>
            </div>
        </div>

        <div style="background: rgba(245, 158, 11, 0.08); border-left: 4px solid #f59e0b; border-radius: 6px; padding: 14px 16px; margin-bottom: 22px;">
            <p style="color: #fbbf24; font-size: 13px; font-weight: 700; margin: 0 0 6px;">
                Mandatory Security Compliance Directive
            </p>
            <p style="color: #cbd5e1; font-size: 12px; line-height: 1.55; margin: 0;">
                In compliance with institutional access policies, the password above is <strong>strictly temporary</strong>. Upon your initial sign-in, the system will immediately require you to establish your own confidential permanent password meeting institutional complexity requirements.
            </p>
        </div>

        <div style="margin-bottom: 26px;">
            <p style="font-size: 13px; font-weight: 700; color: #e2e8f0; margin: 0 0 10px; text-transform: uppercase; letter-spacing: 0.06em;">
                Initial Access Instructions:
            </p>
            <ol style="margin: 0; padding-left: 20px; font-size: 13px; color: #94a3b8; line-height: 1.6;">
                <li style="margin-bottom: 6px;">Access the institutional sign-in portal via the link below.</li>
                <li style="margin-bottom: 6px;">Enter your registered email address (<code style="color: #cbd5e1; font-family: monospace; word-break: break-all;">${safeEmail}</code>) and temporary password.</li>
                <li style="margin-bottom: 6px;">Complete the mandatory password setup prompt.</li>
                <li>Authorize your connected Google Sheet Add-on to begin recording class rosters.</li>
            </ol>
        </div>

        <div style="text-align: center; margin-bottom: 28px;">
            <a href="${loginUrl}" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%); color: #ffffff; text-decoration: none; padding: 14px 34px; border-radius: 8px; font-size: 14px; font-weight: 600; letter-spacing: 0.02em; box-shadow: 0 4px 14px rgba(13, 148, 136, 0.4);">
                Sign In to Your Account →
            </a>
        </div>

        <div style="border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 20px; color: #94a3b8; font-size: 13px; line-height: 1.6;">
            <p style="margin: 0 0 4px;">Sincerely,</p>
            <p style="margin: 0; color: #f1f5f9; font-weight: 700;">Office of Academic Technology & Identity Administration</p>
            <p style="margin: 0; color: #64748b; font-size: 12px;">Smart Attendance System • Institutional Portal</p>
            <p style="margin: 6px 0 0; font-size: 12px;">
                Support: <a href="mailto:support@smartattendancesystem.in" style="color: #14b8a6; text-decoration: none;">support@smartattendancesystem.in</a>
            </p>
        </div>
    `;

    const footerHtml = `
        <p style="margin: 0 0 6px;">
            <strong>CONFIDENTIALITY NOTICE:</strong> This electronic transmission contains confidential institutional information intended exclusively for the individual identified above. If you are not the intended recipient, any dissemination or copying of this communication is strictly prohibited.
        </p>
        <p style="margin: 0;">
            © ${new Date().getFullYear()} Smart Attendance System. All rights reserved. Document Ref: <span style="font-family: monospace;">${safeTeacherId}</span>
        </p>
    `;

    const { error: emailError } = await resend.emails.send({
        from: emailFrom,
        to: [email],
        subject: "Official Account Provisioning & Access Credentials — Smart Attendance System",
        text: `======================================================================\nSMART ATTENDANCE SYSTEM — OFFICIAL ACCOUNT PROVISIONING\nInstitutional Identity & Access Management (IAM)\nDocument Ref: ${teacherId} | Issued: ${formattedDate}\n======================================================================\n\nDear ${name},\n\nWe are pleased to officially inform you that your user profile has been successfully provisioned on the Smart Attendance System by institutional administration.\n\nYour official account credentials and access details are provided below:\n\nOFFICIAL ACCOUNT CREDENTIALS\n----------------------------------------------------------------------\n• Account Holder:         ${name}\n• Permanent Account ID:   ${teacherId}\n• Registered Login Email: ${email}\n• Assigned System Role:   ${roleLabel}\n\nTEMPORARY INITIAL PASSWORD (ONE-TIME USE):\n${password}\n----------------------------------------------------------------------\n\nMANDATORY SECURITY COMPLIANCE DIRECTIVE:\nIn compliance with institutional security and data protection standards, the initial password provided above is strictly temporary. Upon your initial sign-in, the system will require you to establish your own confidential, permanent password meeting institutional complexity policies.\n\nSTEPS TO ACCESS YOUR ACCOUNT:\n1. Access the institutional portal at:\n   ${loginUrl}\n\n2. Sign in using your registered email address:\n   ${email}\n\n3. Enter the temporary password:\n   ${password}\n\n4. Follow the automated security prompt to establish your permanent password.\n\nIf you experience any difficulties accessing your account, please contact the administration help desk at support@smartattendancesystem.in.\n\nSincerely,\nOffice of Academic Technology & System Administration\nSmart Attendance System\nhttps://www.smartattendancesystem.in\n\nCONFIDENTIALITY NOTICE: This transmission contains confidential institutional information intended solely for the individual named above. If received in error, please notify support@smartattendancesystem.in and destroy this message immediately.`,
        html: wrapEmailLayout({
            title: "Official Account Provisioning",
            accentGradient: "linear-gradient(90deg, #0d9488 0%, #14b8a6 50%, #3b82f6 100%)",
            departmentSubtitle: "Identity & Access Management (IAM)",
            badgeLabel: "OFFICIAL DISPATCH",
            badgeColor: "#14b8a6",
            badgeBg: "rgba(13, 148, 136, 0.15)",
            badgeBorder: "rgba(13, 148, 136, 0.35)",
            bodyHtml,
            footerHtml
        })
    });

    if (emailError) {
        return {
            sent: false,
            note: `Email note: ${emailError.message || "Failed to deliver"}`
        };
    }

    return { sent: true, note: "" };
};

const sendPasswordResetEmail = async ({ name, email, resetLink }) => {
    const resend = getResendClient();
    if (!resend) {
        throw new Error("Email service is temporarily unavailable. Missing API configuration.");
    }

    const emailFrom = process.env.EMAIL_FROM || "Smart Attendance <noreply@smartattendancesystem.in>";
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);

    const bodyHtml = `
        <p style="font-size: 15px; color: #f8fafc; line-height: 1.6; margin: 0 0 16px;">
            Dear <strong>${safeName}</strong>,
        </p>
        <p style="font-size: 14px; color: #cbd5e1; line-height: 1.6; margin: 0 0 24px;">
            An official request was received to reset the authentication password for your Smart Attendance institutional profile (<code style="color: #38bdf8; font-family: monospace; word-break: break-all;">${safeEmail}</code>).
        </p>

        <div style="background-color: #1e293b; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 10px; padding: 20px; margin-bottom: 24px;">
            <p style="font-size: 13px; color: #cbd5e1; line-height: 1.6; margin: 0 0 16px;">
                To establish a new, confidential password, click the secure authorization button below:
            </p>
            <div style="text-align: center; margin: 8px 0;">
                <a href="${resetLink}" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%); color: #ffffff; text-decoration: none; padding: 13px 36px; border-radius: 8px; font-size: 14px; font-weight: 600; box-shadow: 0 4px 14px rgba(13, 148, 136, 0.35);">
                    Authorize Password Reset →
                </a>
            </div>
        </div>

        <div style="background: rgba(245, 158, 11, 0.08); border-left: 4px solid #f59e0b; border-radius: 6px; padding: 12px 16px; margin-bottom: 24px;">
            <p style="color: #fbbf24; font-size: 12px; font-weight: 700; margin: 0 0 4px;">
                15-Minute Expiration Window
            </p>
            <p style="color: #cbd5e1; font-size: 12px; line-height: 1.5; margin: 0;">
                This single-use reset authorization token will expire in exactly <strong>15 minutes</strong> from the time of dispatch.
            </p>
        </div>

        <div style="margin-bottom: 24px;">
            <p style="font-size: 12px; color: #64748b; margin: 0 0 6px;">
                If the button does not open, copy and paste this secure URL directly into your browser:
            </p>
            <p style="font-size: 12px; color: #14b8a6; word-break: break-all; overflow-wrap: anywhere; background: rgba(15, 23, 42, 0.6); padding: 10px 14px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.08); margin: 0; font-family: monospace;">
                ${resetLink}
            </p>
        </div>

        <div style="border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 18px; color: #94a3b8; font-size: 13px; line-height: 1.6;">
            <p style="margin: 0 0 4px;">Sincerely,</p>
            <p style="margin: 0; color: #f1f5f9; font-weight: 700;">Office of Information Security & Access Control</p>
            <p style="margin: 0; color: #64748b; font-size: 12px;">Smart Attendance System</p>
        </div>
    `;

    const footerHtml = `
        <p style="margin: 0 0 4px;">
            If you did not initiate this password reset, please ignore this notice. Your credentials remain safe and no changes have been made.
        </p>
        <p style="margin: 0;">
            © ${new Date().getFullYear()} Smart Attendance System. All rights reserved.
        </p>
    `;

    const { error: emailError } = await resend.emails.send({
        from: emailFrom,
        to: [email],
        subject: "Official Security Notice: Password Reset Authorization — Smart Attendance System",
        text: `======================================================================\nSMART ATTENDANCE SYSTEM — SECURITY & IDENTITY OPERATIONS\nPassword Reset Authorization Notice\n======================================================================\n\nDear ${name},\n\nWe have received an official request to reset the password associated with your Smart Attendance institutional account (${email}).\n\nTo establish a new confidential password, please access the single-use secure authorization link below:\n\n${resetLink}\n\nSECURITY TIMEOUT:\nThis authorization link is valid for exactly 15 minutes from the time of issuance and may only be utilized once.\n\nIf you did not initiate this request, no further action is required. Your current password remains secure and intact. If you suspect unauthorized access attempts, please immediately notify security@smartattendancesystem.in.\n\nSincerely,\nOffice of Information Security & Access Control\nSmart Attendance System\nhttps://www.smartattendancesystem.in\n\nCONFIDENTIALITY NOTICE: This transmission contains confidential institutional security information intended solely for the authorized recipient.`,
        html: wrapEmailLayout({
            title: "Password Reset Authorization",
            accentGradient: "linear-gradient(90deg, #f59e0b 0%, #0d9488 100%)",
            departmentSubtitle: "Security & Access Control Operations",
            badgeLabel: "SECURITY NOTICE",
            badgeColor: "#fbbf24",
            badgeBg: "rgba(245, 158, 11, 0.12)",
            badgeBorder: "rgba(245, 158, 11, 0.35)",
            bodyHtml,
            footerHtml
        })
    });

    if (emailError) {
        console.error("Resend delivery error:", emailError);
        const err = new Error(emailError.message || "Failed to send password reset email.");
        err.status = 500;
        throw err;
    }
};

module.exports = {
    sendProvisioningEmail,
    sendPasswordResetEmail
};
