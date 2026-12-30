/** Systems wait half a second by default for the second press. */
const SOON = 500;
/** A finger does not meet the same place again exactly. */
const NEAR = 24;

/**
 * Notices the second press of a double press, also when what was pressed first has moved away and
 * something else lies there now. That other thing hears of neither press. Every later press goes its
 * own way. Returns what ends the waiting.
 */
export function secondPress(first: PointerEvent, pressed: Element, then: () => void) {
  const view = first.view ?? window;
  holdBack(view, pressed);
  const waiting = new AbortController();
  view.addEventListener(
    "pointerdown",
    (event) => {
      waiting.abort();
      const way = Math.hypot(event.clientX - first.clientX, event.clientY - first.clientY);
      if (
        !event.isPrimary ||
        event.button ||
        way > NEAR ||
        event.timeStamp - first.timeStamp > SOON
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      holdBack(view);
      then();
    },
    { capture: true, signal: waiting.signal },
  );
  return () => waiting.abort();
}

/** The browser still makes a click of this press. Nobody meant what lies under it now. */
function holdBack(view: Window, pressed?: Element) {
  const over = new AbortController();
  const { signal } = over;
  view.addEventListener(
    "click",
    (event) => {
      // A key makes clicks too, without a number. In Chrome 123 a finger has none either.
      if (!event.detail && !(event as PointerEvent).pointerType) return;
      over.abort();
      if (pressed?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true, signal },
  );
  for (const next of ["pointerdown", "keydown"])
    view.addEventListener(next, () => over.abort(), { capture: true, signal });
}
