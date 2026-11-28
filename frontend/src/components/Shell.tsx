import {
  BarChart3,
  BookOpen,
  FileText,
  Home,
  Plus,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import type { LectureSummary } from "../schemas";
import { ThemeSwitch } from "./ThemeSwitch";

const NAV_ITEMS = [
  { to: "/library", label: "Home", icon: Home },
  { to: "/create", label: "New Study Set", icon: Plus },
  { to: "/progress", label: "Progress", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/privacy", label: "Privacy", icon: ShieldCheck },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { user } = useApp();
  const [recentLectures, setRecentLectures] = useState<LectureSummary[]>([]);
  const [dueCount, setDueCount] = useState<number>(0);

  useEffect(() => {
    void api
      .listLectures()
      .then((list) => setRecentLectures(list.slice(0, 4)))
      .catch(() => {});
    void api
      .getProgress()
      .then((p) => setDueCount(p.dueToday))
      .catch(() => {});
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-[var(--accent-fg)]"
      >
        Skip to content
      </a>

      {/* Desktop Sidebar — Wispr Flow-inspired balanced density */}
      <aside className="hidden md:flex md:w-68 md:flex-col md:justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-1">
            <Link to="/library" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-editorial font-bold">
                C
              </span>
              <div>
                <span className="font-editorial text-lg font-semibold tracking-tight block leading-none">
                  Claro
                </span>
                <span className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)]">
                  Study Studio
                </span>
              </div>
            </Link>
          </div>

          <Link
            to="/create"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[42px] shadow-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New Study Set</span>
          </Link>

          <nav aria-label="Main navigation" className="space-y-1">
            {NAV_ITEMS.filter((i) => i.to !== "/create").map(({ to, label, icon: Icon }) => {
              const active = pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm min-h-[40px] transition-colors ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold border border-[var(--border-subtle)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  {to === "/progress" && dueCount > 0 && (
                    <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-mono-code text-[var(--accent-fg)]">
                      {dueCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Recent Study Sets in Sidebar */}
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
            <div className="px-2 text-[11px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
              Recent Sets
            </div>
            {recentLectures.length === 0 ? (
              <p className="px-2 text-xs text-[var(--text-secondary)]">
                No study sets yet.
              </p>
            ) : (
              <div className="space-y-1">
                {recentLectures.map((lec) => {
                  const active = pathname === `/lectures/${lec.id}`;
                  return (
                    <Link
                      key={lec.id}
                      to={`/lectures/${lec.id}`}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs truncate min-h-[36px] ${
                        active
                          ? "bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{lec.title || lec.filename}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Status & Theme */}
        <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-xs space-y-1">
            <div className="flex items-center justify-between font-medium">
              <span className="flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                Today&apos;s queue
              </span>
              <span className="font-mono-code">{dueCount} due</span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {user?.bridgeLangs?.length
                ? `Bridge: ${user.bridgeLangs.join(" + ").toUpperCase()}`
                : "Set bridge languages in Settings"}
            </p>
          </div>

          <ThemeSwitch />

          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] px-1">
            <span className="truncate">
              {user ? (user.isGuest ? "Guest session" : user.email) : "Not signed in"}
            </span>
            {user?.isGuest && (
              <Link to="/settings" className="text-[var(--accent)] font-medium hover:underline">
                Save
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="flex md:hidden items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <Link to="/library" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-editorial font-bold">
            C
          </span>
          <span className="font-editorial text-lg font-semibold">Claro</span>
        </Link>
        <ThemeSwitch />
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 pb-24 md:pb-12">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex md:hidden justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5"
      >
        {NAV_ITEMS.slice(0, 4).map(({ to, label, icon: Icon }) => {
          const active = pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center min-w-[60px] min-h-[44px] text-[11px] rounded-lg px-2 ${
                active
                  ? "text-[var(--accent)] font-semibold"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
