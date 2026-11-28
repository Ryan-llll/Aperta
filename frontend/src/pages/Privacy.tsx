import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Shell } from "../components/Shell";
import { useApp } from "../context/AppContext";

export function Privacy() {
  const navigate = useNavigate();
  const { setUser } = useApp();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleExport = async () => {
    const blob = await api.exportMyData();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "claro-data-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    await api.deleteMyAccount();
    setUser(null);
    navigate("/");
  };

  return (
    <Shell>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">Privacy & Data Control</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Claro is built on data minimization and transparent AI disclosure.
          </p>
        </div>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3 text-sm leading-relaxed">
          <h2 className="font-editorial text-xl font-semibold">What we store</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
            <li>Your support preferences and chosen bridge languages (never medical diagnoses).</li>
            <li>Extracted text chunks, generated study digests, flashcards, and review history.</li>
            <li>A SHA-256 hash of uploaded files for deduplication caching.</li>
          </ul>

          <h2 className="font-editorial text-xl font-semibold pt-3">What we do NOT store</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
            <li>We never store your original PDF, DOCX, or PPTX file on disk or object storage.</li>
            <li>We never store plaintext session tokens or passwords (argon2 + SHA-256).</li>
          </ul>

          <h2 className="font-editorial text-xl font-semibold pt-3">Third-party AI & Data Law</h2>
          <p className="text-[var(--text-secondary)]">
            Extracted document text is sent to Google Gemini to generate your study materials.
            We align with Moroccan Law 09-08 (CNDP) and GDPR principles for data access,
            portability, and erasure.
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--bg-subtle)] min-h-[44px]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export my data (JSON)
          </button>

          {confirmDelete ? (
            <button
              type="button"
              onClick={() => void handleDeleteAccount()}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--danger)] px-4 py-2.5 text-sm font-medium text-white min-h-[44px]"
            >
              Confirm permanent deletion
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--danger)] px-4 py-2.5 text-sm font-medium text-[var(--danger)] min-h-[44px]"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Delete my account & data
            </button>
          )}
        </section>
      </div>
    </Shell>
  );
}
