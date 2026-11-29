import DocumentPageLayout from "../components/DocumentPageLayout";

export default function Cookies() {
  return (
    <DocumentPageLayout
      eyebrow="Browser Storage"
      title="Cookie Policy"
      lastUpdated="September 15, 2026"
      disclaimer="Smart Attendance System is an independent software application designed for integration with Google Sheets™."
    >
      <section>
        <h2>1. What Are Cookies & Local Storage</h2>
        <p>
          Cookies and browser web storage (such as <code>sessionStorage</code> and <code>localStorage</code>) are standard browser features used to store temporary state on your device while navigating web applications.
        </p>
      </section>

      <section>
        <h2>2. How We Use Browser Storage</h2>
        <p>Smart Attendance System uses browser storage strictly for essential operational purposes:</p>
        <ul>
          <li>
            <strong>Authentication Token (sessionStorage):</strong> Holds your active JWT session token to keep you signed in securely while browsing the platform.
          </li>
          <li>
            <strong>User Profile Cache:</strong> Temporarily caches active session state to reduce redundant network roundtrips.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Third-Party Tracking & Advertising</h2>
        <p>
          We do <strong>NOT</strong> use third-party tracking cookies, Google Analytics, advertising network cookies, or cross-site behavioral tracking scripts. Our public documentation and policy pages load cleanly without intrusive cookie banners.
        </p>
      </section>
    </DocumentPageLayout>
  );
}
