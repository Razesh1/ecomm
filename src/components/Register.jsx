import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "./Navbar";
import { apiFetch } from "../config/api";
import "./AuthPages.css";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;

const Register = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const validateForm = () => {
    if (!name.trim()) return "Name is required.";
    if (!emailRegex.test(email.trim())) return "Please enter a valid email address.";
    if (!passwordRegex.test(password)) {
      return "Use 8+ chars with upper, lower, number, and a symbol.";
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);

    try {
      const res = await apiFetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Registration failed.");
        setLoading(false);
        return;
      }

      setSuccess("Account created. Check your email to verify your account.");
      setName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      console.error(err);
      setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Navbar />

      <div className="page">
        <div className="container">
          <div className="authLayout">
            <div className="authCard card authPad">
              <div className="authHeader">
                <h1 className="authTitle">Create your account</h1>
                <p className="authSubtitle">Set up your profile and start ordering in minutes.</p>
              </div>

              {error && <div className="alert alertError">{error}</div>}

              {success ? (
                <div className="authSuccessBox">
                  <div className="alert alertSuccess" role="status" aria-live="polite">
                    {success}
                  </div>
                  <div className="authMeta">
                    Didn&apos;t receive an email? Check your spam folder.
                  </div>
                  <Link to="/login" className="btn btnPrimary">
                    Go to login
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="authForm">
                  <div className="authField">
                    <label htmlFor="registerName">Full name</label>
                    <input
                      id="registerName"
                      type="text"
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      required
                    />
                  </div>

                  <div className="authField">
                    <label htmlFor="registerEmail">Email</label>
                    <input
                      id="registerEmail"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                    />
                  </div>

                  <div className="authField">
                    <label htmlFor="registerPassword">Password</label>
                    <div className="authPasswordWrap">
                      <input
                        id="registerPassword"
                        type={showPassword ? "text" : "password"}
                        placeholder="Create a strong password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                      />
                      <button
                        type="button"
                        className="authPasswordToggle"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <div className="helpText">
                      Use 8+ characters with a mix of letters, numbers, and symbols.
                    </div>
                  </div>

                  <div className="authActions">
                    <button type="submit" className="btn btnPrimary" disabled={loading}>
                      {loading ? "Creating account..." : "Create account"}
                    </button>
                  </div>
                </form>
              )}

              {!success && (
                <p className="authFooter">
                  Already have an account?{" "}
                  <Link to="/login" className="authLink">
                    Log in
                  </Link>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
