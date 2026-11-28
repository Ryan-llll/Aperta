import { Sprout } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { YourWeek } from "../components/Charts";
import { DueToday } from "../components/DueToday";
import { IdeasBar, StateLabel } from "../components/IdeaState";
import { PageHeader } from "../components/PageHeader";
import { Shell } from "../components/Shell";
import { EmptyState, ErrorState, PageSkeleton } from "../components/States";
import { useLoad } from "../hooks";
import type { Progress as ProgressData } from "../schemas";

/** Progress: cards due today, your week, ideas learned per study set, and what needs work. */
export function Progress() {
  const { data, error, reload } = useLoad(() => api.progress());
  return (
    <Shell>
      <PageHeader title="Progress" />
      {error && <ErrorState message={error} onRetry={reload} />}
      {!data && !error && <PageSkeleton blocks={2} />}
      {data && data.sets.length === 0 && <EmptyState icon={Sprout} title="No progress yet" text="Answer a few flashcards first." />}
      {data && data.sets.length > 0 && (
        <div className="space-y-10">
          <DueToday progress={data} />
          <div className="grid gap-10 lg:grid-cols-2 items-start">
            <YourWeek week={data.week} />
            <SetMastery sets={data.sets} />
          </div>
          <WeakConcepts weak={data.weak} />
        </div>
      )}
    </Shell>
  );
}

/** Ideas learned per study set, with a word state. */
function SetMastery({ sets }: { sets: ProgressData["sets"] }) {
  return (
    <section className="space-y-5 min-w-0" aria-labelledby="mastery-title">
      <h2 id="mastery-title" className="font-editorial text-2xl font-semibold">Study sets</h2>
      <ul className="panel-raised p-6 space-y-6">
        {sets.map((s) => (
          <li key={s.lectureId} className="space-y-2">
            <Link to={`/set/${s.lectureId}?tab=map`} className="font-bold hover:text-[var(--accent)]">
              {s.title}
            </Link>
            <IdeasBar learned={s.mastered} total={s.concepts} practiced={s.practiced > 0} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The ideas that need the most work, each linking to its mind map. */
function WeakConcepts({ weak }: { weak: ProgressData["weak"] }) {
  return (
    <section className="space-y-5" aria-labelledby="weak-title">
      <h2 id="weak-title" className="font-editorial text-2xl font-semibold">Ideas that need work</h2>
      {weak.length === 0 ? (
        <p className="panel-raised p-6 muted">Nothing needs work right now.</p>
      ) : (
        <ul className="panel-raised px-6 py-2 divide-y divide-[var(--border-subtle)]">
          {weak.map((w) => (
            <li key={w.conceptId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <Link to={`/set/${w.lectureId}?tab=map`} className="font-bold hover:text-[var(--accent)]">
                {w.name}
              </Link>
              <StateLabel p={w.mastery} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
