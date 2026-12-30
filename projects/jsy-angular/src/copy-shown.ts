/**
 * Copy a text that stands on the page in `element`. The clipboard needs HTTPS, and a device on the
 * local network often has none. Then the text is selected, and "selected" says that the person has
 * to copy it. Null when another text has come in the meantime.
 */
export async function copyShown(element: HTMLElement, text: string, current: () => string) {
  try {
    await navigator.clipboard.writeText(text);
    return current() === text ? "copied" : null;
  } catch {
    if (current() !== text) return null;
    const page = element.ownerDocument;
    page.getSelection()?.selectAllChildren(element);
    return page.execCommand("copy") ? "copied" : "selected";
  }
}
