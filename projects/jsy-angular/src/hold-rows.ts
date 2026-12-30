/**
 * For a list that holds its rows in their place itself. The browser would hold one as well, and Safari
 * ends every movement with that.
 */
export function holdOwnRows(list: HTMLElement | null | undefined) {
  if (list) list.style.overflowAnchor = "none";
}
