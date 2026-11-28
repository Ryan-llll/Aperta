import type { z } from "zod";
import { HttpError } from "./httpErrors.js";

/**
 * Input validation: every request body, query and URL parameter is parsed with a Zod schema
 * before use. Unknown fields are stripped, wrong types are rejected with a 400 that lists
 * the bad fields. Handlers only ever see typed, checked data.
 */
export function parseInput<S extends z.ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, "Some fields are not valid.", result.error.flatten().fieldErrors);
  }
  return result.data;
}
