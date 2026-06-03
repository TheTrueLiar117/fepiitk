import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { signInWithCustomToken } from "firebase/auth";
import { auth } from "../firebase";
import axios from "axios";
import "../styles/auth.css";
import "../styles/auth-animations.css";
import "../styles/loading-animations.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const API_BASE = "https://us-central1-fep-iitk.cloudfunctions.net/api";

const AdminLogin = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // 1. Authenticate through the Cloud Function ONLY
      const res = await axios.post(`${API_BASE}/admin-login`, {
        email: email.trim().toLowerCase(),
        password,
      });

      const { customToken } = res.data;

      // 2. Sign in to Firebase Client SDK using the Custom Token
      await signInWithCustomToken(auth, customToken);
      await auth.currentUser.getIdToken(true);

      setSuccess(true);
      setTimeout(() => {
        navigate("/admin", { replace: true });
      }, 1500);
    } catch (err) {
      console.error("Admin login error:", err);
      setError(
        err.response?.data?.error || 
        "Login failed. Please verify admin credentials."
      );
      setLoading(false);
    }
  };

  return (
    <div className="layout-container">
      <Navbar />
      <div className="layout-content">
        <div className="auth-wrapper">
          {/* Loading / Success Overlay */}
          {loading || success ? (
            <div className={`loading-overlay ${success ? "success" : ""}`}>
              <div className="loading-content">
                {!success ? (
                  <>
                    <div className="spinner"></div>
                    <p className="loading-text">Authenticating Admin...</p>
                  </>
                ) : (
                  <>
                    <div className="success-checkmark">
                      <svg className="checkmark" viewBox="0 0 52 52">
                        <circle className="checkmark-circle" cx="26" cy="26" r="25" fill="none" />
                        <path className="checkmark-check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
                      </svg>
                    </div>
                    <p className="success-text">Admin Access Granted!</p>
                    <p className="redirect-text">Redirecting to admin panel...</p>
                  </>
                )}
              </div>
            </div>
          ) : null}

          {/* LEFT SIDE: Animated Info Card */}
          <div className="auth-left admin-auth-left">
            <div className="animated-bg">
              <div className="globe-container">
                <div className="globe">
                  <div className="globe-ring ring-1"></div>
                  <div className="globe-ring ring-2"></div>
                  <div className="globe-ring ring-3"></div>
                </div>
              </div>
              {[...Array(10)].map((_, i) => (
                <div key={i} className={`particle particle-${i + 1}`}></div>
              ))}
            </div>
            <div className="auth-left-content">
              <h1>FEP ADMIN PORTAL</h1>
              <p>ACADEMICS AND CAREER COUNCIL</p>
            </div>
          </div>

          {/* RIGHT SIDE: Credentials Form */}
          <div className="auth-right">
            <div className="auth-card">
              <span className="auth-subtitle">SECURE GATEWAY</span>
              <h2 className="auth-title">Admin Login</h2>
              
              {error && <div className="auth-error">{error}</div>}

              <form className="auth-form" onSubmit={handleLogin}>
                <div className="input-group">
                  <input
                    type="email"
                    placeholder="Admin Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    required
                    autoFocus
                  />
                </div>
                <div className="input-group">
                  <input
                    type="password"
                    placeholder="Security Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    required
                  />
                </div>

                <button type="submit" disabled={!email || !password || loading}>
                  {loading ? "Verifying..." : "Secure Login"}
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

export default AdminLogin;
