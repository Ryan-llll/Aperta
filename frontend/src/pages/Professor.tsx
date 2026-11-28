import { Lock } from "lucide-react";
import { useMemo, useState } from "react";
import { IdeasBar } from "../components/IdeaState";
import { PreviewBadge } from "../components/Nav";
import { PageHeader } from "../components/PageHeader";
import { Shell } from "../components/Shell";
import { useToast } from "../context/ToastContext";
import { CLASS_SIZE, classView, COURSES } from "../courses";

/** Professor view preview: how a class is doing, from sample data. No student names, ever. */
export function Professor() {
  const toast = useToast();
  const [courseId, setCourseId] = useState(COURSES[0].id);
  const course = COURSES.find((c) => c.id === courseId)!;
  const view = useMemo(() => classView(course), [course]);

  return (
    <Shell>
      <PageHeader
        className="mb-8"
        title={
          <>
            Professor view <PreviewBadge />
          </>
        }
      >
        <div className="segmented" role="group" aria-label="Course">
          {COURSES.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === courseId} onClick={() => setCourseId(c.id)}>
              {c.code}
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="space-y-6 max-w-3xl">
        <section className="fade-up" key={`head-${course.id}`}>
          <h2 className="font-editorial text-3xl font-semibold">{course.name}</h2>
          <p className="muted mt-1">{CLASS_SIZE} students</p>
        </section>

        <section className="panel-raised p-6 space-y-5" aria-labelledby="hard-title">
          <h2 id="hard-title" className="font-editorial text-xl font-semibold">Ideas the class finds hard</h2>
          <ul className="space-y-5">
            {view.hard.map((h) => (
              <li key={h.name} className="space-y-2">
                <p className="font-bold">{h.name}</p>
                <IdeasBar learned={h.know} total={CLASS_SIZE} practiced unit="students know it" />
              </li>
            ))}
          </ul>
        </section>

        {view.blocker && (
          <section className="rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-6" aria-labelledby="start-title">
            <h2 id="start-title" className="label-caps">Start here</h2>
            <p className="mt-2 text-xl">
              <strong>{view.blocker.from}</strong> blocks <strong>{view.blocker.to}</strong> for {view.blocker.students} of {CLASS_SIZE} students.
            </p>
          </section>
        )}

        <section className="panel-raised p-6 space-y-2" aria-labelledby="support-title">
          <h2 id="support-title" className="font-editorial text-xl font-semibold">Students who may need support</h2>
          <p className="text-xl">
            {view.needSupport} of {CLASS_SIZE} students
          </p>
          <p className="muted flex items-center gap-2">
            <Lock className="w-4 h-4" aria-hidden="true" /> Names are never shown.
          </p>
        </section>

        <button type="button" className="btn-primary" onClick={() => toast("Sharing a revision set is coming soon.")}>
          Share a revision set
        </button>
      </div>
    </Shell>
  );
}
