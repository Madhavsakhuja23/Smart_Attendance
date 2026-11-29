import { BACKEND_URL } from "../config";

const DEFAULT_API_TIMEOUT = 15000;

async function fetchAuthApi(endpoint, options = {}, fallbackError = "Request failed.") {
    const token = sessionStorage.getItem("token");
    if (!token) {
        throw new Error("Please login first.");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
        () => controller.abort(),
        options.timeout || DEFAULT_API_TIMEOUT
    );

    try {
        const response = await fetch(`${BACKEND_URL}${endpoint}`, {
            ...options,
            headers: {
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                Authorization: `Bearer ${token}`,
                ...(options.headers || {})
            },
            signal: controller.signal
        });

        let data;
        try {
            data = await response.json();
        } catch {
            throw new Error(`Server returned an invalid response (${response.status}).`);
        }

        if (!response.ok || data.status === "error") {
            throw new Error(data.message || fallbackError);
        }

        return data;
    } catch (error) {
        if (error.name === "AbortError") {
            throw new Error("Request timed out. Please try again.", { cause: error });
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

// =========================================================
// FETCH STUDENTS
// =========================================================

export async function fetchStudents(className, forceRefresh = false) {
    const { commandId, cached, result } = await createAttendanceCommand(
        "FETCH_STUDENTS",
        { className, forceRefresh }
    );

    if (cached && result) {
        return result;
    }

    return await waitForAttendanceCommand(commandId, { timeout: 30000 });
}

// =========================================================
// CREATE SESSION
// =========================================================

export function createSession(className) {
    return attendanceCommand("CREATE_SESSION", { className }, { timeout: 30000 });
}

// =========================================================
// SEND EMAILS
// =========================================================

export function sendEmails({ className, date, sessionId, students }) {
    return attendanceCommand(
        "SEND_EMAILS",
        { className, date, sessionId, students },
        { timeout: 120000 }
    );
}

// =========================================================
// MARK PRESENT
// =========================================================

export function markPresent({ className, rollNumber, date, sessionId }) {
    return attendanceCommand(
        "MARK_PRESENT",
        { className, rollNumber, date, sessionId },
        { timeout: 30000 }
    );
}

// =========================================================
// FINALIZE DAY
// =========================================================

export function finalizeDay({ className, sessionId }) {
    return attendanceCommand(
        "FINALIZE_DAY",
        { className, sessionId },
        { timeout: 30000 }
    );
}

export async function getAttendanceCommandResult(commandId) {
    return fetchAuthApi(
        `/api/teacher/attendance/command/${commandId}`,
        { method: "GET" },
        "Unable to get command result."
    );
}

// =========================================================
// ATTENDANCE STATUS
// =========================================================

export async function getAttendanceStatus(className, forceRefresh = false) {
    const { commandId, cached, result } = await createAttendanceCommand(
        "GET_ATTENDANCE_STATUS",
        { className, forceRefresh }
    );

    if (cached && result) {
        return result;
    }

    return await waitForAttendanceCommand(commandId, { timeout: 30000 });
}

// =========================================================
// EMAIL QUEUE STATUS
// =========================================================

export function getEmailQueueStatus({ sessionId }) {
    return attendanceCommand("GET_EMAIL_QUEUE_STATUS", { sessionId }, { timeout: 30000 });
}

// ==========================================
// GOOGLE SHEETS ADD-ON SETUP
// ==========================================

export async function generatePairingCode() {
    return fetchAuthApi(
        "/api/teacher/addon/generate-pairing-code",
        { method: "POST" },
        "Unable to generate pairing code."
    );
}

// ==========================================
// CHECK ADD-ON CONNECTION
// ==========================================

export async function getAddonConnectionStatus() {
    return fetchAuthApi(
        "/api/teacher/addon/status",
        { method: "GET" },
        "Unable to check Add-on connection."
    );
}

// =========================================================
// ATTENDANCE COMMAND BRIDGE
// =========================================================

export async function createAttendanceCommand(type, payload = {}) {
    return fetchAuthApi(
        "/api/teacher/attendance/command",
        {
            method: "POST",
            body: JSON.stringify({ type, payload })
        },
        "Unable to create attendance command."
    );
}

// =========================================================
// WAIT FOR ADD-ON RESULT
// =========================================================

async function waitForAttendanceCommand(commandId, options = {}) {
    const pollInterval = options.interval || 2000;
    const timeoutMs = options.timeout || 120000;
    const maxAttempts = Math.ceil(timeoutMs / pollInterval);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const data = await fetchAuthApi(
            `/api/teacher/attendance/command/${commandId}`,
            { method: "GET" },
            "Unable to check attendance command."
        );

        if (data.commandStatus === "COMPLETED") {
            return data.result;
        }

        if (data.commandStatus === "FAILED") {
            throw new Error(data.errorMessage || "Attendance command failed.");
        }

        await new Promise((resolve) => setTimeout(resolve, pollInterval));
    }

    throw new Error(
        "Attendance command timed out. Please make sure the Smart Attendance Add-on is open in your Google Sheet."
    );
}

// =========================================================
// EXECUTE ATTENDANCE THROUGH ADD-ON
// =========================================================

async function attendanceCommand(action, data = {}, options = {}) {
    const command = await createAttendanceCommand(action, data);
    return waitForAttendanceCommand(command.commandId, options);
}
