import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Routes, Route, Link, useNavigate, useLocation, Navigate } from "react-router-dom";
import Login from "./components/Login";
import Register from "./components/Register";
import Footer from "./components/Footer";
import ConfirmModal from "./components/ConfirmModal";
import BrandLogo from "./components/BrandLogo";
import { useToast } from "./context/useToast";
import { useTheme } from "./context/useTheme";
import {
  AlertTriangleIcon,
  BuildingIcon,
  CameraIcon,
  CheckCircleIcon,
  CheckIcon,
  ClipboardListIcon,
  ClockIcon,
  LockIcon,
  MenuIcon,
  MoonIcon,
  RefreshIcon,
  SearchIcon,
  SendIcon,
  ShieldIcon,
  SunIcon,
  UserIcon,
  UsersIcon,
  XIcon
} from "./components/Icons";

import { getTeacherClasses, getTeacherProfile } from "./api/backendApi";
import {
  fetchStudents,
  createSession,
  markPresent,
  finalizeDay,
  getAttendanceStatus
} from "./services/api";
import "./App.css";

// Route & heavy feature code-splitting
const SetupPage = lazy(() => import("./components/SetupPage"));
const Settings = lazy(() => import("./components/Settings"));
const QRGenerator = lazy(() => import("./components/QRGenerator"));
const QRScanner = lazy(() => import("./components/QRScanner"));
const ForgotPassword = lazy(() => import("./components/ForgotPassword"));
const ResetPassword = lazy(() => import("./components/ResetPassword"));
const ForceChangePasswordModal = lazy(() => import("./components/ForceChangePasswordModal"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Cookies = lazy(() => import("./pages/Cookies"));
const SecurityPage = lazy(() => import("./pages/SecurityPage"));
const Support = lazy(() => import("./pages/Support"));
const FAQ = lazy(() => import("./pages/FAQ"));
const About = lazy(() => import("./pages/About"));
const GoogleSheets = lazy(() => import("./pages/GoogleSheets"));
const NotFound = lazy(() => import("./pages/NotFound"));

function RouteFallback() {
  return (
    <div className="route-fallback">
      <div className="spinner" />
      <span>Loading view...</span>
    </div>
  );
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();

  const [teacher, setTeacher] = useState(null);
  const [classes, setClasses] = useState([]);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [classError, setClassError] = useState("");

  const [className, setClassName] = useState("");
  const [students, setStudents] = useState([]);
  const [session, setSession] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [scanHistory, setScanHistory] = useState([]);
  const [finalized, setFinalized] = useState(false);
  const [attendanceSummary, setAttendanceSummary] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [setupJustCompleted, setSetupJustCompleted] = useState(false);
  const [menuPathOpen, setMenuPathOpen] = useState(null);

  const mobileMenuOpen = menuPathOpen === location.pathname;
  const setMobileMenuOpen = useCallback(
    (next) => {
      setMenuPathOpen((prev) => {
        const current = prev === location.pathname;
        const resolved = typeof next === "function" ? next(current) : next;
        return resolved ? location.pathname : null;
      });
    },
    [location.pathname]
  );

  const setBanner = useCallback((text, type = "info") => {
    setMessage(text);
    setMessageType(type);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenuPathOpen(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    (async () => {
      const token = sessionStorage.getItem("token");
      if (!token) {
        setCheckingAuth(false);
        return;
      }

      try {
        setLoadingClasses(true);
        setClassError("");
        const profile = await getTeacherProfile(token);
        setTeacher(profile.teacher);
        if (profile.teacher?.googleConnected) {
          try {
            const classesRes = await getTeacherClasses(token);
            setClasses(classesRes.classes || []);
          } catch {
            setClasses([]);
          }
        } else {
          setClasses([]);
        }
      } catch {
        sessionStorage.removeItem("token");
        setTeacher(null);
        setClasses([]);
      } finally {
        setLoadingClasses(false);
        setCheckingAuth(false);
      }
    })();
  }, []);

  const presentCount = useMemo(() => students.filter((s) => s.status === "PRESENT").length, [students]);
  const pendingCount = useMemo(
    () => students.filter((s) => !s.status || s.status === "PENDING").length,
    [students]
  );
  const absentCount = useMemo(() => students.filter((s) => s.status === "ABSENT").length, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return students.filter((s) => {
      const matchSearch =
        String(s.roll).toLowerCase().includes(q) ||
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.email && s.email.toLowerCase().includes(q));

      if (!matchSearch) return false;
      if (statusFilter === "ALL") return true;
      if (statusFilter === "PRESENT") return s.status === "PRESENT";
      if (statusFilter === "PENDING") return !s.status || s.status === "PENDING";
      if (statusFilter === "ABSENT") return s.status === "ABSENT";
      return true;
    });
  }, [students, searchQuery, statusFilter]);

  const handleLogin = async (teacherData) => {
    setTeacher(teacherData);
    const token = sessionStorage.getItem("token");
    if (!token) {
      setClassError("Login token not found.");
      return;
    }
    try {
      setLoadingClasses(true);
      setClassError("");
      if (teacherData?.googleConnected) {
        try {
          const res = await getTeacherClasses(token);
          setClasses(res.classes || []);
        } catch (e) {
          setClassError(e.message);
        }
      } else {
        setClasses([]);
      }
      showToast(`Welcome back, ${teacherData.name?.split(" ")[0]}`, "success");
      if (teacherData?.role === "admin") {
        navigate("/admin");
      } else {
        navigate("/dashboard");
      }
    } finally {
      setLoadingClasses(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    setTeacher(null);
    setClasses([]);
    setClassName("");
    setStudents([]);
    setSession(null);
    setScannerOpen(false);
    setScanHistory([]);
    setFinalized(false);
    setAttendanceSummary(null);
    setMessage("");
    setClassError("");
    showToast("Signed out successfully", "info");
    navigate("/login");
  };

  const handleSetupComplete = useCallback((setupData) => {
    const updatedTeacher = setupData?.teacher;

    setTeacher((prev) => ({
      ...(prev || {}),
      ...(updatedTeacher || {}),
      setupCompleted: true,
      googleConnected: true
    }));

    if (Array.isArray(updatedTeacher?.classes)) {
      setClasses(updatedTeacher.classes);
    }

    setSetupJustCompleted(true);
  }, []);

  const handleClassChange = (e) => {
    setClassName(e.target.value);
    setStudents([]);
    setSession(null);
    setScannerOpen(false);
    setScanHistory([]);
    setFinalized(false);
    setAttendanceSummary(null);
    setMessage("");
  };

  async function handleGetStudents(forceRefresh = false) {
    if (!className) {
      setBanner("Please select a class first.", "error");
      return;
    }
    try {
      setLoading(true);
      setMessage("");

      const [studentsRes, statusRes] = await Promise.all([
        fetchStudents(className, forceRefresh),
        getAttendanceStatus(className, forceRefresh)
      ]);

      const attMap = new Map(
        (statusRes.students || []).map((s) => [String(s.roll).trim(), s.status || "PENDING"])
      );
      const formatted = (studentsRes.students || []).map((s) => ({
        ...s,
        status: attMap.get(String(s.roll).trim()) || "PENDING"
      }));

      setStudents(formatted);
      setAttendanceSummary(statusRes);
      setFinalized(Boolean(statusRes.finalized));
      setSession(null);
      setScannerOpen(false);
      setScanHistory([]);

      const msg = statusRes.finalized
        ? `Today's attendance is finalized. Present: ${statusRes.present}, Absent: ${statusRes.absent}.`
        : `${formatted.length} students loaded. Present: ${statusRes.present}, Absent: ${statusRes.absent}, Pending: ${statusRes.pending}.`;
      setBanner(msg, "success");
      showToast(`${formatted.length} students loaded for ${className}`, "success");
    } catch (e) {
      setBanner(e.message, "error");
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateSession() {
    if (!students.length) {
      setBanner("Load students first.", "error");
      return;
    }
    if (finalized) {
      setBanner("Attendance already finalized.", "info");
      return;
    }
    try {
      setLoading(true);
      setMessage("");
      const res = await createSession(className);
      setSession(res.session);
      setBanner("Session created — you can now generate QR codes or scan badges.", "success");
      showToast("Attendance session created successfully", "success");
    } catch (e) {
      setBanner(e.message, "error");
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  const handleScan = useCallback(
    async (qrData) => {
      if (!session || finalized) throw new Error("Session not active.");
      try {
        setBanner("Verifying scan...", "info");
        const res = await markPresent({
          className,
          rollNumber: qrData.rollNumber,
          date: qrData.date,
          sessionId: qrData.sessionId
        });

        setStudents((prev) =>
          prev.map((s) =>
            String(s.roll) === String(res.student.roll) ? { ...s, status: "PRESENT" } : s
          )
        );
        setAttendanceSummary((prev) =>
          prev
            ? {
                ...prev,
                present: Math.min(prev.total, (prev.present || 0) + 1),
                pending: Math.max(0, (prev.pending || 0) - 1)
              }
            : prev
        );
        setScanHistory((prev) => [
          { roll: res.student.roll, name: res.student.name, time: new Date().toLocaleTimeString() },
          ...prev
        ]);
        setBanner(`Marked present — Roll ${res.student.roll}`, "success");
        showToast(
          `Present: Roll ${res.student.roll}${res.student.name ? ` (${res.student.name})` : ""}`,
          "success"
        );
        return res;
      } catch (e) {
        setBanner(e.message, "error");
        showToast(e.message, "error");
        throw e;
      }
    },
    [className, session, finalized, showToast, setBanner]
  );

  async function handleConfirmFinalize() {
    if (!session) {
      setBanner("Create a session first.", "error");
      return;
    }
    try {
      setLoading(true);
      setMessage("");
      const res = await finalizeDay({ className, sessionId: session.sessionId });
      setFinalized(true);
      setScannerOpen(false);
      setStudents((prev) =>
        prev.map((s) => ({ ...s, status: s.status === "PRESENT" ? "PRESENT" : "ABSENT" }))
      );
      setAttendanceSummary((prev) =>
        prev ? { ...prev, present: res.present, absent: res.absent, pending: 0, finalized: true } : prev
      );
      const finMsg = `Finalized. Present: ${res.present}, Absent: ${res.absent}`;
      setBanner(finMsg, "success");
      showToast(finMsg, "success");
      setShowFinalizeModal(false);
    } catch (e) {
      setBanner(e.message, "error");
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  if (checkingAuth) {
    return (
      <div className="auth-loading">
        <BrandLogo className="auth-logo-badge" />
        <div className="auth-loading-spinner" />
        <h2>Smart Attendance</h2>
        <p>Checking your session credentials...</p>
      </div>
    );
  }

  const totalMetric = attendanceSummary?.total ?? students.length;
  const verifiedPercent = totalMetric
    ? Math.round(((attendanceSummary?.present ?? presentCount) / totalMetric) * 100) || 0
    : 0;

  const renderDashboard = () => {
    if (!teacher) {
      return <Login onLogin={handleLogin} onSwitchToRegister={() => navigate("/register")} />;
    }

    if (teacher.setupCompleted === false || setupJustCompleted) {
      return (
        <SetupPage
          teacher={teacher}
          onLogout={handleLogout}
          onSetupComplete={handleSetupComplete}
          onGoToDashboard={() => {
            setSetupJustCompleted(false);
            navigate("/dashboard");
          }}
        />
      );
    }

    return (
      <main className="dashboard-main">
        {/* Welcome */}
        <section className="welcome-section">
          <div>
            <p className="welcome-label">Faculty Workspace</p>
            <h2>Welcome back, {teacher.name?.split(" ")[0]}</h2>
            <p>Manage classroom attendance, QR verification, and roster syncing.</p>
          </div>
          <div className="today-card">
            <span>TODAY</span>
            <strong>
              {new Date().toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric"
              })}
            </strong>
          </div>
        </section>

        {/* Teacher Profile */}
        <section className="teacher-info-card">
          <div className="section-title">
            <div className="section-icon">
              <UserIcon size={18} />
            </div>
            <div>
              <h3>Active Session Profile</h3>
              <p>Your institutional faculty credentials</p>
            </div>
          </div>
          <div className="teacher-details">
            <div>
              <span>NAME</span>
              <strong>{teacher.name}</strong>
            </div>
            <div>
              <span>ACCOUNT ID</span>
              <strong className="monospace-tag">{teacher.teacherId}</strong>
            </div>
            <div>
              <span>EMAIL</span>
              <strong>{teacher.email}</strong>
            </div>
            <div>
              <span>LOGGED IN</span>
              <strong>
                {teacher.lastLoginAt
                  ? new Date(teacher.lastLoginAt).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit"
                    })
                  : "Just now"}
              </strong>
            </div>
          </div>
        </section>

        {/* Class Selection */}
        <section className="card">
          <div className="card-heading">
            <div className="section-icon">
              <BuildingIcon size={18} />
            </div>
            <div>
              <h2>Select Classroom</h2>
              <p>Choose your target class to load active students</p>
            </div>
          </div>

          {loadingClasses && (
            <div className="loading-box">
              <div className="spinner" /> Loading classes...
            </div>
          )}
          {classError && (
            <div className="alert error" role="alert">
              <AlertTriangleIcon size={16} />
              <span>{classError}</span>
            </div>
          )}
          {!loadingClasses && !classError && (
            <div className="class-controls">
              <div className="select-wrapper">
                <label htmlFor="assigned-class-select">ASSIGNED CLASS</label>
                <select
                  id="assigned-class-select"
                  value={className}
                  onChange={handleClassChange}
                  disabled={loading}
                >
                  <option value="">Select a class</option>
                  {classes.map((c) => (
                    <option value={c} key={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="class-action-buttons">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleGetStudents(false)}
                  disabled={loading || !className}
                >
                  {loading ? "Loading..." : "Load Students"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleGetStudents(true)}
                  disabled={loading || !className}
                  title="Force refresh roster directly from Google Sheets"
                >
                  <RefreshIcon size={15} />
                  <span>Sync Sheets</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Stats & Progress */}
        {students.length > 0 && (
          <section className="card stats-section">
            <div className="stats">
              <div className="stat-card">
                <div className="stat-icon total-icon">
                  <UsersIcon size={20} />
                </div>
                <div>
                  <span>TOTAL</span>
                  <strong>{attendanceSummary?.total ?? students.length}</strong>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon present-icon">
                  <CheckCircleIcon size={20} />
                </div>
                <div>
                  <span>PRESENT</span>
                  <strong>{attendanceSummary?.present ?? presentCount}</strong>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon pending-icon">
                  <ClockIcon size={20} />
                </div>
                <div>
                  <span>PENDING</span>
                  <strong>{attendanceSummary?.pending ?? pendingCount}</strong>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon absent-icon">
                  <AlertTriangleIcon size={20} />
                </div>
                <div>
                  <span>ABSENT</span>
                  <strong>{attendanceSummary?.absent ?? absentCount}</strong>
                </div>
              </div>
            </div>

            <div className="attendance-progress-box">
              <div className="progress-label-row">
                <span>Attendance Progress</span>
                <strong>{verifiedPercent}% Verified</strong>
              </div>
              <div className="attendance-progress-track">
                <div
                  className="attendance-progress-fill"
                  style={{ width: `${verifiedPercent}%` }}
                />
              </div>
            </div>
          </section>
        )}

        {/* Session Card */}
        {students.length > 0 && !finalized && (
          <section className="card">
            <div className="card-heading">
              <div className="section-icon">
                <ClipboardListIcon size={18} />
              </div>
              <div>
                <h2>Attendance Session</h2>
                <p>Create & manage active session for {className}</p>
              </div>
            </div>
            {!session ? (
              <div className="session-start-box">
                <div className="session-icon">
                  <ClipboardListIcon size={20} />
                </div>
                <div className="session-content">
                  <h3>Ready to take attendance?</h3>
                  <p>Create a session, then dispatch personalized QR codes or open the scanner.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCreateSession}
                  disabled={loading}
                >
                  {loading ? "Creating..." : "Create Session"}
                </button>
              </div>
            ) : (
              <div className="session-active-box">
                <div className="success-icon">
                  <CheckIcon size={18} />
                </div>
                <div>
                  <span className="session-status">SESSION ACTIVE</span>
                  <h3>Session active for {className}</h3>
                  <p>Dispatch QR badges to student emails or launch the camera scanner below.</p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* QR Dispatcher */}
        {session && !finalized && (
          <section className="card qr-card">
            <div className="card-heading">
              <div className="section-icon">
                <SendIcon size={18} />
              </div>
              <div>
                <h2>Dispatch QR Codes</h2>
                <p>Send personalized QR badges directly to student emails</p>
              </div>
            </div>
            <Suspense fallback={<div className="loading-box"><div className="spinner" /> Loading QR generator...</div>}>
              <QRGenerator
                students={students}
                className={className}
                date={session.date}
                sessionId={session.sessionId}
                onComplete={() => {
                  setBanner("QR codes dispatched successfully.", "success");
                  showToast("All QR codes dispatched to student emails", "success");
                }}
              />
            </Suspense>
          </section>
        )}

        {/* Camera Scanner */}
        {session && !finalized && (
          <section className="card">
            <div className="card-heading">
              <div className="section-icon">
                <CameraIcon size={18} />
              </div>
              <div>
                <h2>Camera QR Scanner</h2>
                <p>Scan student attendance badges in real-time</p>
              </div>
            </div>
            {!scannerOpen ? (
              <button
                type="button"
                className="scanner-button"
                onClick={() => setScannerOpen(true)}
              >
                <CameraIcon size={18} />
                <span>Launch Camera Scanner</span>
              </button>
            ) : (
              <div className="scanner-area">
                <div className="scanner-header">
                  <div>
                    <span className="live-dot" />
                    <strong>Camera Active</strong>
                  </div>
                  <button
                    type="button"
                    className="close-button"
                    onClick={() => setScannerOpen(false)}
                  >
                    Close Scanner
                  </button>
                </div>
                <Suspense fallback={<div className="loading-box"><div className="spinner" /> Initializing camera scanner...</div>}>
                  <QRScanner onScan={handleScan} />
                </Suspense>
              </div>
            )}
          </section>
        )}

        {/* Contextual Alert Banner */}
        {message && (
          <div className={`alert ${messageType}`} style={{ marginBottom: "20px" }} role="status">
            {messageType === "error" ? <AlertTriangleIcon size={16} /> : <CheckIcon size={16} />}
            <span>{message}</span>
          </div>
        )}

        {/* Finalized banner */}
        {students.length > 0 && finalized && (
          <div className="alert success" style={{ marginBottom: "20px" }} role="status">
            <LockIcon size={16} />
            <span>Attendance is finalized. Records are saved in your Google Sheet.</span>
          </div>
        )}

        {/* Student Table */}
        {students.length > 0 && (
          <section className="card">
            <div className="table-header-row">
              <div className="card-heading">
                <div className="section-icon">
                  <UsersIcon size={18} />
                </div>
                <div>
                  <h2>Class Roster</h2>
                  <p>
                    {students.length} students loaded for {className}
                  </p>
                </div>
              </div>
              <div className="table-controls">
                <div className="roster-search-box">
                  <SearchIcon size={15} className="roster-search-icon" />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search name, roll, or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Filter student roster"
                  />
                </div>
                <div className="filter-tabs" role="tablist" aria-label="Filter by status">
                  {["ALL", "PRESENT", "PENDING", "ABSENT"].map((tab) => (
                    <button
                      type="button"
                      key={tab}
                      role="tab"
                      aria-selected={statusFilter === tab}
                      className={statusFilter === tab ? "filter-tab active" : "filter-tab"}
                      onClick={() => setStatusFilter(tab)}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Desktop Table (>= 641px) */}
            <div className="table-container roster-desktop-view">
              <table>
                <thead>
                  <tr>
                    <th>ROLL</th>
                    <th>NAME</th>
                    <th>EMAIL</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="empty-table-msg">
                        No students match your search filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => (
                      <tr key={s.roll}>
                        <td>
                          <strong className="monospace-tag">{s.roll}</strong>
                        </td>
                        <td>{s.name}</td>
                        <td className="email-cell">{s.email}</td>
                        <td>
                          <span className={`status-badge ${(s.status || "PENDING").toLowerCase()}`}>
                            {s.status === "PRESENT"
                              ? "Present"
                              : s.status === "ABSENT"
                              ? "Absent"
                              : "Pending"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View (<= 640px) */}
            <div className="roster-mobile-view">
              {filteredStudents.length === 0 ? (
                <div className="empty-table-msg">No students match your search filter.</div>
              ) : (
                filteredStudents.map((s) => (
                  <div key={`m-${s.roll}`} className="roster-mobile-item">
                    <div className="roster-mobile-top">
                      <div>
                        <span className="monospace-tag">{s.roll}</span>
                        <strong className="roster-mobile-name">{s.name}</strong>
                      </div>
                      <span className={`status-badge ${(s.status || "PENDING").toLowerCase()}`}>
                        {s.status === "PRESENT"
                          ? "Present"
                          : s.status === "ABSENT"
                          ? "Absent"
                          : "Pending"}
                      </span>
                    </div>
                    <p className="roster-mobile-email">{s.email}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* Scan History */}
        {scanHistory.length > 0 && (
          <section className="card">
            <div className="card-heading">
              <div className="section-icon sheets-icon-badge">
                <CheckIcon size={18} />
              </div>
              <div>
                <h2>Recent Scans</h2>
                <p>Students marked present this session</p>
              </div>
            </div>
            <div className="history">
              {scanHistory.map((s, i) => (
                <div className="history-item" key={`${s.roll}-${i}`}>
                  <div className="history-check">
                    <CheckIcon size={14} />
                  </div>
                  <div className="history-info">
                    <strong>
                      {s.roll} — {s.name}
                    </strong>
                    <span>at {s.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Finalize */}
        {students.length > 0 && session && (
          <section className={finalized ? "finalize-card finalized-card" : "finalize-card"}>
            {!finalized ? (
              <>
                <div>
                  <span className="finalize-label">Final Step</span>
                  <h3>Finish today&apos;s attendance</h3>
                  <p>Unverified pending students will be marked absent in Google Sheets.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setShowFinalizeModal(true)}
                  disabled={loading}
                >
                  {loading ? "Finalizing..." : "Submit & Mark Absent"}
                </button>
              </>
            ) : (
              <div className="finalized-content">
                <div className="finalized-icon">
                  <LockIcon size={18} />
                </div>
                <div>
                  <span className="finalized-label">Record Closed</span>
                  <h3>Today&apos;s attendance is finalized</h3>
                </div>
              </div>
            )}
          </section>
        )}

        <ConfirmModal
          isOpen={showFinalizeModal}
          onClose={() => setShowFinalizeModal(false)}
          onConfirm={handleConfirmFinalize}
          title="Finalize Today's Attendance?"
          message={`Finalize attendance for ${className}?\nPresent: ${presentCount} • Pending: ${pendingCount}\n\nUnverified pending students will be automatically marked as absent in your Google Sheet.`}
          confirmText="Submit & Mark Absent"
          cancelText="Cancel"
          isDestructive={true}
          loading={loading}
        />
      </main>
    );
  };

  return (
    <div className="app-shell">
      {/* Navigation Header */}
      <header className={`header ${mobileMenuOpen ? "menu-open" : ""}`}>
        <div className="header-container">
          <div
            className="brand-area"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate(teacher?.role === "admin" ? "/admin" : "/");
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                setMobileMenuOpen(false);
                navigate(teacher?.role === "admin" ? "/admin" : "/");
              }
            }}
          >
            <BrandLogo className="brand-icon" />
            <div>
              <h1>Smart Attendance</h1>
              <p>Google Sheets Attendance System</p>
            </div>
          </div>

          <div className={`header-right ${mobileMenuOpen ? "mobile-open" : ""}`}>
            {teacher ? (
              <>
                <nav className="nav-links" aria-label="Primary Navigation">
                  {teacher.role === "admin" && (
                    <Link
                      to="/admin"
                      className={
                        location.pathname === "/admin" ||
                        (location.pathname === "/" && teacher.role === "admin")
                          ? "nav-link active admin-nav-link"
                          : "nav-link admin-nav-link"
                      }
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <ShieldIcon size={14} />
                      <span>Admin Portal</span>
                    </Link>
                  )}
                  <Link
                    to="/dashboard"
                    className={
                      location.pathname === "/dashboard" ||
                      (location.pathname === "/" && teacher.role !== "admin")
                        ? "nav-link active"
                        : "nav-link"
                    }
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Dashboard
                  </Link>
                  <Link
                    to="/settings"
                    className={location.pathname === "/settings" ? "nav-link active" : "nav-link"}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Settings
                  </Link>
                </nav>
                <div className="teacher-mini">
                  <div
                    className={`teacher-avatar ${
                      teacher.role === "admin" ? "avatar-admin-badge" : ""
                    }`}
                  >
                    {teacher.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="teacher-info-text">
                    <strong>
                      {teacher.name}
                      {teacher.role === "admin" && <span className="header-admin-pill">ADMIN</span>}
                    </strong>
                    <span>{teacher.teacherId}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="logout-button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="auth-nav-buttons">
                {location.pathname !== "/login" && (
                  <button
                    type="button"
                    className="nav-auth-btn"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate("/login");
                    }}
                  >
                    Sign In
                  </button>
                )}
                {location.pathname !== "/register" && (
                  <button
                    type="button"
                    className="nav-auth-btn primary-auth-btn"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate("/register");
                    }}
                  >
                    Create Account
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="header-end-controls">
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {theme === "dark" ? <SunIcon size={17} /> : <MoonIcon size={17} />}
            </button>
            <button
              type="button"
              className="mobile-menu-toggle"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <XIcon size={20} /> : <MenuIcon size={20} />}
            </button>
          </div>
        </div>
      </header>
      {mobileMenuOpen && (
        <div
          className="mobile-menu-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Route Views */}
      <div className="route-content">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route
              path="/"
              element={
                teacher ? (
                  teacher.role === "admin" ? (
                    <AdminDashboard user={teacher} />
                  ) : (
                    renderDashboard()
                  )
                ) : (
                  <Login onLogin={handleLogin} onSwitchToRegister={() => navigate("/register")} />
                )
              }
            />
            <Route
              path="/dashboard"
              element={
                teacher ? (
                  renderDashboard()
                ) : (
                  <Login onLogin={handleLogin} onSwitchToRegister={() => navigate("/register")} />
                )
              }
            />
            <Route
              path="/admin"
              element={
                teacher ? (
                  teacher.role === "admin" ? (
                    <AdminDashboard user={teacher} />
                  ) : (
                    <Navigate to="/dashboard" replace />
                  )
                ) : (
                  <Login onLogin={handleLogin} onSwitchToRegister={() => navigate("/register")} />
                )
              }
            />
            <Route
              path="/login"
              element={
                teacher ? (
                  <Navigate
                    to={teacher.role === "admin" ? "/admin" : "/dashboard"}
                    replace
                  />
                ) : (
                  <Login onLogin={handleLogin} onSwitchToRegister={() => navigate("/register")} />
                )
              }
            />
            <Route
              path="/register"
              element={
                teacher ? (
                  <Navigate
                    to={teacher.role === "admin" ? "/admin" : "/dashboard"}
                    replace
                  />
                ) : (
                  <Register
                    onRegister={(t) => {
                      setTeacher(t);
                      navigate(t.role === "admin" ? "/admin" : "/dashboard");
                    }}
                    onSwitchToLogin={() => navigate("/login")}
                  />
                )
              }
            />
            <Route
              path="/settings"
              element={
                teacher ? (
                  <Settings
                    user={teacher}
                    onDisconnectAddon={() =>
                      setTeacher((prev) =>
                        prev ? { ...prev, googleConnected: false, setupCompleted: false } : null
                      )
                    }
                  />
                ) : (
                  <Login onLogin={handleLogin} onSwitchToRegister={() => navigate("/register")} />
                )
              }
            />

            {/* Public Legal & Documentation Pages */}
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/cookies" element={<Cookies />} />
            <Route path="/security" element={<SecurityPage />} />
            <Route path="/support" element={<Support />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/about" element={<About />} />
            <Route path="/google-sheets" element={<GoogleSheets />} />

            {/* Password Recovery */}
            <Route
              path="/forgot-password"
              element={teacher ? renderDashboard() : <ForgotPassword />}
            />
            <Route
              path="/reset-password"
              element={teacher ? renderDashboard() : <ResetPassword />}
            />
            <Route
              path="/reset-password/:token"
              element={teacher ? renderDashboard() : <ResetPassword />}
            />

            {/* 404 Catch-All */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>

      {/* Force Change Password Modal (First Login Security Gate) */}
      {teacher && teacher.mustChangePassword && (
        <Suspense fallback={null}>
          <ForceChangePasswordModal
            user={teacher}
            onSuccess={() => {
              setTeacher((prev) => (prev ? { ...prev, mustChangePassword: false } : null));
            }}
            onLogout={handleLogout}
          />
        </Suspense>
      )}

      {/* Site Footer */}
      <Footer />
    </div>
  );
}

export default App;
