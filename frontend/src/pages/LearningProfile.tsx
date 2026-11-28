import { Link } from "react-router-dom";
import { api } from "../api";
import { StateLabel } from "../components/IdeaState";
import { PageHeader } from "../components/PageHeader";
import { Shell } from "../components/Shell";
import { ErrorState, PageSkeleton, Skeleton } from "../components/States";
import { useLoad } from "../hooks";
import type { ArmKey, LearningInsights, ProfileStats, TimeSlot } from "../schemas";

const FORMAT: Record<ArmKey, string> = { recall_first: "Question first", full: "Full explanation", minimal: "One key point" };
const SLOT: Record<TimeSlot, string> = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" };
const based = (n: number) => `Based on ${n} answer${n === 1 ? "" : "s"}`;

/** Learning profile: portrait, three insights, one chart, what Aperta changed, and the ideas that need work. */
export function LearningProfile() {
  const { data, error, reload } = useLoad(() => api.insights());
  return (
    <Shell>
      <PageHeader title={<>Learning profile {data?.sample && <DemoBadge />}</>} />
      {error && <ErrorState message={error} onRetry={reload} />}
      {!data && !error && <PageSkeleton blocks={3} />}
      {data && (
        <div className="max-w-4xl space-y-10">
          {data.sample && (
            <p className="muted -mt-4">
              This is a demo profile. Answer {data.answersNeeded} more card{data.answersNeeded === 1 ? "" : "s"} to see your own.
            </p>
          )}
          <PortraitBlock />
          <Insights stats={data.stats} />
          <FormatChart stats={data.stats} />
          <Changes stats={data.stats} />
          <NeedsWork data={data} />
        </div>
      )}
    </Shell>
  );
}

function DemoBadge() {
  return <span className="rounded-md border border-[var(--border-subtle)] px-1.5 font-sans text-[0.7rem] font-normal uppercase tracking-wide muted">Demo</span>;
}

/** 1. Three sentences written from the numbers, loaded on their own (the AI may take a moment). */
function PortraitBlock() {
  const { data } = useLoad(() => api.portrait());
  return (
    <section aria-labelledby="portrait-title" className="rounded-2xl border-l-4 border-[var(--accent)] bg-[var(--accent-soft)] px-6 py-6 sm:px-8 space-y-4">
      <h2 id="portrait-title" className="sr-only">How you learn</h2>
      {data ? (
        <div className="space-y-2 font-editorial text-xl sm:text-2xl leading-snug fade-up">
          {data.sentences.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </div>
      ) : (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-7 w-11/12" />
          <Skeleton className="h-7 w-10/12" />
          <Skeleton className="h-7 w-8/12" />
        </div>
      )}
      {data && <p className="text-sm muted">{based(data.answers)}</p>}
    </section>
  );
}

/** 2. Best card format, best time of day, ideal session length. */
function Insights({ stats }: { stats: ProfileStats }) {
  const f = stats.bestFormat;
  const t = stats.bestTime;
  const s = stats.session;
  const cards = [
    { title: "Best card format", value: f ? FORMAT[f.armKey] : null, detail: f ? `${f.correct} of ${f.answers} right` : null, n: f?.answers ?? stats.answers },
    { title: "Best time of day", value: t ? SLOT[t.slot] : null, detail: t ? `${t.correct} of ${t.answers} right` : null, n: t?.answers ?? stats.answers },
    { title: "Ideal session length", value: s ? `${s.minutes} minutes` : null, detail: s ? `About ${s.cards} cards` : null, n: s?.answers ?? stats.answers },
  ];
  return (
    <section aria-label="What works for you" className="grid gap-4 md:grid-cols-3">
      {cards.map((c) => (
        <article key={c.title} className="panel-raised p-6 flex flex-col gap-2">
          <h2 className="label-caps">{c.title}</h2>
          <p className="font-editorial text-2xl font-semibold">{c.value ?? "Not sure yet"}</p>
          <p className="font-bold">{c.detail ?? "Needs a few more answers."}</p>
          <p className="mt-auto pt-2 text-sm muted">{based(c.n)}</p>
        </article>
      ))}
    </section>
  );
}

/**
 * 3. Each card format's share of right answers and average time. Two small charts side by side
 * (two measures, two scales: never one chart with two axes), one colour, values labelled.
 */
function FormatChart({ stats }: { stats: ProfileStats }) {
  const rows = [...stats.formats].sort((a, b) => b.answers - a.answers);
  const slowest = Math.max(1, ...rows.map((r) => r.avgMs));
  const Bar = ({ share, label, name }: { share: number; label: string; name: string }) => (
    <li className="space-y-1.5">
      <div className="flex justify-between gap-3">
        <span className="font-bold">{name}</span>
        <span className="muted tabular-nums">{label}</span>
      </div>
      <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden" aria-hidden="true">
        <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-700" style={{ width: `${share * 100}%` }} />
      </div>
    </li>
  );
  return (
    <section aria-labelledby="formats-title" className="space-y-5">
      <h2 id="formats-title" className="font-editorial text-2xl font-semibold">Card formats</h2>
      <div className="panel-raised p-6 grid gap-8 md:grid-cols-2">
        <figure className="space-y-4">
          <figcaption className="label-caps">Answers right</figcaption>
          <ul className="space-y-4" aria-hidden="true">
            {rows.map((r) => (
              <Bar key={r.armKey} name={FORMAT[r.armKey]} share={r.answers ? r.correct / r.answers : 0} label={r.answers ? `${r.correct} of ${r.answers}` : "Not tried yet"} />
            ))}
          </ul>
        </figure>
        <figure className="space-y-4">
          <figcaption className="label-caps">Time per card</figcaption>
          <ul className="space-y-4" aria-hidden="true">
            {rows.map((r) => (
              <Bar key={r.armKey} name={FORMAT[r.armKey]} share={r.avgMs / slowest} label={r.answers ? `${(r.avgMs / 1000).toFixed(1)} seconds` : "Not tried yet"} />
            ))}
          </ul>
        </figure>
        <div className="sr-only">
          <table>
            <caption>Answers right and average time for each card format</caption>
            <thead>
              <tr>
                <th scope="col">Format</th>
                <th scope="col">Answers right</th>
                <th scope="col">Average time</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.armKey}>
                  <th scope="row">{FORMAT[r.armKey]}</th>
                  <td>{`${r.correct} of ${r.answers}`}</td>
                  <td>{`${(r.avgMs / 1000).toFixed(1)} seconds`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-sm muted">{based(stats.answers)}</p>
    </section>
  );
}

/** 4. What Aperta changed for you, newest first. */
function Changes({ stats }: { stats: ProfileStats }) {
  return (
    <section aria-labelledby="changes-title" className="space-y-5">
      <h2 id="changes-title" className="font-editorial text-2xl font-semibold">What Aperta changed for you</h2>
      {stats.changes.length === 0 ? (
        <p className="panel-raised p-6 muted">Nothing yet. Aperta adapts after a few sessions.</p>
      ) : (
        <ol className="panel-raised p-6 space-y-5">
          {stats.changes.map((c, i) => (
            <li key={c.text} className="relative flex gap-4">
              <span className="relative mt-1.5 flex flex-col items-center" aria-hidden="true">
                <span className="h-3 w-3 rounded-full bg-[var(--accent)]" />
                {i < stats.changes.length - 1 && <span className="absolute top-4 h-[calc(100%+0.5rem)] w-0.5 bg-[var(--border-subtle)]" />}
              </span>
              <div>
                <p className="font-bold">{c.text}</p>
                <p className="text-sm muted">{new Date(c.at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The three practised ideas that need the most work. */
function NeedsWork({ data }: { data: LearningInsights }) {
  const weakest = data.concepts
    .flatMap((set) => set.items.filter((c) => c.mastery !== null).map((c) => ({ ...c, lectureId: set.lectureId })))
    .sort((a, b) => a.mastery! - b.mastery!)
    .slice(0, 3);
  return (
    <section className="space-y-5" aria-labelledby="weak-title">
      <h2 id="weak-title" className="font-editorial text-2xl font-semibold">Ideas that need work</h2>
      {weakest.length === 0 ? (
        <p className="panel-raised p-6 muted">Nothing needs work right now.</p>
      ) : (
        <ul className="panel-raised px-6 py-2 divide-y divide-[var(--border-subtle)]">
          {weakest.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <Link to={`/set/${c.lectureId}?tab=map`} className="font-bold hover:text-[var(--accent)]">
                {c.name}
              </Link>
              <StateLabel p={c.mastery} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
