import { useState, useEffect } from "react";
import { verifyOtp, resendOtp } from "../services/api";
import { useLocation, useNavigate } from "react-router-dom";
import "../styles/auth.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "../styles/auth-animations.css";
import "../styles/loading-animations.css";

const VerifyEmail = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const email = location.state?.email;

  const [otp, setOtp] = useState("");
  const [timer, setTimer] = useState(60);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!email) {
      navigate("/login");
    }
  }, [email, navigate]);

  useEffect(() => {
    if (timer > 0 && !loading && !success) {
      const interval = setInterval(() => {
        setTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer, loading, success]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");

    if (otp.length !== 6) {
      setError("Enter valid 6 digit OTP");
      return;
    }

    try {
      setLoading(true);
      await verifyOtp({ email, otp });
      
      // Show success animation
      setSuccess(true);
      
      // Wait for animation to complete before navigating
      setTimeout(() => {
        navigate(`/login${location.search}`);
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.error || "Invalid OTP");
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (timer > 0) return;

    try {
      setResending(true);
      await resendOtp({ email });
      setTimer(60);
      setError("");
      setOtp(""); // Clear OTP input
    } catch {
      setError("Unable to resend OTP");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="layout-container">
      <Navbar />
      <div className="layout-content">
        <div className="auth-wrapper">
          {/* Loading Overlay */}
          {(loading || resending) && (
            <div className={`loading-overlay ${success ? 'success' : ''}`}>
              <div className="loading-content">
                {!success ? (
                  <>
                    <div className="spinner"></div>
                    <p className="loading-text">
                      {resending ? "Resending OTP..." : "Verifying your email..."}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="success-checkmark">
                      <svg className="checkmark" viewBox="0 0 52 52">
                        <circle className="checkmark-circle" cx="26" cy="26" r="25" fill="none"/>
                        <path className="checkmark-check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8"/>
                      </svg>
                    </div>
                    <p className="success-text">Email Verified Successfully!</p>
                    <p className="redirect-text">Redirecting to login...</p>
                  </>
                )}
              </div>
            </div>
          )}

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
                  <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" fill="white" opacity="0.6"/>
                </svg>
              </div>
              <div className="plane plane-2">
                <svg width="35" height="35" viewBox="0 0 24 24" fill="none">
                  <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" fill="white" opacity="0.5"/>
                </svg>
              </div>

              {/* Floating Dots/Particles */}
              {[...Array(15)].map((_, i) => (
                <div key={i} className={`particle particle-${i + 1}`}></div>
              ))}

              {/* Connection Lines */}
              <svg className="connection-lines" width="100%" height="100%">
                <line className="line line-1" x1="10%" y1="20%" x2="40%" y2="60%" stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
                <line className="line line-2" x1="60%" y1="30%" x2="90%" y2="70%" stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
                <line className="line line-3" x1="30%" y1="80%" x2="70%" y2="40%" stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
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

              <h2 className="auth-title">Verify Email</h2>

              <p className="otp-subtext">
                OTP sent to <strong>{email}</strong>
              </p>

              {error && <div className="auth-error">{error}</div>}

              <form className="auth-form" onSubmit={handleVerify}>

                <input
                  type="text"
                  maxLength="6"
                  placeholder="Enter 6 Digit OTP"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, ""))
                  }
                  disabled={loading || resending}
                  autoFocus
                />

                <button 
                  type="submit" 
                  disabled={otp.length !== 6 || loading || resending}
                >
                  {loading ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  type="button"
                  className={timer > 0 ? "otp-btn-disabled" : ""}
                  disabled={timer > 0 || loading || resending}
                  onClick={handleResend}
                >
                  {resending 
                    ? "Sending..." 
                    : timer > 0 
                    ? `Resend in ${timer}s` 
                    : "Resend OTP"}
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

export default VerifyEmail;