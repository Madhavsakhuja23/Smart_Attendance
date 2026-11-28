const bcrypt = require("bcryptjs");
const Teacher = require("../models/Teacher");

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

        // Check required fields
        if (
            !teacherId ||
            !name ||
            !email ||
            !password
        ) {
            return res.status(400).json({
                status: "error",
                message: "All fields are required."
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
                message: "Email already exists."
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create teacher / admin
        const teacher = await Teacher.create({
            teacherId,
            name,
            email,
            passwordHash,
            role: ["teacher", "admin"].includes(role) ? role : "teacher"
        });

        return res.status(201).json({
            status: "success",
            message: `${role === "admin" ? "Admin" : "Teacher"} account created successfully.`,
            teacher: {
                teacherId: teacher.teacherId,
                name: teacher.name,
                email: teacher.email,
                role: teacher.role,
                status: teacher.status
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
