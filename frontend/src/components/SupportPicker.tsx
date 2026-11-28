import { Check } from "lucide-react";
import type { SupportPref } from "../schemas";
import { PROFILE_OPTIONS } from "../supportOptions";

/**
 * The profile choices as big checkbox cards, plus "None of these / I prefer not to say",
 * which clears the others (and is cleared by picking any of them).
 */
export function SupportPicker({ picked, none, onChange }: { picked: SupportPref[]; none: boolean; onChange: (picked: SupportPref[], none: boolean) => void }) {
  const toggle = (id: SupportPref) => onChange(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id], false);
  const box = (on: boolean) =>
    `flex items-center gap-4 rounded-2xl border-2 p-5 text-left transition-colors min-h-[72px] ${
      on ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]"
    }`;
  const tick = (on: boolean) => (
    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${on ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]" : "border-[var(--text-secondary)]"}`} aria-hidden="true">
      {on && <Check className="h-4 w-4" />}
    </span>
  );
  return (
    <div className="grid gap-3" role="group" aria-label="Which of these describe you?">
      {PROFILE_OPTIONS.map((o) => {
        const on = picked.includes(o.id);
        return (
          <button key={o.id} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(o.id)} className={box(on)}>
            {tick(on)}
            <span className="text-lg">
              <span className="font-bold">{o.title}</span>
              {o.hint && <span className="muted"> ({o.hint.toLowerCase()})</span>}
            </span>
          </button>
        );
      })}
      <button type="button" role="checkbox" aria-checked={none} onClick={() => onChange([], !none)} className={box(none)}>
        {tick(none)}
        <span className="text-lg">None of these / I prefer not to say</span>
      </button>
    </div>
  );
}
