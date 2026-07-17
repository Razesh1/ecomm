const commonWeakPasswords = new Set([
  "123456",
  "change_me",
  "changeme",
  "password",
  "qwerty123",
  "qwerty@123",
  "rajesh@123",
  "secretkey",
]);

export const basePasswordMinLength = 8;
export const privilegedPasswordMinLength = 12;

const buildPasswordRegex = (minLength) =>
  new RegExp(`^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{${minLength},}$`);

export const isStrongPassword = (value, { minLength = basePasswordMinLength } = {}) => {
  const password = String(value ?? "");
  if (commonWeakPasswords.has(password.trim().toLowerCase())) {
    return false;
  }
  return buildPasswordRegex(minLength).test(password);
};

export const getPasswordPolicyMessage = ({ minLength = basePasswordMinLength } = {}) =>
  `Password must be ${minLength}+ chars and include upper, lower, number, and symbol.`;

export const requiresPrivilegedPasswordPolicy = (role) =>
  ["admin", "super_admin"].includes(String(role || "").trim().toLowerCase());
