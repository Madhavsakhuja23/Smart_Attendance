import { useState } from "react";
import { Link } from "react-router-dom";
import { loginTeacher } from "../api/backendApi";
import BrandLogo from "./BrandLogo";
import PasswordInput from "./PasswordInput";
import { AlertTriangleIcon } from "./Icons";

export default function Login({ onLogin, onSwitchToRegister }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    try {
      setLoading(true);
      const res = await loginTeacher(email.trim(), password);
      sessionStorage.setItem("token", res.token);
      onLogin(res.teacher);
    } catch (err) {
      setError(err.message || "Failed to sign in. Please check your credentials.");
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
          <p className="auth-subtitle">Institutional Attendance Portal</p>
        </div>

        <div className="auth-tab-switch" role="tablist">
          <button
            type="button"
            className="auth-tab active"
            role="tab"
            aria-selected="true"
          >
            Sign In
          </button>
          <button
            type="button"
            className="auth-tab"
            role="tab"
            aria-selected="false"
            onClick={onSwitchToRegister}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="login-email">Work / University Email</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@university.edu"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your account password"
              autoComplete="current-password"
              showPassword={showPassword}
              onToggleShow={() => setShowPassword((prev) => !prev)}
              required
            />
          </div>

          <div className="forgot-password-row">
            <Link to="/forgot-password" className="auth-link-btn forgot-password-link">
              Forgot password?
            </Link>
          </div>

          {error && (
            <div className="alert error auth-alert" role="alert">
              <AlertTriangleIcon size={16} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary auth-submit-btn" disabled={loading}>
            {loading ? (
              <span className="btn-loading-content">
                <span className="spinner" />
                Signing in...
              </span>
            ) : (
              "Sign In"
            )}
          </button>
        </form>

        <div className="auth-footer-prompt">
          <p>
            Don't have an account?{" "}
            <button
              type="button"
              className="auth-link-btn"
              onClick={onSwitchToRegister}
            >
              Register here
            </button>
          </p>
        </div>

        <div className="auth-legal-note">
          By signing in, you agree to our{" "}
          <Link to="/terms">Terms of Service</Link> and{" "}
          <Link to="/privacy">Privacy Policy</Link>.
        </div>
      </div>
    </div>
  );
}
