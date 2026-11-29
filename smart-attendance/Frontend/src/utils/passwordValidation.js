export function evaluatePasswordRules(password = "") {
  return {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password)
  };
}

export function isPasswordStrong(password = "") {
  const r = evaluatePasswordRules(password);
  return r.minLength && r.hasUpper && r.hasLower && r.hasNumber && r.hasSpecial;
}
