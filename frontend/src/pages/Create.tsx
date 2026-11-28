import { ArrowLeft, Check } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { ProcessingView } from "../components/ProcessingView";
import { Shell } from "../components/Shell";
import { UploadZone } from "../components/UploadZone";
import { useApp } from "../context/AppContext";
import {
  BRIDGE_LANG_LABELS,
  VERIFIED_BRIDGE_LANGS,
  type BridgeLangCode,
} from "../schemas";

export function Create() {
  const navigate = useNavigate();
  const { user, setUser } = useApp();
  const [langs, setLangs] = useState<BridgeLangCode[]>(
    user?.bridgeLangs?.length ? user.bridgeLangs : ["fr", "ary"]
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [job, setJob] = useState<{
    id: string;
    status: string;
    error?: string | null;
  } | null>(null);

  const toggleLang = (code: BridgeLangCode) => {
    setLangs((prev) => {
      if (prev.includes(code)) return prev.filter((l) => l !== code);
      if (prev.length >= 2) return [prev[1], code];
      return [...prev, code];
    });
  };

  const handleGenerate = async () => {
    if (!selectedFile) return;
    try {
      // Save chosen bridge languages before uploading
      if (user) {
        const updated = await api.updateProfile({ bridgeLangs: langs });
        setUser(updated);
      }

      const res = await api.uploadLecture(selectedFile);
      if (res.status === "DONE") {
        navigate(`/lectures/${res.id}`);
        return;
      }

      setJob({ id: res.id, status: res.status });
      const unsub = api.subscribeLectureEvents(res.id, (ev) => {
        setJob({ id: res.id, status: ev.status, error: ev.error });
        if (ev.status === "DONE") {
          unsub();
          navigate(`/lectures/${res.id}`);
        }
      });
    } catch (err) {
      setJob({
        id: "err",
        status: "FAILED",
        error: err instanceof Error ? err.message : "Upload failed",
      });
    }
  };

  return (
    <Shell>
      <div className="max-w-3xl space-y-6">
        <div className="space-y-1">
          <Link
            to="/library"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Home
          </Link>
          <h1 className="font-editorial text-3xl font-semibold">Create a Study Set</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Upload your slides or chapter, confirm your bridge languages, and Claro will build
            your plain-language guide, flashcards, and audio reader.
          </p>
        </div>

        {job ? (
          <ProcessingView
            status={job.status}
            error={job.error}
            onRetry={() => {
              setJob(null);
              setSelectedFile(null);
            }}
          />
        ) : (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <h2 className="font-editorial text-lg font-semibold">1. Choose Document</h2>
              <UploadZone onFileSelected={setSelectedFile} />
              {selectedFile && (
                <div className="flex items-center justify-between rounded-xl bg-[var(--accent-soft)] px-4 py-3 text-sm">
                  <div className="flex items-center gap-2 font-medium">
                    <Check className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>{selectedFile.name}</span>
                  </div>
                  <span className="font-mono-code text-xs text-[var(--text-secondary)]">
                    {(selectedFile.size / 1024).toFixed(0)} KB
                  </span>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div>
                <h2 className="font-editorial text-lg font-semibold">
                  2. Bridge Languages (up to 2)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Terms will be explained in plain language and translated into these languages.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(BRIDGE_LANG_LABELS) as BridgeLangCode[]).map((code) => {
                  const active = langs.includes(code);
                  const verified = VERIFIED_BRIDGE_LANGS.has(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleLang(code)}
                      className={`rounded-xl border px-3.5 py-2 text-sm min-h-[42px] flex items-center gap-2 ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                      }`}
                    >
                      <span>{BRIDGE_LANG_LABELS[code]}</span>
                      {!verified && <span className="text-[10px] opacity-70">(AI)</span>}
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="flex items-center justify-end gap-3">
              <Link
                to="/library"
                className="rounded-xl border border-[var(--border-subtle)] px-5 py-3 text-sm font-medium hover:bg-[var(--bg-subtle)] min-h-[44px] inline-flex items-center"
              >
                Cancel
              </Link>
              <button
                type="button"
                disabled={!selectedFile}
                onClick={() => void handleGenerate()}
                className="rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 min-h-[44px]"
              >
                Build Study Set
              </button>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
