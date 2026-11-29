import DocumentPageLayout from "../components/DocumentPageLayout";

export default function About() {
  return (
    <DocumentPageLayout
      eyebrow="Product Overview"
      title="About Smart Attendance System"
      subtitle="Modernizing classroom attendance with Google Sheets™ native ownership and cryptographic QR verification."
    >
      <section>
        <h2>Our Mission</h2>
        <p>
          Smart Attendance System was built to eliminate paper-based roll calls and tedious manual data entry.
          By seamlessly bridging Google Sheets™ with real-time web tools, educators save valuable classroom time
          while maintaining total control over their student records.
        </p>
      </section>

      <section>
        <h2>Core Capabilities</h2>
        <ul>
          <li>
            <strong>Google Sheets™ Native Integration:</strong> Roster data stays in your spreadsheet; attendance is recorded directly into your sheet tabs.
          </li>
          <li>
            <strong>Instant QR Attendance:</strong> High-speed camera scanner verifies and marks attendance in seconds with duplicate scan protection.
          </li>
          <li>
            <strong>Automated Email Dispatch:</strong> Generate and distribute personalized QR badges to students via queued delivery with automatic retries.
          </li>
          <li>
            <strong>Secure Command Bridge:</strong> Enterprise-grade architecture featuring salted SHA-256 pairing keys, Redis caching, and JWT protection.
          </li>
        </ul>
      </section>
    </DocumentPageLayout>
  );
}
