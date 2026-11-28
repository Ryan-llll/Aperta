import { Link } from "react-router-dom";
import type { Progress } from "../schemas";
import { Skeleton } from "./States";

/** One number, cards to review today, and the one main action: Review now. */
export function DueToday({ progress }: { progress: Progress | null }) {
  if (!progress) return <Skeleton className="h-24" />;
  const n = progress.dueToday;
  return (
    <section aria-label="Today" className="panel-raised flex flex-wrap items-center justify-between gap-4 px-6 py-5">
      <p className="flex items-baseline gap-3">
        <span className="font-editorial text-4xl font-semibold">{n}</span>
        <span className="text-lg">{n === 1 ? "card to review today" : "cards to review today"}</span>
      </p>
      {progress.upNext && n > 0 ? (
        <Link to={`/set/${progress.upNext.lectureId}?tab=cards`} className="btn-primary">
          Review now
        </Link>
      ) : (
        <span className="muted">All done for today.</span>
      )}
    </section>
  );
}
