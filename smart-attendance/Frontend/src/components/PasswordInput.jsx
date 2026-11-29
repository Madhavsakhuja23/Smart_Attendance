import { useState } from "react";
import { CopyIcon, EyeIcon, EyeOffIcon } from "./Icons";

export default function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  autoFocus = false,
  required = false,
  className = "",
  showPassword: controlledShow,
  onToggleShow,
  onCopy
}) {
  const [internalShow, setInternalShow] = useState(false);
  const isShown = controlledShow !== undefined ? controlledShow : internalShow;

  const toggleVisibility = () => {
    if (onToggleShow) {
      onToggleShow();
    } else {
      setInternalShow((prev) => !prev);
    }
  };

  const hasCopyButton = Boolean(onCopy && value);

  return (
    <div className={`password-input-wrapper ${hasCopyButton ? "has-copy" : ""}`}>
      <input
        id={id}
        type={isShown ? "text" : "password"}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        required={required}
        className={className}
      />
      {hasCopyButton && (
        <button
          type="button"
          className="password-copy-btn"
          onClick={onCopy}
          title="Copy password"
          aria-label="Copy password"
          tabIndex={-1}
        >
          <CopyIcon size={15} />
        </button>
      )}
      <button
        type="button"
        className="password-toggle-btn"
        onClick={toggleVisibility}
        title={isShown ? "Hide password" : "Show password"}
        aria-label={isShown ? "Hide password" : "Show password"}
        tabIndex={-1}
      >
        {isShown ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
      </button>
    </div>
  );
}
