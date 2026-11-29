export default function DocumentPageLayout({
  eyebrow = "Documentation",
  title,
  subtitle,
  lastUpdated,
  children,
  disclaimer = "Google Sheets™ and Google Workspace™ are trademarks of Google LLC. Smart Attendance System is an independent application designed for use with Google Sheets™."
}) {
  return (
    <div className="legal-page">
      <article className="legal-container">
        <header className="legal-header">
          <span className="legal-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          {subtitle && <p className="legal-subtitle">{subtitle}</p>}
          {lastUpdated && <p className="last-updated">Last Updated: {lastUpdated}</p>}
        </header>

        <div className="legal-body">{children}</div>

        <footer className="legal-footer-disclaimer">{disclaimer}</footer>
      </article>
    </div>
  );
}
