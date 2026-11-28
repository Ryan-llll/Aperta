import {
  ArrowRight,
  BookOpen,
  Clock,
  FileText,
  Globe2,
  Headphones,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Shell } from "../components/Shell";
import { useApp } from "../context/AppContext";
import { BRIDGE_LANG_LABELS, type LectureSummary } from "../schemas";

export function Library() {
  const { user, theme } = useApp();
  const [lectures, setLectures] = useState<LectureSummary[]>([]);
  const [progress, setProgress] = useState<{
    dueToday: number;
    mastered: number;
    totalCards: number;
  }>({ dueToday: 0, mastered: 0, totalCards: 0 });
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [list, prog] = await Promise.all([api.listLectures(), api.getProgress()]);
      setLectures(list);
      setProgress(prog);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDelete = async (id: string) => {
    await api.deleteLecture(id);
    setConfirmDeleteId(null);
    void loadData();
  };

  const bridgeNames = (user?.bridgeLangs ?? ["fr", "ary"])
    .map((c) => BRIDGE_LANG_LABELS[c] ?? c)
    .join(" · ");

  return (
    <Shell>
      <div className="space-y-7">
        {/* Top Greeting & Primary Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl font-semibold">
              {user?.email ? `Welcome back, ${user.email.split("@")[0]}` : "Your Study Studio"}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Pick up where you left off, or turn a new document into a study set.
            </p>
          </div>

          <Link
            to="/create"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[44px] shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New Study Set</span>
          </Link>
        </div>

        {/* Balanced 3-Stat Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-[var(--text-secondary)]">Due for review</span>
              <p className="font-editorial text-2xl font-semibold mt-0.5">
                {progress.dueToday} cards
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Layers className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-[var(--text-secondary)]">Study sets ready</span>
              <p className="font-editorial text-2xl font-semibold mt-0.5">
                {lectures.length} {lectures.length === 1 ? "document" : "documents"}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <BookOpen className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between">
            <div className="min-w-0">
              <span className="text-xs text-[var(--text-secondary)]">Active bridge</span>
              <p className="font-editorial text-lg font-semibold mt-1 truncate">
                {bridgeNames}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Globe2 className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* 12-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Study Sets */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-xl font-semibold">Study Sets</h2>
              <span className="text-xs text-[var(--text-secondary)]">
                Source-checked &middot; Plain language
              </span>
            </div>

            {loading ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
                Loading your study sets...
              </div>
            ) : lectures.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
                <p className="font-editorial text-lg font-medium">No study sets yet</p>
                <p className="text-sm text-[var(--text-secondary)]">
                  Upload a PDF, DOCX, or PPTX on the Create page to generate your first guide.
                </p>
                <Link
                  to="/create"
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-fg)]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Create Study Set
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {lectures.map((lec) => (
                  <article
                    key={lec.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                          <FileText className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/lectures/${lec.id}`}
                            className="font-editorial text-lg font-semibold hover:text-[var(--accent)] block truncate"
                          >
                            {lec.title || lec.filename}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                            <span className="truncate max-w-[200px]">{lec.filename}</span>
                            {lec.groundingPct !== null && (
                              <span className="font-mono-code rounded-full bg-[var(--bg-subtle)] px-2 py-0.5">
                                {lec.groundingPct}% source-checked
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {new Date(lec.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      {confirmDeleteId === lec.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDelete(lec.id)}
                          className="rounded-xl bg-[var(--danger)] px-3 py-1.5 text-xs font-medium text-white min-h-[36px]"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Delete ${lec.title || lec.filename}`}
                          onClick={() => setConfirmDeleteId(lec.id)}
                          className="rounded-xl p-2 text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--bg-subtle)] min-h-[36px] min-w-[36px] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <Link
                        to={`/lectures/${lec.id}?tab=bridge`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--accent-soft)] min-h-[36px]"
                      >
                        <Globe2 className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                        Language Bridge
                      </Link>
                      <Link
                        to={`/lectures/${lec.id}?tab=flashcards`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--accent-soft)] min-h-[36px]"
                      >
                        <Layers className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                        Flashcards
                      </Link>
                      <Link
                        to={`/lectures/${lec.id}?tab=read`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--accent-soft)] min-h-[36px]"
                      >
                        <Headphones className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                        Read &amp; Listen
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Right: Calm Side Widgets */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h2 className="font-editorial text-lg font-semibold">Up Next for Review</h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {progress.dueToday > 0
                  ? `You have ${progress.dueToday} flashcards ready. Short 5-card sessions keep recall sharp without overload.`
                  : "You are caught up on your scheduled reviews for today."}
              </p>
              {lectures[0] && (
                <Link
                  to={`/lectures/${lectures[0].id}?tab=flashcards`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--accent)] hover:opacity-90 min-h-[40px]"
                >
                  <span>Start 5-card session</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h2 className="font-editorial text-lg font-semibold">Reading Comfort</h2>
              <div className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                <div className="flex justify-between">
                  <span>Active theme</span>
                  <span className="font-medium text-[var(--text-primary)] capitalize">
                    {theme}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Typography</span>
                  <span className="font-medium text-[var(--text-primary)]">Lexend / Sans</span>
                </div>
                <div className="flex justify-between">
                  <span>Mastered cards</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {progress.mastered} / {progress.totalCards}
                  </span>
                </div>
              </div>
              <Link
                to="/settings"
                className="inline-block text-xs font-medium text-[var(--accent)] hover:underline pt-1"
              >
                Customize preferences &rarr;
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </Shell>
  );
}
