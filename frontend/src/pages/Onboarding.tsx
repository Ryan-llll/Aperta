import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import {
  BRIDGE_LANG_LABELS,
  VERIFIED_BRIDGE_LANGS,
  type BridgeLangCode,
  type SupportPref,
} from "../schemas";

const SUPPORT_OPTIONS: Array<{ id: SupportPref; label: string; desc: string }> = [
  {
    id: "language",
    label: "Plain-language explanations & translations",
    desc: "Break down dense academic jargon into everyday words and bridge languages.",
  },
  {
    id: "focus",
    label: "Short, one-card-at-a-time sessions",
    desc: "Keep screens calm and uncluttered with 5-card gentle breaks.",
  },
  {
    id: "reading",
    label: "Audio read-aloud & custom spacing",
    desc: "Listen sentence-by-sentence with Lexend font and a reading ruler.",
  },
  {
    id: "vision",
    label: "High contrast & larger text",
    desc: "Maximize legibility with Cream, Dark, or High Contrast themes.",
  },
];

const LANG_OPTIONS = Object.keys(BRIDGE_LANG_LABELS) as BridgeLangCode[];

export function Onboarding() {
  const navigate = useNavigate();
  const { user, setUser, setTheme } = useApp();
  const [prefs, setPrefs] = useState<SupportPref[]>(user?.supportPrefs ?? ["language"]);
  const [langs, setLangs] = useState<BridgeLangCode[]>(user?.bridgeLangs ?? ["fr", "ary"]);
  const [consent, setConsent] = useState(Boolean(user?.consentAt));
  const [saving, setSaving] = useState(false);

  const togglePref = (id: SupportPref) => {
    setPrefs((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const toggleLang = (code: BridgeLangCode) => {
    setLangs((prev) => {
      if (prev.includes(code)) return prev.filter((l) => l !== code);
      if (prev.length >= 2) return [prev[1], code];
      return [...prev, code];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) return;
    setSaving(true);
    try {
      const updated = await api.updateProfile({
        supportPrefs: prefs,
        bridgeLangs: langs,
        consent: true,
      });
      setUser(updated);
      if (prefs.includes("vision")) {
        setTheme("contrast");
      }
      navigate("/library");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-10 space-y-8 shadow-sm"
      >
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
            Step 1 of 1 &middot; Personalize Claro
          </span>
          <h1 className="font-editorial text-3xl font-semibold mt-1">
            What helps you study best?
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Pick any preferences you like. We never ask for or store medical diagnoses.
          </p>
        </div>

        {/* Support Preferences */}
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold mb-2">Support preferences</legend>
          <div className="grid grid-cols-1 gap-2.5">
            {SUPPORT_OPTIONS.map((opt) => {
              const active = prefs.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  onClick={() => togglePref(opt.id)}
                  className={`text-left rounded-xl border p-4 flex items-start justify-between gap-3 transition-colors min-h-[56px] ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <div>
                    <div className="font-medium text-sm">{opt.label}</div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {opt.desc}
                    </div>
                  </div>
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      active
                        ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--border-subtle)]"
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Bridge Languages */}
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">
            Bridge languages (pick up to 2)
          </legend>
          <div className="flex flex-wrap gap-2">
            {LANG_OPTIONS.map((code) => {
              const active = langs.includes(code);
              const verified = VERIFIED_BRIDGE_LANGS.has(code);
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleLang(code)}
                  className={`rounded-xl border px-3.5 py-2 text-sm min-h-[42px] flex items-center gap-2 ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  }`}
                >
                  <span>{BRIDGE_LANG_LABELS[code]}</span>
                  {!verified && (
                    <span className="text-[10px] opacity-70">(AI)</span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Plain-language Consent */}
        <div className="rounded-xl bg-[var(--bg-subtle)] p-4 space-y-3 text-sm">
          <p className="font-semibold">How your documents are handled</p>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Claro extracts text from your uploaded file and sends that text to our AI
            provider (Google Gemini) to generate your study guide. We never store your
            original file, and you can export or delete all your data at any time.
          </p>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[var(--accent)]"
            />
            <span className="text-xs font-medium">
              I understand that document text is sent to an AI provider to create my study materials.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={!consent || saving}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-3.5 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 min-h-[48px]"
        >
          <span>{saving ? "Saving..." : "Open my study library"}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
