// What an action costs, counted and not timed. A busy computer changes the time and not the count.
import { browserName, drawn } from "./runner.mjs";

/**
 * Counts what happens from an action until the page rests again.
 *
 * - `changed`: nodes that came or went, attributes and texts that changed.
 * - `read`: how often a record of the application was read. The pages /many, /some and /long count it.
 * - `styled`: how many elements the browser gave a new look. Only Chromium tells that, elsewhere it is 0.
 */
export async function work(page, act) {
  const browser = page.context().browser();
  const tells = browserName === "chromium";
  await drawn(page);
  await page.evaluate(() => {
    let changed = 0;
    const count = (list) => {
      for (const { type, addedNodes, removedNodes } of list)
        changed += type === "childList" ? addedNodes.length + removedNodes.length : 1;
    };
    const seen = new MutationObserver(count);
    const all = { attributes: true, characterData: true, childList: true, subtree: true };
    seen.observe(document, all);
    const before = window.recordsRead;
    if (typeof before !== "number") throw new Error("This page does not count what is read");
    window.workDone = (last) => {
      count(seen.takeRecords());
      if (last) seen.disconnect();
      return { changed, read: window.recordsRead - before };
    };
  });
  const categories = ["devtools.timeline", "disabled-by-default-devtools.timeline"];
  if (tells) await browser.startTracing(page, { categories });
  await act();
  let done;
  // A late part of the answer would otherwise count for nobody.
  for (let calm = 0; calm < 3; ) {
    await drawn(page);
    const now = await page.evaluate(() => window.workDone());
    calm = now.changed === done?.changed && now.read === done.read ? calm + 1 : 0;
    done = now;
  }
  await page.evaluate(() => window.workDone(true));
  if (!tells) return { ...done, styled: 0 };
  const { traceEvents } = JSON.parse((await browser.stopTracing()).toString());
  const styled = traceEvents
    .filter(({ name }) => name === "UpdateLayoutTree")
    .reduce((sum, { args }) => sum + (args?.elementCount ?? 0), 0);
  return { ...done, styled };
}

/** What is over its limit, in words. Nothing is over when the list is empty. */
export const tooMuch = (done, limits) =>
  Object.entries(limits)
    .filter(([kind, limit]) => done[kind] > limit)
    .map(([kind, limit]) => `${kind} ${done[kind]} and not at most ${limit}`);
