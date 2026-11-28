# Aperta Evaluation Report

Run `cd backend && npm run eval` with open-licensed documents in `slides-material/eval/samples/` and `GEMINI_API_KEY` set to populate live measurements.

## Simulation Results (Adaptive Format Bandit)
Run `cd backend && npm run sim` to generate cumulative regret CSV across 3 synthetic learner profiles (500 trials x 200 runs, seeded PRNG).

## Accessibility & Quality Targets
- Target: WCAG 2.2 AA across Cream, Dark, and High Contrast themes.
- Keyboard navigation: Full tab order, `Space` to reveal flashcard, `1-4` to rate, `ArrowUp`/`ArrowDown` for reading ruler, `Escape` to close the slide panel.
- Screen reader: `aria-live="polite"` on processing progress, semantic landmarks, skip-to-content link.
