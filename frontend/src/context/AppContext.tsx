import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api";
import type { UserProfile } from "../schemas";

export type ThemeMode = "cream" | "dark" | "contrast";

interface AppContextValue {
  user: UserProfile | null;
  loading: boolean;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function getInitialTheme(): ThemeMode {
  const saved = localStorage.getItem("claro_theme");
  if (saved === "cream" || saved === "dark" || saved === "contrast") return saved;
  if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  return "cream";
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    localStorage.setItem("claro_theme", next);
    document.documentElement.setAttribute("data-theme", next);
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const refreshUser = async () => {
    try {
      const me = await api.getMe();
      setUser(me);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshUser();
  }, []);

  return (
    <AppContext.Provider value={{ user, loading, theme, setTheme, refreshUser, setUser }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
