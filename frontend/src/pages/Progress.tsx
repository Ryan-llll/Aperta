import { AlertTriangle, Award, CalendarClock, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Shell } from "../components/Shell";
import type { ArmKey } from "../schemas";

export function Progress() {
  const [data, setData] = useState<{
    dueToday: number;
    mastered: number;
    totalCards: number;
    weakTerms: Array<{ id: string; heading: string; lapses: number; lectureId: string }>;
    banditArms: Array<{ armKey: ArmKey; alpha: number; beta: number }>;
  } | null>(null);

  useEffect(() => {
    void api.getProgress().then(setData);
  }, []);

  return (
    <Shell>
      <div className="space-y-8">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">Learning Progress</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Spaced repetition (SM-2) and adaptive card format posteriors (Thompson sampling).
          </p>
        </div>

        {!data ? (
          <p className="text-sm text-[var(--text-secondary)]">Loading progress...</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <CalendarClock className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                  Due Today
                </div>
                <p className="mt-2 font-editorial text-3xl font-semibold">{data.dueToday}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Award className="w-4 h-4 text-[var(--success)]" aria-hidden="true" />
                  Mastered (21+ days)
                </div>
                <p className="mt-2 font-editorial text-3xl font-semibold">{data.mastered}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Sparkles className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                  Total Cards
                </div>
                <p className="mt-2 font-editorial text-3xl font-semibold">{data.totalCards}</p>
              </div>
            </div>

            {/* Adaptive Format Bandit */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div>
                <h2 className="font-editorial text-xl font-semibold">
                  Adaptive Card Format (Beta Posteriors)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Claro learns which flashcard layout helps you recall best without extra AI calls.
                </p>
              </div>
              <div className="space-y-3">
                {data.banditArms.map((arm) => {
                  const mean = arm.alpha / (arm.alpha + arm.beta);
                  return (
                    <div key={arm.armKey} className="space-y-1">
                      <div className="flex justify-between text-xs font-mono-code">
                        <span>{arm.armKey}</span>
                        <span>
                          success est. {(mean * 100).toFixed(0)}% (α={arm.alpha.toFixed(1)}, β=
                          {arm.beta.toFixed(1)})
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${Math.round(mean * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Weak Terms */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="font-editorial text-xl font-semibold">Needs Review</h2>
              </div>
              {data.weakTerms.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  No repeated lapses recorded yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {data.weakTerms.map((w) => (
                    <li
                      key={w.id}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg-canvas)] px-4 py-2.5 text-sm"
                    >
                      <Link
                        to={`/lectures/${w.lectureId}`}
                        className="font-medium hover:text-[var(--accent)]"
                      >
                        {w.heading}
                      </Link>
                      <span className="font-mono-code text-xs text-[var(--text-secondary)]">
                        {w.lapses} lapses
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </Shell>
  );
}
