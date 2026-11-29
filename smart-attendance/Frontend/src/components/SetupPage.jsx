import { useEffect, useState, useRef, useCallback } from "react";
import {
  generatePairingCode,
  getAddonConnectionStatus,
  createAttendanceCommand,
  getAttendanceCommandResult
} from "../services/api";
import { SMART_ATTENDANCE_ADDON_URL, YOUTUBE_TUTORIAL_URL } from "../config";
import { useToast } from "../context/useToast";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  InfoIcon,
  KeyIcon,
  PlayCircleIcon,
  SlidersIcon,
  SpreadsheetIcon
} from "./Icons";

export default function SetupPage({
  teacher,
  onSetupComplete,
  onGoToDashboard
}) {
  const { showToast } = useToast();
  const mountedRef = useRef(true);

  const [pairingCode, setPairingCode] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  const [connected, setConnected] = useState(false);
  const [connectionInfo, setConnectionInfo] = useState(null);

  const [loadingCode, setLoadingCode] = useState(false);
  const [checkingConnection, setCheckingConnection] = useState(true);
  const [error, setError] = useState("");

  const verifyAddonConnection = useCallback(async (isActive) => {
    try {
      const result = await getAddonConnectionStatus();

      if (!isActive()) return;

      if (!result.connected) {
        setConnected(false);
        setConnectionInfo(null);
        return;
      }

      setConnected(true);

      const command = await createAttendanceCommand("SYNC_CLASSES", {});
      if (!command?.commandId) {
        throw new Error("Unable to start class synchronization.");
      }

      let commandResult = null;
      const maxAttempts = 40;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (!isActive()) return;

        commandResult = await getAttendanceCommandResult(command.commandId);
        if (commandResult.commandStatus === "COMPLETED") break;
        if (commandResult.commandStatus === "FAILED") {
          throw new Error(commandResult.errorMessage || "Class synchronization failed.");
        }
      }

      if (!isActive()) return;

      if (!commandResult || commandResult.commandStatus !== "COMPLETED") {
        throw new Error(
          "Class synchronization timed out. Please make sure the Smart Attendance add-on is open in Google Sheets."
        );
      }

      const syncedClasses = commandResult.result?.classes || [];
      const updatedTeacherData = {
        ...(result.teacher || {}),
        classes: syncedClasses,
        setupCompleted: true,
        googleConnected: true
      };

      setConnectionInfo(updatedTeacherData);
      setConnected(true);

      if (typeof onSetupComplete === "function") {
        onSetupComplete({
          connected: true,
          teacher: updatedTeacherData
        });
      }
    } catch (err) {
      if (isActive()) {
        setError(err.message || "Unable to check connection.");
      }
    } finally {
      if (isActive()) {
        setCheckingConnection(false);
      }
    }
  }, [onSetupComplete]);

  const checkConnection = () => {
    setCheckingConnection(true);
    setError("");
    verifyAddonConnection(() => mountedRef.current);
  };

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    (async () => {
      await verifyAddonConnection(() => active && mountedRef.current);
    })();
    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, [verifyAddonConnection]);

  const handleGenerateCode = async () => {
    setLoadingCode(true);
    setError("");

    try {
      const result = await generatePairingCode();
      setPairingCode(result.pairingCode);
      setExpiresAt(result.expiresAt);
    } catch (err) {
      setError(err.message || "Unable to generate pairing code.");
    } finally {
      setLoadingCode(false);
    }
  };

  const handleCopyCode = () => {
    if (!pairingCode) return;
    navigator.clipboard.writeText(pairingCode).then(() => {
      setCopiedCode(true);
      showToast("Pairing code copied to clipboard", "info");
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  return (
    <div className="setup-page">
      <div className="setup-container">
        {/* Welcome Banner */}
        <section className="setup-welcome-card">
          <div className="setup-welcome-icon">
            <SpreadsheetIcon size={24} />
          </div>
          <div className="setup-welcome-body">
            <span className="welcome-label">ONBOARDING WORKFLOW</span>
            <h2>Welcome, {teacher.name?.split(" ")[0]}</h2>
            <p>
              Pair your Google Spreadsheet with Smart Attendance in three steps to begin syncing rosters and managing sessions.
            </p>
          </div>
        </section>

        {error && (
          <div className="alert error" role="alert">
            <AlertTriangleIcon size={16} />
            <span>{error}</span>
          </div>
        )}

        {connected ? (
          <section className="setup-steps-card">
            <div className="setup-steps-heading">
              <div className="section-icon sheets-icon-badge">
                <CheckCircleIcon size={20} />
              </div>
              <div>
                <h3>Setup Complete</h3>
                <p>Your Google Spreadsheet is paired and ready.</p>
              </div>
            </div>

            <div className="setup-connected-summary">
              <div className="setup-account-details">
                <div>
                  <span>Google Account</span>
                  <strong>{connectionInfo?.googleEmail || "—"}</strong>
                </div>
                <div>
                  <span>Spreadsheet</span>
                  <strong>{connectionInfo?.spreadsheetName || "—"}</strong>
                </div>
                <div style={{ gridColumn: "span 2" }}>
                  <span>Synchronized Classes</span>
                  <strong>
                    {connectionInfo?.classes?.length
                      ? connectionInfo.classes.join(", ")
                      : "No classes synchronized yet."}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: "20px" }}
                onClick={onGoToDashboard}
              >
                <span>Go to Dashboard</span>
                <ArrowRightIcon size={16} />
              </button>
            </div>
          </section>
        ) : (
          <section className="setup-steps-card">
            <div className="setup-steps-heading">
              <div className="section-icon">
                <SlidersIcon size={18} />
              </div>
              <div>
                <h3>Connect Google Sheets</h3>
                <p>Follow the three verification steps below to pair your sheet.</p>
              </div>
            </div>

            <div className="setup-steps-list">
              {/* STEP 1 */}
              <div className="setup-step">
                <div className="step-number">1</div>
                <div className="step-content">
                  <h4>Install Smart Attendance Add-on</h4>
                  <p>
                    Install and open the Smart Attendance System Add-on inside your target Google Spreadsheet.
                  </p>
                  <div className="setup-step-actions">
                    <a
                      href={SMART_ATTENDANCE_ADDON_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary"
                    >
                      <span>Open Google Workspace Marketplace</span>
                      <ExternalLinkIcon size={14} />
                    </a>
                    <a
                      href={YOUTUBE_TUTORIAL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary"
                    >
                      <PlayCircleIcon size={15} />
                      <span>Watch Video Guide</span>
                    </a>
                  </div>
                </div>
                <span className="step-status">Step 1</span>
              </div>

              {/* STEP 2 */}
              <div className="setup-step">
                <div className="step-number">2</div>
                <div className="step-content">
                  <h4>Generate Pairing Code</h4>
                  <p>
                    Generate a temporary 6-character code, then enter it into the Smart Attendance sidebar inside Google Sheets.
                  </p>
                  <div className="setup-step-actions">
                    <button
                      type="button"
                      onClick={handleGenerateCode}
                      disabled={loadingCode}
                      className="btn btn-primary"
                    >
                      <KeyIcon size={15} />
                      <span>{loadingCode ? "Generating..." : "Generate Pairing Code"}</span>
                    </button>
                  </div>

                  {pairingCode && (
                    <div className="pairing-code-box">
                      <div className="pairing-code-header">
                        <span className="pairing-code-label">Active Pairing Code</span>
                        <button
                          type="button"
                          className="copy-btn"
                          onClick={handleCopyCode}
                          title="Copy pairing code"
                        >
                          {copiedCode ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                          <span>{copiedCode ? "Copied" : "Copy Code"}</span>
                        </button>
                      </div>
                      <div className="pairing-code-display">{pairingCode}</div>
                      {expiresAt && (
                        <small className="pairing-code-expiry">
                          Expires at: {new Date(expiresAt).toLocaleString()}
                        </small>
                      )}
                    </div>
                  )}
                </div>
                <span className="step-status">{pairingCode ? "Generated" : "Step 2"}</span>
              </div>

              {/* STEP 3 */}
              <div className="setup-step">
                <div className="step-number">3</div>
                <div className="step-content">
                  <h4>Verify Connection</h4>
                  <p>
                    Once paired in Google Sheets, verify and import your class roster tabs here.
                  </p>
                  <div className="setup-step-actions">
                    <button
                      type="button"
                      onClick={checkConnection}
                      disabled={checkingConnection}
                      className="btn btn-primary"
                    >
                      {checkingConnection ? (
                        <span className="btn-loading-content">
                          <span className="spinner" />
                          <span>Checking...</span>
                        </span>
                      ) : (
                        <>
                          <CheckCircleIcon size={15} />
                          <span>Check Connection</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <span className="step-status">
                  {checkingConnection ? "Checking" : "Waiting"}
                </span>
              </div>
            </div>
          </section>
        )}

        {!connected && (
          <aside className="setup-info-banner">
            <div className="setup-info-icon">
              <InfoIcon size={18} />
            </div>
            <div>
              <strong>How to open the Add-on inside Google Sheets</strong>
              <p>
                Open your attendance spreadsheet, then click{" "}
                <strong>Extensions → Smart Attendance → Connect Smart Attendance</strong>. Enter the pairing code generated above and click{" "}
                <strong>Check Connection</strong>.
              </p>
              <a
                href={YOUTUBE_TUTORIAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="setup-guide-link"
              >
                <PlayCircleIcon size={14} />
                <span>Need help? View the setup walkthrough</span>
              </a>
            </div>
          </aside>
        )}

        {/* Account Info */}
        <section className="setup-account-card">
          <h4>Signed-In Account</h4>
          <div className="setup-account-details">
            <div>
              <span>Name</span>
              <strong>{teacher.name}</strong>
            </div>
            <div>
              <span>Account ID</span>
              <strong className="monospace-tag">{teacher.teacherId}</strong>
            </div>
            <div>
              <span>Email</span>
              <strong>{teacher.email}</strong>
            </div>
            <div>
              <span>Status</span>
              <strong className="setup-status-active">Active</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
