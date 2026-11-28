/**
 * The JSON Schema we send to Gemini as `responseJsonSchema`, so the model is constrained to
 * produce the right shape. It mirrors DigestSchema in schemas.ts (which is still checked with Zod
 * afterwards: the model's output is never trusted blindly).
 * Only keywords the Gemini API supports are used: type, properties, required, items, minItems,
 * maxItems, description.
 */
const str = (description?: string) => ({ type: "string", ...(description ? { description } : {}) });
const idx = { type: "integer", description: "The idx of the slide this comes from." };
const translation = { type: "object", properties: { term: str(), text: str() }, required: ["term", "text"] };

function object(properties: Record<string, unknown>, required: string[]) {
  return { type: "object", properties, required };
}

export const digestJsonSchema = object(
  {
    title: str("Short title of the lecture."),
    docLanguage: str("ISO 639-1 code of the lecture's language, e.g. en or fr."),
    overview: str("Two to four plain sentences in Simple English."),
    overviewFr: str("The same overview in plain French."),
    overviewAry: str("The same overview in Moroccan Darija, Latin letters (Arabizi)."),
    keyTakeaways: { type: "array", items: str(), minItems: 1, maxItems: 6 },
    terms: {
      type: "array",
      items: object(
        {
          term: str("Copied exactly from the slide."),
          simple: str("Simple English explanation."),
          example: str(),
          fr: translation,
          ary: translation,
          sourceIdx: idx,
        },
        ["term", "simple", "fr", "ary", "sourceIdx"]
      ),
    },
    concepts: {
      type: "array",
      minItems: 1,
      maxItems: 14,
      items: object({ name: str("Copied exactly from the slide."), definition: str(), sourceIdx: idx }, ["name", "definition", "sourceIdx"]),
    },
    links: {
      type: "array",
      items: object({ from: str("Concept that needs the other."), to: str("Concept to learn first.") }, ["from", "to"]),
    },
    cards: {
      type: "array",
      minItems: 1,
      items: object(
        {
          concept: str("Name of the concept this card tests."),
          heading: str(),
          bullets: { type: "array", items: str(), minItems: 1, maxItems: 3 },
          question: str(),
          answer: str("Use words from the slide."),
          sourceIdx: idx,
        },
        ["concept", "heading", "bullets", "question", "answer", "sourceIdx"]
      ),
    },
  },
  ["title", "docLanguage", "overview", "overviewFr", "overviewAry", "keyTakeaways", "terms", "concepts", "links", "cards"]
);
