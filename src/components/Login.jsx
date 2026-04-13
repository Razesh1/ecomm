import { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthContext } from "../context/authContext";
import { apiFetch, apiUrl } from "../config/api";
import Navbar from "./Navbar";
import "./AuthPages.css";

const Login = () => {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email.trim())) {
      setError("Please enter a valid email address.");
      setLoading(false);
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      setLoading(false);
      return;
    }

    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Login failed.");
        setLoading(false);
        return;
      }

      login(data.user, data.accessToken);

      if (data.user.force_password_change) {
        navigate("/force-password-change");
      } else {
        navigate("/");
      }
    } catch (err) {
      console.error(err);
      setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = apiUrl("/api/auth/google");
  };

  return (
    <div>
      <Navbar />

      <div className="page">
        <div className="container">
          <div className="authLayout">
            <div className="authCard card authPad">
              <div className="authHeader">
                <h1 className="authTitle">Welcome back</h1>
                <p className="authSubtitle">Log in to continue shopping and track your orders.</p>
              </div>

              {error && <div className="alert alertError">{error}</div>}

              <form onSubmit={handleSubmit} className="authForm">
                <div className="authField">
                  <label htmlFor="loginEmail">Email</label>
                  <input
                    id="loginEmail"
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
                  <label htmlFor="loginPassword">Password</label>
                  <div className="authPasswordWrap">
                    <input
                      id="loginPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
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
                </div>

                <div className="authActions">
                  <button type="submit" className="btn btnPrimary" disabled={loading}>
                    {loading ? "Logging in..." : "Log in"}
                  </button>

                  <div className="authDivider">or</div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    className="btn btnSecondary"
                    disabled={loading}
                  >
                    Continue with Google
                  </button>
                </div>
              </form>

              <p className="authFooter">
                Don&apos;t have an account?{" "}
                <Link to="/register" className="authLink">
                  Create one
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
