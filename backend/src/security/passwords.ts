import argon2 from "argon2";

/**
 * Passwords are stored as Argon2id hashes (the variant OWASP recommends: resistant to both
 * GPU cracking and side-channel attacks). Each hash has its own random salt, and the
 * parameters are stored inside the hash string, so they can be raised later without
 * breaking old accounts.
 *
 * 64 MiB memory, 3 passes, 4 lanes: the argon2 library's defaults, which are above the
 * OWASP minimum for Argon2id (19 MiB, 2 passes, 1 lane).
 */
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 64 * 1024,
  timeCost: 3,
  parallelism: 4,
} as const;

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

/** Constant-time comparison is done inside argon2.verify. */
export async function checkPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

/**
 * A fixed hash we verify against when the email does not exist, so a login attempt
 * takes about the same time whether or not the account exists (no user enumeration by timing).
 */
let dummyHash: Promise<string> | null = null;
export function dummyPasswordCheck(password: string): Promise<boolean> {
  dummyHash ??= argon2.hash("not-a-real-password", ARGON2_OPTIONS);
  return dummyHash.then((hash) => checkPassword(hash, password)).then(() => false);
}
