import { HeartHandshake, Plus } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import { useLoad, useOnReviewed } from "../hooks";
import type { Progress } from "../schemas";
import { Brand } from "./Brand";
import { ComfortPanel } from "./ComfortPanel";
import { MobileTabs, NavLinks, RecentSets } from "./Nav";
import { ThemeSwitch } from "./ThemeSwitch";
import { UserMenu } from "./UserMenu";

/** Page frame for logged-in screens. Visitors who are not logged in go to /auth. */
export function Shell({ children }: { children: ReactNode }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/auth" replace />;
  return <Frame>{children}</Frame>;
}

function Frame({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { data: progress, reload } = useLoad(() => api.progress(), [pathname]);
  const [comfortOpen, setComfortOpen] = useState(false);
  const closeComfort = useCallback(() => setComfortOpen(false), []);
  useOnReviewed(useCallback(reload, [])); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="min-h-screen md:flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn-primary">
        Skip to content
      </a>
      <Sidebar pathname={pathname} progress={progress} onComfort={() => setComfortOpen(true)} />
      <div className="flex-1 min-w-0">
        <header className="md:hidden flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <Brand />
          <div className="flex items-center gap-1">
            <button type="button" className="icon-btn" aria-label="Comfort" onClick={() => setComfortOpen(true)}>
              <HeartHandshake className="w-5 h-5" aria-hidden="true" />
            </button>
            <UserMenu placement="down" />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-8 md:pt-10 md:pb-14 outline-none">
          <div key={pathname} className="fade-up">
            {children}
          </div>
        </main>
      </div>
      <MobileTabs pathname={pathname} />
      {comfortOpen && <ComfortPanel onClose={closeComfort} />}
    </div>
  );
}

/** Logo, New study set, navigation, recent sets, Comfort, theme, and the user block at the bottom. */
function Sidebar({ pathname, progress, onComfort }: { pathname: string; progress: Progress | null; onComfort: () => void }) {
  return (
    <aside className="hidden md:flex md:sticky md:top-0 md:h-screen md:w-[17rem] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="px-5 pt-5 pb-4 space-y-4">
        <Brand />
        <Link to="/create" className="btn-primary w-full">
          <Plus className="w-4 h-4" aria-hidden="true" /> New study set
        </Link>
      </div>
      <div className="flex-1 overflow-y-auto px-3 space-y-6 pb-4">
        <NavLinks pathname={pathname} />
        <RecentSets pathname={pathname} sets={progress?.sets ?? null} />
      </div>
      <div className="border-t border-[var(--border-subtle)] px-3 py-3 space-y-3">
        <button type="button" onClick={onComfort} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 font-bold hover:bg-[var(--bg-subtle)] min-h-[44px]">
          <HeartHandshake className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" /> Comfort
        </button>
        <div className="px-1">
          <ThemeSwitch compact />
        </div>
        <UserMenu />
      </div>
    </aside>
  );
}

