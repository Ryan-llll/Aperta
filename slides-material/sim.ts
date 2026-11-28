import type { ArmKey } from "../backend/src/schemas.js";
import { chooseArm, updateArm, type ArmParams, type Rng } from "../backend/src/learning/bandit.js";

/**
 * Mulberry32 deterministic PRNG for reproducible simulation experiments.
 */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LearnerProfile {
  name: string;
  probs: Record<ArmKey, number>;
}

export const SYNTHETIC_LEARNERS: LearnerProfile[] = [
  { name: "focus_seeker", probs: { full: 0.45, recall_first: 0.62, minimal: 0.80 } },
  { name: "context_builder", probs: { full: 0.78, recall_first: 0.55, minimal: 0.42 } },
  { name: "active_tester", probs: { full: 0.52, recall_first: 0.82, minimal: 0.60 } },
];

export interface SimulationSummary {
  trials: number;
  runs: number;
  finalRegret: {
    fixedFull: number;
    random: number;
    thompson: number;
  };
  csv: string;
}

export function runBanditSimulation(
  trials = 500,
  runs = 200,
  seed = 20261127
): SimulationSummary {
  const rng = createSeededRng(seed);
  const armsList: ArmKey[] = ["full", "recall_first", "minimal"];

  const regretFixed = new Float64Array(trials);
  const regretRandom = new Float64Array(trials);
  const regretThompson = new Float64Array(trials);

  const totalRuns = runs * SYNTHETIC_LEARNERS.length;

  for (const learner of SYNTHETIC_LEARNERS) {
    const bestProb = Math.max(...Object.values(learner.probs));

    for (let r = 0; r < runs; r++) {
      let thompsonArms: ArmParams[] = armsList.map((armKey) => ({
        armKey,
        alpha: 2,
        beta: 2,
      }));

      let cumFixed = 0;
      let cumRandom = 0;
      let cumThompson = 0;

      for (let t = 0; t < trials; t++) {
        // 1. Fixed ("full")
        const fixedArm: ArmKey = "full";
        cumFixed += bestProb - learner.probs[fixedArm];
        regretFixed[t] += cumFixed;

        // 2. Uniform random
        const randArm = armsList[Math.floor(rng() * armsList.length)];
        cumRandom += bestProb - learner.probs[randArm];
        regretRandom[t] += cumRandom;

        // 3. Thompson Sampling
        const chosen = chooseArm(thompsonArms, rng);
        const reward: 0 | 1 = rng() < learner.probs[chosen] ? 1 : 0;
        thompsonArms = thompsonArms.map((a) =>
          a.armKey === chosen ? updateArm(a, reward) : a
        );
        cumThompson += bestProb - learner.probs[chosen];
        regretThompson[t] += cumThompson;
      }
    }
  }

  const lines = ["trial,fixed_full_regret,random_regret,thompson_regret"];
  for (let t = 0; t < trials; t++) {
    const f = (regretFixed[t] / totalRuns).toFixed(3);
    const ra = (regretRandom[t] / totalRuns).toFixed(3);
    const th = (regretThompson[t] / totalRuns).toFixed(3);
    lines.push(`${t + 1},${f},${ra},${th}`);
  }

  return {
    trials,
    runs: totalRuns,
    finalRegret: {
      fixedFull: Number((regretFixed[trials - 1] / totalRuns).toFixed(3)),
      random: Number((regretRandom[trials - 1] / totalRuns).toFixed(3)),
      thompson: Number((regretThompson[trials - 1] / totalRuns).toFixed(3)),
    },
    csv: lines.join("\n"),
  };
}

// Run as CLI if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const result = runBanditSimulation();
  console.log(result.csv);
}
