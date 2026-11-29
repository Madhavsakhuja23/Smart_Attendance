import DocumentPageLayout from "../components/DocumentPageLayout";
import { SMART_ATTENDANCE_ADDON_URL } from "../config";
import { ExternalLinkIcon } from "../components/Icons";

export default function GoogleSheets() {
  return (
    <DocumentPageLayout
      eyebrow="Workspace Integration"
      title="Smart Attendance System for Google Sheets™"
      subtitle="Learn how Smart Attendance connects securely with your Google Spreadsheets."
    >
      <div className="legal-cta-row">
        <a
          href={SMART_ATTENDANCE_ADDON_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
          <span>Install Add-on from Google Workspace Marketplace</span>
          <ExternalLinkIcon size={15} />
        </a>
      </div>

      <section>
        <h2>How the Add-on Integration Works</h2>
        <p>
          The Smart Attendance System Google Sheets™ Add-on acts as a background command listener. Once paired with your account,
          it processes pending commands (such as fetching student lists, initializing attendance columns, or recording present students) and writes directly inside your Google Sheet.
        </p>
      </section>

      <section>
        <h2>Setup Instructions</h2>
        <ol>
          <li>Open your Google Spreadsheet containing class rosters (each sheet tab named after a class).</li>
          <li>Go to <strong>Extensions → Smart Attendance → Connect Smart Attendance</strong> inside Google Sheets™.</li>
          <li>Sign in on the Smart Attendance System Web Portal and navigate to the Setup workflow.</li>
          <li>Click <strong>Generate Pairing Code</strong> on the website and enter the 6-character code inside the Google Sheets™ Add-on sidebar.</li>
          <li>Click <strong>Pair Add-on</strong> to link your spreadsheet securely.</li>
        </ol>
      </section>

      <section>
        <h2>Spreadsheet Structure Guidelines</h2>
        <p>
          Each sheet tab should represent a class with column headers: <strong>Roll No</strong>, <strong>Name</strong>, <strong>Email</strong>.
        </p>
      </section>
    </DocumentPageLayout>
  );
}
