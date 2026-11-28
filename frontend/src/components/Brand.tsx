import { Link } from "react-router-dom";

// The Aperta name and mark, linking home.
export function Brand({ to = "/library" }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-editorial font-bold">
        A
      </span>
      <span className="font-editorial text-lg font-semibold tracking-tight">Aperta</span>
    </Link>
  );
}
