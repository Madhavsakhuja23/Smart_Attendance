import { useState, useEffect } from "react";
import { getAddonConnectionStatus } from "../services/api";
import { disconnectGoogleSheets, changePassword } from "../api/backendApi";
import ConfirmModal from "./ConfirmModal";
import PasswordInput from "./PasswordInput";
import PasswordStrengthChecklist from "./PasswordStrengthChecklist";
import { isPasswordStrong } from "../utils/passwordValidation";
import { useToast } from "../context/useToast";
import { useTheme } from "../context/useTheme";
import {
  AlertTriangleIcon,
  CheckIcon,
  CopyIcon,
  LockIcon,
  MoonIcon,
  SlidersIcon,
  SpreadsheetIcon,
  SunIcon,
  UserIcon
} from "./Icons";

export default function Settings({ user, onDisconnectAddon }) {
  const { showToast } = useToast();
  const { theme, setTheme } = useTheme();

  // Connection state
  const [connection, setConnection] = useState(null);
  const [loadingConn, setLoadingConn] = useState(true);
  const [disconnecting, setDisconnecting] = useState(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedAccountId, setCopiedAccountId] = useState(false);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState(null);
  const [pwdSuccess, setPwdSuccess] = useState(null);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        setLoadingConn(true);
        const res = await getAddonConnectionStatus();
        if (active) setConnection(res);
      } catch {
        if (active) setConnection(null);
      } finally {
        if (active) setLoadingConn(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  async function handleConfirmDisconnect() {
    try {
      const token = sessionStorage.getItem("token");
      setDisconnecting(true);
      await disconnectGoogleSheets(token);
      showToast("Google Sheets disconnected successfully.", "success");
      setConnection((prev) => (prev ? { ...prev, connected: false } : null));
      setShowDisconnectModal(false);
      if (onDisconnectAddon) onDisconnectAddon();
    } catch (err) {
      showToast(err.message || "Failed to disconnect Google Sheets.", "error");
    } finally {
      setDisconnecting(false);
    }
  }

  function handleCopySpreadsheetId(id) {
    if (!id) return;
    navigator.clipboard.writeText(id).then(() => {
      setCopiedId(true);
      showToast("Spreadsheet ID copied to clipboard", "info");
      setTimeout(() => setCopiedId(false), 2000);
    });
  }

  function handleCopyAccountId(id) {
    if (!id) return;
    navigator.clipboard.writeText(id).then(() => {
      setCopiedAccountId(true);
      showToast("Account ID copied to clipboard", "info");
      setTimeout(() => setCopiedAccountId(false), 2000);
    });
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPwdError("All password fields are required.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPwdError("New passwords do not match.");
      return;
    }

    if (!isPasswordStrong(newPassword)) {
      setPwdError("New password must meet all complexity requirements below.");
      return;
    }

    try {
      const token = sessionStorage.getItem("token");
      setPwdLoading(true);
      const res = await changePassword(
        token,
        currentPassword,
        newPassword,
        confirmNewPassword
      );
      const successMsg = res.message || "Password changed successfully.";
      setPwdSuccess(successMsg);
      showToast(successMsg, "success");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      const errorMsg = err.message || "Failed to change password.";
      setPwdError(errorMsg);
      showToast(errorMsg, "error");
    } finally {
      setPwdLoading(false);
    }
  }

  return (
    <div className="settings-page">
      <div className="settings-header">
        <div className="settings-header-icon">
          <SlidersIcon size={20} />
        </div>
        <div>
          <h2>Account Settings</h2>
          <p className="settings-subtitle">
            Manage your faculty profile credentials, connected Google Sheets, and account security.
          </p>
        </div>
      </div>

      {/* Profile Info */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div className="card-icon-badge">
            <UserIcon size={18} />
          </div>
          <div>
            <h3>Profile Information</h3>
            <p>Your institutional faculty profile details</p>
          </div>
        </div>

        <div className="settings-grid">
          <div className="setting-item">
            <span className="setting-label">Full Name</span>
            <p className="setting-value">{user?.name || "N/A"}</p>
          </div>
          <div className="setting-item">
            <span className="setting-label">Account ID</span>
            <div className="copyable-input-row">
              <code className="setting-value monospace-tag">{user?.teacherId || "N/A"}</code>
              {user?.teacherId && (
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => handleCopyAccountId(user.teacherId)}
                  title="Copy Account ID"
                >
                  {copiedAccountId ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  <span>{copiedAccountId ? "Copied" : "Copy"}</span>
                </button>
              )}
            </div>
          </div>
          <div className="setting-item">
            <span className="setting-label">Registered Email</span>
            <p className="setting-value">{user?.email || "N/A"}</p>
          </div>
          <div className="setting-item">
            <span className="setting-label">Account Role</span>
            <p className="setting-value role-badge">{user?.role || "Teacher"}</p>
          </div>
        </div>
      </section>

      {/* Interface Appearance */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div className="card-icon-badge">
            {theme === "dark" ? <MoonIcon size={18} /> : <SunIcon size={18} />}
          </div>
          <div>
            <h3>Interface Appearance</h3>
            <p>Choose your preferred portal theme between Ivory Light Mode and Midnight Dark Mode</p>
          </div>
        </div>

        <div className="appearance-options" role="radiogroup" aria-label="Portal theme">
          <button
            type="button"
            role="radio"
            aria-checked={theme === "light"}
            className={`appearance-option-card ${theme === "light" ? "selected" : ""}`}
            onClick={() => setTheme("light")}
          >
            <div className="appearance-swatch appearance-swatch-light" aria-hidden="true">
              <span className="swatch-bar" />
              <span className="swatch-body" />
            </div>
            <div className="appearance-option-meta">
              <strong>
                <SunIcon size={14} />
                <span>Light Mode</span>
              </strong>
              <span>Warm Ivory & Midnight Navy</span>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={theme === "dark"}
            className={`appearance-option-card ${theme === "dark" ? "selected" : ""}`}
            onClick={() => setTheme("dark")}
          >
            <div className="appearance-swatch appearance-swatch-dark" aria-hidden="true">
              <span className="swatch-bar" />
              <span className="swatch-body" />
            </div>
            <div className="appearance-option-meta">
              <strong>
                <MoonIcon size={14} />
                <span>Dark Mode</span>
              </strong>
              <span>Midnight Obsidian & Champagne Gold</span>
            </div>
          </button>
        </div>
      </section>

      {/* Google Integration Settings */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div className="card-icon-badge sheets-icon-badge">
            <SpreadsheetIcon size={18} />
          </div>
          <div>
            <h3>Google Sheets Connection</h3>
            <p>Live integration status with your Google Workspace Spreadsheet</p>
          </div>
        </div>

        {loadingConn ? (
          <div className="loading-box">
            <div className="spinner" />
            <span>Checking connection status...</span>
          </div>
        ) : connection?.connected ? (
          <div className="connection-details-box">
            <div className="connection-badge connected">
              <span className="status-dot green animate-pulse" />
              <span>Connected to Google Sheets</span>
            </div>

            <div className="settings-grid settings-grid-3" style={{ marginTop: "16px" }}>
              <div className="setting-item">
                <span className="setting-label">Connected Spreadsheet</span>
                <p className="setting-value">
                  {connection.teacher?.spreadsheetName || "Google Sheet"}
                </p>
              </div>

              <div className="setting-item">
                <span className="setting-label">Spreadsheet ID</span>
                <div className="copyable-input-row">
                  <code className="monospace-tag spreadsheet-id-tag">
                    {connection.teacher?.spreadsheetId}
                  </code>
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={() => handleCopySpreadsheetId(connection.teacher?.spreadsheetId)}
                    title="Copy ID"
                  >
                    {copiedId ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                    <span>{copiedId ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>

              <div className="setting-item">
                <span className="setting-label">Authorized Google Account</span>
                <p className="setting-value">
                  {connection.teacher?.googleEmail || "Connected via Add-on"}
                </p>
              </div>
            </div>

            <div className="danger-zone-box">
              <div className="danger-zone-info">
                <strong>Disconnect Google Sheets</strong>
                <p>
                  Disconnecting will revoke the current pairing token. You will need to pair again to manage attendance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDisconnectModal(true)}
                disabled={disconnecting}
                className="btn btn-danger"
              >
                {disconnecting ? "Disconnecting..." : "Disconnect Google Sheets"}
              </button>
            </div>
          </div>
        ) : (
          <div className="connection-empty-box">
            <div className="connection-badge disconnected">
              <span className="status-dot red" />
              <span>Not Connected</span>
            </div>
            <p className="connection-empty-text">
              No Google Sheet is currently paired with your account. Open your spreadsheet, launch the Smart Attendance Add-on, and enter your 6-digit pairing code to connect.
            </p>
          </div>
        )}
      </section>

      {/* Change Password Form */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div className="card-icon-badge security-icon-badge">
            <LockIcon size={18} />
          </div>
          <div>
            <h3>Change Password</h3>
            <p>Update your portal password periodically to protect your account</p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="settings-form">
          <div className="form-group">
            <label htmlFor="settings-current-pwd">Current Password</label>
            <PasswordInput
              id="settings-current-pwd"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              autoComplete="current-password"
              showPassword={showCurrentPwd}
              onToggleShow={() => setShowCurrentPwd((prev) => !prev)}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="settings-new-pwd">New Password</label>
              <PasswordInput
                id="settings-new-pwd"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new strong password"
                autoComplete="new-password"
                showPassword={showNewPwd}
                onToggleShow={() => setShowNewPwd((prev) => !prev)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="settings-confirm-pwd">Confirm New Password</label>
              <PasswordInput
                id="settings-confirm-pwd"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                showPassword={showConfirmPwd}
                onToggleShow={() => setShowConfirmPwd((prev) => !prev)}
                className={confirmNewPassword && newPassword !== confirmNewPassword ? "input-error" : ""}
                required
              />
            </div>
          </div>

          <PasswordStrengthChecklist
            password={newPassword}
            confirmPassword={confirmNewPassword}
            showMatch
          />

          {pwdError && (
            <div className="alert error" role="alert">
              <AlertTriangleIcon size={16} />
              <span>{pwdError}</span>
            </div>
          )}
          {pwdSuccess && (
            <div className="alert success" role="status">
              <CheckIcon size={16} />
              <span>{pwdSuccess}</span>
            </div>
          )}

          <div className="settings-form-actions">
            <button type="submit" disabled={pwdLoading} className="btn btn-primary">
              {pwdLoading ? "Updating Password..." : "Update Password"}
            </button>
          </div>
        </form>
      </section>

      <ConfirmModal
        isOpen={showDisconnectModal}
        onClose={() => setShowDisconnectModal(false)}
        onConfirm={handleConfirmDisconnect}
        title="Disconnect Google Sheets?"
        message="You will need to pair your Google Sheet again before you can manage attendance."
        confirmText="Disconnect"
        cancelText="Cancel"
        isDestructive={true}
        loading={disconnecting}
      />
    </div>
  );
}
