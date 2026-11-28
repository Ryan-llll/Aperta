import { Check } from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import type { SupportPref } from "../schemas";

export const SUPPORT_LABELS: Record<SupportPref, string> = {
  language: "Understanding the language",
  focus: "Staying focused",
  reading: "Reading comfortably",
  vision: "Seeing clearly",
};

// Saves the answers (or none, when skipped), applies them, and opens the library.
function useFinish() {
  const navigate = useNavigate();
  const { setUser, setTheme } = useApp();
  return async (prefs: SupportPref[]) => {
    setUser(await api.updateProfile({ supportPrefs: prefs, onboarded: true }));
    if (prefs.includes("vision")) setTheme("contrast");
    navigate("/library");
  };
}

// The only onboarding screen: "What would help you most?" It can be skipped.
export function Onboarding() {
  const { user } = useApp();
  const finish = useFinish();
  const [picked, setPicked] = useState<SupportPref[]>([]);
  if (!user) return <Navigate to="/auth" replace />;
  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="w-full max-w-xl space-y-8">
        <div className="space-y-2">
          <h1 className="font-editorial text-3xl font-semibold">What would help you most?</h1>
          <p className="muted">Pick any. You can skip this.</p>
        </div>
        <Choices picked={picked} onChange={setPicked} />
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => void finish(picked)} className="btn-primary px-8">Continue</button>
          <button type="button" onClick={() => void finish([])} className="btn-link">Skip</button>
        </div>
      </div>
    </main>
  );
}

// The four answers as checkboxes. Any number can be picked.
function Choices({ picked, onChange }: { picked: SupportPref[]; onChange: (p: SupportPref[]) => void }) {
  // Adds or removes one answer.
  const toggle = (pref: SupportPref) => onChange(picked.includes(pref) ? picked.filter((x) => x !== pref) : [...picked, pref]);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(Object.keys(SUPPORT_LABELS) as SupportPref[]).map((pref) => (
        <button
          key={pref}
          type="button"
          role="checkbox"
          aria-checked={picked.includes(pref)}
          onClick={() => toggle(pref)}
          className={`flex items-center justify-between rounded-xl border p-4 text-left font-medium min-h-[64px] ${
            picked.includes(pref) ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          }`}
        >
          {SUPPORT_LABELS[pref]}
          {picked.includes(pref) && <Check className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
