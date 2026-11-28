import { ChevronUp, GraduationCap, LogOut, Presentation, Settings, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import { useToast } from "../context/ToastContext";

/** The name to show: the chosen name, else the part of the email before @, else "Guest". */
export function displayName(user: { name: string | null; email: string | null; isGuest: boolean } | null): string {
  if (!user) return "";
  if (user.name) return user.name;
  if (user.email) return user.email.split("@")[0];
  return "Guest";
}

/**
 * The user block pinned to the bottom of the sidebar: initial, name, and a menu
 * (Settings, Create account for guests, Sign out). Keyboard: Enter opens, arrows move, Escape closes.
 */
export function UserMenu({ placement = "up" }: { placement?: "up" | "down" }) {
  const { user, setUser } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const name = displayName(user);

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onClick = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      const items = [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
      const i = items.indexOf(document.activeElement as HTMLElement);
      if (e.key === "Escape") {
        setOpen(false);
        root.current?.querySelector<HTMLElement>("[aria-haspopup]")?.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const signOut = async () => {
    await api.logout();
    setUser(null);
    toast("Signed out. See you soon.");
    navigate("/");
  };

  const item = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-[var(--bg-subtle)] focus-visible:bg-[var(--bg-subtle)]";
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        aria-label={placement === "down" ? `Account: ${name}` : undefined}
        className={`flex items-center gap-3 rounded-xl p-2 text-left hover:bg-[var(--bg-subtle)] ${placement === "down" ? "" : "w-full"}`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-semibold text-[var(--accent)]" aria-hidden="true">
          {name.charAt(0).toUpperCase() || "?"}
        </span>
        <span className={placement === "down" ? "sr-only" : "min-w-0 flex-1"}>
          <span className="block truncate text-sm font-semibold">{name}</span>
          <span className="block truncate text-xs muted">{user?.isGuest ? "Not saved to an account" : user?.email}</span>
        </span>
        {placement === "up" && <ChevronUp className={`h-4 w-4 muted transition-transform ${open ? "" : "rotate-180"}`} aria-hidden="true" />}
      </button>
      {open && (
        <div role="menu" aria-label="Account" className={`panel-raised fade-up absolute z-40 w-60 p-1.5 ${placement === "up" ? "bottom-full mb-2 left-0" : "top-full mt-2 right-0"}`}>
          {placement === "down" && (
            <>
              <Link role="menuitem" to="/canvas" className={item} onClick={() => setOpen(false)}>
                <GraduationCap className="h-4 w-4" aria-hidden="true" /> Canvas (Preview)
              </Link>
              <Link role="menuitem" to="/professor" className={item} onClick={() => setOpen(false)}>
                <Presentation className="h-4 w-4" aria-hidden="true" /> Professor view (Preview)
              </Link>
            </>
          )}
          <Link role="menuitem" to="/settings" className={item} onClick={() => setOpen(false)}>
            <Settings className="h-4 w-4" aria-hidden="true" /> Settings
          </Link>
          {user?.isGuest && (
            <Link role="menuitem" to="/auth?mode=register" className={item} onClick={() => setOpen(false)}>
              <UserPlus className="h-4 w-4" aria-hidden="true" /> Create account
            </Link>
          )}
          {!user?.isGuest && (
            <button role="menuitem" type="button" className={item} onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
}
