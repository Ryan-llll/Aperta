import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { api } from "../api";
import type { UserProfile } from "../schemas";

export type ThemeMode = "cream" | "dark" | "contrast";
export type TextScale = 0.9 | 1 | 1.125 | 1.25;

interface AppState {
  user: UserProfile | null;
  setUser: (user: UserProfile | null) => void;
  loading: boolean;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  textScale: TextScale;
  setTextScale: (scale: TextScale) => void;
}

const AppContext = createContext<AppState | null>(null);

/** Reads a saved setting; storage can be blocked, so this never throws. */
function saved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* settings then last for this visit only */
  }
}

/** Saved theme, else dark if the system prefers it, else cream. */
function initialTheme(): ThemeMode {
  const s = saved("aperta_theme");
  if (s === "cream" || s === "dark" || s === "contrast") return s;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "cream";
}

/** The logged-in user, the color theme and the app-wide text size. */
export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const [textScale, setTextScale] = useState<TextScale>(() => (Number(saved("aperta_text_scale")) || 1) as TextScale);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    store("aperta_theme", theme);
  }, [theme]);

  useEffect(() => {
    // Every size in the app is in rem, so scaling the root font scales the whole interface.
    document.documentElement.style.fontSize = `${textScale * 100}%`;
    store("aperta_text_scale", String(textScale));
  }, [textScale]);

  useEffect(() => {
    api.me().then(setUser).finally(() => setLoading(false));
  }, []);

  return <AppContext.Provider value={{ user, setUser, loading, theme, setTheme, textScale, setTextScale }}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
