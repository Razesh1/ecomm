import { createContext, useState, useEffect, useCallback, useRef } from "react";
import {jwtDecode} from "jwt-decode";
import { apiFetch } from "../config/api";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const initRanRef = useRef(false);
  const refreshInFlightRef = useRef(null);

  const fetchNewAccessToken = useCallback(async () => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const refreshPromise = (async () => {
    try {
      const res = await apiFetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        const err = new Error("Failed to refresh token");
        err.status = res.status;
        throw err;
      }

      const data = await res.json();
      const decoded = jwtDecode(data.accessToken);

      setToken(data.accessToken);
      setUser({
        id: decoded.id,
        name: decoded.name || decoded.email,
        email: decoded.email,
        role: decoded.role,
        force_password_change: decoded.force_password_change || false,
      });

      return data.accessToken;
    } catch (err) {
      console.error("REFRESH TOKEN ERROR:", err);

      // Only clear local auth state for auth failures.
      if (err?.status === 401 || err?.status === 403) {
        setUser(null);
        setToken(null);
      }

      return null;
    } finally {
      refreshInFlightRef.current = null;
    }
    })();

    refreshInFlightRef.current = refreshPromise;
    return refreshPromise;
  }, []);

  useEffect(() => {
    if (initRanRef.current) return;
    initRanRef.current = true;

    const initAuth = async () => {
      await fetchNewAccessToken();
      setLoading(false);
    };
    initAuth();
  }, [fetchNewAccessToken]);

  useEffect(() => {
    if (!token) return;

    const decoded = jwtDecode(token);
    const expiresAt = decoded.exp * 1000;
    const timeout = expiresAt - Date.now() - 60 * 1000;

    const timer = setTimeout(fetchNewAccessToken, timeout > 0 ? timeout : 0);
    return () => clearTimeout(timer);
  }, [token, fetchNewAccessToken]);

  const login = (userData, accessToken) => {
    setUser({ ...userData, force_password_change: userData.force_password_change || false });
    setToken(accessToken);
  };

  const logout = async () => {
    try {
      await apiFetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.error("LOGOUT ERROR:", err);
    } finally {
      setUser(null);
      setToken(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading, fetchNewAccessToken }}>
      {children}
    </AuthContext.Provider>
  );
};
