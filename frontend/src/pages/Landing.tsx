import { ArrowRight, BookOpen, Globe2, Headphones } from "lucide-react";
import { Link } from "react-router-dom";
import { ThemeSwitch } from "../components/ThemeSwitch";

export function Landing() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="mx-auto w-full max-w-6xl px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-editorial font-bold text-lg">
            C
          </span>
          <span className="font-editorial text-xl font-semibold tracking-tight">Claro</span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSwitch />
          <Link
            to="/auth?mode=login"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-subtle)] min-h-[40px] inline-flex items-center"
          >
            Log in
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10 sm:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-semibold text-[var(--accent)]">
              Free &middot; Built for inclusive learning
            </span>

            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold leading-[1.12] tracking-tight">
              Study any dense document in a space built for{" "}
              <span className="text-[var(--accent)]">how you read</span>.
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-[56ch] leading-relaxed">
              Claro turns lecture slides, textbook chapters, and PDFs into plain-language
              guides in English, French, and Moroccan Darija, paired with adaptive flashcards
              and distraction-free audio reading.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-3.5 text-base font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[48px]"
              >
                <span>Get started</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3.5 text-base font-medium hover:bg-[var(--bg-subtle)] min-h-[48px]"
              >
                Create an account
              </Link>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              You can also continue as a guest on the next step — no email required.
            </p>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {[
              {
                icon: Globe2,
                title: "Language Bridge",
                desc: "Plain overview + verified English, French, and Darija (Arabizi) glossary linked directly to each slide.",
              },
              {
                icon: BookOpen,
                title: "Adaptive Flashcards",
                desc: "One calm card at a time. Spaced repetition and format adaptation learn what helps you recall best.",
              },
              {
                icon: Headphones,
                title: "Read & Listen",
                desc: "Lexend typography, custom spacing, keyboard reading ruler, and sentence-highlighted audio.",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex gap-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-editorial text-lg font-semibold">{title}</h2>
                  <p className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
