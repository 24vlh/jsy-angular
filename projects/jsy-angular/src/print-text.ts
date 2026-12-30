/**
 * Print a heading and lines, and nothing else of the page. The sheet is a frame inside `host`, so it
 * goes with the component, and it goes as soon as the browser is done with it.
 */
export function printText(host: HTMLElement, title: string, text: string) {
  const page = host.ownerDocument;
  const frame = page.createElement("iframe");
  frame.className = "jsy-sr-only";
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  const print = () => {
    const sheet = frame.contentDocument;
    const view = frame.contentWindow;
    if (!sheet || !view) return;
    sheet.documentElement.lang = page.documentElement.lang;
    sheet.title = title;
    const heading = sheet.createElement("h1");
    heading.textContent = title;
    const lines = sheet.createElement("pre");
    lines.textContent = text;
    sheet.body.replaceChildren(heading, lines);
    view.addEventListener("afterprint", () => frame.remove(), { once: true });
    view.print();
  };
  frame.addEventListener("load", print, { once: true });
  host.append(frame);
}
