/** What a sound page gives. */
export const NOTHING = { stuck: [], touching: [], wider: 0, twice: [], skipped: 0, unnamed: [] };

/** What has to be true on every page and in every state of it, in every width and direction. */
export function pageFaults(page) {
  return page.evaluate(() => {
    const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
    const main = document.querySelector("main") ?? document.body;
    const levels = [...main.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")]
      .filter((node) => node.checkVisibility())
      .map((node) => Number(node.getAttribute("aria-level") ?? node.tagName[1]));
    const unnamed = [...document.querySelectorAll("button, a[href], input, select, textarea")]
      .filter((node) => node.checkVisibility() && node.type !== "hidden")
      .filter((node) => {
        const labels = [...(node.labels ?? [])].map((label) => label.textContent).join("");
        const by = (node.getAttribute("aria-labelledby") ?? "").split(" ");
        const named = by.map((id) => document.getElementById(id)?.textContent ?? "").join("");
        const own = node.getAttribute("aria-label") ?? node.title;
        return !`${labels}${named}${own}${node.textContent}`.trim() && !node.querySelector("[alt]");
      })
      .map((node) => node.outerHTML.slice(0, 160));
    // Angular drops the space between two elements in a line, and then their words stick together.
    const stuck = [];
    // Words for a screen reader and the text of a day at rest are clipped away.
    const clipped = (part) =>
      part && (getComputedStyle(part).clipPath === "inset(50%)" || clipped(part.parentElement));
    const lines = (node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()];
    };
    const texts = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, (node) =>
      node.data.trim() &&
      node.parentElement.checkVisibility() &&
      !node.parentElement.closest("pre") &&
      !clipped(node.parentElement)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
    );
    for (let last, node = texts.nextNode(); node; last = node, node = texts.nextNode()) {
      if (!last || last.parentElement === node.parentElement) continue;
      // The letters that a search found stay in their word.
      if (last.parentElement.localName === "mark" || node.parentElement.localName === "mark")
        continue;
      // The raised number of a note hangs on its sentence.
      if (node.parentElement.closest("sup")) continue;
      // After a full stop or a comma a space belongs too.
      if (!/[\p{L}\p{N}.,:;!?]$/u.test(last.data) || !/^[\p{L}\p{N}]/u.test(node.data)) continue;
      const [a, b] = [lines(last).at(-1), lines(node)[0]];
      // A progress bar holds words for browsers that don't know it. They have no place on the page.
      if (!a || !b) continue;
      const gap = Math.min(Math.abs(a.right - b.left), Math.abs(b.right - a.left));
      if (gap < 1 && a.top < b.bottom && b.top < a.bottom) stuck.push(last.data + node.data);
    }
    // The parts of one control that stand below each other need room between them.
    const shown = (node) => {
      const { position, display } = getComputedStyle(node);
      const box = node.getBoundingClientRect();
      return (
        !/absolute|fixed/.test(position) && display !== "none" && box.width > 1 && box.height > 1
      );
    };
    const touching = [...document.querySelectorAll("*")]
      .filter((node) => node.localName.startsWith("jsy-"))
      .filter((node) => /^(block|inline)$/.test(getComputedStyle(node).display))
      .flatMap((control) => {
        const seen = [...control.children].filter(shown);
        const gaps = seen.slice(1).map((next, index) => {
          const [a, b] = [seen[index].getBoundingClientRect(), next.getBoundingClientRect()];
          return b.top - a.bottom;
        });
        return gaps.some((gap) => gap > -1 && gap < 2) ? [control.localName] : [];
      });
    // Words do not stand on the line of what follows.
    const inner = (node) => [...node.children].filter(shown);
    for (const below of document.querySelectorAll("main *, dialog[open] *")) {
      const { borderTopWidth, borderTopColor, display } = getComputedStyle(below);
      if (!Number.parseFloat(borderTopWidth) || /, 0\)$/.test(borderTopColor)) continue;
      if (/^(inline|table)/.test(display) || !shown(below)) continue;
      let first = below;
      while (inner(first.parentElement)[0] === first && first.parentElement !== document.body)
        first = first.parentElement;
      const beside = inner(first.parentElement);
      const above = beside[beside.indexOf(first) - 1];
      if (!above?.textContent.trim()) continue;
      const last = lines(above).at(-1);
      const top = below.getBoundingClientRect().top;
      // The letters end about 2 pixels above the end of their line.
      if (last && top - last.bottom < 4 && top - last.bottom > -1)
        touching.push(
          `${above.textContent.trim().slice(0, 40)} | ${below.className || below.localName}`,
        );
    }
    return {
      stuck,
      touching,
      wider: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      twice: ids.filter((id, index) => ids.indexOf(id) !== index),
      skipped: levels.filter((level, index) => index && level > levels[index - 1] + 1).length,
      unnamed,
    };
  });
}
