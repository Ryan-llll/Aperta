import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { LearnedPanel } from "../components/LearnedPanel";
import { Shell } from "../components/Shell";
import { useApp } from "../context/AppContext";

const WE_KEEP = [
  "Your email and a scrambled (hashed) password, if you made an account.",
  "What you told us helps you. Never a diagnosis.",
  "The text taken from your slides, and the study sets built from it.",
  "Your flashcard answers, so cards come back at the right time.",
];

const WE_NEVER_KEEP = [
  "Your original file. We read it once and throw it away.",
  "Your password itself, or your login token.",
  "Anything about your health or a condition.",
];

// My data: what we keep, what we never keep, what Aperta learned, export and delete.
export function MyData() {
  return (
    <Shell>
      <div className="max-w-3xl space-y-6">
        <h1 className="font-editorial text-3xl font-semibold">My data</h1>
        <section className="panel p-6 grid gap-6 sm:grid-cols-2">
          <List title="What we keep" items={WE_KEEP} />
          <List title="What we never keep" items={WE_NEVER_KEEP} />
          <p className="text-sm muted sm:col-span-2">
            To build a study set, the text of your slides is sent to Google Gemini.
          </p>
        </section>
        <LearnedPanel />
        <DataActions />
      </div>
    </Shell>
  );
}

// A titled bullet list.
function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="space-y-2">
      <h2 className="font-editorial text-xl font-semibold">{title}</h2>
      <ul className="list-disc pl-5 space-y-1.5 muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
}

// Saves all stored data as a JSON file.
async function downloadData() {
  const url = URL.createObjectURL(await api.exportData());
  const link = document.createElement("a");
  link.href = url;
  link.download = "aperta-my-data.json";
  link.click();
  URL.revokeObjectURL(url);
}

// Download everything, or delete everything.
function DataActions() {
  const navigate = useNavigate();
  const { setUser } = useApp();
  const [confirming, setConfirming] = useState(false);
  // Deletes the account and everything in it, after a second click.
  const deleteAll = async () => {
    if (!confirming) return setConfirming(true);
    await api.deleteAccount();
    setUser(null);
    navigate("/");
  };
  return (
    <section className="flex flex-wrap gap-3">
      <button type="button" onClick={() => void downloadData()} className="btn-secondary">Download my data</button>
      <button type="button" onClick={() => void deleteAll()} className="btn-secondary text-[var(--danger)]">
        {confirming ? "Click again to delete everything" : "Delete everything"}
      </button>
    </section>
  );
}
