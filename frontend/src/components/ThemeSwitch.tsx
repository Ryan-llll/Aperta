import { Contrast, Moon, Sun } from "lucide-react";
import { useApp, type ThemeMode } from "../context/AppContext";

const THEMES: Array<{ id: ThemeMode; label: string; short: string; icon: typeof Sun }> = [
  { id: "cream", label: "Cream", short: "Cream", icon: Sun },
  { id: "dark", label: "Dark", short: "Dark", icon: Moon },
  { id: "contrast", label: "High contrast", short: "Contrast", icon: Contrast },
];

/** Cream, Dark or High contrast. `compact` fits the sidebar width. */
export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useApp();
  return (
    <div role="group" aria-label="Color theme" className={`segmented border border-[var(--border-subtle)] ${compact ? "flex w-full" : ""}`}>
      {THEMES.map(({ id, label, short, icon: Icon }) => (
        <button key={id} type="button" onClick={() => setTheme(id)} aria-pressed={theme === id} title={label} className={`inline-flex items-center justify-center gap-1.5 ${compact ? "flex-1 px-1.5 text-xs" : ""}`}>
          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className={compact ? "" : "hidden sm:inline"}>{compact ? short : label}</span>
          {!compact && <span className="sr-only sm:hidden">{label}</span>}
        </button>
      ))}
    </div>
  );
}
