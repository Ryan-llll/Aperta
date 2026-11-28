import { RefreshCw } from "lucide-react";
import { Component, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** A grey placeholder block shown while something loads. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

/** A page-level loading placeholder: title + a few blocks. */
export function PageSkeleton({ blocks = 3 }: { blocks?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-5 w-full max-w-xl" />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: blocks }, (_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    </div>
  );
}

/** Friendly message for "nothing here yet", with an optional action. */
export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="panel p-10 text-center space-y-3 fade-up">
      <div className="icon-tile mx-auto">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <h2 className="font-editorial text-xl font-semibold">{title}</h2>
      <p className="muted max-w-md mx-auto">{text}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

/** Friendly error with a retry button. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="panel p-8 space-y-3 fade-up border-[var(--danger)]">
      <h2 className="font-editorial text-xl font-semibold">Something did not load</h2>
      <p className="muted">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary">
          <RefreshCw className="w-4 h-4" aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}

/** Catches a crash in any screen and shows a calm message instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error(error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="max-w-md">
          <ErrorState message="This screen ran into a problem. Your work is saved." onRetry={() => window.location.reload()} />
        </div>
      </main>
    );
  }
}
