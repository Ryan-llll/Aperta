import { useEffect, useState } from "react";
import { api } from "../api";
import { SUPPORT_LABELS } from "../pages/Onboarding";
import type { ArmKey, Learned } from "../schemas";

const FORMAT_WORDS: Record<ArmKey, string> = {
  full: "cards that show the whole explanation first",
  recall_first: "cards that ask you first, then explain",
  minimal: "short cards with one key point",
};

// One sentence about the card format that works best, in plain words.
export function formatSentence(learned: Learned | null): string {
  if (!learned?.bestFormat) return "Aperta is still learning which cards suit you. Keep answering.";
  return `You remember best with ${FORMAT_WORDS[learned.bestFormat]}.`;
}

// Loads what Aperta learned about the student.
export function useLearned(): Learned | null {
  const [learned, setLearned] = useState<Learned | null>(null);
  useEffect(() => {
    api.learned().then(setLearned, () => {});
  }, []);
  return learned;
}

// "What Aperta learned about you": the best card format and the onboarding answer.
export function LearnedPanel() {
  const learned = useLearned();
  const prefs = learned?.supportPrefs ?? [];
  return (
    <section className="panel p-6 space-y-3">
      <h2 className="font-editorial text-xl font-semibold">What Aperta learned about you</h2>
      <p>{formatSentence(learned)}</p>
      <p className="muted">
        {prefs.length > 0
          ? `You told us these help: ${prefs.map((p) => SUPPORT_LABELS[p].toLowerCase()).join(", ")}.`
          : "You skipped the first question. That is fine."}
      </p>
    </section>
  );
}
