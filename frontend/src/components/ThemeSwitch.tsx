import { Contrast, Moon, Sun } from "lucide-react";
import { useApp, type ThemeMode } from "../context/AppContext";

const THEMES: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: "cream", label: "Cream", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "contrast", label: "High Contrast", icon: Contrast },
];

export function ThemeSwitch() {
  const { theme, setTheme } = useApp();

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 gap-1"
    >
      {THEMES.map(({ id, label, icon: Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setTheme(id)}
            aria-pressed={active}
            title={label}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium min-h-[32px] transition-colors ${
              active
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
