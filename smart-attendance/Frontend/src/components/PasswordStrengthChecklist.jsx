import { useMemo } from "react";
import { CheckIcon } from "./Icons";
import { evaluatePasswordRules } from "../utils/passwordValidation";

export default function PasswordStrengthChecklist({
  password = "",
  confirmPassword,
  showMatch = false
}) {
  const items = useMemo(() => {
    const r = evaluatePasswordRules(password);
    const list = [
      { id: "len", label: "At least 8 characters", met: r.minLength },
      { id: "upper", label: "Uppercase letter (A-Z)", met: r.hasUpper },
      { id: "lower", label: "Lowercase letter (a-z)", met: r.hasLower },
      { id: "num", label: "At least one number (0-9)", met: r.hasNumber },
      { id: "sym", label: "Special character (!@#$%^&*)", met: r.hasSpecial }
    ];

    if (showMatch) {
      list.push({
        id: "match",
        label: "Passwords match",
        met: Boolean(confirmPassword && password === confirmPassword)
      });
    }

    return list;
  }, [password, confirmPassword, showMatch]);

  return (
    <div className="password-criteria-box">
      <span className="criteria-title">Password Requirements</span>
      <div className="criteria-grid">
        {items.map((item) => (
          <div key={item.id} className={`criteria-item ${item.met ? "met" : ""}`}>
            <span className="criteria-icon">
              {item.met ? <CheckIcon size={12} /> : <span className="criteria-dot" />}
            </span>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
