import { Link } from "react-router-dom";

/**
 * The Aperta mark: an open circle (an aperture with a gap, "opening up" a lecture) around a
 * small point of focus. Flat, one colour, no gradients.
 */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path d="M22.5 9.2A9 9 0 1 0 25 16" fill="none" stroke="var(--accent-fg)" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="3" fill="var(--accent-fg)" />
    </svg>
  );
}

/** Mark + "Aperta" wordmark in the heading serif, linking home. */
export function Brand({ to = "/library", size = 36 }: { to?: string; size?: number }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 rounded-xl" aria-label="Aperta, home">
      <LogoMark size={size} />
      <span className="font-editorial text-[1.4rem] font-semibold tracking-tight leading-none">Aperta</span>
    </Link>
  );
}
