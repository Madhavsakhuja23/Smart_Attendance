const dns = require("dns").promises;

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const SAFE_TEACHER_PROJECTION =
    "-passwordHash -resetTokenHash -connectionTokenHash -pairingCodeHash";

const validateEmailFormat = (email) => {
    if (!email || !EMAIL_REGEX.test(email)) {
        return {
            valid: false,
            message: "Please enter a valid email address format (e.g., user@example.com)."
        };
    }
    return { valid: true };
};

const validateEmailDomain = async (email) => {
    const formatCheck = validateEmailFormat(email);
    if (!formatCheck.valid) {
        return formatCheck;
    }

    const domain = email.split("@")[1]?.trim();
    if (!domain) {
        return { valid: false, message: "Invalid email domain." };
    }

    try {
        const mxRecords = await dns.resolveMx(domain).catch(() => []);
        if (mxRecords && mxRecords.length > 0) {
            return { valid: true };
        }

        const aRecords = await dns.resolve4(domain).catch(() => []);
        if (aRecords && aRecords.length > 0) {
            return { valid: true };
        }

        return {
            valid: false,
            message: `The email domain "${domain}" does not exist or has no mail servers configured.`
        };
    } catch {
        return {
            valid: false,
            message: `The email domain "${domain}" could not be verified.`
        };
    }
};

const validatePasswordStrength = (password) => {
    if (!password || password.length < 8) {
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

const generateUniqueAccountId = async (TeacherModel) => {
    for (let attempts = 0; attempts < 15; attempts++) {
        const randomNum = Math.floor(100000 + Math.random() * 900000);
        const candidate = `ACC-${randomNum}`;
        const exists = await TeacherModel.exists({ teacherId: candidate });
        if (!exists) {
            return candidate;
        }
    }
    return `ACC-${Date.now().toString().slice(-6)}`;
};

module.exports = {
    EMAIL_REGEX,
    SAFE_TEACHER_PROJECTION,
    validateEmailFormat,
    validateEmailDomain,
    validatePasswordStrength,
    generateUniqueAccountId
};
