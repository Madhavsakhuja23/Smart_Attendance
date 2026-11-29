const mongoose = require("mongoose");

const attendanceCommandSchema = new mongoose.Schema(
    {
        teacherId: {
            type: String,
            required: true,
            index: true,
            trim: true
        },

        spreadsheetId: {
            type: String,
            required: true,
            index: true,
            trim: true
        },

        type: {
            type: String,
            required: true,
            enum: [
                "FETCH_STUDENTS",
                "CREATE_SESSION",
                "MARK_PRESENT",
                "FINALIZE_DAY",
                "GET_ATTENDANCE_STATUS",
                "SEND_EMAILS",
                "GET_EMAIL_QUEUE_STATUS",
                "SYNC_CLASSES"
            ]
        },

        payload: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },

        status: {
            type: String,
            enum: [
                "PENDING",
                "PROCESSING",
                "COMPLETED",
                "FAILED"
            ],
            default: "PENDING",
            index: true
        },

        result: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        errorMessage: {
            type: String,
            default: null
        },

        processedAt: {
            type: Date,
            default: null
        },

        expiresAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Compound indexes for fast Add-on polling and stuck-command recovery
attendanceCommandSchema.index({ teacherId: 1, status: 1, createdAt: 1 });
attendanceCommandSchema.index({ teacherId: 1, spreadsheetId: 1, status: 1, createdAt: 1 });
attendanceCommandSchema.index({ teacherId: 1, spreadsheetId: 1, status: 1, updatedAt: 1 });
// TTL index: auto-delete expired commands after 24 hours
attendanceCommandSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model(
    "AttendanceCommand",
    attendanceCommandSchema
);