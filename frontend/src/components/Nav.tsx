import { BarChart3, BrainCircuit, GraduationCap, Home, Plus, Presentation } from "lucide-react";
import { Link } from "react-router-dom";
import { conceptState } from "./IdeaState";
import type { Progress } from "../schemas";

export const NAV = [
  { to: "/library", label: "Library", icon: Home, preview: false },
  { to: "/canvas", label: "Canvas", icon: GraduationCap, preview: true },
  { to: "/professor", label: "Professor view", icon: Presentation, preview: true },
  { to: "/progress", label: "Progress", icon: BarChart3, preview: false },
  { to: "/learning", label: "Learning profile", icon: BrainCircuit, preview: false },
];

/** Library, Progress, Learning profile. */
export function NavLinks({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="space-y-0.5">
      {NAV.map(({ to, label, icon: Icon, preview }) => {
        const here = pathname === to;
        return (
          <Link
            key={to}
            to={to}
            aria-current={here ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm min-h-[40px] transition-colors ${
              here ? "bg-[var(--accent-soft)] font-semibold text-[var(--text-primary)]" : "muted hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            {preview && <PreviewBadge />}
          </Link>
        );
      })}
    </nav>
  );
}

/** Up to four ready study sets, each with a dot showing average mastery. */
export function RecentSets({ pathname, sets }: { pathname: string; sets: Progress["sets"] | null }) {
  return (
    <section aria-labelledby="recent-title" className="space-y-1">
      <h2 id="recent-title" className="label-caps px-3 pb-1">Recent</h2>
      {sets === null && [0, 1, 2].map((i) => <div key={i} className="skeleton mx-3 my-2 h-4" />)}
      {sets?.length === 0 && <p className="px-3 text-sm muted">Nothing yet.</p>}
      {sets?.slice(0, 4).map((s) => {
        const here = pathname === `/set/${s.lectureId}`;
        const level = conceptState(s.practiced === 0 ? null : s.average);
        return (
          <Link
            key={s.lectureId}
            to={`/set/${s.lectureId}`}
            aria-current={here ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${here ? "bg-[var(--bg-subtle)] font-semibold" : "muted hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"}`}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: level.color, border: s.practiced === 0 ? "1.5px dashed var(--text-secondary)" : "none" }}
              aria-hidden="true"
            />
            <span className="truncate">{s.title}</span>
            <span className="sr-only">, {level.word}</span>
          </Link>
        );
      })}
    </section>
  );
}

/** Bottom tabs on small screens. */
export function MobileTabs({ pathname }: { pathname: string }) {
  const tabs = [NAV[0], { to: "/create", label: "New", icon: Plus }, NAV[3], { ...NAV[4], label: "Profile" }];
  return (
    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 z-30 flex md:hidden justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] pt-1.5">
      {tabs.map(({ to, label, icon: Icon }) => (
        <Link key={to} to={to} aria-current={pathname === to ? "page" : undefined} className={`flex flex-col items-center min-w-[64px] min-h-[44px] text-xs ${pathname === to ? "text-[var(--accent)] font-semibold" : "muted"}`}>
          <Icon className="w-5 h-5" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** The small "Preview" label for screens that use sample data. */
export function PreviewBadge() {
  return <span className="rounded-md border border-[var(--border-subtle)] px-1.5 text-[0.7rem] uppercase tracking-wide muted">Preview</span>;
}
