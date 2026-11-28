import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { api } from "../api";
import type { UserProfile } from "../schemas";

export type ThemeMode = "cream" | "dark" | "contrast";

interface AppState {
  user: UserProfile | null;
  setUser: (user: UserProfile | null) => void;
  loading: boolean;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
}

const AppContext = createContext<AppState | null>(null);

// Saved theme, or dark if the system prefers it, or cream.
function initialTheme(): ThemeMode {
  const saved = localStorage.getItem("aperta_theme");
  if (saved === "cream" || saved === "dark" || saved === "contrast") return saved;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "cream";
}

// Holds the logged-in user and the color theme for the whole app.
export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("aperta_theme", theme);
  }, [theme]);

  useEffect(() => {
    api.me().then(setUser).finally(() => setLoading(false));
  }, []);

  return (
    <AppContext.Provider value={{ user, setUser, loading, theme, setTheme: setThemeState }}>
      {children}
    </AppContext.Provider>
  );
}

// Reads the shared app state from any component.
export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
