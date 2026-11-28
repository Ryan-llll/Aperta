import { Check, LogOut } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Shell } from "../components/Shell";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { useApp } from "../context/AppContext";
import {
  BRIDGE_LANG_LABELS,
  type BridgeLangCode,
  type SupportPref,
} from "../schemas";

const PREFS: Array<{ id: SupportPref; label: string }> = [
  { id: "language", label: "Plain-language explanations & translations" },
  { id: "focus", label: "Short, one-card-at-a-time sessions" },
  { id: "reading", label: "Audio read-aloud & custom spacing" },
  { id: "vision", label: "High contrast & larger text" },
];

export function Settings() {
  const navigate = useNavigate();
  const { user, setUser } = useApp();
  const [prefs, setPrefs] = useState<SupportPref[]>(user?.supportPrefs ?? []);
  const [langs, setLangs] = useState<BridgeLangCode[]>(user?.bridgeLangs ?? ["fr", "ary"]);
  const [saved, setSaved] = useState(false);

  // Upgrade guest form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [upgradeErr, setUpgradeErr] = useState<string | null>(null);

  const togglePref = (id: SupportPref) => {
    setPrefs((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const toggleLang = (code: BridgeLangCode) => {
    setLangs((prev) => {
      if (prev.includes(code)) return prev.filter((l) => l !== code);
      if (prev.length >= 2) return [prev[1], code];
      return [...prev, code];
    });
  };

  const saveSettings = async () => {
    const updated = await api.updateProfile({ supportPrefs: prefs, bridgeLangs: langs });
    setUser(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpgradeErr(null);
    try {
      const updated = await api.register(email, password);
      setUser(updated);
    } catch (err) {
      setUpgradeErr(err instanceof Error ? err.message : "Could not upgrade account");
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    navigate("/");
  };

  return (
    <Shell>
      <div className="max-w-2xl space-y-8">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">Settings</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Adjust your study preferences, bridge languages, and theme anytime.
          </p>
        </div>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
          <h2 className="font-editorial text-xl font-semibold">Display Theme</h2>
          <ThemeSwitch />
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
          <h2 className="font-editorial text-xl font-semibold">Study Preferences</h2>
          <div className="space-y-2">
            {PREFS.map((p) => {
              const active = prefs.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  onClick={() => togglePref(p.id)}
                  className={`w-full text-left rounded-xl border px-4 py-3 text-sm flex items-center justify-between min-h-[44px] ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  }`}
                >
                  <span>{p.label}</span>
                  {active && <Check className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-semibold">Bridge Languages (up to 2)</h3>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(BRIDGE_LANG_LABELS) as BridgeLangCode[]).map((code) => {
                const active = langs.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleLang(code)}
                    className={`rounded-xl border px-3 py-2 text-xs min-h-[38px] ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold"
                        : "border-[var(--border-subtle)]"
                    }`}
                  >
                    {BRIDGE_LANG_LABELS[code]}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void saveSettings()}
            className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[44px]"
          >
            {saved ? "Saved!" : "Save preferences"}
          </button>
        </section>

        {user?.isGuest && (
          <form
            onSubmit={handleUpgrade}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <h2 className="font-editorial text-xl font-semibold">
              Save your progress with an account
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Upgrading keeps all your existing lectures, flashcards, and adaptive progress.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="email"
                required
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm min-h-[44px]"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Password (min 8 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>
            {upgradeErr && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {upgradeErr}
              </p>
            )}
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] min-h-[44px]"
            >
              Upgrade guest account
            </button>
          </form>
        )}

        <div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[44px]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    </Shell>
  );
}
