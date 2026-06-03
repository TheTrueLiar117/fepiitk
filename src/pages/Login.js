import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import axios from "axios";
import "../styles/auth.css";
import "../styles/auth-animations.css";
import "../styles/loading-animations.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const API_BASE = "https://us-central1-fep-iitk.cloudfunctions.net/api";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const redirect = queryParams.get("redirect");

  const [step, setStep] = useState("email"); // "email" | "password"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // STEP 1 — CHECK EMAIL
  const handleEmailContinue = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    if (!email) return;

    try {
      setLoading(true);

      const res = await axios.post(`${API_BASE}/login-check-email`, {
        email,
      });

      if (res.data.status === "not_found") {
        setError("No account found.");
        setLoading(false);
      } else if (res.data.status === "unverified") {
        // Show brief loading before redirect
        setTimeout(() => {
          navigate(`/verify-email${location.search}`, { state: { email } });
        }, 500);
      } else if (res.data.status === "verified") {
        // Smooth transition to password step
        setTimeout(() => {
          setStep("password");
          setLoading(false);
        }, 300);
      }
    } catch (err) {
      setError("Something went wrong.");
      setLoading(false);
    }
  };

  // STEP 2 — PASSWORD LOGIN
  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    try {
      setLoading(true);

      await signInWithEmailAndPassword(auth, email, password);

      // Show success animation
      setSuccess(true);

      // Wait for animation to complete before navigating
      setTimeout(() => {
        const from = redirect || location.state?.from?.pathname || "/dashboard";
        navigate(from, { replace: true });
      }, 2000);
    } catch (err) {
      setError("Invalid credentials.");
      setLoading(false);
    }
  };

  const handleChangePassword = () => {
    const resetPath = email
      ? `/reset-password?email=${encodeURIComponent(email)}`
      : "/reset-password";

    navigate(resetPath);
  };

//   const handleBackToEmail = () => {
//     setStep("email");
//     setPassword("");
//     setError("");
//     setSuccessMessage("");
//   };

  return (
    <div className="layout-container">
      <Navbar />
      <div className="layout-content">
        <div className="auth-wrapper">
          {/* Loading Overlay */}
          {(loading && step === "password") || success ? (
            <div className={`loading-overlay ${success ? 'success' : ''}`}>
              <div className="loading-content">
                {!success ? (
                  <>
                    <div className="spinner"></div>
                    <p className="loading-text">Logging you in...</p>
                  </>
                ) : (
                  <>
                    <div className="success-checkmark">
                      <svg className="checkmark" viewBox="0 0 52 52">
                        <circle className="checkmark-circle" cx="26" cy="26" r="25" fill="none"/>
                        <path className="checkmark-check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8"/>
                      </svg>
                    </div>
                    <p className="success-text">Login Successful!</p>
                    <p className="redirect-text">Redirecting to dashboard...</p>
                  </>
                )}
              </div>
            </div>
          ) : null}

          {/* LEFT SIDE */}
          <div className="auth-left">
            {/* Animated Background Elements */}
            <div className="animated-bg">
              {/* Globe/World Animation */}
              <div className="globe-container">
                <div className="globe">
                  <div className="globe-ring ring-1"></div>
                  <div className="globe-ring ring-2"></div>
                  <div className="globe-ring ring-3"></div>
                </div>
              </div>

              {/* Floating Planes */}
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

              {/* Floating Dots/Particles */}
              {[...Array(15)].map((_, i) => (
                <div key={i} className={`particle particle-${i + 1}`}></div>
              ))}

              {/* Connection Lines */}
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

              {/* Pulsing Circles */}
              <div className="pulse-circle pulse-1"></div>
              <div className="pulse-circle pulse-2"></div>
              <div className="pulse-circle pulse-3"></div>
            </div>

            {/* Content on top of animation */}
            <div className="auth-left-content">
              <h1>FOREIGN EXPOSURE PROGRAMME</h1>
              <p>ACADEMICS AND CAREER COUNCIL</p>
            </div>
          </div>

          {/* RIGHT SIDE */}
          <div className="auth-right">
            <div className="auth-card">
              <h2 className="auth-title">Login</h2>

              {/* Show email in password step */}
              {/* {step === "password" && (
                <div className="login-email-display">
                  <span>{email}</span>
                  <button 
                    type="button" 
                    onClick={handleBackToEmail}
                    className="change-email-btn"
                    disabled={loading}
                  >
                    Change
                  </button>
                </div>
              )} */}

              {error && <div className="auth-error">{error}</div>}
              {successMessage && <div className="auth-success">{successMessage}</div>}

              {/* EMAIL STEP */}
              {step === "email" && (
                <form className="auth-form login-form-slide" onSubmit={handleEmailContinue}>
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
                    {loading ? "Checking..." : "Continue"}
                  </button>

                  <button
                    type="button"
                    className="auth-link-button"
                    onClick={handleChangePassword}
                    disabled={loading}
                  >
                    Change Password
                  </button>
                </form>
              )}

              {/* PASSWORD STEP */}
              {step === "password" && (
                <form className="auth-form login-form-slide" onSubmit={handleLogin}>
                  <input
                    type="password"
                    placeholder="Enter Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    required
                    autoFocus
                  />

                  <button type="submit" disabled={!password || loading}>
                    {loading ? "Logging in..." : "Login"}
                  </button>

                  <button
                    type="button"
                    className="auth-link-button"
                    onClick={handleChangePassword}
                    disabled={loading}
                  >
                    Change Password
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Login;
