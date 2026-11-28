import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { NumberStrip } from "../components/NumberStrip";
import { Shell } from "../components/Shell";
import type { Progress as ProgressData } from "../schemas";

// Progress: cards due today, concepts mastered, and the concepts that need work.
export function Progress() {
  const [data, setData] = useState<ProgressData | null>(null);
  useEffect(() => {
    api.progress().then(setData, () => {});
  }, []);
  return (
    <Shell>
      <h1 className="font-editorial text-3xl font-semibold mb-6">Progress</h1>
      {data && (
        <div className="space-y-8 max-w-3xl">
          <NumberStrip items={[{ label: "Due today", value: data.dueToday }, { label: "Concepts mastered", value: data.mastered }]} />
          <WeakConcepts weak={data.weak} />
          {data.upNext && <Link to={`/set/${data.upNext.lectureId}?tab=cards`} className="btn-primary">Review now</Link>}
        </div>
      )}
    </Shell>
  );
}

// The concepts with the lowest mastery, each linking to its concept map.
function WeakConcepts({ weak }: { weak: ProgressData["weak"] }) {
  return (
    <section className="panel p-6 space-y-3">
      <h2 className="font-editorial text-xl font-semibold">Needs work</h2>
      {weak.length === 0 && <p className="muted">Nothing is weak right now. Keep going.</p>}
      <ul className="divide-y divide-[var(--border-subtle)]">
        {weak.map((w) => (
          <li key={w.conceptId} className="flex items-center justify-between gap-3 py-3">
            <span>
              <span className="font-medium">{w.name}</span> <span className="text-sm muted">in {w.lectureTitle}</span>
            </span>
            <Link to={`/set/${w.lectureId}?tab=map`} className="btn-link">See on map</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
