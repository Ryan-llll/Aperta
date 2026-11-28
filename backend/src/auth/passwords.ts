import argon2 from "argon2";

// Turns a plain password into a slow, salted Argon2 hash for storage.
export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

// Checks a plain password against a stored Argon2 hash.
export function checkPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}
