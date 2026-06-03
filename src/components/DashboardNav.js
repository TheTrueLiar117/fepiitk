import { useEffect, useState } from "react";
import { signOut, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { useNavigate, useLocation } from "react-router-dom";
import "../styles/dashboard.css";
import { Link } from "react-router-dom";
import logo from "../assets/logo.jpg";

const DashboardNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const [role, setrole] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  /* ======================================
     FETCH USER ROLE
  ====================================== */

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Fetch role from Firestore
        const userRef = doc(db, "users", user.uid);
        const snapshot = await getDoc(userRef);
        if (snapshot.exists()) {
          const data = snapshot.data();
          setrole(data.role);
        }

        // Fetch isAdmin from custom claims
        const tokenResult = await user.getIdTokenResult();
        setIsAdmin(tokenResult.claims.isAdmin === true);
      } else {
        setrole(null);
        setIsAdmin(false);
      }
    });

    return () => unsubscribe();
  }, []);

  /* ======================================
     LOGOUT
  ====================================== */

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/login");
  };

  const go = (path) => {
    navigate(path);
    setMenuOpen(false);
  };

  const isActive = (path) => location.pathname === path;

  const isStudent = role === "student";
  const isProfessor = role === "professor";

  /* ======================================
     MENU RENDER
  ====================================== */

  const renderMenuButtons = () => (
    <>
      {/* Student & Professor */}
      {(isStudent || isProfessor) && (
        <button
          className={isActive("/dashboard/projects") ? "active" : ""}
          onClick={() => go("/dashboard/projects")}
        >
          Projects
        </button>
      )}

      {/* Admin */}
      {isAdmin && (
        <button
          className={isActive("/admin") ? "active" : ""}
          onClick={() => go("/admin")}
        >
          Admin Panel
        </button>
      )}

      {/* Common */}
      <button
        className={isActive("/dashboard/profile") ? "active" : ""}
        onClick={() => go("/dashboard/profile")}
      >
        Profile
      </button>

      <button onClick={handleLogout}>Log Out</button>
    </>
  );

  return (
    <nav className="dashboard-nav">
      {menuOpen && (
        <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />
      )}

      <Link to="/dashboard" className="logo-link">
        <img src={logo} alt="FEP IIT Kanpur" className="navbar-logo" />
      </Link>

      {/* Desktop */}
      {/* <div className="dashboard-menu">{renderMenuButtons()}</div> */}

      {/* Hamburger */}
      <div className="hamburger" onClick={() => setMenuOpen(!menuOpen)}>
        <svg
          className={`menu-icon ${menuOpen ? "open" : ""}`}
          width="28"
          height="28"
          viewBox="0 0 24 24"
        >
          <line className="line1" x1="4" y1="6" x2="20" y2="6" />
          <line className="line2" x1="4" y1="12" x2="20" y2="12" />
          <line className="line3" x1="4" y1="18" x2="20" y2="18" />
        </svg>
      </div>

      {/* Mobile */}
      {menuOpen && <div className="mobile-menu">{renderMenuButtons()}</div>}
    </nav>
  );
};

export default DashboardNav;
