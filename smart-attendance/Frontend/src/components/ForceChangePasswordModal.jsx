import { useState, useMemo } from "react";
import { changePassword } from "../api/backendApi";
import { useToast } from "../context/useToast";
import PasswordInput from "./PasswordInput";
import PasswordStrengthChecklist from "./PasswordStrengthChecklist";
import { isPasswordStrong } from "../utils/passwordValidation";
import { AlertTriangleIcon, LockIcon, ShieldIcon } from "./Icons";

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

  const allMet = useMemo(
    () => isPasswordStrong(newPassword) && newPassword === confirmNewPassword,
    [newPassword, confirmNewPassword]
  );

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
      showToast("Password updated successfully. Welcome to your dashboard.", "success");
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
            <span className="force-password-icon-box">
              <LockIcon size={20} />
            </span>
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
            <span className="info-box-icon">
              <ShieldIcon size={18} />
            </span>
            <div className="info-box-text">
              <strong>Welcome, {user?.name || "Teacher"}</strong>
              <p>
                An administrator provisioned your account with a temporary password.
                Please establish your own confidential password to proceed.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="force-password-form" noValidate>
            <div className="form-group">
              <label htmlFor="force-current-pwd">Current (Temporary) Password *</label>
              <PasswordInput
                id="force-current-pwd"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter the password from your email"
                showPassword={showCurrentPassword}
                onToggleShow={() => setShowCurrentPassword((prev) => !prev)}
                autoFocus
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="force-new-pwd">New Personal Password *</label>
              <PasswordInput
                id="force-new-pwd"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Create a strong new password"
                showPassword={showNewPassword}
                onToggleShow={() => setShowNewPassword((prev) => !prev)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="force-confirm-pwd">Confirm New Password *</label>
              <PasswordInput
                id="force-confirm-pwd"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Re-enter your new password"
                showPassword={showConfirmPassword}
                onToggleShow={() => setShowConfirmPassword((prev) => !prev)}
                required
              />
            </div>

            <PasswordStrengthChecklist
              password={newPassword}
              confirmPassword={confirmNewPassword}
              showMatch
            />

            {error && (
              <div className="alert error auth-alert" role="alert">
                <AlertTriangleIcon size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="modal-actions" style={{ marginTop: "20px" }}>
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
