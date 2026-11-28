const express = require("express");

const {
    createTeacher,
    getAllTeachers,
    updateTeacherRole,
    updateTeacherStatus
} = require("../controllers/adminController");

const protect = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/adminMiddleware");

const router = express.Router();

// All routes require authentication and admin role
router.use(protect);
router.use(requireAdmin);

router.post("/teachers", createTeacher);
router.get("/teachers", getAllTeachers);

router.patch("/teachers/:teacherId/role", updateTeacherRole);
router.put("/teachers/:teacherId/role", updateTeacherRole);

router.patch("/teachers/:teacherId/status", updateTeacherStatus);
router.put("/teachers/:teacherId/status", updateTeacherStatus);

module.exports = router;
