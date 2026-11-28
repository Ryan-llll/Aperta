import type { SupportPref } from "../schemas";

export interface ReaderPrefs {
  lexend: boolean;
  size: number;
  lineHeight: number;
  letterSpacing: number;
  width: number;
  ruler: boolean;
}

// Starting reading settings. "Reading comfortably" and "seeing clearly" start roomier and larger.
export function startPrefs(support: SupportPref[]): ReaderPrefs {
  const saved = localStorage.getItem("aperta_reader");
  if (saved) return JSON.parse(saved) as ReaderPrefs;
  const comfy = support.includes("reading");
  return {
    lexend: true,
    size: support.includes("vision") ? 22 : comfy ? 20 : 18,
    lineHeight: comfy ? 1.9 : 1.7,
    letterSpacing: comfy ? 0.04 : 0.02,
    width: 65,
    ruler: comfy,
  };
}

const SLIDERS = [
  { key: "size", label: "Text size", min: 15, max: 28, step: 1 },
  { key: "lineHeight", label: "Line spacing", min: 1.4, max: 2.4, step: 0.1 },
  { key: "letterSpacing", label: "Letter spacing", min: 0, max: 0.12, step: 0.01 },
  { key: "width", label: "Line length", min: 45, max: 80, step: 1 },
] as const;

// Text settings, folded away until the student opens them.
export function ReaderSettings({ prefs, onChange }: { prefs: ReaderPrefs; onChange: (p: ReaderPrefs) => void }) {
  return (
    <details className="panel p-4">
      <summary className="cursor-pointer text-sm font-medium">Text settings</summary>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
        {SLIDERS.map((s) => (
          <label key={s.key} className="space-y-1">
            <span className="block font-medium">{s.label}</span>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={prefs[s.key]}
              onChange={(e) => onChange({ ...prefs, [s.key]: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </label>
        ))}
        <Toggle label="Easy-to-read font (Lexend)" on={prefs.lexend} onChange={(lexend) => onChange({ ...prefs, lexend })} />
        <Toggle label="Reading ruler (arrow keys move it)" on={prefs.ruler} onChange={(ruler) => onChange({ ...prefs, ruler })} />
      </div>
    </details>
  );
}

// One on/off setting.
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
      {label}
    </label>
  );
}
