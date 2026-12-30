// Without the signs that people confuse: i, l, o, I, O, 0 and 1.
const SIGNS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
// A higher number would favour the first signs, so it is drawn again.
const FAIR = 256 - (256 % SIGNS.length);
const KINDS = [/[a-z]/, /[A-Z]/, /\d/];

function group() {
  let text = "";
  while (text.length < 5) {
    const [number = FAIR] = crypto.getRandomValues(new Uint8Array(1));
    if (number < FAIR) text += SIGNS[number % SIGNS.length];
  }
  return text;
}

/**
 * A new password from the random source of the browser: four groups of five, easy to read out and
 * to type, with small and capital letters and digits. A longer minimum gets more groups.
 */
export function suggestPassword(minLength = 0) {
  const groups = Math.max(4, Math.ceil(((minLength || 0) + 1) / 6));
  for (;;) {
    const password = Array.from({ length: groups }, group).join("-");
    if (KINDS.every((kind) => kind.test(password))) return password;
  }
}

export interface JsyPasswordRule {
  /** What the password needs, such as "12 characters or more". */
  readonly label: string;
  readonly met: (password: string) => boolean;
}

/** Rules that are still open. A validator and a request to the server can use the same list. */
export function openRules(password: string, rules: readonly JsyPasswordRule[]) {
  return rules.filter((rule) => !password || !rule.met(password));
}

// Words that a list of the most used passwords begins with, and keys that lie in a row.
const COMMON =
  /1234567890|123456789|12345678|1234567|123456|qwerty|qwertz|azerty|password|passwort|letmein|welcome|iloveyou|admin|abc123/gi;
const REPEATED = /^(.{1,3})\1+$/;

/** Too easy to guess. A list of stolen passwords on the server finds the rest. */
export function commonPassword(password: string) {
  // A long sentence may hold such a word. What else is in it counts.
  return REPEATED.test(password) || password.replaceAll(COMMON, "").length < 6;
}

/** True when the password holds one of these words, such as the name or the address of the person. */
export function containsWord(password: string, words: readonly string[]) {
  const text = password.toLocaleLowerCase();
  return words
    .flatMap((word) => word.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u))
    .some((word) => word.length > 2 && text.includes(word));
}
