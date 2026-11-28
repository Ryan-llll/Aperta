import { BarChart3, Home, Plus, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import type { LectureSummary } from "../schemas";

const NAV = [
  { to: "/library", label: "Library", icon: Home },
  { to: "/progress", label: "Progress", icon: BarChart3 },
  { to: "/data", label: "My data", icon: ShieldCheck },
];

// Library, Progress and My data. The due badge sits on Progress, and hides while you are on it.
export function NavLinks({ pathname, due }: { pathname: string; due: number }) {
  return (
    <nav aria-label="Main" className="space-y-1">
      {NAV.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          aria-current={pathname === to ? "page" : undefined}
          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm min-h-[40px] ${
            pathname === to ? "bg-[var(--accent-soft)] font-semibold" : "muted hover:bg-[var(--bg-subtle)]"
          }`}
        >
          <Icon className="w-4 h-4" aria-hidden="true" />
          <span className="flex-1">{label}</span>
          {to === "/progress" && due > 0 && pathname !== to && <DueBadge due={due} />}
        </Link>
      ))}
    </nav>
  );
}

// The number of cards due today.
function DueBadge({ due }: { due: number }) {
  return (
    <span className="rounded-full bg-[var(--accent)] px-2 text-xs text-[var(--accent-fg)]">
      {due}
      <span className="sr-only"> cards due</span>
    </span>
  );
}

// The four most recent study sets.
export function RecentSets({ pathname, recent }: { pathname: string; recent: LectureSummary[] }) {
  if (recent.length === 0) return null;
  return (
    <div className="space-y-1">
      <h2 className="label-caps px-3 pb-1 font-sans">Recent</h2>
      {recent.map((set) => {
        const here = pathname === `/set/${set.id}`;
        return (
          <Link
            key={set.id}
            to={`/set/${set.id}`}
            aria-current={here ? "page" : undefined}
            className={`block truncate rounded-lg px-3 py-2 text-sm ${here ? "bg-[var(--bg-subtle)] font-semibold" : "muted hover:bg-[var(--bg-subtle)]"}`}
          >
            {set.title ?? set.filename}
          </Link>
        );
      })}
    </div>
  );
}

// Bottom tabs on small screens.
export function MobileTabs({ pathname }: { pathname: string }) {
  const tabs = [NAV[0], { to: "/create", label: "New", icon: Plus }, NAV[1], NAV[2]];
  return (
    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 z-30 flex md:hidden justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5">
      {tabs.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          aria-current={pathname === to ? "page" : undefined}
          className={`flex flex-col items-center min-w-[64px] min-h-[44px] text-xs ${pathname === to ? "text-[var(--accent)] font-semibold" : "muted"}`}
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
