import type { ArmKey, SupportPref } from "../schemas.js";

export interface ArmParams {
  armKey: ArmKey;
  alpha: number;
  beta: number;
}

export type Rng = () => number;

/**
 * Generates a standard normal N(0, 1) sample using Box-Muller transform.
 */
function normalSample(rng: Rng): number {
  let u1 = rng();
  while (u1 <= 1e-12) u1 = rng();
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Samples from Gamma(shape, 1) using Marsaglia & Tsang's method (2000).
 * For shape < 1, boosts via Gamma(shape + 1) * U^(1/shape).
 */
export function gammaSample(shape: number, rng: Rng = Math.random): number {
  if (shape <= 0) throw new Error(`Gamma shape must be positive, got ${shape}`);
  if (shape < 1) {
    const u = Math.max(1e-12, rng());
    return gammaSample(shape + 1, rng) * Math.pow(u, 1 / shape);
  }
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  while (true) {
    const x = normalSample(rng);
    const v = Math.pow(1 + c * x, 3);
    if (v <= 0) continue;

    const u = rng();
    if (u < 1 - 0.0331 * Math.pow(x, 4)) {
      return d * v;
    }
    if (Math.log(Math.max(1e-12, u)) < 0.5 * x * x + d * (1 - v + Math.log(v))) {
      return d * v;
    }
  }
}

/**
 * Samples from Beta(alpha, beta) using X / (X + Y) where X ~ Gamma(alpha, 1), Y ~ Gamma(beta, 1).
 */
export function betaSample(alpha: number, beta: number, rng: Rng = Math.random): number {
  const x = gammaSample(alpha, rng);
  const y = gammaSample(beta, rng);
  if (x + y === 0) return 0.5;
  return x / (x + y);
}

/**
 * Initial Beta(alpha, beta) priors for the 3 card format arms.
 * Neutral prior is (2, 2). Small nudges from onboarding preferences are
 * explicit design assumptions (not empirical findings).
 */
export function initialArmsForPrefs(prefs: SupportPref[]): ArmParams[] {
  const arms: Record<ArmKey, { alpha: number; beta: number }> = {
    full: { alpha: 2, beta: 2 },
    recall_first: { alpha: 2, beta: 2 },
    minimal: { alpha: 2, beta: 2 },
  };

  if (prefs.includes("focus")) {
    arms.minimal.alpha += 0.5;
  }
  if (prefs.includes("language")) {
    arms.full.alpha += 0.5;
  }

  return (Object.keys(arms) as ArmKey[]).map((armKey) => ({
    armKey,
    alpha: arms[armKey].alpha,
    beta: arms[armKey].beta,
  }));
}

/**
 * Thompson Sampling: samples one draw from each arm's Beta posterior and picks the argmax.
 */
export function chooseArm(arms: ArmParams[], rng: Rng = Math.random): ArmKey {
  if (arms.length === 0) return "full";

  let bestArm = arms[0].armKey;
  let bestSample = -1;

  for (const arm of arms) {
    const draw = betaSample(arm.alpha, arm.beta, rng);
    if (draw > bestSample) {
      bestSample = draw;
      bestArm = arm.armKey;
    }
  }
  return bestArm;
}

/**
 * Bayesian Beta-Bernoulli update: reward is 1 (Good/Easy) or 0 (Again/Hard).
 */
export function updateArm(arm: ArmParams, reward: 0 | 1): ArmParams {
  return {
    armKey: arm.armKey,
    alpha: arm.alpha + reward,
    beta: arm.beta + (1 - reward),
  };
}

/**
 * The format that has worked best so far: the arm with the highest average success.
 */
export function bestArm(arms: ArmParams[]): ArmKey | null {
  let best: ArmParams | null = null;
  for (const arm of arms) {
    const mean = arm.alpha / (arm.alpha + arm.beta);
    if (!best || mean > best.alpha / (best.alpha + best.beta)) best = arm;
  }
  return best?.armKey ?? null;
}
