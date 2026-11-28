import { Download, Trash2, UserPlus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { PageHeader } from "../components/PageHeader";
import { Shell } from "../components/Shell";
import { SupportPicker } from "../components/SupportPicker";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { type TextScale, useApp } from "../context/AppContext";
import { useToast } from "../context/ToastContext";
import type { SupportPref } from "../schemas";

const SCALES: Array<{ value: TextScale; label: string }> = [
  { value: 0.9, label: "Small" },
  { value: 1, label: "Default" },
  { value: 1.125, label: "Large" },
  { value: 1.25, label: "Extra large" },
];

/** Settings: account, what helps me, appearance, text size, and your data. */
export function Settings() {
  return (
    <Shell>
      <PageHeader title="Settings" className="mb-8" />
      <div className="max-w-3xl space-y-6">
        <AboutMe />
        <Account />
        <Appearance />
        <YourData />
      </div>
    </Shell>
  );
}

function Section({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="panel-raised p-6 space-y-4" aria-label={title}>
      <div className="space-y-1">
        <h2 className="font-editorial text-xl font-semibold">{title}</h2>
        {text && <p className="text-sm muted">{text}</p>}
      </div>
      {children}
    </section>
  );
}

function Account() {
  const { user, setUser } = useApp();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? "");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setUser(await api.updateProfile({ name: name.trim() || null }));
      toast("Name saved.");
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };
  return (
    <Section title="Account">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <label className="flex-1 min-w-[220px] space-y-1.5 text-sm font-medium">
          <span>Your name</span>
          <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={user?.isGuest ? "Guest" : "How should Aperta call you?"} />
        </label>
        <button type="submit" className="btn-secondary">
          Save name
        </button>
      </form>
      {user?.isGuest ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--accent-soft)] p-4">
          <p>Save your work to an account.</p>
          <Link to="/auth?mode=register" className="btn-primary">
            <UserPlus className="h-4 w-4" aria-hidden="true" /> Create account
          </Link>
        </div>
      ) : (
        <p className="text-sm muted">Signed in as {user?.email}.</p>
      )}
    </Section>
  );
}

function AboutMe() {
  const { user, setUser, setTheme, setTextScale } = useApp();
  const toast = useToast();
  const [picked, setPicked] = useState<SupportPref[]>(user?.supportPrefs ?? []);
  const [none, setNone] = useState(user?.onboarded === true && (user?.supportPrefs.length ?? 0) === 0);
  const change = async (next: SupportPref[], n: boolean) => {
    const before = picked;
    setPicked(next);
    setNone(n);
    try {
      setUser(await api.updateProfile({ supportPrefs: next }));
      if (next.includes("vision") && !before.includes("vision")) {
        setTheme("contrast");
        setTextScale(1.25);
      }
      toast("Saved.");
    } catch (err) {
      setPicked(before);
      toast((err as Error).message, "error");
    }
  };
  return (
    <Section title="About me">
      <SupportPicker picked={picked} none={none} onChange={(p, n) => void change(p, n)} />
    </Section>
  );
}

function Appearance() {
  const { textScale, setTextScale } = useApp();
  return (
    <Section title="Appearance and text size">
      <div className="space-y-2">
        <p className="text-sm font-medium">Colours</p>
        <ThemeSwitch />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium" id="scale-label">
          Text size
        </p>
        <div className="segmented" role="group" aria-labelledby="scale-label">
          {SCALES.map((s) => (
            <button key={s.value} type="button" aria-pressed={textScale === s.value} onClick={() => setTextScale(s.value)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </Section>
  );
}

function YourData() {
  const { setUser } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const download = async () => {
    try {
      const url = URL.createObjectURL(await api.exportData());
      const link = document.createElement("a");
      link.href = url;
      link.download = "aperta-my-data.json";
      link.click();
      URL.revokeObjectURL(url);
      toast("Your data was downloaded.");
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };
  const deleteAll = async () => {
    if (!confirming) return setConfirming(true);
    await api.deleteAccount();
    setUser(null);
    toast("Your account and all your data were deleted.");
    navigate("/");
  };
  return (
    <Section title="Your data">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => void download()} className="btn-secondary">
          <Download className="h-4 w-4" aria-hidden="true" /> Export my data
        </button>
        <button type="button" onClick={() => void deleteAll()} onBlur={() => setConfirming(false)} className="btn-secondary text-[var(--danger)]">
          <Trash2 className="h-4 w-4" aria-hidden="true" /> {confirming ? "Click again to delete everything" : "Delete everything"}
        </button>
      </div>
    </Section>
  );
}
