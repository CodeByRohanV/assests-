import { useEffect, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import { clearSSOToken, redirectToLogin } from "../auth/SSOHandler";

const SessionTimeoutHandler = ({ children }) => {
  const location = useLocation();
  const timeoutDuration = 15 * 60 * 1000; // 15 minutes
  const timeoutId = useRef(null);

  // 🟦 ROUTES TO EXCLUDE FROM SESSION TIMEOUT
  const excludedRoutes = [
    "/onboarding/verify",
    "/",
    "/LoginPage",
    "/forgot-password",
    "/reset-password",
    "/reset-link-sent",
    "/password-reset-success"
  ];

  // 🟦 Check dynamic route: /onboarding/:applicantId
  const isOnboardingApplicantPage =
    location.pathname.startsWith("/onboarding/") &&
    location.pathname.split("/").length === 3 &&
    !location.pathname.endsWith("verify");

  const isExcluded =
    excludedRoutes.includes(location.pathname) || isOnboardingApplicantPage;

  // Logout function
  const logout = useCallback(() => {
    // Only execute timeout if user was actually authenticated
    const token = sessionStorage.getItem("token") || sessionStorage.getItem("scaloz_token");
    if (!token) return;

    console.warn("[SessionTimeout] Logging out due to 15 minutes of inactivity.");
    clearSSOToken();
    sessionStorage.clear();
    try {
      localStorage.clear();
    } catch (e) {}

    // Bounce cleanly to login screen
    redirectToLogin();
  }, []);

  // Reset timer
  const resetTimer = useCallback(() => {
    if (timeoutId.current) clearTimeout(timeoutId.current);
    timeoutId.current = setTimeout(logout, timeoutDuration);
  }, [logout, timeoutDuration]);

  useEffect(() => {
    // 🛑 Skip session timeout completely on excluded routes
    if (isExcluded) {
      if (timeoutId.current) clearTimeout(timeoutId.current);
      return;
    }

    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];

    events.forEach((event) => window.addEventListener(event, resetTimer));

    resetTimer(); // start timer

    return () => {
      events.forEach((event) =>
        window.removeEventListener(event, resetTimer)
      );
      if (timeoutId.current) clearTimeout(timeoutId.current);
    };
  }, [resetTimer, isExcluded]);

  return children;
};

export default SessionTimeoutHandler;
