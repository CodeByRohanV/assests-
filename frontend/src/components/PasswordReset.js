
import React from "react";
import { useNavigate } from "react-router-dom";
import "./PasswordReset.css";
 import api from "../api"; 
function PasswordReset() {
  const navigate = useNavigate();

  // Navigate to the login route when the button is clicked
  const handleBackToSignIn = () => {
    navigate("/LoginPage");
  };
 
  return (
    <div className="password-changed-container">
      {/* For mobile, we only show the successful reset content,
          the logo and side image are often omitted for a cleaner look. */}
     
      <div className="right-section">
        <div className="check-icon-wrapper" style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" fill="#d1fae5"></circle>
            <path d="M8 12l3 3 5-5"></path>
          </svg>
        </div>
       
        <div className="content">
          <h2>Password changed</h2>
          <p>
            Your password has been reset successfully.
            Please wait for 15 minutes before signing in with your new password.
          </p>
          <button onClick={handleBackToSignIn}>Back To Sign In</button>

        </div>
      </div>
    </div>
  );
}

export default PasswordReset;