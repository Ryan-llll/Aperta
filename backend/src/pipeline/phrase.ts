// Finds where generated text appears in the original slides.
// No imports, so the frontend demo mode can use it too.

interface Token {
  norm: string;
  start: number;
  end: number;
}

// Lowercases a word and strips accents so "Glycolyse" matches "glycolyse".
export function normalizeWord(word: string): string {
  return word.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Splits text into words, remembering where each word sits in the original text.
function tokenize(text: string): Token[] {
  return [...text.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({
    norm: normalizeWord(m[0]),
    start: m.index,
    end: m.index + m[0].length,
  }));
}

// Finds the longest run of words from `claim` that also appears in `source`.
// Returns that phrase exactly as written in the source, plus how many words it has.
export function findPhrase(claim: string, source: string): { phrase: string; words: number } | null {
  const a = tokenize(claim);
  const b = tokenize(source);
  let best = { len: 0, end: 0 };
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      let len = 0;
      while (i + len < a.length && j + len < b.length && a[i + len].norm === b[j + len].norm) len++;
      if (len > best.len) best = { len, end: j + len - 1 };
    }
  }
  if (best.len === 0) return null;
  const first = b[best.end - best.len + 1];
  return { phrase: source.slice(first.start, b[best.end].end), words: best.len };
}

// A name is grounded when every one of its words appears, in order, in the slide.
// Text in brackets is ignored, so "ATP (adenosine triphosphate)" only needs "ATP".
export function groundName(name: string, source: string): string | null {
  const core = name.replace(/\([^)]*\)/g, " ");
  const found = findPhrase(core, source);
  return found && found.words === tokenize(core).length ? found.phrase : null;
}

// A card is grounded when its answer shares a real phrase with the slide:
// several words in a row, or one long word (so "of the" is not enough).
export function groundCard(text: string, source: string): string | null {
  const found = findPhrase(text, source);
  if (!found) return null;
  const longEnough = found.phrase.length >= (found.words >= 2 ? 8 : 6);
  return longEnough ? found.phrase : null;
}
