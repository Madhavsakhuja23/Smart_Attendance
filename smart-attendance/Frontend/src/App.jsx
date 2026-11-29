import { useCallback, useEffect, useMemo, useState } from "react";
import { Routes, Route, Link, useNavigate, useLocation, Navigate } from "react-router-dom";
import Login from "./components/Login";
import Register from "./components/Register";
import SetupPage from "./components/SetupPage";
import Settings from "./components/Settings";
import Footer from "./components/Footer";
import ConfirmModal from "./components/ConfirmModal";
import BrandLogo from "./components/BrandLogo";
import QRGenerator from "./components/QRGenerator";
import QRScanner from "./components/QRScanner";
import { useToast } from "./context/ToastContext";

import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Cookies from "./pages/Cookies";
import SecurityPage from "./pages/SecurityPage";
import Support from "./pages/Support";
import FAQ from "./pages/FAQ";
import About from "./pages/About";
import GoogleSheets from "./pages/GoogleSheets";
import NotFound from "./pages/NotFound";
import AdminDashboard from "./pages/AdminDashboard";

import ForgotPassword from "./components/ForgotPassword";
import ResetPassword from "./components/ResetPassword";
import ForceChangePasswordModal from "./components/ForceChangePasswordModal";

import { getTeacherClasses, getTeacherProfile } from "./api/backendApi";
import { fetchStudents, createSession, markPresent, finalizeDay, getAttendanceStatus } from "./services/api";
import "./App.css";

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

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
  const [scanHistory, setScanHistory] = useState([]);
  const [finalized, setFinalized] = useState(false);
  const [attendanceSummary, setAttendanceSummary] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [setupJustCompleted, setSetupJustCompleted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    (async () => {
      const token = sessionStorage.getItem("token");
      if (!token) { setCheckingAuth(false); return; }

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

  const presentCount = useMemo(() => students.filter(s => s.status === "PRESENT").length, [students]);
  const pendingCount = useMemo(() => students.filter(s => !s.status || s.status === "PENDING").length, [students]);
  const absentCount = useMemo(() => students.filter(s => s.status === "ABSENT").length, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const matchSearch =
        String(s.roll).toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.name && s.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (s.email && s.email.toLowerCase().includes(searchQuery.toLowerCase()));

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
    if (!token) { setClassError("Login token not found."); return; }
    try {
      setLoadingClasses(true); setClassError("");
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
      showToast(`Welcome back, ${teacherData.name?.split(" ")[0]}!`, "success");
      if (teacherData?.role === "admin") {
        navigate("/admin");
      } else {
        navigate("/dashboard");
      }
    } finally { setLoadingClasses(false); }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    setTeacher(null); setClasses([]); setClassName(""); setStudents([]);
    setSession(null); setScannerOpen(false); setScanHistory([]);
    setFinalized(false); setAttendanceSummary(null); setMessage(""); setClassError("");
    showToast("Signed out successfully", "info");
    navigate("/login");
  };

  const handleSetupComplete = (setupData) => {
    const updatedTeacher = setupData?.teacher;

    setTeacher(prev => ({
        ...(prev || {}),
        ...(updatedTeacher || {}),
        setupCompleted: true,
        googleConnected: true,
    }));

    if (Array.isArray(updatedTeacher?.classes)) {
        setClasses(updatedTeacher.classes);
    }

    setSetupJustCompleted(true);
};

  const handleClassChange = (e) => {
    setClassName(e.target.value);
    setStudents([]); setSession(null); setScannerOpen(false);
    setScanHistory([]); setFinalized(false); setAttendanceSummary(null); setMessage("");
  };

  async function handleGetStudents(forceRefresh = false) {
    if (!className) { setMessage("Please select a class first."); return; }
    try {
      setLoading(true); setMessage("");

      const [studentsRes, statusRes] = await Promise.all([
        fetchStudents(className, forceRefresh), getAttendanceStatus(className, forceRefresh),
      ]);

      const attMap = new Map(
        (statusRes.students || []).map(s => [String(s.roll).trim(), s.status || "PENDING"])
      );
      const formatted = (studentsRes.students || []).map(s => ({
        ...s, status: attMap.get(String(s.roll).trim()) || "PENDING",
      }));

      setStudents(formatted);
      setAttendanceSummary(statusRes);
      setFinalized(Boolean(statusRes.finalized));
      setSession(null); setScannerOpen(false); setScanHistory([]);

      const msg = statusRes.finalized
        ? `Today's attendance is finalized. Present: ${statusRes.present}, Absent: ${statusRes.absent}.`
        : `${formatted.length} students loaded. Present: ${statusRes.present}, Absent: ${statusRes.absent}, Pending: ${statusRes.pending}.`;
      setMessage(msg);
      showToast(`${formatted.length} students loaded for ${className}`, "success");
    } catch (e) {
      setMessage(`❌ ${e.message}`);
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateSession() {
    if (!students.length) { setMessage("Load students first."); return; }
    if (finalized) { setMessage("Attendance already finalized."); return; }
    try {
      setLoading(true); setMessage("");
      const res = await createSession(className);
      setSession(res.session);
      setMessage("Session created — you can now generate QR codes.");
      showToast("Attendance session created successfully", "success");
    } catch (e) {
      setMessage(`❌ ${e.message}`);
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  const handleScan = useCallback(async (qrData) => {
    if (!session || finalized) throw new Error("Session not active.");
    try {
      setMessage("Verifying...");
      const res = await markPresent({
        className, rollNumber: qrData.rollNumber, date: qrData.date, sessionId: qrData.sessionId,
      });

      setStudents(prev => prev.map(s =>
        String(s.roll) === String(res.student.roll) ? { ...s, status: "PRESENT" } : s
      ));
      setAttendanceSummary(prev => prev ? {
        ...prev,
        present: Math.min(prev.total, (prev.present || 0) + 1),
        pending: Math.max(0, (prev.pending || 0) - 1),
      } : prev);
      setScanHistory(prev => [
        { roll: res.student.roll, name: res.student.name, time: new Date().toLocaleTimeString() },
        ...prev,
      ]);
      const successMsg = `✅ Marked present — Roll ${res.student.roll}`;
      setMessage(successMsg);
      showToast(`Present: Roll ${res.student.roll} (${res.student.name || ""})`, "success");
      return res;
    } catch (e) {
      setMessage(`❌ ${e.message}`);
      showToast(e.message, "error");
      throw e;
    }
  }, [className, session, finalized, showToast]);

  async function handleConfirmFinalize() {
    if (!session) { setMessage("Create a session first."); return; }
    try {
      setLoading(true); setMessage("");
      const res = await finalizeDay({ className, sessionId: session.sessionId });
      setFinalized(true); setScannerOpen(false);
      setStudents(prev => prev.map(s => ({ ...s, status: s.status === "PRESENT" ? "PRESENT" : "ABSENT" })));
      setAttendanceSummary(prev => prev ? { ...prev, present: res.present, absent: res.absent, pending: 0, finalized: true } : prev);
      const finMsg = `✅ Finalized. Present: ${res.present}, Absent: ${res.absent}`;
      setMessage(finMsg);
      showToast(finMsg, "success");
      setShowFinalizeModal(false);
    } catch (e) {
      setMessage(`❌ ${e.message}`);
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
            <p className="welcome-label">TEACHER DASHBOARD</p>
            <h2>Welcome back, {teacher.name?.split(" ")[0]} 👋</h2>
            <p>Manage your classroom attendance quickly, accurately, and securely.</p>
          </div>
          <div className="today-card">
            <span>TODAY</span>
            <strong>{new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</strong>
          </div>
        </section>

        {/* Teacher Profile */}
        <section className="teacher-info-card">
          <div className="section-title">
            <div className="section-icon">👤</div>
            <div><h3>Active Session Profile</h3><p>Your institutional teacher profile</p></div>
          </div>
          <div className="teacher-details">
            <div><span>NAME</span><strong>{teacher.name}</strong></div>
            <div><span>ACCOUNT ID</span><strong className="monospace-tag">{teacher.teacherId}</strong></div>
            <div><span>EMAIL</span><strong>{teacher.email}</strong></div>
            <div><span>LOGGED IN</span><strong>{teacher.lastLoginAt ? new Date(teacher.lastLoginAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "Just now"}</strong></div>
          </div>
        </section>

        {/* Class Selection */}
        <section className="card">
          <div className="card-heading">
            <div className="section-icon">🏫</div>
            <div><h2>Select Classroom</h2><p>Choose your target class to load active students</p></div>
          </div>

          {loadingClasses && (
            <div className="loading-box"><div className="spinner" /> Loading classes...</div>
          )}
          {classError && <div className="error-message">⚠ {classError}</div>}
          {!loadingClasses && !classError && (
            <div className="class-controls">
              <div className="select-wrapper">
                <label>ASSIGNED CLASS</label>
                <select value={className} onChange={handleClassChange} disabled={loading}>
                  <option value="">Select a class</option>
                  {classes.map(c => <option value={c} key={c}>{c}</option>)}
                </select>
              </div>
              <div className="class-action-buttons">
                <button
                  type="button"
                  className="btn btn-primary primary-button"
                  onClick={() => handleGetStudents(false)}
                  disabled={loading || !className}
                >
                  {loading ? "Loading..." : "Load Students"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost sync-sheets-btn"
                  onClick={() => handleGetStudents(true)}
                  disabled={loading || !className}
                  title="Force bypass Redis cache and fetch fresh roster from Google Sheets"
                >
                  🔄 Sync Sheets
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
                <div className="stat-icon total-icon">👥</div>
                <div><span>TOTAL</span><strong>{attendanceSummary?.total ?? students.length}</strong></div>
              </div>
              <div className="stat-card">
                <div className="stat-icon present-icon">✓</div>
                <div><span>PRESENT</span><strong>{attendanceSummary?.present ?? presentCount}</strong></div>
              </div>
              <div className="stat-card">
                <div className="stat-icon pending-icon">◷</div>
                <div><span>PENDING</span><strong>{attendanceSummary?.pending ?? pendingCount}</strong></div>
              </div>
              <div className="stat-card">
                <div className="stat-icon absent-icon">!</div>
                <div><span>ABSENT</span><strong>{attendanceSummary?.absent ?? absentCount}</strong></div>
              </div>
            </div>

            {/* Attendance Progress Bar */}
            <div className="attendance-progress-box">
              <div className="progress-label-row">
                <span>Attendance Progress</span>
                <strong>
                  {Math.round(((attendanceSummary?.present ?? presentCount) / (attendanceSummary?.total ?? students.length)) * 100) || 0}% Verified
                </strong>
              </div>
              <div className="attendance-progress-track">
                <div
                  className="attendance-progress-fill"
                  style={{
                    width: `${Math.round(((attendanceSummary?.present ?? presentCount) / (attendanceSummary?.total ?? students.length)) * 100) || 0}%`
                  }}
                />
              </div>
            </div>
          </section>
        )}

        {/* Session Card */}
        {students.length > 0 && !finalized && (
          <section className="card">
            <div className="card-heading">
              <div className="section-icon">📋</div>
              <div><h2>Attendance Session</h2><p>Create & manage active session for {className}</p></div>
            </div>
            {!session ? (
              <div className="session-start-box">
                <div className="session-icon">📋</div>
                <div className="session-content">
                  <h3>Ready to take attendance?</h3>
                  <p>Create a session, then generate personalized QR codes for students.</p>
                </div>
                <button className="btn btn-primary primary-button" onClick={handleCreateSession} disabled={loading}>
                  {loading ? "Creating..." : "Create Session"}
                </button>
              </div>
            ) : (
              <div className="session-active-box">
                <div className="success-icon">✓</div>
                <div>
                  <span className="session-status">SESSION ACTIVE</span>
                  <h3>Session active for {className}</h3>
                  <p>Dispatch QR codes to student emails or launch camera scanner.</p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* QR Dispatcher */}
        {session && !finalized && (
          <section className="card qr-card">
            <div className="card-heading">
              <div className="section-icon">📤</div>
              <div><h2>Dispatch QR Codes</h2><p>Send personalized QR codes directly to student emails</p></div>
            </div>
            <QRGenerator
              students={students} className={className}
              date={session.date} sessionId={session.sessionId}
              onComplete={() => {
                setMessage("✅ QR codes dispatched successfully.");
                showToast("All QR codes dispatched to student emails", "success");
              }}
            />
          </section>
        )}

        {/* Camera Scanner */}
        {session && !finalized && (
          <section className="card">
            <div className="card-heading">
              <div className="section-icon">📷</div>
              <div><h2>Camera QR Scanner</h2><p>Scan student attendance badges in real-time</p></div>
            </div>
            {!scannerOpen ? (
              <button className="scanner-button" onClick={() => setScannerOpen(true)}>
                <span>📷</span> Launch Camera Scanner
              </button>
            ) : (
              <div className="scanner-area">
                <div className="scanner-header">
                  <div>
                    <span className="live-dot" />
                    <strong>Camera Active</strong>
                  </div>
                  <button className="close-button" onClick={() => setScannerOpen(false)}>Close Scanner</button>
                </div>
                <QRScanner onScan={handleScan} />
              </div>
            )}
          </section>
        )}

        {/* Message */}
        {message && (
          <div className={message.startsWith("❌") ? "error-message" : "success-message"}>
            {message}
          </div>
        )}

        {/* Finalized banner */}
        {students.length > 0 && finalized && (
          <div className="success-message">
            🔒 Attendance is finalized. Records are saved in your Google Sheet.
          </div>
        )}

        {/* Student Table */}
        {students.length > 0 && (
          <section className="card">
            <div className="table-header-row">
              <div className="card-heading">
                <div className="section-icon">👥</div>
                <div><h2>Class Roster</h2><p>{students.length} students loaded for {className}</p></div>
              </div>
              <div className="table-controls">
                <input
                  type="text"
                  className="search-input"
                  placeholder="🔍 Search name, roll..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <div className="filter-tabs">
                  {["ALL", "PRESENT", "PENDING", "ABSENT"].map(tab => (
                    <button
                      key={tab}
                      className={statusFilter === tab ? "filter-tab active" : "filter-tab"}
                      onClick={() => setStatusFilter(tab)}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="table-container">
              <table>
                <thead>
                  <tr><th>ROLL</th><th>NAME</th><th>EMAIL</th><th>STATUS</th></tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="empty-table-msg">
                        No students match your search filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map(s => (
                      <tr key={s.roll}>
                        <td><strong className="monospace-tag">{s.roll}</strong></td>
                        <td>{s.name}</td>
                        <td className="email-cell">{s.email}</td>
                        <td>
                          <span className={`status-badge ${(s.status || "PENDING").toLowerCase()}`}>
                            {s.status === "PRESENT" ? "✓ Present" : s.status === "ABSENT" ? "✕ Absent" : "◷ Pending"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Scan History */}
        {scanHistory.length > 0 && (
          <section className="card">
            <div className="card-heading">
              <div className="section-icon">✓</div>
              <div><h2>Recent Scans</h2><p>Students marked present this session</p></div>
            </div>
            <div className="history">
              {scanHistory.map((s, i) => (
                <div className="history-item" key={`${s.roll}-${i}`}>
                  <div className="history-check">✓</div>
                  <div className="history-info">
                    <strong>{s.roll} — {s.name}</strong>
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
                  <span className="finalize-label">FINAL STEP</span>
                  <h3>Finish today's attendance</h3>
                  <p>Pending students will be marked absent in Google Sheets.</p>
                </div>
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => setShowFinalizeModal(true)}
                  disabled={loading}
                >
                  {loading ? "Finalizing..." : "Submit & Mark Absent"}
                </button>
              </>
            ) : (
              <div className="finalized-content">
                <div className="finalized-icon">🔒</div>
                <div>
                  <span className="finalized-label">RECORD CLOSED</span>
                  <h3>Today's attendance is finalized</h3>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Finalize Confirmation Modal (replaces browser confirm) */}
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

          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen(prev => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>

          <div className={`header-right ${mobileMenuOpen ? "mobile-open" : ""}`}>
            {teacher ? (
              <>
                <nav className="nav-links">
                  {teacher.role === "admin" && (
                    <Link
                      to="/admin"
                      className={location.pathname === "/admin" || (location.pathname === "/" && teacher.role === "admin") ? "nav-link active admin-nav-link" : "nav-link admin-nav-link"}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      🛡️ Admin Portal
                    </Link>
                  )}
                  <Link
                    to="/dashboard"
                    className={
                      location.pathname === "/dashboard" || (location.pathname === "/" && teacher.role !== "admin")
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
                  <div className={`teacher-avatar ${teacher.role === "admin" ? "avatar-admin-badge" : ""}`}>
                    {teacher.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="teacher-info-text">
                    <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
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
        <Routes>
          <Route
            path="/"
            element={
              teacher ? (
                teacher.role === "admin" ? <AdminDashboard user={teacher} /> : renderDashboard()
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
                <Navigate to={teacher.role === "admin" ? "/admin" : "/dashboard"} replace />
              ) : (
                <Login onLogin={handleLogin} onSwitchToRegister={() => navigate("/register")} />
              )
            }
          />
          <Route
            path="/register"
            element={
              teacher ? (
                <Navigate to={teacher.role === "admin" ? "/admin" : "/dashboard"} replace />
              ) : (
                <Register onRegister={(t) => { setTeacher(t); navigate(t.role === "admin" ? "/admin" : "/dashboard"); }} onSwitchToLogin={() => navigate("/login")} />
              )
            }
          />
          <Route
            path="/settings"
            element={
              teacher ? (
                <Settings user={teacher} onDisconnectAddon={() => setTeacher(prev => prev ? { ...prev, googleConnected: false, setupCompleted: false } : null)} />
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
            element={
              teacher ? renderDashboard() : <ForgotPassword />
            }
          />
          <Route
            path="/reset-password"
            element={
              teacher ? renderDashboard() : <ResetPassword />
            }
          />
          <Route
            path="/reset-password/:token"
            element={
              teacher ? renderDashboard() : <ResetPassword />
            }
          />

          {/* 404 Catch-All */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>

      {/* Force Change Password Modal (First Login Security Gate) */}
      {teacher && teacher.mustChangePassword && (
        <ForceChangePasswordModal
          user={teacher}
          onSuccess={() => {
            setTeacher((prev) => (prev ? { ...prev, mustChangePassword: false } : null));
          }}
          onLogout={handleLogout}
        />
      )}

      {/* Site Footer */}
      <Footer />
    </div>
  );
}

export default App;