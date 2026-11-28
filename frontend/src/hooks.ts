import { useCallback, useEffect, useState } from "react";

/**
 * Loads data once (and again on `reload`). Shared requests are deduplicated by the API cache,
 * so the sidebar and a page asking for the same thing cost one network call.
 */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  useEffect(() => {
    let alive = true;
    setError(null);
    run().then(
      (d) => alive && setData(d),
      (e: Error) => alive && setError(e.message)
    );
    return () => {
      alive = false;
    };
  }, [run, version]);
  return { data, error, reload: () => setVersion((v) => v + 1) };
}

/** Re-runs `onChange` whenever flashcards report an answer (keeps counts in step while studying). */
export function useOnReviewed(onChange: () => void) {
  useEffect(() => {
    window.addEventListener("aperta:reviewed", onChange);
    return () => window.removeEventListener("aperta:reviewed", onChange);
  }, [onChange]);
}

/** "today", "tomorrow", "in 3 days", "in 2 weeks". */
export function relativeDay(iso: string): string {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(new Date(iso)) - start(new Date())) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 14) return `in ${days} days`;
  return `in ${Math.round(days / 7)} weeks`;
}

/** 4.2 s, 12 s. */
export const seconds = (ms: number) => (ms < 10_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 1000)} s`);

