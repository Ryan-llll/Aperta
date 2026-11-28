import { Maximize, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { ALL_COMFORT, COMFORT_LABELS, type ComfortKey, useComfort } from "../context/ComfortContext";

/** One big, simple on/off switch. */
function Switch({ k }: { k: ComfortKey }) {
  const { on, set } = useComfort();
  const value = on(k);
  return (
    <button type="button" role="switch" aria-checked={value} onClick={() => set(k, !value)} className="flex w-full items-center justify-between gap-4 rounded-2xl px-4 py-3.5 text-left text-lg hover:bg-[var(--bg-subtle)] min-h-[60px]">
      <span>{COMFORT_LABELS[k]}</span>
      <span className={`relative inline-flex h-8 w-14 shrink-0 rounded-full transition-colors ${value ? "bg-[var(--accent)]" : "bg-[var(--border-subtle)]"}`} aria-hidden="true">
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-[var(--bg-surface)] shadow transition-transform ${value ? "translate-x-7" : "translate-x-1"}`} />
      </span>
    </button>
  );
}

/**
 * Comfort: the switches for the student's own profile first, then everything else folded away
 * under "More comfort options". Changes apply at once and are saved.
 */
export function ComfortPanel({ onClose }: { onClose: () => void }) {
  const { mine } = useComfort();
  const navigate = useNavigate();
  const panel = useRef<HTMLDivElement>(null);
  const others = ALL_COMFORT.filter((k) => !mine.includes(k));

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const focus = async () => {
    const p = await api.progress().catch(() => null);
    onClose();
    navigate(p?.upNext ? `/set/${p.upNext.lectureId}?tab=cards&focus=1` : "/library");
  };

  return (
    <div className="fixed inset-0 z-50 flex bg-black/40" onClick={onClose}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="comfort-title" onClick={(e) => e.stopPropagation()} className="fade-up h-full w-full max-w-md overflow-y-auto bg-[var(--bg-surface)] p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 id="comfort-title" className="font-editorial text-3xl font-semibold">Comfort</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-btn">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <button type="button" onClick={() => void focus()} className="btn-primary w-full min-h-[52px] text-base">
          <Maximize className="w-4 h-4" aria-hidden="true" /> Focus mode
        </button>
        {mine.length > 0 && (
          <div className="space-y-1">
            {mine.map((k) => (
              <Switch key={k} k={k} />
            ))}
          </div>
        )}
        <details className="rounded-2xl border border-[var(--border-subtle)]" open={mine.length === 0 ? undefined : undefined}>
          <summary className="cursor-pointer list-none px-4 py-4 font-bold text-lg">More comfort options</summary>
          <div className="space-y-1 px-1 pb-2">
            {others.map((k) => (
              <Switch key={k} k={k} />
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
