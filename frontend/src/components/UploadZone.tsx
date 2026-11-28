import { UploadCloud } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";

const MAX_MB = 10;

// Why a file cannot be used, or null if it is fine.
function fileProblem(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!["pdf", "docx", "pptx"].includes(ext)) return "Please choose a PDF, DOCX or PPTX file.";
  if (file.size > MAX_MB * 1024 * 1024) return `Please choose a file under ${MAX_MB} MB.`;
  return null;
}

// Drag-and-drop handling: tracks dragging and checks the dropped or picked file.
function useFileDrop(onFile: (file: File) => void) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Checks the file, then passes it up.
  const accept = (picked: File | undefined) => {
    if (!picked) return;
    setError(fileProblem(picked));
    if (!fileProblem(picked)) onFile(picked);
  };
  // A file is being dragged over the area.
  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    setDragging(true);
  };
  // A file was dropped on the area.
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    accept(e.dataTransfer.files[0]);
  };
  return { dragging, error, accept, handlers: { onDragOver, onDrop, onDragLeave: () => setDragging(false) } };
}

// Drop area and file picker for PDF, DOCX and PPTX files up to 10 MB.
export function UploadZone({ file, onFile }: { file: File | null; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const drop = useFileDrop(onFile);
  const look = drop.dragging ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]";
  return (
    <div className="space-y-2">
      <button type="button" onClick={() => input.current?.click()} {...drop.handlers} className={`w-full rounded-2xl border-2 border-dashed p-10 text-center ${look}`}>
        <UploadCloud className="mx-auto mb-3 w-8 h-8 text-[var(--accent)]" aria-hidden="true" />
        <span className="block font-editorial text-lg">{file ? file.name : "Drop your lecture here, or choose a file"}</span>
        <span className="block mt-1 text-sm muted">PDF, DOCX or PPTX, up to {MAX_MB} MB</span>
      </button>
      <input ref={input} type="file" accept=".pdf,.docx,.pptx" className="hidden" onChange={(e) => drop.accept(e.target.files?.[0])} />
      {drop.error && <p role="alert" className="text-sm font-medium text-[var(--danger)]">{drop.error}</p>}
    </div>
  );
}
