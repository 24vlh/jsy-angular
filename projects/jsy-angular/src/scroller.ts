/** The nearest area around an element that scrolls. The page itself is the last one. */
export function scroller(element: Element) {
  for (let area = element.parentElement; area; area = area.parentElement) {
    if (area.scrollHeight <= area.clientHeight) continue;
    if (/auto|scroll/.test(getComputedStyle(area).overflowY)) return area;
  }
  return element.ownerDocument.scrollingElement;
}
