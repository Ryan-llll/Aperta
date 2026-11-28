import { ArrowRight, Headphones, Languages, Layers, Network } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { Brand } from "../components/Brand";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { useApp } from "../context/AppContext";
import { useToast } from "../context/ToastContext";

const FEATURES = [
  { icon: Languages, title: "Language Bridge", text: "Every key term in Simple English, French and Darija." },
  { icon: Layers, title: "Adaptive flashcards", text: "One calm card at a time, timed to your memory." },
  { icon: Headphones, title: "Read & Listen", text: "Readable text, read aloud word by word." },
  { icon: Network, title: "Mind map", text: "See how ideas connect, and what to review first." },
];

const AUDIENCE = [
  { name: "ADHD", line: "Focus mode, short sessions and gentle breaks." },
  { name: "Dyslexia", line: "Readable text, wide spacing, a reading ruler and read aloud." },
  { name: "Low vision", line: "High contrast, large text and read aloud." },
  { name: "English as a second language", line: "Every term in English, French and Darija." },
];

/** Welcome screen: who Aperta is for, what it does, and one click to start. */
export function Landing() {
  const { user, setUser } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (user) return navigate("/library");
    setBusy(true);
    try {
      const guest = await api.guest();
      setUser(guest);
      navigate(guest.onboarded ? "/library" : "/onboarding");
    } catch (err) {
      toast((err as Error).message, "error");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="mx-auto w-full max-w-6xl px-6 py-6 flex flex-wrap gap-3 items-center justify-between">
        <Brand to="/" />
        <div className="flex items-center gap-3">
          <ThemeSwitch />
          <Link to={user ? "/library" : "/auth"} className="btn-secondary min-h-[40px] py-2">
            {user ? "Open library" : "Log in"}
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10 lg:py-16 grid gap-14 lg:grid-cols-12 items-center">
        <section className="lg:col-span-7 space-y-8 fade-up">
          <div className="space-y-4">
            <ul className="flex flex-wrap gap-2" aria-label="Made for students with">
              {AUDIENCE.map((a) => (
                <li key={a.name} className="rounded-full border-2 border-[var(--accent)] bg-[var(--accent-soft)] px-5 py-2 text-lg font-bold text-[var(--text-primary)]">
                  {a.name}
                </li>
              ))}
            </ul>
            <dl className="grid gap-1.5 text-lg">
              {AUDIENCE.map((a) => (
                <div key={a.name} className="flex flex-wrap gap-x-2">
                  <dt className="font-bold">{a.name}:</dt>
                  <dd className="muted">{a.line}</dd>
                </div>
              ))}
            </dl>
          </div>
          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.06]">
            Turn any dense lecture into a study space that fits <span className="text-[var(--accent)] italic">your mind</span>.
          </h1>
          <p className="text-xl muted max-w-[48ch] leading-relaxed">Upload your slides. Study them in plain words, with flashcards that adapt to you.</p>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => void start()} disabled={busy} className="btn-primary text-base px-7 min-h-[52px]">
              {user ? "Continue studying" : "Start as guest"} <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            {!user && (
              <Link to="/auth?mode=register" className="btn-link text-base">
                Create an account
              </Link>
            )}
          </div>
        </section>

        <ul className="lg:col-span-5 grid gap-3" aria-label="What you get">
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="panel-raised p-5 flex items-center gap-4 fade-up" style={{ animationDelay: `${80 + i * 60}ms` }}>
              <span className="icon-tile">
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-editorial text-lg font-semibold">{title}</h2>
                <p className="muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
