import { type KeyboardEvent, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, pollLecture } from "../api";
import { BridgeView } from "../components/BridgeView";
import { ConceptMap } from "../components/ConceptMap";
import { Flashcard } from "../components/Flashcard";
import { ProcessingView } from "../components/ProcessingView";
import { type Proof, ProofView } from "../components/ProofView";
import { ReaderView } from "../components/ReaderView";
import { Shell } from "../components/Shell";
import { useApp } from "../context/AppContext";
import type { LectureDetail, SupportPref } from "../schemas";

const TABS = [
  { id: "bridge", label: "Language Bridge" },
  { id: "cards", label: "Flashcards" },
  { id: "read", label: "Read & Listen" },
  { id: "map", label: "Concept map" },
] as const;
type Tab = (typeof TABS)[number]["id"];

// The tab to open first, based on what the student said helps them.
function startTab(asked: string | null, prefs: SupportPref[]): Tab {
  const fromLink = TABS.find((t) => t.id === asked);
  if (fromLink) return fromLink.id;
  if (prefs.includes("reading")) return "read";
  if (prefs.includes("focus")) return "cards";
  return "bridge";
}

// Loads the set (and keeps asking while it builds). Reloads when the map opens, so mastery is fresh.
function useLecture(id: string, tab: Tab) {
  const [lecture, setLecture] = useState<LectureDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => pollLecture(id, setLecture, (e) => setError(e.message)), [id]);
  useEffect(() => {
    if (tab === "map") api.lecture(id).then(setLecture, () => {});
  }, [id, tab]);
  return { lecture, error };
}

// One study set with its four tabs.
export function StudySet() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const { user } = useApp();
  const [tab, setTab] = useState<Tab>(() => startTab(params.get("tab"), user?.supportPrefs ?? []));
  const { lecture, error } = useLecture(id, tab);
  if (error) return <Shell><p role="alert" className="muted">{error}</p></Shell>;
  if (!lecture) return <Shell><p className="muted">Loading...</p></Shell>;
  if (lecture.status !== "READY") return <Shell><NotReady lecture={lecture} /></Shell>;
  return (
    <Shell>
      <SetHeader lecture={lecture} />
      <TabBar tab={tab} onChange={setTab} />
      <TabPanel tab={tab} lecture={lecture} />
    </Shell>
  );
}

// The four tab buttons. Left and right arrow keys move between them.
function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  // Moves to the previous or next tab and focuses it.
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = TABS[(TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length];
    onChange(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };
  return (
    <div role="tablist" aria-label="Study modes" onKeyDown={onKey} className="flex flex-wrap gap-2 mb-6">
      {TABS.map((t) => (
        <button key={t.id} id={`tab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id} aria-controls="tab-panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => onChange(t.id)}
          className={`rounded-xl px-4 py-2.5 text-sm font-medium min-h-[44px] ${tab === t.id ? "bg-[var(--accent)] text-[var(--accent-fg)]" : "muted hover:bg-[var(--bg-subtle)]"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// The content of the open tab, plus the "See in the slide" panel they all share.
function TabPanel({ tab, lecture }: { tab: Tab; lecture: LectureDetail }) {
  const [proof, setProof] = useState<Proof | null>(null);
  const closeProof = useCallback(() => setProof(null), []);
  return (
    <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
      {tab === "bridge" && lecture.digest && <BridgeView digest={lecture.digest} onProof={setProof} />}
      {tab === "cards" && <Flashcard lecture={lecture} onProof={setProof} />}
      {tab === "read" && <ReaderView chunks={lecture.chunks} language={lecture.digest?.docLanguage ?? "en"} />}
      {tab === "map" && <ConceptMap lecture={lecture} onProof={setProof} />}
      <ProofView proof={proof} chunks={lecture.chunks} onClose={closeProof} />
    </div>
  );
}

// Title, demo label and a quiet delete button.
function SetHeader({ lecture }: { lecture: LectureDetail }) {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  // Deletes the set after a second click.
  const remove = async () => {
    if (!confirming) return setConfirming(true);
    await api.deleteLecture(lecture.id);
    navigate("/library");
  };

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3 mb-6">
      <h1 className="font-editorial text-3xl font-semibold">
        {lecture.title ?? lecture.filename}
        {lecture.isDemo && <span className="ml-3 align-middle rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 font-sans text-xs font-normal">demo</span>}
      </h1>
      <button type="button" onClick={() => void remove()} className="text-sm muted hover:text-[var(--danger)]">
        {confirming ? "Click again to delete" : "Delete set"}
      </button>
    </div>
  );
}

// Shown while the set is still building, or when building failed.
function NotReady({ lecture }: { lecture: LectureDetail }) {
  if (lecture.status === "PROCESSING") return <ProcessingView stage={lecture.stage} />;
  return (
    <div role="alert" className="panel p-6 space-y-3 max-w-2xl">
      <h1 className="font-editorial text-2xl font-semibold">We could not build this study set.</h1>
      <p className="muted">{lecture.error}</p>
      <Link to="/create" className="btn-primary">Try again</Link>
    </div>
  );
}
