import { Link } from "react-router-dom";
import DocumentPageLayout from "../components/DocumentPageLayout";

export default function Support() {
  return (
    <DocumentPageLayout
      eyebrow="Help & Assistance"
      title="Support & Contact"
      subtitle="Get assistance with classroom setup, spreadsheet pairing, or technical issues."
      disclaimer="Google Sheets™ is a trademark of Google LLC. Smart Attendance System is an independent application."
    >
      <section>
        <h2>Getting Assistance</h2>
        <p>
          If you encounter technical issues with class synchronization, Add-on pairing, or QR code dispatch, please check our{" "}
          <Link to="/faq">FAQ guide</Link> first.
        </p>
      </section>

      <section>
        <h2>Contact Information</h2>
        <div className="support-card">
          <div className="support-row">
            <span className="support-label">Developer Support Email</span>
            <strong>msakhuja22@gmail.com</strong>
          </div>
          <div className="support-row">
            <span className="support-label">Operating Hours</span>
            <strong>Monday – Friday, 9:00 AM – 6:00 PM (IST)</strong>
          </div>
          <div className="support-row">
            <span className="support-label">Expected Response Time</span>
            <strong>Within 24 business hours</strong>
          </div>
        </div>
      </section>

      <section>
        <h2>Common Troubleshooting Steps</h2>
        <ul>
          <li>
            <strong>Add-on status says &quot;Not Connected&quot;:</strong> Open your Google Sheet → Extensions → Smart Attendance → Connect Smart Attendance, and generate a new 6-character code on the website.
          </li>
          <li>
            <strong>Command Bridge Timeout:</strong> Ensure the Smart Attendance System Add-on sidebar is open in your Google Sheet while initializing sessions or dispatching emails.
          </li>
        </ul>
      </section>
    </DocumentPageLayout>
  );
}
