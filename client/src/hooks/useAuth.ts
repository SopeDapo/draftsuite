import { useState, useEffect } from "react";
import type { SafeUser as User } from "@shared/safeUser";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await fetch("/api/auth/user", {
        credentials: "include",
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
        if(data.mfaRequired && window.location.pathname!=='/settings/security') window.location.replace('/settings/security');
      } else {
        setUser(null);
      }
    } catch (err) {
      setError("Failed to check authentication");
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = () => {
    const intent = new URLSearchParams(window.location.search).get("returnTo");
    window.location.href = "/api/auth/google" + (intent && /^\/signatures(?:\/|$)/.test(intent) ? "?returnTo=" + encodeURIComponent(intent) : "");
  };

  const logout = async () => {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (response.ok) {
        setUser(null);
        window.location.href = "/";
      }
    } catch (err) {
      setError("Failed to logout");
    }
  };

  return {
    user,
    loading,
    error,
    isAuthenticated: !!user,
    login,
    logout,
    checkAuth,
  };
}
