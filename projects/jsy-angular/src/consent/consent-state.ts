/** What someone answered, as it lies in the store. */
export interface JsyConsentAnswer {
  readonly allowed: readonly string[];
  readonly refused: readonly string[];
  readonly version: number;
  /** The moment of the answer in ISO form. */
  readonly date: string;
}

export interface ConsentTerms {
  readonly purposes: readonly string[];
  readonly version: number;
  /** Days until the question comes again. */
  readonly days?: number;
}

const names = (value: unknown): readonly string[] =>
  Array.isArray(value) ? value.filter((name) => typeof name === "string") : [];

/** The stored answer, as long as it fits the question. Anything unreadable counts as no answer. */
export function readAnswer(
  text: string | null,
  { version, days }: ConsentTerms,
  now: number,
): JsyConsentAnswer | null {
  if (!text) return null;
  try {
    const stored = JSON.parse(text) as Partial<JsyConsentAnswer> | null;
    const given = Date.parse(String(stored?.date));
    if (stored?.version !== version || !Number.isFinite(given)) return null;
    if (days !== undefined && now - given > days * 86_400_000) return null;
    const allowed = names(stored.allowed);
    return {
      allowed,
      refused: names(stored.refused).filter((name) => !allowed.includes(name)),
      version,
      date: new Date(given).toISOString(),
    };
  } catch {
    return null;
  }
}

/** Purposes that nobody has answered yet, for example one that was added later. */
export function openPurposes(purposes: readonly string[], answer: JsyConsentAnswer | null) {
  return purposes.filter(
    (name) => !answer?.allowed.includes(name) && !answer?.refused.includes(name),
  );
}

/** Allow the chosen purposes and refuse the others. */
export function answerWith(
  { purposes, version }: ConsentTerms,
  chosen: Iterable<string>,
  now: number,
): JsyConsentAnswer {
  const wanted = new Set(chosen);
  return {
    allowed: purposes.filter((name) => wanted.has(name)),
    refused: purposes.filter((name) => !wanted.has(name)),
    version,
    date: new Date(now).toISOString(),
  };
}

/** Nothing new, also when the store was read again. */
export function sameAnswer(a: JsyConsentAnswer | null, b: JsyConsentAnswer | null) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Allow one purpose in its place on the page. The others keep what they have and the date of their
 * answer, because nobody was asked about them again.
 */
export function answerAlso(
  { purposes, version }: ConsentTerms,
  answer: JsyConsentAnswer | null,
  purpose: string,
  now: number,
): JsyConsentAnswer {
  return {
    allowed: purposes.filter((name) => name === purpose || answer?.allowed.includes(name)),
    refused: purposes.filter((name) => name !== purpose && answer?.refused.includes(name)),
    version,
    date: answer?.date ?? new Date(now).toISOString(),
  };
}
