import { useState, useEffect } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import { resetPassword } from "../api/backendApi";
import BrandLogo from "./BrandLogo";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const routeParams = useParams();
  const navigate = useNavigate();

  // Extract token from query parameter (?token=...) with fallback to path parameter (/:token)
  const token = searchParams.get("token") || routeParams.token || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(5);

  // Auto-redirect to login after successful reset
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

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      await resetPassword(token, newPassword);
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
        {/* Brand Header */}
        <div className="auth-brand-header">
          <BrandLogo className="auth-logo-badge" />
          <h1 className="auth-title">Smart Attendance</h1>
          <p className="auth-subtitle">Set New Password</p>
        </div>

        {!token ? (
          <div className="reset-sent-container">
            <div className="reset-sent-icon">⚠</div>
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
            <div className="reset-sent-icon">✅</div>
            <h2 className="reset-sent-title">Password Updated!</h2>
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
              <p>Enter your new password below. Make sure it is at least 8 characters long.</p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form" noValidate>
              <div className="form-group">
                <label htmlFor="new-password">NEW PASSWORD</label>
                <div className="password-input-wrapper">
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter at least 8 characters"
                    autoComplete="new-password"
                    autoFocus
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    title={showPassword ? "Hide password" : "Show password"}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showPassword ? "👁️" : "👁️‍🗨️"}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="confirm-new-password">CONFIRM NEW PASSWORD</label>
                <div className="password-input-wrapper">
                  <input
                    id="confirm-new-password"
                    type={showPassword ? "text" : "password"}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              {/* Password Requirements Checklist */}
              <div className="password-requirements">
                <p className="requirements-title">Password Requirements:</p>
                <ul>
                  <li className={newPassword.length >= 8 ? "met" : ""}>At least 8 characters</li>
                  <li className={/[A-Z]/.test(newPassword) ? "met" : ""}>One uppercase letter (A-Z)</li>
                  <li className={/[a-z]/.test(newPassword) ? "met" : ""}>One lowercase letter (a-z)</li>
                  <li className={/[0-9]/.test(newPassword) ? "met" : ""}>One number (0-9)</li>
                  <li className={/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(newPassword) ? "met" : ""}>One special character</li>
                </ul>
              </div>

              {error && (
                <div className="alert error auth-alert" role="alert">
                  <span>⚠ {error}</span>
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

        {/* Back to Login */}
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
