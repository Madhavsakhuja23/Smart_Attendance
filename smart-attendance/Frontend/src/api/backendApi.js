import { BACKEND_URL } from "../config";

const DEFAULT_TIMEOUT = 15000; // 15 seconds

/**
 * In-flight request deduplication.
 * Prevents the same GET request from being fired multiple times simultaneously.
 */
const inflightRequests = new Map();

const request = async (endpoint, options = {}) => {
    // Dedup GET requests — if the same request is already in flight, reuse it
    const isGet = !options.method || options.method === "GET";
    const dedupKey = isGet ? `${endpoint}` : null;

    if (dedupKey && inflightRequests.has(dedupKey)) {
        return inflightRequests.get(dedupKey);
    }

    const promise = (async () => {
        // AbortController — fail after timeout instead of hanging
        const controller = new AbortController();

        const timeout = setTimeout(
            () => controller.abort(),
            options.timeout || DEFAULT_TIMEOUT
        );

        try {
            const response = await fetch(`${BACKEND_URL}${endpoint}`, {
                ...options,
                headers: {
                    "Content-Type": "application/json",
                    ...(options.headers || {})
                },
                signal: controller.signal
            });

            let data = null;
            try {
                data = await response.json();
            } catch {
                data = null;
            }

            if (!response.ok) {
                throw new Error(data?.message || `Request failed (${response.status})`);
            }

            return data;

        } catch (error) {
            if (error.name === "AbortError") {
                throw new Error("Request timed out. Please try again.", { cause: error });
            }

            throw error;

        } finally {
            clearTimeout(timeout);

            if (dedupKey) {
                inflightRequests.delete(dedupKey);
            }
        }
    })();

    if (dedupKey) {
        inflightRequests.set(dedupKey, promise);
    }

    return promise;
};

export const loginTeacher = async (email, password) => {
    return request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
            email,
            password
        })
    });
};

export const registerTeacher = async (...args) => {
    let name, teacherId, email, password, confirmPassword;
    if (args.length === 4) {
        [name, email, password, confirmPassword] = args;
    } else {
        [name, teacherId, email, password, confirmPassword] = args;
    }
    return request("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
            name,
            ...(teacherId ? { teacherId } : {}),
            email,
            password,
            confirmPassword
        })
    });
};

export const getTeacherProfile = async (token) => {
    const activeToken = token || sessionStorage.getItem("token");
    return request("/api/auth/profile", {
        method: "GET",
        headers: {
            Authorization: `Bearer ${activeToken}`
        }
    });
};

export const getTeacherClasses = async (token) => {
    const activeToken = token || sessionStorage.getItem("token");
    return request("/api/teacher/classes", {
        method: "GET",
        headers: {
            Authorization: `Bearer ${activeToken}`
        }
    });
};

export const disconnectGoogleSheets = async (token) => {
    const activeToken = token || sessionStorage.getItem("token");
    return request("/api/teacher/addon/disconnect", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${activeToken}`
        }
    });
};

export const changePassword = async (token, currentPassword, newPassword, confirmNewPassword) => {
    const activeToken = token || sessionStorage.getItem("token");
    return request("/api/auth/change-password", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmNewPassword
        })
    });
};

export const forgotPassword = async (email) => {
    return request("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email })
    });
};

export const resetPassword = async (token, newPassword, confirmNewPassword) => {
    return request("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
            token,
            newPassword,
            confirmNewPassword
        })
    });
};

// ==========================================
// ADMIN API
// ==========================================

export const getAllTeachers = async (token) => {
    const activeToken = token || sessionStorage.getItem("token");
    return request("/api/admin/teachers", {
        method: "GET",
        headers: {
            Authorization: `Bearer ${activeToken}`
        }
    });
};

export const createTeacherAccount = async (token, userData) => {
    const activeToken = token || sessionStorage.getItem("token");
    return request("/api/admin/teachers", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify(userData)
    });
};

export const updateTeacherRole = async (token, teacherId, role) => {
    const activeToken = token || sessionStorage.getItem("token");
    return request(`/api/admin/teachers/${encodeURIComponent(teacherId)}/role`, {
        method: "PATCH",
        headers: {
            Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify({ role })
    });
};

export const updateTeacherStatus = async (token, teacherId, status) => {
    const activeToken = token || sessionStorage.getItem("token");
    return request(`/api/admin/teachers/${encodeURIComponent(teacherId)}/status`, {
        method: "PATCH",
        headers: {
            Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify({ status })
    });
};
