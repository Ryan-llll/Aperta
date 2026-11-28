import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Brand } from "../components/Brand";
import { useApp } from "../context/AppContext";
import type { UserProfile } from "../schemas";

type Mode = "login" | "register";

// Runs one auth call, then opens onboarding (first time) or the library.
function useAuthAction() {
  const navigate = useNavigate();
  const { setUser } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Calls the given auth function and handles the result.
  const run = async (action: () => Promise<UserProfile>) => {
    setError(null);
    setBusy(true);
    try {
      const user = await action();
      setUser(user);
      navigate(user.onboarded ? "/library" : "/onboarding");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return { run, error, busy };
}

// Log in, register, or continue as a guest. A guest who registers keeps all their work.
export function Auth() {
  const [params] = useSearchParams();
  const { user } = useApp();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "register" ? "register" : "login");
  const auth = useAuthAction();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-8 px-4 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Brand to="/" />
      <div className="panel w-full max-w-md p-7 space-y-6">
        <ModeTabs mode={mode} onChange={setMode} />
        {user?.isGuest && mode === "register" && <p className="text-sm muted">Your study sets and progress will stay with your new account.</p>}
        <AuthForm mode={mode} busy={auth.busy} error={auth.error} onSubmit={(email, pw) => auth.run(() => (mode === "login" ? api.login(email, pw) : api.register(email, pw)))} />
        {!user && (
          <button type="button" disabled={auth.busy} onClick={() => void auth.run(api.guest)} className="btn-secondary w-full">
            Continue as guest
          </button>
        )}
      </div>
      <Link to="/" className="btn-link">Back</Link>
    </div>
  );
}

// Two tabs: Log in and Register.
function ModeTabs({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <div role="tablist" aria-label="Log in or register" className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
      {(["login", "register"] as const).map((m) => (
        <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => onChange(m)} className={`rounded-lg py-2 text-sm font-medium min-h-[40px] ${mode === m ? "bg-[var(--bg-surface)] shadow-sm" : "muted"}`}>
          {m === "login" ? "Log in" : "Register"}
        </button>
      ))}
    </div>
  );
}

interface FormProps {
  mode: Mode;
  busy: boolean;
  error: string | null;
  onSubmit: (email: string, password: string) => void;
}

// Email and password.
function AuthForm({ mode, busy, error, onSubmit }: FormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Sends the form.
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(email, password);
  };
  const isNew = mode === "register";
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-medium">
        <span>Email</span>
        <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        <span>Password{isNew && " (8 characters or more)"}</span>
        <input className="input" type="password" required minLength={isNew ? 8 : 1} autoComplete={isNew ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && <p role="alert" className="text-sm font-medium text-[var(--danger)]">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full">{isNew ? "Create account" : "Log in"}</button>
    </form>
  );
}
