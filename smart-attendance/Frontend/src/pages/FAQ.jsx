import { useState } from "react";
import DocumentPageLayout from "../components/DocumentPageLayout";

const FAQS = [
  {
    q: "How does Smart Attendance System work with Google Sheets™?",
    a: "Smart Attendance System uses a Google Sheets™ Editor Add-on that links your spreadsheet to our web platform. When you trigger attendance or fetch rosters from the web app, commands are queued and executed inside your Sheet."
  },
  {
    q: "Do I need to host a separate Google Apps Script Web App?",
    a: "No. The system uses our integrated Command Bridge architecture. You install the Editor Add-on once and pair it using a single-use pairing code."
  },
  {
    q: "How do students scan QR codes?",
    a: "Teachers generate and email personalized QR badges to students directly from the session portal. Students present their QR badge to the teacher's camera scanner, which verifies the session and marks attendance."
  },
  {
    q: "What happens if an email fails during dispatch?",
    a: "The system automatically retries failed email dispatches up to 3 times. The live progress bar reports sent, failed, pending, and retrying counts."
  },
  {
    q: "Can I disconnect a Google Sheet from my account?",
    a: "Yes. Visit Account Settings in the web portal or use the Disconnect option in the Google Sheets™ Add-on sidebar."
  }
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <DocumentPageLayout
      eyebrow="Help Center"
      title="Frequently Asked Questions"
      subtitle="Clear answers to common questions about Smart Attendance System workflows and integrations."
      disclaimer="Google Sheets™ is a trademark of Google LLC. Smart Attendance System is an independent application."
    >
      <div className="faq-list">
        {FAQS.map((faq, index) => {
          const isOpen = openIndex === index;
          return (
            <div key={faq.q} className={`faq-item ${isOpen ? "open" : ""}`}>
              <button
                type="button"
                className="faq-trigger"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
              >
                <span>{faq.q}</span>
                <span className="faq-toggle-symbol" aria-hidden="true">
                  {isOpen ? "−" : "+"}
                </span>
              </button>
              {isOpen && <p className="faq-answer">{faq.a}</p>}
            </div>
          );
        })}
      </div>
    </DocumentPageLayout>
  );
}
