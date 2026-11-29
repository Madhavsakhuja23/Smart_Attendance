const bcrypt = require("bcryptjs");
const Teacher = require("../models/Teacher");
const {
    SAFE_TEACHER_PROJECTION,
    validateEmailFormat,
    generateUniqueAccountId
} = require("../utils/validation");
const { sendProvisioningEmail } = require("../utils/emailService");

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

        if (!cleanName || !cleanEmail || !cleanPassword) {
            return res.status(400).json({
                status: "error",
                message: "Name, email, and password are required."
            });
        }

        const emailCheck = validateEmailFormat(cleanEmail);
        if (!emailCheck.valid) {
            return res.status(400).json({
                status: "error",
                message: "Please enter a valid email address format (e.g. user@university.edu)."
            });
        }

        if (cleanPassword.length < 8) {
            return res.status(400).json({
                status: "error",
                message: "Initial password must be at least 8 characters long."
            });
        }

        if (!cleanTeacherId) {
            cleanTeacherId = await generateUniqueAccountId(Teacher);
        } else {
            const existingTeacherId = await Teacher.findOne({ teacherId: cleanTeacherId })
                .select("name")
                .lean();

            if (existingTeacherId) {
                return res.status(409).json({
                    status: "error",
                    message: `Account ID "${cleanTeacherId}" is already assigned to ${existingTeacherId.name}.`
                });
            }
        }

        const existingEmail = await Teacher.findOne({ email: cleanEmail })
            .select("name")
            .lean();

        if (existingEmail) {
            return res.status(409).json({
                status: "error",
                message: `Email address "${cleanEmail}" is already registered to ${existingEmail.name}.`
            });
        }

        const normalizedRole = ["teacher", "admin"].includes(role) ? role : "teacher";
        const passwordHash = await bcrypt.hash(cleanPassword, 10);

        const teacher = await Teacher.create({
            teacherId: cleanTeacherId,
            name: cleanName,
            email: cleanEmail,
            passwordHash,
            role: normalizedRole,
            mustChangePassword: true
        });

        let emailSent = false;
        let emailDeliveryNote = "";

        try {
            const delivery = await sendProvisioningEmail({
                name: cleanName,
                email: cleanEmail,
                teacherId: cleanTeacherId,
                password: cleanPassword,
                role: normalizedRole
            });
            emailSent = delivery.sent;
            emailDeliveryNote = delivery.note;
        } catch (err) {
            console.error("Welcome email exception:", err);
            emailDeliveryNote = err.message || "Email delivery failed";
        }

        return res.status(201).json({
            status: "success",
            message: emailSent
                ? `${normalizedRole === "admin" ? "Admin" : "Teacher"} account created and credentials sent to ${teacher.email}.`
                : `${normalizedRole === "admin" ? "Admin" : "Teacher"} account created successfully. ${emailDeliveryNote}`,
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
            .select(SAFE_TEACHER_PROJECTION)
            .sort({ createdAt: -1 })
            .lean();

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
        )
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
        )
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
