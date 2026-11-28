import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Brand } from "../components/Brand";
import { useApp } from "../context/AppContext";
import { useToast } from "../context/ToastContext";
import type { UserProfile } from "../schemas";

type Mode = "login" | "register";

/** Log in or register (two equal tabs, one short form), or continue as a guest. */
export function Auth() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, setUser } = useApp();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "register" ? "register" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<UserProfile>) => {
    setError(null);
    setBusy(true);
    try {
      const next = await action();
      if (user?.isGuest && !next.isGuest) toast("Account created. Your work is saved.");
      setUser(next);
      navigate(next.onboarded ? "/library" : "/onboarding");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => (mode === "login" ? api.login(email, password) : api.register(email, password)));
  };

  const isNew = mode === "register";
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-10 px-4 py-10 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Brand to="/" size={40} />
      <div className="w-full max-w-sm space-y-6 fade-up">
        <div role="tablist" aria-label="Log in or register" className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--bg-subtle)] p-1">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={`rounded-xl py-2.5 font-bold min-h-[44px] transition-colors ${mode === m ? "bg-[var(--bg-surface)] shadow-sm" : "muted hover:text-[var(--text-primary)]"}`}
            >
              {m === "login" ? "Log in" : "Register"}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-4" aria-label={isNew ? "Register" : "Log in"}>
          <label className="block space-y-1.5">
            <span className="font-bold">Email</span>
            <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block space-y-1.5">
            <span className="font-bold">Password</span>
            <input
              className="input"
              type="password"
              required
              minLength={isNew ? 8 : 1}
              autoComplete={isNew ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm font-bold text-[var(--danger)]">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="btn-primary w-full min-h-[48px] text-base">
            {isNew ? "Create account" : "Log in"}
          </button>
        </form>
        {!user && (
          <p className="text-center">
            <button type="button" disabled={busy} onClick={() => void run(api.guest)} className="btn-link">
              Continue as guest
            </button>
          </p>
        )}
        {user && (
          <p className="text-center">
            <Link to="/library" className="btn-link">
              Back to library
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
