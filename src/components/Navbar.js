import { Link, useLocation } from "react-router-dom";
import "../styles/layout.css";
import logo from "../assets/logo.jpg";

const Navbar = () => {
  const location = useLocation();

  const isLoginPage = location.pathname === "/login";
  const isSignUpPage = location.pathname === "/signup";
  const isAuthActionPage = location.pathname === "/auth-action";
  const isPasswordResetPage = location.pathname === "/reset-password";
  
  return (
    <nav className="navbar">
      <div className="navbar-left">
        <Link to="/signup" className="logo-link">
          <img src={logo} alt="FEP IIT Kanpur" className="navbar-logo" />
        </Link>
      </div>

      <div className="navbar-right">
        {isSignUpPage && (
          <Link to="/login" className="nav-button">
            Log In
          </Link>
        )}

        {isLoginPage && (
          <Link to="/signup" className="nav-button">
            Sign Up
          </Link>
        )}

        {(isAuthActionPage || isPasswordResetPage) && (
          <Link to="/login" className="nav-button">
            Log In
          </Link>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
