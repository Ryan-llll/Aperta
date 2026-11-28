import { Check, FileText, Presentation } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { PreviewBadge } from "../components/Nav";
import { PageHeader } from "../components/PageHeader";
import { Shell } from "../components/Shell";
import { useToast } from "../context/ToastContext";
import { COURSES, type CourseFile } from "../courses";

const STEPS = ["Reading the file", "Finding the key ideas", "Making flashcards"];

/** Canvas preview: sample courses and files. "Build study set" opens the matching demo set. */
export function Canvas() {
  const toast = useToast();
  const navigate = useNavigate();
  const [building, setBuilding] = useState<CourseFile | null>(null);

  const build = async (file: CourseFile) => {
    const lectures = await api.lectures().catch(() => []);
    const match = lectures.find((l) => l.filename === file.demoFile && l.status === "READY");
    if (!match) {
      toast("Log in with the demo account to open this preview.");
      return;
    }
    setBuilding(file);
    window.setTimeout(() => navigate(`/set/${match.id}`), 2400);
  };

  return (
    <Shell>
      <PageHeader
        title={
          <>
            Canvas <PreviewBadge />
          </>
        }
      >
        <button type="button" className="btn-secondary" onClick={() => toast("Canvas connection coming soon.")}>
          Connect Canvas
        </button>
      </PageHeader>
      {building ? (
        <Building file={building} />
      ) : (
        <div className="space-y-8">
          {COURSES.map((c) => (
            <section key={c.id} className="panel-raised p-6 space-y-4" aria-labelledby={`course-${c.id}`}>
              <h2 id={`course-${c.id}`} className="font-editorial text-2xl font-semibold">
                <span className="muted font-sans text-base font-normal mr-2">{c.code}</span>
                {c.name}
              </h2>
              <ul className="divide-y divide-[var(--border-subtle)]">
                {c.files.map((f) => {
                  const Icon = f.kind === "PDF" ? FileText : Presentation;
                  return (
                    <li key={f.name} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-5 h-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block font-bold break-all">{f.name}</span>
                          <span className="block text-sm muted">
                            {f.kind} · Week {f.week}
                          </span>
                        </span>
                      </span>
                      <button type="button" className="btn-secondary" onClick={() => void build(f)}>
                        Build study set
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Shell>
  );
}

/** A short calm animation while the "study set is built". */
function Building({ file }: { file: CourseFile }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length)), 750);
    return () => window.clearInterval(t);
  }, []);
  return (
    <section className="panel-raised mx-auto max-w-lg p-8 space-y-6" aria-live="polite">
      <div>
        <p className="label-caps">Building study set</p>
        <p className="mt-1 font-bold break-all">{file.name}</p>
      </div>
      <ol className="space-y-3">
        {STEPS.map((s, i) => (
          <li key={s} className={`flex items-center gap-3 ${i <= step ? "" : "muted"}`}>
            <span className={`grid h-7 w-7 place-items-center rounded-full border-2 ${i < step ? "border-[var(--mastery-high)] bg-[var(--mastery-high)] text-white" : i === step ? "border-[var(--accent)] breathe" : "border-[var(--border-subtle)]"}`}>
              {i < step && <Check className="w-4 h-4" aria-hidden="true" />}
            </span>
            {s}
          </li>
        ))}
      </ol>
    </section>
  );
}
