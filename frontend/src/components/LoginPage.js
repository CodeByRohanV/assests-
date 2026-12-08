import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { redirectToLogin, getSSOToken, handleSSOCallback } from "../auth/SSOHandler";
import assetLogo from "../assets/asset_logo.svg";

function LoginPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Process SSO token from URL or existing session
    const callbackToken = handleSSOCallback();
    const token = callbackToken || getSSOToken() || sessionStorage.getItem("token") || sessionStorage.getItem("scaloz_token");
    if (token) {
      console.log("[SSO] Token found, redirecting directly to Home");
      navigate("/Home", { replace: true });
    } else {
      // Otherwise, redirect to Scaloz IAM Login
      console.log("[SSO] No token found, redirecting to Scaloz IAM Login");
      redirectToLogin();
    }
  }, [navigate]);

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      height: "100vh",
      background: "radial-gradient(circle at 50% 50%, #1e293b 0%, #0f172a 100%)",
      fontFamily: "'Outfit', 'Inter', sans-serif",
      color: "#f8fafc"
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '8px',
        padding: '12px 24px',
        marginBottom: '28px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.25)'
      }}>
        <img src={assetLogo} alt="Assets" style={{ height: '36px', objectFit: 'contain', display: 'block', borderRadius: '8px' }} />
      </div>

      {/* Premium subtle spinner */}
      <div className="sso-spinner" style={{
        width: "50px",
        height: "50px",
        border: "3px solid rgba(255,255,255,0.1)",
        borderTop: "3px solid #3b82f6",
        borderRadius: "50%",
        animation: "spin 1s linear infinite",
        marginBottom: "24px"
      }} />
      <h2 style={{
        fontSize: "20px",
        fontWeight: "500",
        letterSpacing: "-0.025em",
        margin: "0 0 8px 0"
      }}>
        Connecting via Scaloz IAM
      </h2>
      <p style={{
        fontSize: "14px",
        color: "#94a3b8",
        margin: 0
      }}>
        Secure single sign-on is in progress...
      </p>

      {/* Embedded keyframe for spinner */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default LoginPage;
