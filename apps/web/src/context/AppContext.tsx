import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, type User } from "../api/client.ts";

export type AppView = "events" | "bookings" | "dashboard" | "auth";

interface AppContextValue {
  token: string | null;
  user: User | null;
  view: AppView;
  canManage: boolean;
  toast: string | null;
  message: string | null;
  error: string | null;
  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setView: (view: AppView) => void;
  showToast: (msg: string) => void;
  setMessage: (msg: string | null) => void;
  setError: (msg: string | null) => void;
  logout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("token"),
  );
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<AppView>("events");
  const [toast, setToast] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManage = user?.role === "organizer" || user?.role === "admin";

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setMessage(null);
    setError(null);
    setView("auth");
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    api
      .me(token)
      .then((res) => setUser(res.user))
      .catch(() => {
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
        setView("auth");
      });
  }, [token]);

  return (
    <AppContext.Provider
      value={{
        token,
        user,
        view,
        canManage,
        toast,
        message,
        error,
        setToken,
        setUser,
        setView,
        showToast,
        setMessage,
        setError,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used within AppProvider");
  }
  return ctx;
}
