import { Plus } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import type { LectureSummary } from "../schemas";
import { Brand } from "./Brand";
import { MobileTabs, NavLinks, RecentSets } from "./Nav";
import { ThemeSwitch } from "./ThemeSwitch";

// Page frame for logged-in screens. Visitors who are not logged in go to /auth.
export function Shell({ children }: { children: ReactNode }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/auth" replace />;
  return <Frame>{children}</Frame>;
}

// Sidebar on desktop, top bar and bottom tabs on phones.
function Frame({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen md:flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn-primary">
        Skip to content
      </a>
      <Sidebar pathname={pathname} />
      <div className="flex-1 min-w-0">
        <TopBar />
        <main id="main" className="mx-auto max-w-6xl px-4 pb-28 sm:px-8 md:pb-12">
          {children}
        </main>
      </div>
      <MobileTabs pathname={pathname} />
    </div>
  );
}

// New study set, navigation with the due badge, and recent sets. Nothing else.
function Sidebar({ pathname }: { pathname: string }) {
  const [recent, setRecent] = useState<LectureSummary[]>([]);
  const [due, setDue] = useState(0);
  useEffect(() => {
    api.lectures().then((list) => setRecent(list.slice(0, 4)), () => {});
    api.progress().then((p) => setDue(p.dueToday), () => {});
  }, [pathname]);
  return (
    <aside className="hidden md:flex md:w-64 md:flex-col gap-8 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <Brand />
      <Link to="/create" className="btn-secondary w-full text-[var(--accent)]">
        <Plus className="w-4 h-4" aria-hidden="true" /> New study set
      </Link>
      <NavLinks pathname={pathname} due={due} />
      <RecentSets pathname={pathname} recent={recent} />
    </aside>
  );
}

// Theme and account, top right of every logged-in screen.
function TopBar() {
  const { user, setUser } = useApp();
  const navigate = useNavigate();
  // Logs out and goes back to the welcome screen.
  const signOut = async () => {
    await api.logout();
    setUser(null);
    navigate("/");
  };
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8 md:justify-end">
      <span className="md:hidden">
        <Brand />
      </span>
      <div className="flex items-center gap-3">
        <ThemeSwitch />
        {user?.isGuest ? (
          <Link to="/auth?mode=register" className="btn-link">Save my work</Link>
        ) : (
          <button type="button" onClick={() => void signOut()} className="btn-link">Sign out</button>
        )}
      </div>
    </header>
  );
}
