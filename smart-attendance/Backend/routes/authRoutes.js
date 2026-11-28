const express = require("express");

const {
    registerTeacher,
    loginTeacher,
    getProfile,
    changePassword,
    forgotPassword,
    resetPassword
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");
const { loginLimiter, registerLimiter, passwordResetLimiter } = require("../middleware/rateLimiter");

const router = express.Router();

router.post("/register", registerLimiter, registerTeacher);

router.post("/login", loginLimiter, loginTeacher);

router.get("/profile", protect, getProfile);

router.post("/change-password", protect, changePassword);

router.post("/forgot-password", passwordResetLimiter, forgotPassword);

router.post("/reset-password", passwordResetLimiter, resetPassword);

module.exports = router;
