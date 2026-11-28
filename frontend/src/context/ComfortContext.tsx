import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { SupportPref } from "../schemas";
import { useApp } from "./AppContext";

/**
 * Comfort options. Each profile chosen in "About me" turns on its own options; the student can
 * then switch any option on or off, and that choice is saved on this device.
 * Large text and high contrast are the app's text size and theme, so they stay in sync.
 */
export type ComfortKey =
  | "focusMode"
  | "breaks"
  | "shortSessions"
  | "chunks"
  | "spacing"
  | "ruler"
  | "readAloud"
  | "shortSentences"
  | "largeText"
  | "highContrast"
  | "bigTargets"
  | "bridgeFirst"
  | "translationsBeside";

export const COMFORT_LABELS: Record<ComfortKey, string> = {
  focusMode: "Suggest Focus mode for flashcards",
  breaks: "Gentle break reminders",
  shortSessions: "Short study sessions",
  chunks: "Long text in small parts",
  spacing: "Extra space between letters and lines",
  ruler: "Reading ruler",
  readAloud: "Read aloud buttons",
  shortSentences: "One sentence per line",
  largeText: "Large text",
  highContrast: "High contrast",
  bigTargets: "Bigger buttons",
  bridgeFirst: "Open Language Bridge first",
  translationsBeside: "French and Darija next to each term",
};

export const PROFILE_COMFORT: Record<SupportPref, ComfortKey[]> = {
  focus: ["focusMode", "breaks", "shortSessions", "chunks"],
  reading: ["spacing", "ruler", "readAloud", "shortSentences"],
  vision: ["largeText", "highContrast", "bigTargets", "readAloud"],
  language: ["bridgeFirst", "translationsBeside"],
};

export const ALL_COMFORT = Object.keys(COMFORT_LABELS) as ComfortKey[];

interface ComfortState {
  on: (key: ComfortKey) => boolean;
  set: (key: ComfortKey, value: boolean) => void;
  mine: ComfortKey[]; // the options that belong to the student's own profile(s)
}

const ComfortContext = createContext<ComfortState | null>(null);

function readOverrides(userId: string | undefined): Partial<Record<ComfortKey, boolean>> {
  if (!userId) return {};
  try {
    return JSON.parse(localStorage.getItem(`aperta_comfort_${userId}`) ?? "{}");
  } catch {
    return {};
  }
}

export function ComfortProvider({ children }: { children: ReactNode }) {
  const { user, theme, setTheme, textScale, setTextScale } = useApp();
  const prefs = user?.supportPrefs ?? [];
  const mine = useMemo(() => [...new Set(prefs.flatMap((p) => PROFILE_COMFORT[p] ?? []))], [prefs.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const [overrides, setOverrides] = useState(() => readOverrides(user?.id));
  useEffect(() => setOverrides(readOverrides(user?.id)), [user?.id, prefs.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const on = useCallback(
    (key: ComfortKey) => {
      if (key === "highContrast") return theme === "contrast";
      if (key === "largeText") return textScale >= 1.25;
      return overrides[key] ?? mine.includes(key);
    },
    [overrides, mine, theme, textScale]
  );

  const set = useCallback(
    (key: ComfortKey, value: boolean) => {
      if (key === "highContrast") return setTheme(value ? "contrast" : "cream");
      if (key === "largeText") return setTextScale(value ? 1.25 : 1);
      setOverrides((o) => {
        const next = { ...o, [key]: value };
        try {
          if (user) localStorage.setItem(`aperta_comfort_${user.id}`, JSON.stringify(next));
        } catch {
          /* this visit only */
        }
        return next;
      });
    },
    [user, setTheme, setTextScale]
  );

  // Options that change the whole page are applied as classes on <html>.
  useEffect(() => {
    const root = document.documentElement.classList;
    root.toggle("comfort-spacing", !!user && on("spacing"));
    root.toggle("comfort-big", !!user && on("bigTargets"));
  }, [user, on]);

  return <ComfortContext.Provider value={{ on, set, mine }}>{children}</ComfortContext.Provider>;
}

export function useComfort(): ComfortState {
  const ctx = useContext(ComfortContext);
  if (!ctx) throw new Error("useComfort must be used inside ComfortProvider");
  return ctx;
}
