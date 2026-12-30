const DIGIT = /\p{Nd}/u;

/** 0 to 9 for a digit of any script. The digits of a script follow each other from its zero. */
function digitOf(letter: string) {
  let point = letter.codePointAt(0) ?? 0;
  let value = 0;
  while (value < 9 && DIGIT.test(String.fromCodePoint(point - 1))) {
    point -= 1;
    value += 1;
  }
  return value;
}

/** The digits of a code from a message, without the spaces, dashes and lines around them. */
export function codeDigits(text: string, length: number) {
  const digits = Array.from(text.normalize("NFKC")).filter((letter) => DIGIT.test(letter));
  return digits.slice(0, length).map(digitOf).join("");
}
