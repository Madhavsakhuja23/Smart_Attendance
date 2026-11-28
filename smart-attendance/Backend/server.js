require("dotenv").config();

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const compression = require("compression");
const helmet = require("helmet");

const connectDB = require("./config/db");
const { generalLimiter } = require("./middleware/rateLimiter");

const adminRoutes = require("./routes/adminRoutes");
const authRoutes = require("./routes/authRoutes");
const teacherRoutes = require("./routes/teacherRoutes");
const addonRoutes = require("./routes/addonRoutes");

const app = express();

connectDB();


// ==========================================
// SECURITY HEADERS
// ==========================================

app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));


// ==========================================
// CORS
// ==========================================

const FRONTEND_URL =
    process.env.FRONTEND_URL ||
    "https://www.smartattendancesystem.in";

const isProduction = process.env.NODE_ENV === "production";

const allowedOrigins = isProduction
    ? [FRONTEND_URL, "https://www.smartattendancesystem.in", "https://smartattendancesystem.in"]
    : [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:5176",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:5175",
        "http://127.0.0.1:5176",
        "http://127.0.0.1:3000",
        FRONTEND_URL
    ];

const corsOptions = {
    origin: function (origin, callback) {
        // Allow server-to-server requests (Add-on UrlFetchApp, Postman, curl)
        if (!origin) {
            return callback(null, true);
        }

        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        // In development, allow any local dev server port
        if (!isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
            return callback(null, true);
        }

        return callback(null, false);
    },

    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],

    allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Requested-With",
        "Accept"
    ],

    credentials: false,

    optionsSuccessStatus: 204
};

app.use(cors(corsOptions));


// ==========================================
// COMPRESSION
// ==========================================

app.use(compression());


// ==========================================
// RATE LIMITING
// ==========================================

app.use("/api/", generalLimiter);


// ==========================================
// SLOW REQUEST LOGGING
// ==========================================

app.use((req, res, next) => {
    const start = Date.now();

    res.on("finish", () => {
        const duration = Date.now() - start;

        if (duration > 2000) {
            console.warn(
                `Slow request: ${req.method} ${req.originalUrl} took ${duration}ms`
            );
        }
    });

    next();
});


// ==========================================
// BODY PARSING
// ==========================================

app.use(express.json({ limit: "10mb" }));


// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/", (req, res) => {
    res.json({
        status: "success",
        message: "Smart Attendance Backend is running"
    });
});


// ==========================================
// ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/addon", addonRoutes);


// ==========================================
// GENERIC ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
    console.error("Unhandled error:", err.message);

    res.status(err.status || 500).json({
        status: "error",
        message: "Something went wrong. Please try again."
    });
});


// ==========================================
// START
// ==========================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});