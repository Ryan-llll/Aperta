import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { formatSentence, useLearned } from "../components/LearnedPanel";
import { NumberStrip } from "../components/NumberStrip";
import { Shell } from "../components/Shell";
import type { LectureSummary, Progress } from "../schemas";

// Home: a few numbers, the study sets, and what to study next.
export function Library() {
  const [sets, setSets] = useState<LectureSummary[] | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  useEffect(() => {
    api.lectures().then(setSets, () => setSets([]));
    api.progress().then(setProgress, () => {});
  }, []);
  return (
    <Shell>
      <h1 className="font-editorial text-3xl font-semibold mb-6">Your study sets</h1>
      <LibraryNumbers sets={sets?.length ?? 0} progress={progress} />
      <div className="grid gap-8 lg:grid-cols-3 items-start mt-8">
        <section aria-label="Study sets" className="lg:col-span-2 grid gap-4 sm:grid-cols-2">
          {sets?.length === 0 && <EmptyLibrary />}
          {sets?.map((set) => <SetCard key={set.id} set={set} />)}
        </section>
        <UpNext upNext={progress?.upNext ?? null} />
      </div>
    </Shell>
  );
}

// Study sets, concepts mastered, concepts to revisit.
function LibraryNumbers({ sets, progress }: { sets: number; progress: Progress | null }) {
  const items = [
    { label: "Study sets", value: sets },
    { label: "Concepts mastered", value: progress?.mastered ?? 0 },
    { label: "Concepts to revisit", value: progress?.weak.length ?? 0 },
  ];
  return <NumberStrip items={items} />;
}

// One line under a set's title.
function setInfo(set: LectureSummary): string {
  if (set.status === "PROCESSING") return "Still building...";
  if (set.status === "FAILED") return "Could not be built";
  return `${set.conceptCount} concepts · ${set.cardCount} cards`;
}

// A study set: title, one line of info, one action.
function SetCard({ set }: { set: LectureSummary }) {
  const title = set.title ?? set.filename;
  return (
    <article className="panel p-5 flex flex-col gap-1">
      <h2 className="font-editorial text-lg font-semibold">{title}</h2>
      <p className="text-sm muted">
        {setInfo(set)}
        {set.isDemo && <span className="ml-2 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-xs">demo</span>}
      </p>
      <Link to={`/set/${set.id}`} className="btn-link mt-3 self-start" aria-label={`Open ${title}`}>Open</Link>
    </article>
  );
}

// Friendly first-time message.
function EmptyLibrary() {
  return (
    <div className="panel p-8 sm:col-span-2 space-y-3 text-center">
      <p className="font-editorial text-xl">Nothing here yet.</p>
      <p className="muted">Add your first lecture and Aperta will build a study set from it.</p>
      <Link to="/create" className="btn-primary">New study set</Link>
    </div>
  );
}

// The one side block: what to study next, plus what Aperta has learned about the student.
function UpNext({ upNext }: { upNext: Progress["upNext"] }) {
  const learned = useLearned();
  return (
    <aside className="panel p-5 space-y-3">
      <h2 className="font-editorial text-lg font-semibold">Up next</h2>
      {upNext ? (
        <>
          <p>
            {upNext.concept ?? "A review"} <span className="muted">in {upNext.title}</span>
          </p>
          <Link to={`/set/${upNext.lectureId}?tab=cards`} className="btn-primary w-full">Start review</Link>
        </>
      ) : (
        <p className="muted">You are all caught up. Nice work.</p>
      )}
      <p className="text-sm muted border-t border-[var(--border-subtle)] pt-3">{formatSentence(learned)}</p>
    </aside>
  );
}
