/** Groups below each other that touch. Every page needs room between its parts. */
export const touching = (page) =>
  page.evaluate(() => {
    const groups = ".jsy-cluster, .jsy-grid, .jsy-card, .jsy-notice, .jsy-record-list, section";
    const found = [];
    for (const node of document.querySelectorAll(groups)) {
      const next = node.nextElementSibling;
      if (!node.closest("main") || node.closest("dialog") || !next?.matches(groups)) continue;
      if (!node.checkVisibility() || !next.checkVisibility()) continue;
      const [above, below] = [node.getBoundingClientRect(), next.getBoundingClientRect()];
      if (!above.height || !below.height || below.top < above.bottom - 1) continue;
      if (below.top - above.bottom < 6) found.push(`${node.className} / ${next.className}`);
    }
    return found;
  });

/** The filled buttons that show outside of a dialog. A page has one at most. */
export const filled = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main .jsy-button--primary")]
      .filter((node) => node.checkVisibility() && !node.closest("dialog"))
      .map((node) => node.textContent.trim()),
  );
