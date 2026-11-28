import type { SupportPref } from "./schemas";

/**
 * "Which of these describe you?" Only these short keys are ever saved on the student's own
 * profile. They change how Aperta looks and works, nothing else.
 */
export const PROFILE_OPTIONS: Array<{ id: SupportPref; title: string; hint: string }> = [
  { id: "focus", title: "ADHD", hint: "Hard to stay focused" },
  { id: "reading", title: "Dyslexia", hint: "Reading is hard" },
  { id: "vision", title: "Low vision", hint: "Hard to see the screen" },
  { id: "language", title: "Learning in English is hard", hint: "" },
];
