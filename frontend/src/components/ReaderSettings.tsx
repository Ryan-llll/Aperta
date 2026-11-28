export type ReaderFont = "lexend" | "atkinson" | "sans" | "serif";

export interface ReaderPrefs {
  font: ReaderFont;
  size: number;
  lineHeight: number;
  letterSpacing: number;
  width: number;
  ruler: boolean;
  speed: number;
}

export const FONT_CLASS: Record<ReaderFont, string> = { lexend: "font-lexend", atkinson: "", sans: "", serif: "font-serif-read" };
const FONTS: Array<{ id: ReaderFont; label: string }> = [
  { id: "atkinson", label: "Atkinson Hyperlegible" },
  { id: "lexend", label: "Lexend" },
  { id: "serif", label: "Serif" },
];

/** Starting settings from the student's comfort options. Saved text settings win; the ruler follows comfort. */
export function startPrefs(comfort: { spacing: boolean; ruler: boolean; large: boolean }): ReaderPrefs {
  const defaults: ReaderPrefs = {
    font: "atkinson",
    size: comfort.large ? 22 : comfort.spacing ? 20 : 18,
    lineHeight: comfort.spacing ? 1.9 : 1.7,
    letterSpacing: comfort.spacing ? 0.04 : 0,
    width: 65,
    ruler: comfort.ruler,
    speed: 1,
  };
  try {
    const saved = JSON.parse(localStorage.getItem("aperta_reader") ?? "{}") as Partial<ReaderPrefs>;
    return { ...defaults, ...saved, ruler: comfort.ruler, speed: [0.75, 1, 1.25].includes(saved.speed ?? 1) ? (saved.speed ?? 1) : 1 };
  } catch {
    return defaults;
  }
}

const SLIDERS = [
  { key: "size", label: "Text size", min: 15, max: 30, step: 1, show: (v: number) => `${v}px` },
  { key: "lineHeight", label: "Line spacing", min: 1.3, max: 2.5, step: 0.1, show: (v: number) => v.toFixed(1) },
  { key: "letterSpacing", label: "Letter spacing", min: 0, max: 0.15, step: 0.01, show: (v: number) => `${v.toFixed(2)}em` },
  { key: "width", label: "Line length", min: 40, max: 85, step: 1, show: (v: number) => `${v} characters` },
] as const;

/** Font, size, spacing, line length and ruler. Folded away until opened. */
export function ReaderSettings({ prefs, onChange }: { prefs: ReaderPrefs; onChange: (p: ReaderPrefs) => void }) {
  return (
    <details className="panel p-4 group">
      <summary className="cursor-pointer text-sm font-medium list-none flex items-center justify-between">
        Text settings <span className="muted group-open:rotate-180 transition-transform" aria-hidden="true">▾</span>
      </summary>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 text-sm">
        <label className="space-y-1.5 sm:col-span-2">
          <span className="block font-medium">Font</span>
          <select className="input" value={prefs.font} onChange={(e) => onChange({ ...prefs, font: e.target.value as ReaderFont })}>
            {FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        {SLIDERS.map((s) => (
          <label key={s.key} className="space-y-1.5">
            <span className="flex justify-between font-medium">
              {s.label} <span className="muted font-normal">{s.show(prefs[s.key])}</span>
            </span>
            <input type="range" min={s.min} max={s.max} step={s.step} value={prefs[s.key]} onChange={(e) => onChange({ ...prefs, [s.key]: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
          </label>
        ))}
        <label className="flex items-center gap-2 sm:col-span-2">
          <input type="checkbox" checked={prefs.ruler} onChange={(e) => onChange({ ...prefs, ruler: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
          Reading ruler
        </label>
      </div>
    </details>
  );
}
