import { useState, useMemo } from "react";
import { changePassword } from "../api/backendApi";
import { useToast } from "../context/ToastContext";

export default function ForceChangePasswordModal({ user, onSuccess, onLogout }) {
  const { showToast } = useToast();
  const token = sessionStorage.getItem("token");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Real-time password requirement checklist
  const requirements = useMemo(() => {
    return [
      { id: "len", label: "At least 8 characters", met: newPassword.length >= 8 },
      { id: "upper", label: "At least one uppercase letter (A-Z)", met: /[A-Z]/.test(newPassword) },
      { id: "lower", label: "At least one lowercase letter (a-z)", met: /[a-z]/.test(newPassword) },
      { id: "num", label: "At least one number (0-9)", met: /[0-9]/.test(newPassword) },
      { id: "sym", label: "At least one special symbol (!@#$%^&* etc.)", met: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(newPassword) },
      { id: "match", label: "Passwords match", met: confirmNewPassword.length > 0 && newPassword === confirmNewPassword }
    ];
  }, [newPassword, confirmNewPassword]);

  const allMet = requirements.slice(0, 5).every((r) => r.met) && newPassword === confirmNewPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!currentPassword.trim() || !newPassword.trim() || !confirmNewPassword.trim()) {
      setError("Please fill out all password fields.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }

    if (!allMet) {
      setError("Please ensure your new password satisfies all security requirements listed below.");
      return;
    }

    try {
      setLoading(true);
      await changePassword(token, currentPassword, newPassword, confirmNewPassword);
      showToast("Password updated successfully! Welcome to your dashboard.", "success");
      onSuccess();
    } catch (err) {
      setError(err.message || "Failed to update password. Please check your temporary password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop force-password-backdrop" role="presentation">
      <div
        className="modal-container force-password-modal"
        style={{ maxWidth: "520px" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="force-password-title"
      >
        <div className="modal-header">
          <div className="force-password-header-text">
            <span className="force-password-icon">🔐</span>
            <div>
              <h3 id="force-password-title" className="modal-title">
                Password Change Required
              </h3>
              <p className="force-password-subtitle">
                First-time login security setup
              </p>
            </div>
          </div>
        </div>

        <div className="modal-body">
          <div className="admin-modal-info-box" style={{ marginBottom: "18px" }}>
            <span className="info-box-icon">👋</span>
            <div className="info-box-text">
              <strong>Welcome, {user?.name || "Teacher"}!</strong>
              <p>
                An administrator provisioned your account with an initial temporary password.
                For your security, please create your own personal password to proceed.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="force-password-form" noValidate>
            {/* Current / Temporary Password */}
            <div className="form-group">
              <label htmlFor="force-current-pwd">CURRENT (TEMPORARY) PASSWORD *</label>
              <div className="password-input-wrapper">
                <input
                  id="force-current-pwd"
                  type={showCurrentPassword ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter the password from your email"
                  required
                  autoFocus
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  title={showCurrentPassword ? "Hide password" : "Show password"}
                  aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showCurrentPassword ? "👁️" : "👁️‍🗨️"}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div className="form-group">
              <label htmlFor="force-new-pwd">NEW PERSONAL PASSWORD *</label>
              <div className="password-input-wrapper">
                <input
                  id="force-new-pwd"
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Create a strong new password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  title={showNewPassword ? "Hide password" : "Show password"}
                  aria-label={showNewPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showNewPassword ? "👁️" : "👁️‍🗨️"}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div className="form-group">
              <label htmlFor="force-confirm-pwd">CONFIRM NEW PASSWORD *</label>
              <div className="password-input-wrapper">
                <input
                  id="force-confirm-pwd"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  title={showConfirmPassword ? "Hide password" : "Show password"}
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showConfirmPassword ? "👁️" : "👁️‍🗨️"}
                </button>
              </div>
            </div>

            {/* Password Requirements Checklist */}
            <div className="password-requirements-checklist">
              <span className="requirements-title">PASSWORD REQUIREMENTS:</span>
              <ul className="requirements-list">
                {requirements.map((req) => (
                  <li key={req.id} className={req.met ? "req-met" : "req-unmet"}>
                    <span className="req-icon">{req.met ? "✓" : "○"}</span>
                    <span>{req.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {error && (
              <div className="alert error auth-alert" role="alert" style={{ marginTop: "14px" }}>
                <span>⚠ {error}</span>
              </div>
            )}

            <div className="modal-actions" style={{ marginTop: "24px" }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onLogout}
                disabled={loading}
              >
                Sign Out
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading || !allMet}
              >
                {loading ? "Updating..." : "Set New Password & Continue"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
