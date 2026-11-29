import { useState } from "react";
import { Link } from "react-router-dom";
import { forgotPassword } from "../api/backendApi";
import BrandLogo from "./BrandLogo";
import { AlertTriangleIcon, MailIcon } from "./Icons";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    try {
      setLoading(true);
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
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
          <p className="auth-subtitle">Password Recovery</p>
        </div>

        {sent ? (
          <div className="reset-sent-container">
            <div className="reset-sent-badge">
              <MailIcon size={28} />
            </div>
            <h2 className="reset-sent-title">Check Your Email</h2>
            <p className="reset-sent-description">
              If an account with <strong>{email}</strong> exists, we've sent a
              password reset link. The link will expire in 15 minutes.
            </p>
            <p className="reset-sent-hint">
              Didn't receive it? Check your spam folder or try again.
            </p>
            <button
              type="button"
              className="btn btn-ghost reset-resend-btn"
              onClick={() => setSent(false)}
            >
              Try a different email
            </button>
          </div>
        ) : (
          <>
            <div className="reset-instructions">
              <p>
                Enter the email address associated with your account and we'll
                send you a link to reset your password.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form" noValidate>
              <div className="form-group">
                <label htmlFor="forgot-email">Work / University Email</label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@university.edu"
                  autoComplete="email"
                  autoFocus
                  required
                />
              </div>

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
                    Sending reset link...
                  </span>
                ) : (
                  "Send Reset Link"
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
