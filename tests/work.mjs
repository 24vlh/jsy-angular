// What an action costs, counted and not timed. A busy computer changes the time and not the count.
import { browserName, drawn } from "./runner.mjs";

/**
 * Counts what happens from an action until the page rests again.
 *
 * - `changed`: nodes that came or went, attributes and texts that changed.
 * - `read`: how often a record of the application was read. Only pages with read.ts count it.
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
    window.workDone = (last) => {
      count(seen.takeRecords());
      if (last) seen.disconnect();
      return { changed, read: before === undefined ? null : window.recordsRead - before };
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
    .filter(([kind, limit]) => {
      if (typeof done[kind] !== "number") throw new Error(`Nobody counted ${kind} here`);
      return done[kind] > limit;
    })
    .map(([kind, limit]) => `${kind} ${done[kind]} and not at most ${limit}`);

const counters = new WeakMap();

/**
 * Has to run before the page is opened. A function that ran before the counting begins is counted
 * only in part, because the browser has already made a quicker form of it.
 */
export async function countSteps(page) {
  if (browserName !== "chromium") return;
  const counter = await page.context().newCDPSession(page);
  await counter.send("Profiler.enable");
  await counter.send("Profiler.startPreciseCoverage", { callCount: true, detailed: true });
  counters.set(page, counter);
}

/**
 * How many steps of code run while something happens: each call of a function and each turn of a
 * loop. Work of the browser itself, such as the search in a text, is not in it. Only Chromium tells
 * that, elsewhere it is null. `act` has to end after the last thing that it causes.
 */
export async function steps(page, act) {
  if (browserName !== "chromium") {
    await act();
    return null;
  }
  const counter = counters.get(page);
  if (!counter) throw new Error("countSteps has to run before the page is opened");
  await drawn(page);
  // What came before belongs to nobody.
  await counter.send("Profiler.takePreciseCoverage");
  await act();
  await drawn(page);
  const { result } = await counter.send("Profiler.takePreciseCoverage");
  return result
    .flatMap(({ functions }) => functions)
    .flatMap(({ ranges }) => ranges)
    .reduce((sum, { count }) => sum + count, 0);
}
