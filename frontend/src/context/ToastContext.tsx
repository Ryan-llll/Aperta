import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useState } from "react";

type Kind = "success" | "info" | "error";
interface Toast {
  id: number;
  kind: Kind;
  message: string;
}

const ToastContext = createContext<(message: string, kind?: Kind) => void>(() => {});
const ICONS = { success: CheckCircle2, info: Info, error: TriangleAlert };

/** Small messages in the corner ("Copied", "Study set deleted"). Read out by screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);
  const show = useCallback(
    (message: string, kind: Kind = "success") => {
      const id = Date.now() + Math.random();
      setToasts((all) => [...all.slice(-2), { id, kind, message }]);
      setTimeout(() => dismiss(id), kind === "error" ? 6000 : 3500);
    },
    [dismiss]
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="fixed top-4 right-4 z-[60] flex flex-col gap-2">
        {toasts.map((t) => {
          const Icon = ICONS[t.kind];
          return (
            <div key={t.id} role={t.kind === "error" ? "alert" : "status"} className="panel-raised fade-up flex items-center gap-3 px-4 py-3 text-sm min-w-[240px] max-w-sm">
              <Icon className={`w-4 h-4 shrink-0 ${t.kind === "error" ? "text-[var(--danger)]" : t.kind === "success" ? "text-[var(--success)]" : "text-[var(--accent)]"}`} aria-hidden="true" />
              <span className="flex-1">{t.message}</span>
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="muted hover:text-[var(--text-primary)]">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
