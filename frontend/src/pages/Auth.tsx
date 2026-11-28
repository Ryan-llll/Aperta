import { ArrowLeft, ArrowRight, UserCheck } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { useApp } from "../context/AppContext";

type AuthMode = "login" | "register";

export function Auth() {
  const [searchParams] = useSearchParams();
  const initialMode: AuthMode =
    searchParams.get("mode") === "register" ? "register" : "login";

  const navigate = useNavigate();
  const { setUser } = useApp();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user =
        mode === "register"
          ? await api.register(email, password)
          : await api.login(email, password);
      setUser(user);
      navigate(user.consentAt ? "/library" : "/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setBusy(true);
    try {
      const user = await api.startGuest();
      setUser(user);
      navigate(user.consentAt ? "/library" : "/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start guest session");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="mx-auto w-full max-w-5xl px-6 py-5 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to welcome
        </Link>
        <ThemeSwitch />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 sm:p-8 space-y-6 shadow-sm">
          <div>
            <h1 className="font-editorial text-2xl font-semibold">
              {mode === "login" ? "Sign in to Claro" : "Create your Claro account"}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {mode === "login"
                ? "Pick up your lectures and spaced repetition schedule."
                : "Save your study sets, bridge languages, and progress across devices."}
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 rounded-xl bg-[var(--bg-subtle)] p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-medium min-h-[40px] transition-colors ${
                mode === "login"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-medium min-h-[40px] transition-colors ${
                mode === "register"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 min-h-[44px]"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Password</span>
              <input
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 min-h-[44px]"
              />
            </label>

            {error && (
              <p role="alert" className="text-sm font-medium text-[var(--danger)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[46px]"
            >
              <span>
                {busy
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign in"
                    : "Create account"}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[var(--border-subtle)]" />
            <span className="mx-3 shrink text-xs text-[var(--text-secondary)]">or</span>
            <div className="flex-grow border-t border-[var(--border-subtle)]" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGuest}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3 text-sm font-medium hover:bg-[var(--bg-subtle)] min-h-[46px]"
          >
            <UserCheck className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Continue as guest (no signup)</span>
          </button>
        </div>
      </main>
    </div>
  );
}
