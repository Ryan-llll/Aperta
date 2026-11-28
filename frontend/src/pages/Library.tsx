import { BookOpen, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { YourWeek } from "../components/Charts";
import { DueToday } from "../components/DueToday";
import { IdeasBar } from "../components/IdeaState";
import { PageHeader } from "../components/PageHeader";
import { Shell } from "../components/Shell";
import { EmptyState, ErrorState, Skeleton } from "../components/States";
import { displayName } from "../components/UserMenu";
import { useApp } from "../context/AppContext";
import { useComfort } from "../context/ComfortContext";
import { useLoad } from "../hooks";
import type { LectureSummary, Progress } from "../schemas";

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Home: cards due today, the study sets, and your week. */
export function Library() {
  const { user } = useApp();
  const sets = useLoad(() => api.lectures());
  const progress = useLoad(() => api.progress());
  const name = user && !user.isGuest ? displayName(user) : null;
  const p = progress.data;
  return (
    <Shell>
      <PageHeader title={`${greeting()}${name ? `, ${name}` : ""}.`} />
      {sets.error ? (
        <ErrorState message={sets.error} onRetry={sets.reload} />
      ) : (
        <div className="space-y-12">
          <DueToday progress={p} />
          <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_340px] items-start">
            <section aria-labelledby="sets-title" className="space-y-5 min-w-0">
              <h2 id="sets-title" className="font-editorial text-2xl font-semibold">Study sets</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {!sets.data && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}
                {sets.data?.length === 0 && (
                  <div className="sm:col-span-2">
                    <EmptyState
                      icon={BookOpen}
                      title="No study sets yet"
                      text="Add your first lecture to get started."
                      action={
                        <Link to="/create" className="btn-primary">
                          <Plus className="w-4 h-4" aria-hidden="true" /> New study set
                        </Link>
                      }
                    />
                  </div>
                )}
                {sets.data?.map((set) => <SetCard key={set.id} set={set} summary={p?.sets.find((s) => s.lectureId === set.id) ?? null} />)}
              </div>
            </section>
            <YourWeek week={p?.week ?? null} />
          </div>
        </div>
      )}
    </Shell>
  );
}

/** A study set: title, a progress bar with its word state and "X of Y ideas learned", one action. */
function SetCard({ set, summary }: { set: LectureSummary; summary: Progress["sets"][number] | null }) {
  const title = set.title ?? set.filename;
  const ready = set.status === "READY";
  // Students who asked for the Language Bridge first open the set there; others go straight to due cards.
  const review = ready && set.dueCount > 0 && !useComfort().on("bridgeFirst");
  return (
    <article className="panel-raised flex flex-col gap-5 p-6 transition-transform hover:-translate-y-0.5">
      <h3 className="font-editorial text-xl font-semibold leading-snug">{title}</h3>
      {ready ? (
        <IdeasBar learned={summary?.mastered ?? 0} total={summary?.concepts ?? set.conceptCount} practiced={(summary?.practiced ?? 0) > 0} />
      ) : (
        <p className="muted">{set.status === "FAILED" ? "Could not be built" : "Building…"}</p>
      )}
      <Link to={`/set/${set.id}${review ? "?tab=cards" : ""}`} className="btn-secondary self-start" aria-label={`${review ? "Review" : "Open"} ${title}`}>
        {review ? `Review ${set.dueCount} card${set.dueCount === 1 ? "" : "s"}` : "Open"}
      </Link>
    </article>
  );
}
