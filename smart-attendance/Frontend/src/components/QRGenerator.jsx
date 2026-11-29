import { useState, useRef, useEffect } from "react";
import QRCode from "qrcode";
import { sendEmails, getEmailQueueStatus } from "../services/api";
import { AlertTriangleIcon, CheckCircleIcon, SendIcon } from "./Icons";

async function runConcurrent(tasks, limit) {
  const results = [];
  let i = 0;

  async function run() {
    while (i < tasks.length) {
      const idx = i++;
      results[idx] = await tasks[idx]();
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, tasks.length) }, () => run())
  );

  return results;
}

export default function QRGenerator({
  students,
  className,
  date,
  sessionId,
  onComplete
}) {
  const mountedRef = useRef(true);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [queueStats, setQueueStats] = useState({
    sent: 0,
    failed: 0,
    pending: 0,
    retrying: 0,
    total: 0
  });
  const [result, setResult] = useState(null);
  const [phase, setPhase] = useState("idle");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function generateQRCodes() {
    const qrStudents = new Array(students.length);
    let done = 0;

    const tasks = students.map((student, index) => async () => {
      const payload = JSON.stringify({
        className,
        rollNumber: student.roll,
        date,
        sessionId
      });

      const qr = await QRCode.toDataURL(payload, {
        width: 300,
        margin: 2,
        errorCorrectionLevel: "M"
      });

      qrStudents[index] = {
        roll: student.roll,
        name: student.name,
        email: student.email,
        qrBase64: qr
      };

      done++;
      if (mountedRef.current) {
        const generationProgress =
          students.length > 0 ? Math.round((done / students.length) * 100) : 100;
        setProgress(Math.min(100, generationProgress));
      }
    });

    await runConcurrent(tasks, 5);
    return qrStudents.filter(Boolean);
  }

  async function monitorEmailQueue() {
    let total = students.length;

    while (mountedRef.current) {
      try {
        const status = await getEmailQueueStatus({ sessionId });
        if (!mountedRef.current) return null;

        const queueTotal = Number(status.total || 0);
        if (queueTotal > 0) total = queueTotal;

        const sent = Number(status.sent || 0);
        const failed = Number(status.failed || 0);
        const pending = Number(status.pending || 0);
        const retryPending = Number(status.retryPending || 0);

        const emailProgress =
          total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0;

        setProgress(emailProgress);
        setQueueStats({ sent, failed, pending, retrying: retryPending, total });

        const queueFinished =
          status.complete === true ||
          (pending === 0 && retryPending === 0 && Number(status.sending || 0) === 0);

        if (queueFinished) {
          const finalProgress =
            total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 100;
          setProgress(finalProgress);
          return { total, sent, failed };
        }

        await new Promise((resolve) => setTimeout(resolve, 4000));
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
    return null;
  }

  async function handleDispatch() {
    if (!students || students.length === 0) {
      setResult({ error: "No students available." });
      return;
    }
    if (!className) {
      setResult({ error: "Class name is missing." });
      return;
    }
    if (!sessionId) {
      setResult({ error: "Attendance session is missing." });
      return;
    }

    try {
      setSending(true);
      setResult(null);
      setProgress(0);
      setPhase("generating");

      const qrStudents = await generateQRCodes();
      if (!mountedRef.current) return;

      if (!qrStudents.length) {
        throw new Error("No QR codes could be generated.");
      }

      setProgress(100);
      setPhase("sending");
      setProgress(0);

      const queueResponse = await sendEmails({
        className,
        date,
        sessionId,
        students: qrStudents
      });

      if (!queueResponse || queueResponse.status !== "success") {
        throw new Error(queueResponse?.message || "Unable to create email queue.");
      }

      const finalResult = await monitorEmailQueue();
      if (!mountedRef.current || !finalResult) return;

      setResult({
        sent: finalResult.sent,
        failed: finalResult.failed,
        total: finalResult.total
      });

      if (onComplete) {
        onComplete();
      }
    } catch (error) {
      if (mountedRef.current) {
        setResult({
          error: error.message || "Something went wrong."
        });
      }
    } finally {
      if (mountedRef.current) {
        setSending(false);
        setPhase("idle");
      }
    }
  }

  return (
    <div className="qr-dispatch-box">
      <div className="dispatch-header">
        <div>
          <h3>Send QR Codes</h3>
          <p>{students.length} students will receive personalized QR badges.</p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={handleDispatch}
          disabled={sending}
        >
          <SendIcon size={15} />
          <span>{sending ? "Sending..." : "Generate & Send"}</span>
        </button>
      </div>

      {sending && (
        <div className="progress-container">
          <div className="progress-text">
            <span>
              {phase === "generating"
                ? "Generating QR badges..."
                : "Sending QR emails via Google Add-on..."}
            </span>
            <span>{progress}%</span>
          </div>

          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>

          {phase === "sending" && (
            <div className="queue-breakdown">
              <span>
                Sent: <strong>{queueStats.sent}</strong> / {queueStats.total}
              </span>
              <span>
                Failed: <strong>{queueStats.failed}</strong>
              </span>
              <span>
                Pending: <strong>{queueStats.pending}</strong>
              </span>
              {queueStats.retrying > 0 && (
                <span>
                  Retrying: <strong>{queueStats.retrying}</strong>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {result && !result.error && (
        <div className={`dispatch-result ${result.failed > 0 ? "has-warnings" : ""}`}>
          <div className="dispatch-result-header">
            {result.failed === 0 ? (
              <CheckCircleIcon size={18} />
            ) : (
              <AlertTriangleIcon size={18} />
            )}
            <h3>
              {result.failed === 0
                ? "All QR emails sent successfully"
                : "QR email sending completed with warnings"}
            </h3>
          </div>

          <div className="dispatch-result-stats">
            <div>
              <span>Total</span>
              <strong>{result.total}</strong>
            </div>
            <div className="stat-sent">
              <span>Sent</span>
              <strong>{result.sent}</strong>
            </div>
            <div className={result.failed > 0 ? "stat-failed" : ""}>
              <span>Failed</span>
              <strong>{result.failed}</strong>
            </div>
          </div>

          {result.failed > 0 && (
            <p className="dispatch-warning-note">
              Some emails could not be delivered after automatic retry attempts.
            </p>
          )}
        </div>
      )}

      {result?.error && (
        <div className="alert error" role="alert">
          <AlertTriangleIcon size={16} />
          <span>{result.error}</span>
        </div>
      )}
    </div>
  );
}
