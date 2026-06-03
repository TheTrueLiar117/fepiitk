import { useState } from "react";
import { signupUser } from "../services/api";
import { useNavigate } from "react-router-dom";
import "../styles/auth.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "../styles/auth-animations.css";
import "../styles/loading-animations.css";

const STUDENT_EMAIL_DOMAIN = "iitk.ac.in";
const ALLOWED_INSTITUTE_DOMAIN_LABELS = ["edu", "ac", "int"];
const MBA_DEPARTMENT = "MBA";
const STUDENT_DEPARTMENTS = [
  "Aerospace Engineering",
  "Chemical Engineering",
  "Chemistry",
  "Civil Engineering",
  "Cognitive Science",
  "Computer Science and Engineering",
  "Design",
  "Earth Sciences",
  "Economics",
  "Electrical Engineering",
  "Industrial Management and Engineering",
  "Materials Science & Engineering",
  "Mechanical Engineering",
  "Mathematics and Statistics",
  "Physics",
  "Statistics and Data Sciences",
  "Sustainable Energy Engineering",
];

const getEmailDomain = (email = "") => {
  const parts = email.trim().toLowerCase().split("@");

  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return "";
  }

  return parts[1];
};

const getSignupEmailError = (email, role) => {
  const domain = getEmailDomain(email);

  if (!email || !role) return "";

  if (role === "student") {
    return domain === STUDENT_EMAIL_DOMAIN
      ? ""
      : "Students can sign up only with @iitk.ac.in.";
  }

  return domain
    .split(".")
    .some((label) => ALLOWED_INSTITUTE_DOMAIN_LABELS.includes(label))
    ? ""
    : "Use an institute email containing .edu, .ac, or .int after @.";
};

const SignUp = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "",
    institute: "",
    roll: "",
    programme: "",
    department1: "",
    department2: "",
    interest: "",
    phone: "",
  });
  const [interestInput, setInterestInput] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const getInterestList = () =>
    form.interest
      .split(",")
      .map((interest) => interest.trim())
      .filter(Boolean);

  const getMergedInterests = (value) => {
    const existingInterests = getInterestList();
    const normalizedExisting = new Set(
      existingInterests.map((interest) => interest.toLowerCase())
    );
    const newInterests = value
      .split(",")
      .map((interest) => interest.trim())
      .filter(Boolean)
      .filter((interest) => {
        const normalizedInterest = interest.toLowerCase();

        if (normalizedExisting.has(normalizedInterest)) return false;

        normalizedExisting.add(normalizedInterest);
        return true;
      });

    return [...existingInterests, ...newInterests];
  };

  const setInterestList = (interests) => {
    setForm({
      ...form,
      interest: interests.join(", "),
    });
  };

  const addInterests = (value) => {
    const mergedInterests = getMergedInterests(value);

    if (mergedInterests.length === getInterestList().length) {
      if (value.trim()) setInterestInput("");
      return;
    }

    setInterestList(mergedInterests);
    setInterestInput("");
  };

  const removeInterest = (interestToRemove) => {
    setInterestList(
      getInterestList().filter((interest) => interest !== interestToRemove)
    );
  };

  const handleInterestKeyDown = (e) => {
    if (e.key !== "Enter" && e.key !== ",") return;

    e.preventDefault();
    addInterests(interestInput);
  };

  const handleRoleChange = (e) => {
    setForm({
      ...form,
      role: e.target.value,
      programme: "",
      department1: "",
      department2: "",
    });
  };

  const handleProgrammeChange = (e) => {
    const programme = e.target.value;

    setForm({
      ...form,
      programme,
      department1: programme === "MBA" ? MBA_DEPARTMENT : "",
      department2:
        programme === "Dual Degree" || form.department2 !== MBA_DEPARTMENT
          ? form.department2
          : "",
    });
  };

  const isStudent = form.role === "student";
  const isProfessor = form.role === "professor";
  const emailError = getSignupEmailError(form.email, form.role);
  const interests = getInterestList();
  const department2Options =
    form.programme === "Dual Degree"
      ? [...STUDENT_DEPARTMENTS, MBA_DEPARTMENT]
      : STUDENT_DEPARTMENTS;

  const isFormValid = () => {
    if (
      !form.fullName ||
      !form.email ||
      !form.password ||
      !form.confirmPassword ||
      !form.role ||
      !form.department1 ||
      !form.interest
    )
      return false;

    if (form.password !== form.confirmPassword) return false;
    if (emailError) return false;

    if (isStudent && (!form.roll || !form.programme)) return false;
    if (isProfessor && !form.institute) return false;

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid()) return;

    const submissionForm = {
      ...form,
      interest: getMergedInterests(interestInput).join(", "),
    };

    try {
      setLoading(true);
      setForm(submissionForm);
      setInterestInput("");
      await signupUser(submissionForm);

      // Show success animation
      setSuccess(true);

      // Wait for animation to complete before navigating
      setTimeout(() => {
        navigate("/verify-email", { state: { email: form.email } });
      }, 2000);
    } catch (err) {
      alert(err.response?.data?.error || "Signup failed");
      setLoading(false);
    }
  };

  return (
    <div className="layout-container">
      <Navbar />
      <div className="layout-content">
        <div className="auth-wrapper">
          {/* Loading Overlay */}
          {loading && (
            <div className={`loading-overlay ${success ? "success" : ""}`}>
              <div className="loading-content">
                {!success ? (
                  <>
                    <div className="spinner"></div>
                    <p className="loading-text">Creating your account...</p>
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
                    <p className="success-text">
                      Account Created Successfully!
                    </p>
                    <p className="redirect-text">
                      Redirecting to verification...
                    </p>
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
              <h2 className="auth-title">Create Account</h2>

              <form className="auth-form" onSubmit={handleSubmit}>
                <input
                  name="fullName"
                  placeholder="Full Name"
                  value={form.fullName}
                  onChange={(e) => {
                    const value = e.target.value
                      .replace(/^\s+/, "")
                      .replace(/\s{2,}/g, " ");

                    setForm({
                      ...form,
                      fullName: value.toUpperCase(),
                    });
                  }}
                  onBlur={(e) => {
                    const trimmed = e.target.value.trim();
                    setForm({
                      ...form,
                      fullName: trimmed.toUpperCase(),
                    });
                  }}
                  disabled={loading}
                  required
                />

                <input
                  type="email"
                  name="email"
                  placeholder="Institute Email Address"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value.toLowerCase() })
                  }
                  disabled={loading}
                  required
                />

                {emailError && (
                  <p className="auth-helper auth-helper-error">{emailError}</p>
                )}

                <input
                  type="password"
                  name="password"
                  value={form.password}
                  placeholder="Password (Min 8 characters)"
                  onChange={handleChange}
                  disabled={loading}
                />

                <input
                  type="password"
                  name="confirmPassword"
                  value={form.confirmPassword}
                  placeholder="Confirm Password"
                  onChange={handleChange}
                  disabled={loading}
                />

                {form.confirmPassword &&
                  form.password !== form.confirmPassword && (
                    <p className="text-red-500 text-sm mt-1">
                      Passwords do not match
                    </p>
                  )}

                {form.confirmPassword &&
                  form.password === form.confirmPassword && (
                    <p className="text-green-500 text-sm mt-1">
                      Passwords match ✓
                    </p>
                  )}

                <input
                  type="tel"
                  name="mobileNumber"
                  placeholder="Mobile Number (Optional)"
                  value={form.mobileNumber}
                  onChange={(e) => {
                    let value = e.target.value.replace(/\D/g, "");

                    if (value.startsWith("0")) {
                      value = value.substring(1);
                    }

                    if (value.length > 10) {
                      value = value.slice(0, 10);
                    }

                    setForm({ ...form, mobileNumber: value });
                  }}
                  disabled={loading}
                />

                <select
                  name="role"
                  value={form.role}
                  onChange={handleRoleChange}
                  disabled={loading}
                >
                  <option value="">Select role</option>
                  <option value="student">Student</option>
                  <option value="professor">Professor</option>
                </select>

                {isStudent && (
                  <>
                    <input
                      name="roll"
                      placeholder="Roll Number"
                      value={form.roll}
                      onChange={handleChange}
                      type="number"
                      disabled={loading}
                    />

                    <select
                      name="programme"
                      value={form.programme}
                      onChange={handleProgrammeChange}
                      disabled={loading}
                    >
                      <option value="">Select Programme</option>
                      <option value="BTech">BTech</option>
                      <option value="BS">BS</option>
                      <option value="MTech">MTech</option>
                      <option value="MS">MS</option>
                      <option value="PhD">PhD</option>
                      <option value="MBA">MBA</option>
                      <option value="Dual Degree">Dual Degree</option>
                    </select>
                  </>
                )}

                {isProfessor && (
                  <input
                    name="institute"
                    placeholder="Institute"
                    onChange={handleChange}
                    disabled={loading}
                  />
                )}

                {isStudent ? (
                  <>
                    <select
                      name="department1"
                      required
                      value={form.department1}
                      onChange={handleChange}
                      disabled={loading || form.programme === "MBA"}
                    >
                      <option value="">Select Department 1</option>
                      {form.programme === "MBA" ? (
                        <option value={MBA_DEPARTMENT}>{MBA_DEPARTMENT}</option>
                      ) : (
                        STUDENT_DEPARTMENTS.map((department) => (
                          <option key={department} value={department}>
                            {department}
                          </option>
                        ))
                      )}
                    </select>

                    <select
                      name="department2"
                      value={form.department2}
                      onChange={handleChange}
                      disabled={loading}
                    >
                      <option value="">Select Department 2 (Optional)</option>
                      {department2Options.map((department) => (
                        <option key={department} value={department}>
                          {department}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <>
                    <input
                      name="department1"
                      placeholder="Department 1"
                      required
                      value={form.department1}
                      onChange={(e) => {
                        const value = e.target.value
                          .replace(/^\s+/, "")
                          .replace(/\s{2,}/g, " ");

                        setForm({
                          ...form,
                          department1: value.toUpperCase(),
                        });
                      }}
                      onBlur={(e) => {
                        const trimmed = e.target.value.trim();
                        setForm({
                          ...form,
                          department1: trimmed.toUpperCase(),
                        });
                      }}
                      disabled={loading}
                    />

                    <input
                      name="department2"
                      placeholder="Department 2 (Optional)"
                      value={form.department2}
                      onChange={(e) => {
                        const value = e.target.value
                          .replace(/^\s+/, "")
                          .replace(/\s{2,}/g, " ");

                        setForm({
                          ...form,
                          department2: value.toUpperCase(),
                        });
                      }}
                      onBlur={(e) => {
                        const trimmed = e.target.value.trim();
                        setForm({
                          ...form,
                          department2: trimmed.toUpperCase(),
                        });
                      }}
                      disabled={loading}
                    />
                  </>
                )}

                <div className="interest-input-wrapper">
                  <div className="interest-chip-list">
                    {interests.map((interest) => (
                      <span className="interest-chip" key={interest}>
                        {interest}
                        <button
                          type="button"
                          className="interest-chip-remove"
                          onClick={() => removeInterest(interest)}
                          disabled={loading}
                          aria-label={`Remove ${interest}`}
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>

                  <input
                    placeholder="Interest, press Enter to add"
                    value={interestInput}
                    onChange={(e) => setInterestInput(e.target.value)}
                    onKeyDown={handleInterestKeyDown}
                    onBlur={() => addInterests(interestInput)}
                    disabled={loading}
                  />
                </div>

                <button type="submit" disabled={!isFormValid() || loading}>
                  {loading ? "Processing..." : "Sign Up"}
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

export default SignUp;
