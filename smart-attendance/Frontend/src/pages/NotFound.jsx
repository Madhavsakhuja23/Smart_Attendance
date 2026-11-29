import { Link } from "react-router-dom";
import BrandLogo from "../components/BrandLogo";

export default function NotFound() {
  return (
    <div className="auth-page-container">
      <div className="auth-card not-found-card">
        <div className="auth-brand-header">
          <BrandLogo className="auth-logo-badge" />
        </div>

        <div className="not-found-icon">404</div>
        <h1 className="not-found-title">Page Not Found</h1>
        <p className="not-found-description">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>

        <div className="not-found-actions">
          <Link to="/dashboard" className="btn btn-primary not-found-home-btn">
            Go to Dashboard
          </Link>
          <Link to="/login" className="btn btn-secondary not-found-login-btn">
            Sign In
          </Link>
        </div>

        <div className="not-found-links">
          <Link to="/support">Support</Link>
          <span className="not-found-dot">·</span>
          <Link to="/faq">FAQ</Link>
          <span className="not-found-dot">·</span>
          <Link to="/about">About</Link>
        </div>
      </div>
    </div>
  );
}
