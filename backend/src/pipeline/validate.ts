import type { z } from "zod";

export interface LlmRequest {
  system: string;
  prompt: string;
  jsonSchema: unknown;
}

/** Anything that turns a request into JSON text. The real one is Gemini; tests use fakes. */
export interface LlmClient {
  generateJson(request: LlmRequest): Promise<string>;
}

/** Parses the model's text as JSON and checks it against the schema. Throws on any problem. */
export function parseAndCheck<S extends z.ZodTypeAny>(text: string, schema: S): z.infer<S> {
  return schema.parse(JSON.parse(text));
}

/** Short, readable list of what was wrong, to send back to the model. */
function describe(err: unknown): string {
  if (err && typeof err === "object" && "issues" in err && Array.isArray(err.issues)) {
    return err.issues.slice(0, 8).map((i: { path: unknown[]; message: string }) => `${i.path.join(".")}: ${i.message}`).join("; ");
  }
  return err instanceof Error ? err.message : "invalid JSON";
}

/**
 * Asks the model, validates the answer with Zod, and if it is invalid asks exactly once more,
 * telling the model what was wrong. A second failure is a real failure (no fake results).
 */
export async function askForValidJson<S extends z.ZodTypeAny>(client: LlmClient, request: LlmRequest, schema: S): Promise<z.infer<S>> {
  const first = await client.generateJson(request);
  try {
    return parseAndCheck(first, schema);
  } catch (err) {
    const repair = `${request.prompt}\n\nYour previous answer was invalid (${describe(err)}). Return ONLY valid JSON in the requested shape.`;
    return parseAndCheck(await client.generateJson({ ...request, prompt: repair }), schema);
  }
}
