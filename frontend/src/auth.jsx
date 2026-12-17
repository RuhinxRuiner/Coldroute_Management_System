import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api.js";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken()); // only wait if a token exists

  // On first load, restore the session from the saved token.
  useEffect(() => {
    if (!getToken()) return;
    api("/auth/me")
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  // api.js fires this when the server says the session is no longer valid
  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener("coldroute:logout", out);
    return () => window.removeEventListener("coldroute:logout", out);
  }, []);

  const login = async (email, password) => {
    const { token, user } = await api("/auth/login", { method: "POST", body: { email, password } });
    setToken(token);
    setUser(user);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  const can = (perm) => !!user && user.permissions.includes(perm);

  return <AuthCtx.Provider value={{ user, loading, login, logout, can }}>{children}</AuthCtx.Provider>;
}
