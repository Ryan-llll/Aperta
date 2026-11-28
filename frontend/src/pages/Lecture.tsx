import { ArrowLeft, BookOpen, Globe2, Headphones, Layers } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { BridgeMode } from "../components/BridgeMode";
import { FlashcardsMode } from "../components/FlashcardsMode";
import { ReadListenMode } from "../components/ReadListenMode";
import { Shell } from "../components/Shell";
import { SourceDrawer } from "../components/SourceDrawer";
import type { Chunk, LectureDetail } from "../schemas";

type StudyTab = "bridge" | "flashcards" | "read";

export function Lecture() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");
  const validTab: StudyTab =
    initialTab === "flashcards" || initialTab === "read" ? initialTab : "bridge";

  const [lecture, setLecture] = useState<LectureDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StudyTab>(validTab);
  const [drawerState, setDrawerState] = useState<{
    chunk: Chunk;
    term?: string;
  } | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getLecture(id)
      .then(setLecture)
      .finally(() => setLoading(false));
  }, [id]);

  const openSource = (idx: number, term?: string) => {
    if (!lecture) return;
    const chunk = lecture.chunks.find((c) => c.idx === idx) ?? lecture.chunks[0];
    if (chunk) setDrawerState({ chunk, term });
  };

  return (
    <Shell>
      {loading || !lecture ? (
        <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
          Loading study workspace...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-2">
            <Link
              to="/library"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Library
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold">
                {lecture.title || lecture.filename}
              </h1>
              <div className="flex items-center gap-2 text-xs font-mono-code">
                {lecture.groundingPct !== null && (
                  <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[var(--accent)] font-medium">
                    {lecture.groundingPct}% source-grounded
                  </span>
                )}
                <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-[var(--text-secondary)]">
                  AI generated
                </span>
              </div>
            </div>
          </div>

          {/* Study Mode Tabs */}
          <div
            role="tablist"
            aria-label="Study modes"
            className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3"
          >
            {[
              { id: "bridge" as const, label: "Language Bridge", icon: Globe2 },
              { id: "flashcards" as const, label: "Flashcards", icon: Layers },
              { id: "read" as const, label: "Read & Listen", icon: Headphones },
            ].map(({ id: tabId, label, icon: Icon }) => {
              const active = tab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(tabId)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium min-h-[44px] transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {tab === "bridge" && lecture.digest && (
            <BridgeMode
              digest={lecture.digest}
              chunks={lecture.chunks}
              onOpenSource={openSource}
            />
          )}

          {tab === "flashcards" && (
            <FlashcardsMode
              lectureId={lecture.id}
              chunks={lecture.chunks}
              onOpenSource={(idx) => openSource(idx)}
            />
          )}

          {tab === "read" && (
            <ReadListenMode
              chunks={lecture.chunks}
              docLanguage={lecture.digest?.docLanguage}
            />
          )}

          {!lecture.digest && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)] flex items-center gap-2">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              Digest is not available yet for this lecture (status: {lecture.status}).
            </div>
          )}

          <SourceDrawer
            chunk={drawerState?.chunk ?? null}
            highlightTerm={drawerState?.term}
            onClose={() => setDrawerState(null)}
          />
        </div>
      )}
    </Shell>
  );
}
