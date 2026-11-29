import { useState, useEffect } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import { resetPassword } from "../api/backendApi";
import BrandLogo from "./BrandLogo";
import PasswordInput from "./PasswordInput";
import PasswordStrengthChecklist from "./PasswordStrengthChecklist";
import { isPasswordStrong } from "../utils/passwordValidation";
import { AlertTriangleIcon, CheckCircleIcon } from "./Icons";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const routeParams = useParams();
  const navigate = useNavigate();

  const token = searchParams.get("token") || routeParams.token || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(5);

  useEffect(() => {
    if (!success) return;

    const timer = setInterval(() => {
      setRedirectCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          navigate("/login");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [success, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Reset token is missing. Please request a new password reset link.");
      return;
    }

    if (!newPassword || !confirmNewPassword) {
      setError("Please fill in all fields.");
      return;
    }

    if (!isPasswordStrong(newPassword)) {
      setError("Password must satisfy all security criteria listed below.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      await resetPassword(token, newPassword, confirmNewPassword);
      setSuccess(true);
    } catch (err) {
      setError(err.message || "Failed to reset password. The link may have expired.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-container">
      <div className="auth-card">
        <div className="auth-brand-header">
          <BrandLogo className="auth-logo-badge" />
          <h1 className="auth-title">Smart Attendance</h1>
          <p className="auth-subtitle">Set New Password</p>
        </div>

        {!token ? (
          <div className="reset-sent-container">
            <div className="reset-sent-badge warning">
              <AlertTriangleIcon size={28} />
            </div>
            <h2 className="reset-sent-title">Invalid Reset Link</h2>
            <p className="reset-sent-description">
              No reset token was found in this link. Please make sure you clicked
              the full link sent to your email, or request a new reset link.
            </p>
            <Link to="/forgot-password" className="btn btn-primary auth-submit-btn" style={{ marginTop: "16px" }}>
              Request New Link
            </Link>
          </div>
        ) : success ? (
          <div className="reset-sent-container">
            <div className="reset-sent-badge success">
              <CheckCircleIcon size={28} />
            </div>
            <h2 className="reset-sent-title">Password Updated</h2>
            <p className="reset-sent-description">
              Your password has been updated successfully. You will be redirected to the
              login page in <strong>{redirectCountdown}s</strong>.
            </p>
            <button
              type="button"
              className="btn btn-primary auth-submit-btn"
              onClick={() => navigate("/login")}
              style={{ marginTop: "12px" }}
            >
              Sign In Now
            </button>
          </div>
        ) : (
          <>
            <div className="reset-instructions">
              <p>Enter your new confidential password below.</p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form" noValidate>
              <div className="form-group">
                <label htmlFor="new-password">New Password</label>
                <PasswordInput
                  id="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter at least 8 characters"
                  autoComplete="new-password"
                  autoFocus
                  showPassword={showPassword}
                  onToggleShow={() => setShowPassword((prev) => !prev)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirm-new-password">Confirm New Password</label>
                <PasswordInput
                  id="confirm-new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  autoComplete="new-password"
                  showPassword={showConfirmPassword}
                  onToggleShow={() => setShowConfirmPassword((prev) => !prev)}
                  className={confirmNewPassword && newPassword !== confirmNewPassword ? "input-error" : ""}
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

              <button
                type="submit"
                className="btn btn-primary auth-submit-btn"
                disabled={loading}
              >
                {loading ? (
                  <span className="btn-loading-content">
                    <span className="spinner" />
                    Updating password...
                  </span>
                ) : (
                  "Update Password"
                )}
              </button>
            </form>
          </>
        )}

        <div className="auth-footer-prompt">
          <p>
            Remember your password?{" "}
            <Link to="/login" className="auth-link-btn">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
