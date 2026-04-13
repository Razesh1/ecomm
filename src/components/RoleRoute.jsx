import { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AuthContext } from "../context/authContext";

const RoleRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) return <p>Loading...</p>;

  // Not logged in
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Force password change
  if (user.force_password_change && location.pathname !== "/force-password-change") {
    return <Navigate to="/force-password-change" replace />;
  }

  // Role not allowed -> redirect safely
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Admin tries super-admin page -> admin dashboard
    if (user.role === "admin") {
      return <Navigate to="/admin/dashboard" replace />;
    }

    // Normal user -> home
    return <Navigate to="/" replace />;
  }

  return children;
};

export default RoleRoute;

