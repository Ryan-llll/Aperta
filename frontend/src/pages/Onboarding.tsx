import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api } from "../api";
import { Brand } from "../components/Brand";
import { SupportPicker } from "../components/SupportPicker";
import { useApp } from "../context/AppContext";
import type { SupportPref } from "../schemas";

/** Saves the answer (or nothing, when skipped), applies it, and opens the library. */
function useFinish() {
  const navigate = useNavigate();
  const { setUser, setTheme, setTextScale } = useApp();
  return async (prefs: SupportPref[]) => {
    setUser(await api.updateProfile({ supportPrefs: prefs, onboarded: true }));
    if (prefs.includes("vision")) {
      setTheme("contrast");
      setTextScale(1.25);
    }
    navigate("/library");
  };
}

/** The one onboarding screen: "Which of these describe you?" Skippable. */
export function Onboarding() {
  const { user } = useApp();
  const finish = useFinish();
  const [picked, setPicked] = useState<SupportPref[]>([]);
  const [none, setNone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!user) return <Navigate to="/auth" replace />;
  const go = (prefs: SupportPref[]) => {
    setBusy(true);
    void finish(prefs).finally(() => setBusy(false));
  };
  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] px-4 py-10 flex justify-center">
      <div className="w-full max-w-xl space-y-8 fade-up">
        <Brand to="/" />
        <h1 className="font-editorial text-4xl font-semibold">Which of these describe you?</h1>
        <SupportPicker
          picked={picked}
          none={none}
          onChange={(p, n) => {
            setPicked(p);
            setNone(n);
          }}
        />
        <p className="muted">This only changes how Aperta looks and works for you. You can change it anytime.</p>
        <div className="flex flex-wrap items-center gap-5">
          <button type="button" disabled={busy} onClick={() => go(picked)} className="btn-primary px-8 min-h-[52px] text-base">
            Continue
          </button>
          <button type="button" disabled={busy} onClick={() => go([])} className="btn-link">
            Skip
          </button>
        </div>
      </div>
    </main>
  );
}
