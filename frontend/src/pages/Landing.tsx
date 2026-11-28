import { Link } from "react-router-dom";
import { Brand } from "../components/Brand";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { useApp } from "../context/AppContext";

// Welcome screen: a greeting, one sentence, two ways in.
export function Landing() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="mx-auto w-full max-w-5xl px-6 py-5 flex flex-wrap gap-3 items-center justify-between">
        <Brand to="/" />
        <div className="flex items-center gap-4">
          <ThemeSwitch />
          <Link to="/auth?mode=login" className="btn-link">Log in</Link>
        </div>
      </header>
      <Welcome />
    </div>
  );
}

// The greeting and the two buttons.
function Welcome() {
  const { user } = useApp();
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 flex flex-col justify-center gap-6 pb-24">
      <h1 className="font-editorial text-4xl sm:text-5xl font-semibold leading-tight tracking-tight">
        Hello. Let&apos;s make your lecture <span className="text-[var(--accent)]">easier to study</span>.
      </h1>
      <p className="text-lg muted max-w-[55ch] leading-relaxed">
        Aperta turns dense slides into a study set you can read, hear and practise, in Simple English, French and Darija.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to={user ? "/library" : "/auth"} className="btn-primary text-base px-6">Get started</Link>
        <Link to="/auth?mode=register" className="btn-secondary text-base">Create an account</Link>
      </div>
    </main>
  );
}
