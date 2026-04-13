import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { apiFetch } from "../config/api";
import "./VerifyEmail.css";

const VerifyEmail = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState("verifying");

  const hasVerified = useRef(false);

  useEffect(() => {
    if (hasVerified.current) return;
    hasVerified.current = true;

    const token = params.get("token");
    if (!token) {
      setStatus("invalid");
      return;
    }

    const verifyEmail = async () => {
      try {
        const res = await apiFetch(`/api/auth/verify-email?token=${token}`);
        if (res.ok) {
          setStatus("success");
          setTimeout(() => navigate("/login"), 2500);
          return;
        }
        setStatus("error");
      } catch (err) {
        console.error("Verification error:", err);
        setStatus("error");
      }
    };

    verifyEmail();
  }, [params, navigate]);

  const meta = (() => {
    if (status === "verifying") {
      return {
        title: "Verifying your email",
        text: "This should only take a moment. Please keep this tab open.",
        tone: "neutral",
      };
    }
    if (status === "success") {
      return {
        title: "Email verified",
        text: "You're all set. Redirecting you to the login page...",
        tone: "success",
      };
    }
    if (status === "invalid") {
      return {
        title: "Invalid verification link",
        text: "The link is missing a token. Please open the link from your email again.",
        tone: "error",
      };
    }
    return {
      title: "Verification failed",
      text: "This link may be expired or already used. You can try logging in again.",
      tone: "error",
    };
  })();

  return (
    <div>
      <Navbar />

      <div className="page">
        <div className="container">
          <div className="verifyWrap">
            <div className="verifyCard card verifyPad">
              <div className="verifyRow">
                <div className="verifyIcon" aria-hidden="true">
                  {status === "verifying" ? (
                    <div className="verifySpinner" />
                  ) : status === "success" ? (
                    <svg viewBox="0 0 24 24" fill="none">
                      <path
                        d="M20 6 9 17l-5-5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 9v4"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M12 17h.01"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M10.3 4.3 2.6 18.5A2 2 0 0 0 4.4 21h15.2a2 2 0 0 0 1.8-2.5L13.7 4.3a2 2 0 0 0-3.4 0Z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>

                <div>
                  <h1 className="verifyTitle">{meta.title}</h1>
                  <p className="verifyText">{meta.text}</p>

                  {(status === "error" || status === "invalid") && (
                    <div className="verifyActions">
                      <Link to="/login" className="btn btnPrimary">
                        Go to login
                      </Link>
                      <Link to="/" className="btn btnSecondary">
                        Back to home
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;

