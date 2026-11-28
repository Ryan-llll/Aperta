import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, pollLecture } from "../api";
import { ProcessingView } from "../components/ProcessingView";
import { Shell } from "../components/Shell";
import { UploadZone } from "../components/UploadZone";
import type { LectureStage } from "../schemas";

type Job = { id: string; stage: LectureStage } | { error: string } | null;

// Uploads the file, then asks for the lecture every second and follows its stage.
function useBuildJob() {
  const navigate = useNavigate();
  const [job, setJob] = useState<Job>(null);
  const jobId = job && "id" in job ? job.id : "";
  useEffect(() => {
    if (!jobId) return;
    return pollLecture(jobId, (lecture) => {
      if (lecture.status === "READY") navigate(`/set/${lecture.id}`);
      else if (lecture.status === "FAILED") setJob({ error: lecture.error ?? "Something went wrong." });
      else setJob({ id: lecture.id, stage: lecture.stage });
    }, (err) => setJob({ error: err.message }));
  }, [jobId, navigate]);
  // Sends the file. The backend answers at once and keeps working in the background.
  const build = async (file: File) => {
    setJob({ id: "", stage: "READING" });
    try {
      setJob({ id: (await api.upload(file)).id, stage: "READING" });
    } catch (err) {
      setJob({ error: (err as Error).message });
    }
  };
  return { job, build };
}

// Pick a file, build the study set, and watch the steps until it is ready.
export function Create() {
  const [file, setFile] = useState<File | null>(null);
  const { job, build } = useBuildJob();
  const failed = job && "error" in job ? job.error : null;
  return (
    <Shell>
      <div className="max-w-2xl space-y-6">
        <h1 className="font-editorial text-3xl font-semibold">New study set</h1>
        {job && "stage" in job ? (
          <ProcessingView stage={job.stage} />
        ) : (
          <>
            <UploadZone file={file} onFile={setFile} />
            {failed && <BuildError message={failed} />}
            <button type="button" disabled={!file} onClick={() => file && void build(file)} className="btn-primary">
              {failed ? "Try again" : "Build study set"}
            </button>
            <p className="text-sm muted">The text of your file is sent to Google Gemini to build the set. The file itself is never kept.</p>
          </>
        )}
      </div>
    </Shell>
  );
}

// The honest error message when building failed.
function BuildError({ message }: { message: string }) {
  return (
    <div role="alert" className="panel border-[var(--danger)] p-5 space-y-1">
      <p className="font-semibold">We could not build this study set.</p>
      <p className="muted">{message}</p>
    </div>
  );
}
