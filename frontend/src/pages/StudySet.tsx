import { Headphones, Languages, Layers, Network, Trash2 } from "lucide-react";
import { type KeyboardEvent, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, ApiError, pollLecture } from "../api";
import { BridgeView } from "../components/BridgeView";
import { ConceptMap } from "../components/ConceptMap";
import { Flashcard } from "../components/Flashcard";
import { ProcessingView } from "../components/ProcessingView";
import { type Proof, ProofView } from "../components/ProofView";
import { ReadPageButton } from "../components/PageHeader";
import { ReaderView } from "../components/ReaderView";
import { Shell } from "../components/Shell";
import { ErrorState, PageSkeleton } from "../components/States";
import { type ComfortKey, useComfort } from "../context/ComfortContext";
import { useToast } from "../context/ToastContext";
import type { LectureDetail } from "../schemas";

const TABS = [
  { id: "bridge", label: "Language Bridge", icon: Languages },
  { id: "cards", label: "Flashcards", icon: Layers },
  { id: "read", label: "Read & Listen", icon: Headphones },
  { id: "map", label: "Mind map", icon: Network },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** The tab to open first: from the link, else from the student's comfort options. */
function startTab(asked: string | null, on: (k: ComfortKey) => boolean): Tab {
  const fromLink = TABS.find((t) => t.id === asked);
  if (fromLink) return fromLink.id;
  if (on("bridgeFirst")) return "bridge";
  if (on("ruler")) return "read";
  if (on("focusMode")) return "cards";
  return "bridge";
}

/** Loads the set (polling while it builds) and reloads it when asked, e.g. after reviews. */
function useLecture(id: string) {
  const [lecture, setLecture] = useState<LectureDetail | null>(null);
  const [error, setError] = useState<{ message: string; status: number } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(
    () => pollLecture(id, setLecture, (e) => setError({ message: e.message, status: e instanceof ApiError ? e.status : 0 })),
    [id, attempt]
  );
  const reload = useCallback(() => api.lecture(id).then(setLecture, () => {}), [id]);
  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  return { lecture, error, reload, retry };
}

/** One study set: a header with summary and "Start review", then four tabs. */
export function StudySet() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const { on } = useComfort();
  const [tab, setTab] = useState<Tab>(() => startTab(params.get("tab"), on));
  const { lecture, error, reload, retry } = useLecture(id);
  useEffect(() => {
    if (tab === "map" || tab === "bridge") void reload();
    if (tab === "read") void api.usage("read");
  }, [tab, reload]);

  if (error) {
    return (
      <Shell>
        {error.status === 404 ? (
          <ErrorState message="This study set does not exist, or it belongs to someone else." />
        ) : (
          <ErrorState message={error.message} onRetry={retry} />
        )}
      </Shell>
    );
  }
  if (!lecture) return <Shell><PageSkeleton /></Shell>;
  if (lecture.status !== "READY") return <Shell><NotReady lecture={lecture} /></Shell>;
  return (
    <Shell>
      <SetHeader lecture={lecture} />
      <TabBar tab={tab} onChange={setTab} />
      <TabPanel tab={tab} lecture={lecture} onChanged={reload} />
    </Shell>
  );
}

/** Title and a quiet delete button. */
function SetHeader({ lecture }: { lecture: LectureDetail }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const remove = async () => {
    if (!confirming) return setConfirming(true);
    await api.deleteLecture(lecture.id);
    toast("Study set deleted.");
    navigate("/library");
  };
  return (
    <header className="mb-8 flex items-start justify-between gap-4">
      <h1 className="font-editorial text-4xl font-semibold leading-tight">{lecture.title ?? lecture.filename}</h1>
      <div className="flex shrink-0 items-center gap-2">
      <ReadPageButton />
      <button
        type="button"
        onClick={() => void remove()}
        onBlur={() => setConfirming(false)}
        className="icon-btn shrink-0 hover:text-[var(--danger)]"
        aria-label={confirming ? "Click again to delete this set" : "Delete this set"}
        title={confirming ? "Click again to delete" : "Delete set"}
      >
        {confirming ? <span className="px-2 text-sm text-[var(--danger)]">Delete?</span> : <Trash2 className="w-4 h-4" aria-hidden="true" />}
      </button>
      </div>
    </header>
  );
}

/** The four tabs. Arrow keys move between them (WAI-ARIA tabs pattern). */
function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = TABS[(TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length];
    onChange(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };
  return (
    <div role="tablist" aria-label="Study modes" onKeyDown={onKey} className="flex flex-wrap gap-1 mb-6 border-b border-[var(--border-subtle)]">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          id={`tab-${id}`}
          type="button"
          role="tab"
          aria-selected={tab === id}
          aria-controls="tab-panel"
          tabIndex={tab === id ? 0 : -1}
          onClick={() => onChange(id)}
          className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium min-h-[44px] transition-colors ${
            tab === id ? "border-[var(--accent)] text-[var(--text-primary)]" : "border-transparent muted hover:text-[var(--text-primary)]"
          }`}
        >
          <Icon className="w-4 h-4" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

/** The open tab, plus the "See in the slide" panel they all share. */
function TabPanel({ tab, lecture, onChanged }: { tab: Tab; lecture: LectureDetail; onChanged: () => void }) {
  const [proof, setProof] = useState<Proof | null>(null);
  const closeProof = useCallback(() => setProof(null), []);
  return (
    <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} key={tab} className="fade-up">
      {tab === "bridge" && lecture.digest && <BridgeView digest={lecture.digest} onProof={setProof} />}
      {tab === "cards" && <Flashcard lecture={lecture} onProof={setProof} onChanged={onChanged} />}
      {tab === "read" && <ReaderView chunks={lecture.chunks} language={lecture.digest?.docLanguage ?? "en"} />}
      {tab === "map" && <ConceptMap lecture={lecture} onProof={setProof} />}
      <ProofView proof={proof} chunks={lecture.chunks} onClose={closeProof} />
    </div>
  );
}

/** Shown while the set is still building, or when building failed. */
function NotReady({ lecture }: { lecture: LectureDetail }) {
  if (lecture.status === "PROCESSING") {
    return (
      <div className="max-w-2xl space-y-4">
        <h1 className="font-editorial text-3xl font-semibold">Building “{lecture.filename}”</h1>
        <ProcessingView stage={lecture.stage} />
      </div>
    );
  }
  return (
    <div role="alert" className="panel p-6 space-y-3 max-w-2xl">
      <h1 className="font-editorial text-2xl font-semibold">We could not build this study set.</h1>
      <p className="muted">{lecture.error}</p>
      <Link to="/create" className="btn-primary">Try again</Link>
    </div>
  );
}
