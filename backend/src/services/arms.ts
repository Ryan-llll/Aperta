import { prisma } from "../data/db.js";
import { type ArmParams, initialArmsForPrefs } from "../learning/bandit.js";
import type { ArmKey, SupportPref } from "../schemas.js";

/**
 * The student's three card-format arms (Beta posteriors). Any arm without a row yet starts from
 * the prior nudged by the onboarding answers, and is saved so all three always exist.
 */
export async function getArms(userId: string, prefs: string[]): Promise<ArmParams[]> {
  const existing = await prisma.banditArm.findMany({ where: { userId } });
  const defaults = initialArmsForPrefs(prefs as SupportPref[]);
  const missing = defaults.filter((d) => !existing.some((e) => e.armKey === d.armKey));
  if (missing.length > 0) await prisma.banditArm.createMany({ data: missing.map((a) => ({ userId, ...a })), skipDuplicates: true });
  return defaults.map((d) => {
    const row = existing.find((e) => e.armKey === d.armKey);
    return row ? { armKey: row.armKey as ArmKey, alpha: row.alpha, beta: row.beta } : d;
  });
}
