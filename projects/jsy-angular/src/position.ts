/** A measured box in the window. */
export interface Box {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

const EDGE = 12;
const GAP = 6;

/**
 * Place a floating part above its anchor, or below when there is no room.
 * Null means the anchor has left the window.
 */
export function floatingPlace(
  anchor: Box,
  part: { readonly width: number; readonly height: number },
  window: { readonly width: number; readonly height: number },
  prefer: "above" | "below" = "above",
) {
  const bottom = anchor.top + anchor.height;
  const right = anchor.left + anchor.width;
  if (bottom <= 0 || anchor.top >= window.height || right <= 0 || anchor.left >= window.width)
    return null;
  const above = anchor.top - part.height - GAP;
  const below = bottom + GAP;
  const fitsAbove = above >= EDGE;
  const fitsBelow = below + part.height <= window.height - EDGE;
  const wanted =
    prefer === "above"
      ? fitsAbove || !fitsBelow
        ? above
        : below
      : fitsBelow || !fitsAbove
        ? below
        : above;
  const centred = anchor.left + (anchor.width - part.width) / 2;
  const limit = (value: number, size: number, room: number) =>
    Math.max(EDGE, Math.min(value, room - size - EDGE));
  return {
    left: limit(centred, part.width, window.width),
    top: limit(wanted, part.height, window.height),
  };
}

/** Follow the anchor while the part is open. Only this file writes measured places. */
export function keepPlaced(anchor: HTMLElement, part: HTMLElement, lost: () => void) {
  const view = anchor.ownerDocument.defaultView;
  if (!view) return () => {};
  const place = () => {
    const root = anchor.ownerDocument.documentElement;
    const target = floatingPlace(
      anchor.getBoundingClientRect(),
      { width: part.offsetWidth, height: part.offsetHeight },
      { width: root.clientWidth, height: root.clientHeight },
    );
    if (!target) return lost();
    part.style.left = `${target.left}px`;
    part.style.top = `${target.top}px`;
  };
  place();
  view.addEventListener("resize", place);
  view.addEventListener("scroll", place, { capture: true, passive: true });
  return () => {
    view.removeEventListener("resize", place);
    view.removeEventListener("scroll", place, { capture: true });
  };
}

/** How far the bars at the lower edge reach into the window. */
export function barsHeight(bars: readonly Pick<Box, "top" | "height">[], window: number) {
  const reach = bars
    // A bar that rests higher up, at the end of its list, leaves the lower half to the messages.
    .filter(({ top, height }) => height > 0 && top < window && top + height > window / 2)
    .map(({ top }) => window - top);
  return Math.round(Math.max(0, ...reach));
}

const BARS = ".jsy-selection__bar, .jsy-toolbar--sticky-end, .jsy-navigation--bottom, .jsy-consent";

/** Tells the messages of JSY CSS how high the bars reach, so that they stand above them. */
export function followBars(page: Document) {
  const view = page.defaultView;
  // On the whole page the value would style each of its elements again when a bar comes or goes.
  const regions = () => page.querySelectorAll<HTMLElement>(".jsy-toast-region--viewport");
  if (!view) return { look() {}, stop() {} };
  const sizes = new ResizeObserver(() => look());
  const known = new WeakSet<Element>();
  let frame = 0;
  const measure = () => {
    frame = 0;
    const bars = Array.from(page.querySelectorAll(BARS));
    for (const bar of bars) {
      // Each call reports the size again, so a bar that is known would never come to rest.
      if (known.has(bar)) continue;
      known.add(bar);
      sizes.observe(bar);
    }
    const height = barsHeight(
      bars.map((bar) => bar.getBoundingClientRect()),
      view.innerHeight,
    );
    for (const region of regions()) region.style.setProperty("--jsy-bars-height", `${height}px`);
  };
  const look = () => {
    frame ||= view.requestAnimationFrame(measure);
  };
  const quiet = { capture: true, passive: true };
  view.addEventListener("scroll", look, quiet);
  view.addEventListener("resize", look);
  // A bar moves to its place when it appears.
  page.addEventListener("transitionend", look, quiet);
  measure();
  return {
    look,
    stop() {
      view.cancelAnimationFrame(frame);
      sizes.disconnect();
      view.removeEventListener("scroll", look, quiet);
      view.removeEventListener("resize", look);
      page.removeEventListener("transitionend", look, quiet);
      for (const region of regions()) region.style.removeProperty("--jsy-bars-height");
    },
  };
}
