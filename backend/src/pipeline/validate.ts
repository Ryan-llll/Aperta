import type { z } from "zod";

// Anything that can turn a prompt into JSON text. The real one is Gemini; tests use fakes.
export interface LlmClient {
  generateJson(prompt: string): Promise<string>;
}

// Parses the model's text as JSON and checks it against the schema. Throws on any problem.
export function parseAndCheck<S extends z.ZodTypeAny>(text: string, schema: S): z.infer<S> {
  return schema.parse(JSON.parse(text));
}

// Asks the model, validates the answer, and asks once more with the error if it was invalid.
export async function askForValidJson<S extends z.ZodTypeAny>(
  client: LlmClient,
  prompt: string,
  schema: S
): Promise<z.infer<S>> {
  const first = await client.generateJson(prompt);
  try {
    return parseAndCheck(first, schema);
  } catch (err) {
    const reason = err instanceof Error ? err.message : "invalid JSON";
    const repair = `${prompt}\n\nYour previous answer was invalid (${reason}). Return ONLY valid JSON in the requested shape.`;
    return parseAndCheck(await client.generateJson(repair), schema);
  }
}
