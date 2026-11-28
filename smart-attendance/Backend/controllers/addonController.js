const Teacher = require("../models/Teacher");
const AttendanceCommand = require("../models/AttendanceCommand");
const { getCachedData, setCachedData, delCachedData } = require("../config/redis");
// =========================
// ADD-ON CONNECTION STATUS
// =========================

const getAddonStatus = async (req, res) => {
    try {
        const teacher = req.teacher;

        return res.status(200).json({
            status: "success",
            connected: Boolean(
                teacher.googleConnected &&
                teacher.connectedSpreadsheetId
            ),

            teacher: {
                teacherId: teacher.teacherId,
                googleEmail: teacher.googleEmail,
                spreadsheetId: teacher.connectedSpreadsheetId,
                spreadsheetName: teacher.connectedSpreadsheetName
            }
        });

    } catch (error) {
        console.error("Add-on status error:", error);

        return res.status(500).json({
            status: "error",
            message: "Unable to retrieve Add-on connection status."
        });
    }
};

// =========================
// SYNC CLASSES FROM ADD-ON
// =========================

const syncAddonClasses = async (req, res) => {
    try {
        const { classes } = req.body;

        if (!Array.isArray(classes)) {
            return res.status(400).json({
                status: "error",
                message: "Classes must be an array."
            });
        }

        // Clean and normalize class names
        const cleanedClasses = [
            ...new Set(
                classes
                    .map(className =>
                        String(className || "").trim()
                    )
                    .filter(Boolean)
            )
        ];

        const teacher = req.teacher;

        teacher.connectedClasses = cleanedClasses;

        await teacher.save();

        return res.status(200).json({
            status: "success",
            message: "Classes synchronized successfully.",
            classes: cleanedClasses
        });

    } catch (error) {
        console.error(
            "Sync Add-on classes error:",
            error
        );

        return res.status(500).json({
            status: "error",
            message: "Unable to synchronize classes."
        });
    }
};

// =========================
// TEACHER ADD-ON STATUS
// =========================

const getTeacherAddonStatus = async (req, res) => {
    try {

        const teacher = await Teacher.findOne({
            teacherId: req.teacher.teacherId,
            status: "active"
        });

        if (!teacher) {
            return res.status(404).json({
                status: "error",
                message: "Teacher not found."
            });
        }

        return res.status(200).json({
            status: "success",

            connected: Boolean(
                teacher.googleConnected &&
                teacher.connectedSpreadsheetId
            ),

            teacher: {
                teacherId: teacher.teacherId,
                googleEmail: teacher.googleEmail || null,
                spreadsheetId:
                    teacher.connectedSpreadsheetId || null,
                spreadsheetName:
                    teacher.connectedSpreadsheetName || null
            },

            classes: Array.isArray(teacher.connectedClasses)
                ? teacher.connectedClasses
                : []
        });

    } catch (error) {

        console.error(
            "Teacher Add-on status error:",
            error
        );

        return res.status(500).json({
            status: "error",
            message: "Unable to check Add-on connection."
        });
    }
};

// =========================
// GET NEXT ADD-ON COMMAND
// =========================

const getNextAddonCommand = async (req, res) => {
    try {

        const teacher = req.teacher;

        // Recover stuck PROCESSING commands (Add-on crash / sidebar close)
        await AttendanceCommand.updateMany(
            {
                teacherId: teacher.teacherId,
                spreadsheetId: teacher.connectedSpreadsheetId,
                status: "PROCESSING",
                updatedAt: { $lt: new Date(Date.now() - 5 * 60 * 1000) }
            },
            {
                $set: {
                    status: "FAILED",
                    errorMessage: "Command timed out during processing.",
                    processedAt: new Date()
                }
            }
        );

        const command =
            await AttendanceCommand.findOneAndUpdate(
                {
                    teacherId: teacher.teacherId,

                    spreadsheetId:
                        teacher.connectedSpreadsheetId,

                    status: "PENDING",

                    $or: [
                        { expiresAt: null },
                        { expiresAt: { $gt: new Date() } }
                    ]
                },
                {
                    $set: {
                        status: "PROCESSING"
                    }
                },
                {
                    sort: {
                        createdAt: 1
                    },
                    returnDocument: "after"
                }
            );

        if (!command) {
            return res.status(200).json({
                status: "success",
                command: null
            });
        }

        return res.status(200).json({
            status: "success",

            command: {
                id: command._id,

                type: command.type,

                payload: command.payload
            }
        });

    } catch (error) {

        console.error(
            "Get Add-on command error:",
            error
        );

        return res.status(500).json({
            status: "error",
            message: "Unable to retrieve Add-on command."
        });
    }
};

// =========================
// SUBMIT ADD-ON COMMAND RESULT
// =========================

const submitAddonCommandResult = async (req, res) => {
    try {

        const teacher = req.teacher;

        const { commandId, status, result, errorMessage } =
            req.body;

        if (!commandId) {
            return res.status(400).json({
                status: "error",
                message: "Command ID is required."
            });
        }

        if (!["COMPLETED", "FAILED"].includes(status)) {
            return res.status(400).json({
                status: "error",
                message: "Invalid command result status."
            });
        }

        const command =
            await AttendanceCommand.findOne({
                _id: commandId,

                teacherId: teacher.teacherId,

                spreadsheetId:
                    teacher.connectedSpreadsheetId
            });

        if (!command) {
            return res.status(404).json({
                status: "error",
                message: "Command not found."
            });
        }

        if (command.status !== "PROCESSING") {
            return res.status(400).json({
                status: "error",
                message:
                    "Command is not currently being processed."
            });
        }

        command.status = status;

        command.result =
            status === "COMPLETED"
                ? result || null
                : null;

        command.errorMessage =
            status === "FAILED"
                ? String(
                    errorMessage ||
                    "Add-on command failed."
                )
                : null;

        command.processedAt = new Date();

        await command.save();

        // Cache student roster in Redis for instant future loads
        if (
            command.type === "FETCH_STUDENTS" &&
            status === "COMPLETED" &&
            result &&
            Array.isArray(result.students)
        ) {
            const className = String(command.payload?.className || "").trim();
            if (className) {
                const cacheKey = `cache:students:${teacher.teacherId}:${className}`;
                console.log(`[Redis SET] Caching ${result.students.length} students for "${className}"`);
                setCachedData(cacheKey, result).catch(err => {
                    console.warn("[Redis] Failed to cache students:", err.message);
                });
            }
        }

        // Cache attendance status in Redis (TTL: 10 mins or 24h if finalized)
        if (
            command.type === "GET_ATTENDANCE_STATUS" &&
            status === "COMPLETED" &&
            result
        ) {
            const className = String(command.payload?.className || "").trim();
            if (className) {
                const statusCacheKey = `cache:status:${teacher.teacherId}:${className}`;
                const statusTtl = result.finalized ? 86400 : 600;
                console.log(`[Redis SET] Caching attendance status for "${className}" (finalized: ${Boolean(result.finalized)})`);
                setCachedData(statusCacheKey, result, statusTtl).catch(err => {
                    console.warn("[Redis] Failed to cache status:", err.message);
                });
            }
        }

        // Invalidate status cache on attendance changes (marks, finalization, session)
        if (
            ["MARK_PRESENT", "FINALIZE_DAY", "CREATE_SESSION"].includes(command.type) &&
            status === "COMPLETED"
        ) {
            const className = String(command.payload?.className || "").trim();
            if (className) {
                const statusCacheKey = `cache:status:${teacher.teacherId}:${className}`;
                console.log(`[Redis DEL] Invalidating status cache for "${className}" due to ${command.type}`);
                delCachedData(statusCacheKey).catch(() => {});
            }
        }

        return res.status(200).json({
            status: "success",
            message: "Command result stored."
        });

    } catch (error) {

        console.error(
            "Submit Add-on command result error:",
            error
        );

        return res.status(500).json({
            status: "error",
            message:
                "Unable to store command result."
            });
    }
};

// ==========================================
// CREATE ATTENDANCE COMMAND
// ==========================================

const createAttendanceCommand = async (req, res) => {
    try {
        const authTeacher = req.teacher;

        if (!authTeacher || !authTeacher.teacherId) {
            return res.status(401).json({
                status: "error",
                message: "Teacher authentication required."
            });
        }

        // Get the complete teacher document from MongoDB
        const teacher = await Teacher.findOne({
            teacherId: authTeacher.teacherId,
            status: "active"
        });

        if (!teacher) {
            return res.status(404).json({
                status: "error",
                message: "Teacher not found."
            });
        }

        const {
            type,
            payload = {}
        } = req.body;

        const allowedTypes = [
            "FETCH_STUDENTS",
            "CREATE_SESSION",
            "MARK_PRESENT",
            "FINALIZE_DAY",
            "GET_ATTENDANCE_STATUS",
            "SEND_EMAILS",
            "GET_EMAIL_QUEUE_STATUS",
            "SYNC_CLASSES"
        ];

        if (!allowedTypes.includes(type)) {
            return res.status(400).json({
                status: "error",
                message: "Invalid attendance command type."
            });
        }

        if (
            !teacher.connectedSpreadsheetId
        ) {
            return res.status(400).json({
                status: "error",
                message: "No Google Sheet is connected."
            });
        }

        const className = String(payload.className || "").trim();
        const forceRefresh = Boolean(payload.forceRefresh);
        const cacheKey = `cache:students:${teacher.teacherId}:${className}`;
        const statusCacheKey = `cache:status:${teacher.teacherId}:${className}`;

        // Redis cache check for FETCH_STUDENTS
        if (type === "FETCH_STUDENTS" && className) {
            if (forceRefresh) {
                console.log(`[Redis DEL] Force refresh requested for "${className}". Invalidating student cache.`);
                await delCachedData(cacheKey);
            } else {
                const cachedRoster = await getCachedData(cacheKey);
                if (
                    cachedRoster &&
                    Array.isArray(cachedRoster.students) &&
                    cachedRoster.students.length > 0
                ) {
                    console.log(`[Redis HIT] ⚡ Returning ${cachedRoster.students.length} cached students for "${className}"`);
                    const command = await AttendanceCommand.create({
                        teacherId: teacher.teacherId,
                        spreadsheetId: teacher.connectedSpreadsheetId,
                        type,
                        payload,
                        status: "COMPLETED",
                        result: {
                            ...cachedRoster,
                            cached: true
                        },
                        processedAt: new Date(),
                        expiresAt: new Date(Date.now() + 2 * 60 * 1000)
                    });

                    return res.status(201).json({
                        status: "success",
                        commandId: command._id.toString(),
                        cached: true,
                        result: {
                            ...cachedRoster,
                            cached: true
                        }
                    });
                }
                console.log(`[Redis MISS] ⏳ No cache for "${className}". Forwarding FETCH_STUDENTS to Google Sheets.`);
            }
        }

        // Redis cache check for GET_ATTENDANCE_STATUS
        if (type === "GET_ATTENDANCE_STATUS" && className) {
            if (forceRefresh) {
                console.log(`[Redis DEL] Force refresh requested for "${className}". Invalidating status cache.`);
                await delCachedData(statusCacheKey);
            } else {
                const cachedStatus = await getCachedData(statusCacheKey);
                if (cachedStatus && typeof cachedStatus === "object") {
                    console.log(`[Redis HIT] ⚡ Returning cached attendance status for "${className}"`);
                    const command = await AttendanceCommand.create({
                        teacherId: teacher.teacherId,
                        spreadsheetId: teacher.connectedSpreadsheetId,
                        type,
                        payload,
                        status: "COMPLETED",
                        result: {
                            ...cachedStatus,
                            cached: true
                        },
                        processedAt: new Date(),
                        expiresAt: new Date(Date.now() + 2 * 60 * 1000)
                    });

                    return res.status(201).json({
                        status: "success",
                        commandId: command._id.toString(),
                        cached: true,
                        result: {
                            ...cachedStatus,
                            cached: true
                        }
                    });
                }
                console.log(`[Redis MISS] ⏳ No status cache for "${className}". Forwarding GET_ATTENDANCE_STATUS to Google Sheets.`);
            }
        }

        const command = await AttendanceCommand.create({
            teacherId: teacher.teacherId,
            spreadsheetId: teacher.connectedSpreadsheetId,
            type,
            payload,
            status: "PENDING",

            // Command valid for 2 minutes
            expiresAt: new Date(
                Date.now() + 2 * 60 * 1000
            )
        });

        return res.status(201).json({
            status: "success",
            commandId: command._id.toString()
        });

    } catch (error) {
        console.error(
            "Create attendance command error:",
            error
        );

        return res.status(500).json({
            status: "error",
            message: "Unable to create attendance command."
        });
    }
};


// ==========================================
// GET ATTENDANCE COMMAND RESULT
// ==========================================

const getAttendanceCommandResult = async (
    req,
    res
) => {
    try {
        const teacher = req.teacher;

        const command =
            await AttendanceCommand.findOne({
                _id: req.params.commandId,
                teacherId: teacher.teacherId
            });

        if (!command) {
            return res.status(404).json({
                status: "error",
                message: "Attendance command not found."
            });
        }

        // Cache to Redis on poll completion (bridges local and deployed Add-on submissions)
        if (command.status === "COMPLETED" && command.result) {
            const className = String(command.payload?.className || "").trim();
            if (className) {
                if (command.type === "FETCH_STUDENTS" && Array.isArray(command.result.students)) {
                    const cacheKey = `cache:students:${teacher.teacherId}:${className}`;
                    setCachedData(cacheKey, command.result).catch(() => {});
                } else if (command.type === "GET_ATTENDANCE_STATUS") {
                    const statusCacheKey = `cache:status:${teacher.teacherId}:${className}`;
                    const statusTtl = command.result.finalized ? 86400 : 600;
                    setCachedData(statusCacheKey, command.result, statusTtl).catch(() => {});
                }
            }
        }

        return res.status(200).json({
            status: "success",
            commandId: command._id.toString(),
            commandStatus: command.status,
            result: command.result,
            errorMessage: command.errorMessage
        });

    } catch (error) {
        console.error(
            "Get attendance command result error:",
            error
        );

        return res.status(500).json({
            status: "error",
            message: "Unable to retrieve command result."
        });
    }
};

// Disconnect initiated from Add-on (uses req.teacher set by addonAuthMiddleware)
const disconnectAddon = async (req, res) => {
  try {
    const teacher = req.teacher;

    if (!teacher) {
      return res.status(401).json({
        status: "error",
        message: "Teacher authentication failed"
      });
    }

    teacher.googleConnected = false;
    teacher.connectedSpreadsheetId = null;
    teacher.connectedSpreadsheetName = null;
    teacher.connectionTokenHash = null;
    teacher.connectionTokenCreatedAt = null;
    teacher.connectedClasses = [];
    teacher.setupCompleted = false;

    await teacher.save();

    return res.json({
      status: "success",
      message: "Smart Attendance disconnected successfully."
    });
  } catch (error) {
    console.error("disconnectAddon error:", error);

    return res.status(500).json({
      status: "error",
      message: "Failed to disconnect Smart Attendance."
    });
  }
};

// Disconnect initiated from Website (uses req.teacher set by protect JWT middleware)
const disconnectFromWebsite = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ teacherId: req.teacher.teacherId });

    if (!teacher) {
      return res.status(404).json({
        status: "error",
        message: "Teacher not found"
      });
    }

    teacher.googleConnected = false;
    teacher.connectedSpreadsheetId = null;
    teacher.connectedSpreadsheetName = null;
    teacher.connectionTokenHash = null;
    teacher.connectionTokenCreatedAt = null;
    teacher.connectedClasses = [];
    teacher.setupCompleted = false;

    await teacher.save();

    return res.json({
      status: "success",
      message: "Disconnected Google Sheets successfully."
    });
  } catch (error) {
    console.error("disconnectFromWebsite error:", error);

    return res.status(500).json({
      status: "error",
      message: "Failed to disconnect Google Sheets."
    });
  }
};

module.exports = {
    getAddonStatus,
    syncAddonClasses,
    getTeacherAddonStatus,

    getNextAddonCommand,
    submitAddonCommandResult,

    createAttendanceCommand,
    getAttendanceCommandResult,

    disconnectAddon,
    disconnectFromWebsite
};
