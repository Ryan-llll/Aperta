import { useState } from "react";
import type { Progress } from "../schemas";

const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" });
const weekday = (iso: string, today: boolean) => (today ? "Today" : short(iso));

/**
 * Cards reviewed on each of the last seven days, today on the right. One series, so no legend:
 * the title names it. Hover (or focus) shows the exact count; a hidden table serves screen readers.
 */
export function WeekBars({ days }: { days: Array<{ date: string; reviewed: number }> }) {
  const max = Math.max(1, ...days.map((d) => d.reviewed));
  const [hover, setHover] = useState<number | null>(null);
  return (
    <figure className="space-y-2 min-w-0">
      <div className="relative flex h-32 items-end gap-1.5 border-b border-[var(--border-subtle)]" aria-hidden="true">
        {days.map((d, i) => (
          <div key={d.date} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {hover === i && (
              <div className={`absolute -top-1 z-10 -translate-y-full whitespace-nowrap rounded-lg bg-[var(--text-primary)] px-2 py-1 text-xs text-[var(--bg-canvas)] ${i > 3 ? "right-0" : "left-0"}`}>
                {weekday(d.date, i === days.length - 1)}: {d.reviewed} card{d.reviewed === 1 ? "" : "s"}
              </div>
            )}
            <div
              className="w-full max-w-[28px] rounded-t-[4px] bg-[var(--accent)] transition-[height] duration-500"
              style={{ height: `${(d.reviewed / max) * 100}%`, minHeight: d.reviewed > 0 ? 4 : 0, opacity: hover === null || hover === i ? 1 : 0.55 }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 text-xs muted" aria-hidden="true">
        {days.map((d, i) => (
          <span key={d.date} className={`min-w-0 flex-1 text-center ${i === days.length - 1 ? "font-bold text-[var(--text-primary)] underline underline-offset-4" : ""}`}>
            {short(d.date)}
          </span>
        ))}
      </div>
      <div className="sr-only">
        <table>
          <caption>Cards reviewed on each of the last seven days</caption>
          <tbody>
            {days.map((d, i) => (
              <tr key={d.date}>
                <th scope="row">{weekday(d.date, i === days.length - 1)}</th>
                <td>{d.reviewed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/** One plain sentence about the week. */
export function weekSentence(w: Progress["week"]): string {
  if (w.reviewed === 0) return "No cards reviewed this week yet. A few minutes today is a good start.";
  const ideas = w.mastered === 0 ? "" : ` and learned ${w.mastered} new idea${w.mastered === 1 ? "" : "s"}`;
  return `You reviewed ${w.reviewed} card${w.reviewed === 1 ? "" : "s"} on ${w.activeDays} day${w.activeDays === 1 ? "" : "s"}${ideas}.`;
}

/** "Your week": one sentence, the bars, and the ideas newly learned. */
export function YourWeek({ week }: { week: Progress["week"] | null }) {
  return (
    <section aria-labelledby="week-title" className="space-y-5 min-w-0">
      <h2 id="week-title" className="font-editorial text-2xl font-semibold">Your week</h2>
      <div className="panel-raised p-6 space-y-5">
        {week ? (
          <>
            <p className="font-bold leading-snug">{weekSentence(week)}</p>
            <WeekBars days={week.days} />
            <p className="flex items-baseline justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <span className="muted">Ideas learned this week</span>
              <span className="font-editorial text-2xl font-semibold">{week.mastered}</span>
            </p>
          </>
        ) : (
          <div className="skeleton h-56" />
        )}
      </div>
    </section>
  );
}
