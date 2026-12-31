/**
 * Moves the focus into a panel that opens. Chromium refuses it for one frame when the panel opens
 * again just as its closing ends. Then this asks once more, unless the focus went elsewhere.
 */
export function focusShown(target?: HTMLElement | null) {
  target?.focus();
  const before = document.activeElement;
  if (target && before !== target)
    requestAnimationFrame(() => before === document.activeElement && target.focus());
}
