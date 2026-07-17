import { useEffect, useMemo, useRef, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/authContext";
import "./ForcePasswordChange.css";
import { apiFetch } from "../config/api";

const privilegedRoles = new Set(["admin", "super_admin"]);

const ForcePasswordChange = () => {
  const { user, token, loading: authLoading, fetchNewAccessToken, logout } =
    useContext(AuthContext);
  const navigate = useNavigate();

  const latestUserRef = useRef(user);
  useEffect(() => {
    latestUserRef.current = user;
  }, [user]);

  const minPasswordLength = privilegedRoles.has(user?.role) ? 12 : 8;

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const handleCapsLock = (e) => {
    if (!e?.getModifierState) return;
    setCapsLockOn(Boolean(e.getModifierState("CapsLock")));
  };

  const passwordChecks = useMemo(() => {
    const hasLower = /[a-z]/.test(newPassword);
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasNumber = /\d/.test(newPassword);
    const hasSymbol = /[^A-Za-z0-9]/.test(newPassword);

    return {
      length: newPassword.length >= minPasswordLength,
      mixedCase: hasLower && hasUpper,
      number: hasNumber,
      symbol: hasSymbol,
    };
  }, [minPasswordLength, newPassword]);

  const strengthScore = useMemo(() => {
    const checks = Object.values(passwordChecks);
    return checks.reduce((acc, ok) => acc + (ok ? 1 : 0), 0);
  }, [passwordChecks]);

  const strengthMeta = useMemo(() => {
    if (!newPassword) return { label: "Enter a new password", tone: "neutral" };
    if (strengthScore <= 1) return { label: "Weak", tone: "danger" };
    if (strengthScore === 2) return { label: "Fair", tone: "warning" };
    if (strengthScore === 3) return { label: "Good", tone: "good" };
    return { label: "Strong", tone: "strong" };
  }, [newPassword, strengthScore]);

  const canSubmit =
    !authLoading &&
    !loading &&
    Boolean(token) &&
    currentPassword.trim().length > 0 &&
    newPassword.length >= minPasswordLength &&
    confirmNewPassword.length > 0 &&
    newPassword === confirmNewPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setError("Please fill out all fields.");
      return;
    }

    if (newPassword.length < minPasswordLength) {
      setError(`New password must be at least ${minPasswordLength} characters.`);
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    try {
      setLoading(true);

      const res = await apiFetch("/api/admin/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Failed to update password");
      }

      setSuccess(data.message || "Password updated successfully");

      // Refresh token after password change
      await fetchNewAccessToken();

      // Redirect after short delay
      setTimeout(() => {
        const role = latestUserRef.current?.role;
        navigate(role === "admin" || role === "super_admin" ? "/admin/dashboard" : "/");
      }, 1500);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      setError("");
      setSuccess("");
      await logout?.();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="forcePasswordPage">
      <div className="forcePasswordShell">
        <div className="forcePasswordCard" role="region" aria-label="Change password">
          <div className="forcePasswordHeader">
            <div className="forcePasswordIcon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path
                  d="M7.5 10V8.25a4.5 4.5 0 0 1 9 0V10"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M6.5 10h11a2 2 0 0 1 2 2v6.5a2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 4.5 18.5V12a2 2 0 0 1 2-2Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 14v3"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <h1 className="forcePasswordTitle">Change your password</h1>
              <p className="forcePasswordSubtitle">
                For security, you must update your password before continuing.
              </p>
            </div>
          </div>

          <div className="forcePasswordBanner" role="note">
            Use a password you don't use elsewhere. Minimum length is {minPasswordLength}{" "}
            characters.
          </div>

          {error && (
            <div className="forcePasswordAlert forcePasswordAlert--error" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div
              className="forcePasswordAlert forcePasswordAlert--success"
              role="status"
              aria-live="polite"
            >
              {success} Redirecting...
            </div>
          )}

          <form onSubmit={handleSubmit} className="forcePasswordForm">
            <div className="forcePasswordField">
              <label className="forcePasswordLabel" htmlFor="currentPassword">
                Current password
              </label>
              <div className="forcePasswordInputWrap">
                <input
                  id="currentPassword"
                  type={showCurrent ? "text" : "password"}
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  onKeyUp={handleCapsLock}
                  onKeyDown={handleCapsLock}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={loading || authLoading || Boolean(success)}
                  required
                />
                <button
                  type="button"
                  className="forcePasswordToggle"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? "Hide current password" : "Show current password"}
                  disabled={loading || authLoading || Boolean(success)}
                >
                  {showCurrent ? "Hide" : "Show"}
                </button>
              </div>
              {capsLockOn && (
                <div className="forcePasswordHint" role="note">
                  Caps Lock is on
                </div>
              )}
            </div>

            <div className="forcePasswordField">
              <label className="forcePasswordLabel" htmlFor="newPassword">
                New password
              </label>
              <div className="forcePasswordInputWrap">
                <input
                  id="newPassword"
                  type={showNew ? "text" : "password"}
                  placeholder="Create a new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  onKeyUp={handleCapsLock}
                  onKeyDown={handleCapsLock}
                  autoComplete="new-password"
                  minLength={minPasswordLength}
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={
                    newPassword.length > 0 && newPassword.length < minPasswordLength
                  }
                  disabled={loading || authLoading || Boolean(success)}
                  required
                />
                <button
                  type="button"
                  className="forcePasswordToggle"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? "Hide new password" : "Show new password"}
                  disabled={loading || authLoading || Boolean(success)}
                >
                  {showNew ? "Hide" : "Show"}
                </button>
              </div>

              <div className="forcePasswordStrength" data-tone={strengthMeta.tone}>
                <div className="forcePasswordStrengthBar" style={{ "--p": strengthScore / 4 }} />
                <div className="forcePasswordStrengthText">
                  <span className="forcePasswordStrengthLabel">Strength</span>
                  <span className="forcePasswordStrengthValue">{strengthMeta.label}</span>
                </div>
              </div>

              <ul className="forcePasswordChecks" aria-label="Password recommendations">
                <li data-ok={passwordChecks.length ? "true" : "false"}>
                  At least {minPasswordLength} characters (required)
                </li>
                <li data-ok={passwordChecks.mixedCase ? "true" : "false"}>
                  Upper and lower case (recommended)
                </li>
                <li data-ok={passwordChecks.number ? "true" : "false"}>
                  A number (recommended)
                </li>
                <li data-ok={passwordChecks.symbol ? "true" : "false"}>
                  A symbol (recommended)
                </li>
              </ul>
            </div>

            <div className="forcePasswordField">
              <label className="forcePasswordLabel" htmlFor="confirmNewPassword">
                Confirm new password
              </label>
              <div className="forcePasswordInputWrap">
                <input
                  id="confirmNewPassword"
                  type={showConfirm ? "text" : "password"}
                  placeholder="Re-enter new password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  onKeyUp={handleCapsLock}
                  onKeyDown={handleCapsLock}
                  autoComplete="new-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={
                    confirmNewPassword.length > 0 && confirmNewPassword !== newPassword
                  }
                  disabled={loading || authLoading || Boolean(success)}
                  required
                />
                <button
                  type="button"
                  className="forcePasswordToggle"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={
                    showConfirm ? "Hide password confirmation" : "Show password confirmation"
                  }
                  disabled={loading || authLoading || Boolean(success)}
                >
                  {showConfirm ? "Hide" : "Show"}
                </button>
              </div>
              {confirmNewPassword.length > 0 && confirmNewPassword !== newPassword && (
                <div className="forcePasswordHint forcePasswordHint--error" role="note">
                  Passwords do not match
                </div>
              )}
            </div>

            <button
              type="submit"
              className="forcePasswordButton"
              disabled={!canSubmit}
            >
              <span className="forcePasswordButtonInner">
                {loading ? (
                  <>
                    <span className="forcePasswordSpinner" aria-hidden="true" />
                    Updating...
                  </>
                ) : (
                  "Update password"
                )}
              </span>
            </button>

            {!token && !authLoading && (
              <div className="forcePasswordFootnote" role="note">
                Your session is not available. Please sign in again.
              </div>
            )}

            <div className="forcePasswordCardFooter">
              <span>Not you?</span>
              <button
                type="button"
                className="forcePasswordLink"
                onClick={handleSignOut}
                disabled={loading || authLoading || Boolean(success)}
              >
                Sign out
              </button>
            </div>
          </form>
        </div>

        <p className="forcePasswordLegal">
          By continuing, you agree to keep your account secure and notify an administrator if you
          suspect unauthorized access.
        </p>
      </div>
    </div>
  );
};

export default ForcePasswordChange;
