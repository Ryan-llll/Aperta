import { useApp, type ThemeMode } from "../context/AppContext";

const THEMES: Array<{ id: ThemeMode; label: string }> = [
  { id: "cream", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "contrast", label: "High contrast" },
];

// Three buttons to pick the color theme.
export function ThemeSwitch() {
  const { theme, setTheme } = useApp();
  return (
    <div role="group" aria-label="Color theme" className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1 gap-1">
      {THEMES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => setTheme(id)}
          aria-pressed={theme === id}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-medium min-h-[32px] ${
            theme === id ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm" : "muted hover:text-[var(--text-primary)]"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
