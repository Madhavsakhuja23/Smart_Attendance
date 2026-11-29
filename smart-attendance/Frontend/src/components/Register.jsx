import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { registerTeacher } from "../api/backendApi";
import BrandLogo from "./BrandLogo";
import PasswordInput from "./PasswordInput";
import PasswordStrengthChecklist from "./PasswordStrengthChecklist";
import { isPasswordStrong } from "../utils/passwordValidation";
import { AlertTriangleIcon } from "./Icons";

export default function Register({ onRegister, onSwitchToLogin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isPasswordValid = useMemo(() => isPasswordStrong(password), [password]);

  const isEmailFormatValid = useMemo(() => {
    if (!email) return true;
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim());
  }, [email]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError("All fields are required.");
      return;
    }

    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim())) {
      setError("Please enter a valid email address (e.g., name@university.edu).");
      return;
    }

    if (!isPasswordValid) {
      setError("Password must meet all security criteria below.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const res = await registerTeacher(
        name.trim(),
        email.trim(),
        password,
        confirmPassword
      );
      sessionStorage.setItem("token", res.token);
      onRegister(res.teacher);
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-container">
      <div className="auth-card register-card">
        <div className="auth-brand-header">
          <BrandLogo className="auth-logo-badge" />
          <h1 className="auth-title">Smart Attendance</h1>
          <p className="auth-subtitle">Create Your Faculty Account</p>
        </div>

        <div className="auth-tab-switch" role="tablist">
          <button
            type="button"
            className="auth-tab"
            role="tab"
            aria-selected="false"
            onClick={onSwitchToLogin}
          >
            Sign In
          </button>
          <button
            type="button"
            className="auth-tab active"
            role="tab"
            aria-selected="true"
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Dr. Jane Smith"
              autoComplete="name"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jsmith@university.edu"
              className={email && !isEmailFormatValid ? "input-error" : ""}
              autoComplete="email"
              required
            />
            {email && !isEmailFormatValid && (
              <span className="field-hint error-hint">Please enter a valid email format</span>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="reg-password">Password</label>
              <PasswordInput
                id="reg-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create strong password"
                autoComplete="new-password"
                showPassword={showPassword}
                onToggleShow={() => setShowPassword((prev) => !prev)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-confirm-password">Confirm Password</label>
              <PasswordInput
                id="reg-confirm-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className={confirmPassword && password !== confirmPassword ? "input-error" : ""}
                autoComplete="new-password"
                showPassword={showConfirmPassword}
                onToggleShow={() => setShowConfirmPassword((prev) => !prev)}
                required
              />
            </div>
          </div>

          {confirmPassword && password !== confirmPassword && (
            <div className="field-hint error-hint">Passwords do not match</div>
          )}

          <PasswordStrengthChecklist password={password} />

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
                Creating Account...
              </span>
            ) : (
              "Create Account"
            )}
          </button>
        </form>

        <div className="auth-footer-prompt">
          <p>
            Already have an account?{" "}
            <button
              type="button"
              className="auth-link-btn"
              onClick={onSwitchToLogin}
            >
              Sign in here
            </button>
          </p>
        </div>

        <div className="auth-legal-note">
          By registering, you agree to our{" "}
          <Link to="/terms">Terms of Service</Link> and{" "}
          <Link to="/privacy">Privacy Policy</Link>.
        </div>
      </div>
    </div>
  );
}
