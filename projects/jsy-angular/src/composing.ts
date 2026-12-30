/**
 * Whether a key still belongs to a word in the making, as in Japanese or Chinese. Safari calls the
 * word finished before it reports the Enter that finished it (WebKit bug 165004). Only the number
 * that every browser gives such a key still tells it from an ordinary Enter.
 */
export function composes(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229;
}
