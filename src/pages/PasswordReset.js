import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../firebase";
import "../styles/auth.css";
import "../styles/auth-animations.css";
import "../styles/loading-animations.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const PasswordReset = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      setLoading(true);

      await sendPasswordResetEmail(auth, email.trim().toLowerCase(), {
        url: `${window.location.origin}/login`,
      });

      setSuccess(true);
      setMessage("Password reset email sent. Check your inbox.");
      setTimeout(() => {
        setLoading(false);
      }, 2500);
    } catch {
      setError("Unable to send reset link.");
      setLoading(false);
    }
  };

  return (
    <div className="layout-container">
      <Navbar />
      <div className="layout-content">
        <div className="auth-wrapper">
          {loading && (
            <div className={`loading-overlay ${success ? "success" : ""}`}>
              <div className="loading-content">
                {!success ? (
                  <>
                    <div className="spinner"></div>
                    <p className="loading-text">Sending reset link...</p>
                  </>
                ) : (
                  <>
                    <div className="success-checkmark">
                      <svg className="checkmark" viewBox="0 0 52 52">
                        <circle
                          className="checkmark-circle"
                          cx="26"
                          cy="26"
                          r="25"
                          fill="none"
                        />
                        <path
                          className="checkmark-check"
                          fill="none"
                          d="M14.1 27.2l7.1 7.2 16.7-16.8"
                        />
                      </svg>
                    </div>
                    <p className="success-text">Reset Email Sent!</p>
                    <p className="redirect-text">Check your inbox</p>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="auth-left">
            <div className="animated-bg">
              <div className="globe-container">
                <div className="globe">
                  <div className="globe-ring ring-1"></div>
                  <div className="globe-ring ring-2"></div>
                  <div className="globe-ring ring-3"></div>
                </div>
              </div>

              <div className="plane plane-1">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
                    fill="white"
                    opacity="0.6"
                  />
                </svg>
              </div>
              <div className="plane plane-2">
                <svg width="35" height="35" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
                    fill="white"
                    opacity="0.5"
                  />
                </svg>
              </div>

              {[...Array(15)].map((_, i) => (
                <div key={i} className={`particle particle-${i + 1}`}></div>
              ))}

              <svg className="connection-lines" width="100%" height="100%">
                <line
                  className="line line-1"
                  x1="10%"
                  y1="20%"
                  x2="40%"
                  y2="60%"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="1"
                />
                <line
                  className="line line-2"
                  x1="60%"
                  y1="30%"
                  x2="90%"
                  y2="70%"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="1"
                />
                <line
                  className="line line-3"
                  x1="30%"
                  y1="80%"
                  x2="70%"
                  y2="40%"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="1"
                />
              </svg>

              <div className="pulse-circle pulse-1"></div>
              <div className="pulse-circle pulse-2"></div>
              <div className="pulse-circle pulse-3"></div>
            </div>

            <div className="auth-left-content">
              <h1>FOREIGN EXPOSURE PROGRAMME</h1>
              <p>ACADEMICS AND CAREER COUNCIL</p>
            </div>
          </div>

          <div className="auth-right">
            <div className="auth-card">
              <h2 className="auth-title">Change Password</h2>

              {error && <div className="auth-error">{error}</div>}
              {message && <div className="auth-success">{message}</div>}

              <form className="auth-form login-form-slide" onSubmit={handleSubmit}>
                <input
                  type="email"
                  placeholder="Institute Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value.toLowerCase())}
                  disabled={loading}
                  required
                  autoFocus
                />

                <button type="submit" disabled={!email || loading}>
                  {loading ? "Sending..." : "Send Reset Link"}
                </button>

                <button
                  type="button"
                  className="auth-link-button"
                  onClick={() => navigate("/login")}
                  disabled={loading}
                >
                  Back to Login
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default PasswordReset;
