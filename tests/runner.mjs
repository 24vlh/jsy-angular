// What the browser tests share: a small server and a queue of checks.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { chromium, firefox, webkit } from "playwright";
import { likeSafari } from "./like-safari.mjs";

const types = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
};

/** Serves a build. Every address without a file gives the start page when "fallback" is set. */
export async function serve(folder, { fallback = false } = {}) {
  const root = resolve(folder);
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, "http://local").pathname);
    let file = [join(root, path), join(root, path, "index.html")].find(
      (name) => name.startsWith(root) && extname(name) && existsSync(name),
    );
    if (!file && fallback && !extname(path)) file = join(root, "index.html");
    if (!file) return response.writeHead(404).end();
    const bytes = await readFile(file);
    const head = { "content-type": types[extname(file)] ?? "application/octet-stream" };
    // A film can only seek when the server sends the part that was asked for.
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
    // Without the length Safari 17 cannot go to another place in a film.
    const whole = { ...head, "accept-ranges": "bytes", "content-length": bytes.length };
    if (!range) return response.writeHead(200, whole).end(bytes);
    const first = Number(range[1]);
    const last = Math.min(range[2] ? Number(range[2]) : bytes.length - 1, bytes.length - 1);
    response.writeHead(206, { ...head, "content-range": `bytes ${first}-${last}/${bytes.length}` });
    return response.end(bytes.subarray(first, last + 1));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

async function settles(read, expected, equal, message) {
  const end = Date.now() + 4000;
  for (;;) {
    const actual = await Promise.resolve()
      .then(read)
      .catch((error) => error);
    if (isDeepStrictEqual(actual, expected) === equal) return;
    if (Date.now() < end) await new Promise((done) => setTimeout(done, 40));
    else if (actual instanceof Error) throw actual;
    else {
      const same = equal ? assert.deepStrictEqual : assert.notDeepStrictEqual;
      // Node.js 26 refuses a message that is undefined and would hide what was wrong.
      same(actual, expected, ...(message ? [message] : []));
    }
  }
}

/**
 * Waits until the page has drawn what it owes. Nobody answers something that they cannot see yet, and
 * on a busy computer a check would. tests/parts/checks/fast.mjs is for keys that come earlier.
 */
export const drawn = (page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

/**
 * From now on the page draws only what a control asks for by itself, as on a computer that is busy with
 * something else. Real keys and presses arrive all the same. Call the result to let the page go on.
 */
export async function holdDrawing(page) {
  await drawn(page);
  await page.evaluate(() => {
    const { requestAnimationFrame: frame, setTimeout: timer } = window;
    const { cancelAnimationFrame: dropFrame, clearTimeout: dropTimer } = window;
    const held = new Map();
    const begun = new Map();
    // The browser counts its own upwards, so these never meet one of them.
    let last = 0;
    const hold = (begin) => {
      last -= 1;
      held.set(last, begin);
      return last;
    };
    const drop = (own) => (id) => {
      if (id < 0) {
        held.delete(id);
        begun.get(id)?.();
      } else own.call(window, id);
    };
    window.requestAnimationFrame = (act) =>
      hold(() => {
        const id = frame.call(window, act);
        return () => dropFrame.call(window, id);
      });
    window.setTimeout = (act, wait, ...words) =>
      hold(() => {
        const id = timer.call(window, act, wait, ...words);
        return () => dropTimer.call(window, id);
      });
    window.cancelAnimationFrame = drop(dropFrame);
    window.clearTimeout = drop(dropTimer);
    window.goOn = () => {
      Object.assign(window, { requestAnimationFrame: frame, setTimeout: timer });
      for (const [id, begin] of held) begun.set(id, begin());
      held.clear();
    };
  });
  return () => page.evaluate(() => window.goOn());
}

/** JSY_BROWSER chooses the browser of a run: chromium, firefox or webkit. */
export const browserName = process.env.JSY_BROWSER ?? "chromium";
const engine = { chromium, firefox, webkit }[browserName];
if (!engine) throw new Error(`JSY_BROWSER is "${browserName}" and not chromium, firefox or webkit`);
const settings = {
  executablePath: (browserName === "chromium" && process.env.CHROMIUM_PATH) || undefined,
  // Without a window Chromium hides the scroll bars. On a real computer they take their room.
  ignoreDefaultArgs: browserName === "chromium" ? ["--hide-scrollbars"] : undefined,
  // Firefox asks a person before a page reads the clipboard. Nobody is there to answer.
  firefoxUserPrefs: { "dom.events.testing.asyncClipboard": true },
};
/** Starts it without a window and with a profile that goes with it. */
export const launch = () => engine.launch(settings);
/** The same with a profile in this folder, so that a second start finds what the first one stored. */
export const launchWith = (profile, options) =>
  engine.launchPersistentContext(profile, { ...settings, ...options });

/** Checks the name of a saved file. WebKit for Ubuntu 26.04 writes an underscore for each space. */
export function called(file, name) {
  const given = file.suggestedFilename();
  const right = browserName === "webkit" && !given.includes(" ") ? name.replaceAll(" ", "_") : name;
  assert.equal(given, right);
}
/** The size and the touch of a phone. Firefox knows no mobile pages. */
export const phone = { hasTouch: true, ...(browserName === "firefox" ? {} : { isMobile: true }) };
/** What a page may do with the clipboard. Each browser knows other names for it. */
export const copyRights = {
  chromium: ["clipboard-read", "clipboard-write"],
  webkit: ["clipboard-read"],
  firefox: [],
}[browserName];

/** Something that this browser cannot do. The check is named as left out and never as passed. */
export class LeftOut extends Error {}
/** Fingers that stay down, move and lift again. Playwright has them only in Chromium. */
export async function fingers(page) {
  if (browserName !== "chromium") throw new LeftOut("no test can move a finger in this browser");
  const session = await page.context().newCDPSession(page);
  return (type, ...touchPoints) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
}

/**
 * Lets the button of the mouse go outside the window. Playwright's Firefox reports this end as a move
 * without a button, and beside a second window sometimes not at all. There the page learns of it as
 * soon as the pointer is back.
 */
export async function letGoOutside(page) {
  await page.mouse.up();
  if (browserName === "firefox") await page.mouse.move(300, 300);
}

/**
 * The next movement after a press that ended where the page could not hear it, such as behind a menu of
 * the browser. It has no button, and nothing else says that the press is over.
 */
export const endUnheard = (page, x, y) =>
  page.evaluate(
    ([clientX, clientY]) => {
      // Firefox gives its mouse another number in every new page, and they go on counting.
      const nodes = [...document.querySelectorAll("*")];
      const holds = (id) => nodes.findLast((node) => node.hasPointerCapture(id));
      const pointerId = Array.from({ length: 2000 }, (_, id) => id).find(holds);
      const node = pointerId !== undefined && holds(pointerId);
      if (!node) throw new Error("Nothing holds the pointer");
      const move = { pointerId, clientX, clientY, isPrimary: true, bubbles: true, buttons: 0 };
      node.dispatchEvent(new PointerEvent("pointermove", { ...move, pointerType: "mouse" }));
      if (node.hasPointerCapture(pointerId)) throw new Error("The pointer is still held");
    },
    [x, y],
  );

let copied = Promise.resolve();

/** For a check that copies. All pages of a browser share one clipboard, so these take turns. */
export const copying = (check) => async (tools) => {
  const before = copied;
  let done;
  copied = new Promise((end) => {
    done = end;
  });
  await before;
  try {
    await check(tools);
  } finally {
    done();
  }
};

/** What was copied. Windows writes its own line ends into the clipboard. */
export const clipboard = async (page) =>
  (await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n");

/** What is selected. Firefox gives it the line ends of the system. */
export const selected = async (page) =>
  (await page.evaluate(() => getSelection().toString())).replaceAll("\r\n", "\n");

/**
 * Everything that a page can keep, as one text. An entry named "key" hides behind the method of that
 * name, so each one is read by its number.
 */
export const keptBy = (page) =>
  page.evaluate(() => {
    const entries = (store) =>
      Array.from({ length: store.length }, (_, place) => {
        const name = Storage.prototype.key.call(store, place);
        return [name, store.getItem(name)];
      });
    return JSON.stringify([
      location.href,
      entries(localStorage),
      entries(sessionStorage),
      history.state,
      document.cookie,
    ]);
  });

/** What reaches past the edge of the window, so that the page moves sideways. */
export const cutOff = (page) =>
  page.evaluate(() => {
    const { documentElement: root } = document;
    if (root.scrollWidth <= innerWidth) return [];
    const wide = Array.from(document.body.querySelectorAll("*"), (node) => ({
      name: `${node.localName}.${node.className}#${node.id}`,
      right: Math.round(node.getBoundingClientRect().right),
    }));
    return [
      `The page is ${root.scrollWidth} wide in ${innerWidth}`,
      ...wide
        .filter(({ right }) => right > innerWidth)
        .map(({ name, right }) => `${name} to ${right}`),
    ];
  });

/** Whether somebody sees all of this from top to bottom without scrolling. */
export const inWindow = (locator) =>
  locator.evaluate((node) => {
    const { top, bottom } = node.getBoundingClientRect();
    // Safari scrolls by whole pixels, so a part of one can stay outside.
    return top > -1 && bottom < innerHeight + 1;
  });

/** Waits until a list no longer moves. After a turn of the wheel it goes on for a while. */
export const resting = (list) =>
  list.evaluate(
    (node) =>
      new Promise((done) => {
        let place = node.scrollTop;
        let since = performance.now();
        const look = (now) => {
          if (node.scrollTop !== place) {
            place = node.scrollTop;
            since = now;
          }
          if (now - since > 400) done();
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
  );

/**
 * Dates and sizes hold together with spaces that never break, and WebKit 17.4 ends the words of some parts
 * with a new line. Nobody writes either into an expectation.
 */
export const plain = (words) =>
  Array.isArray(words) ? words.map(plain) : words?.replace(/[\u00a0\u202f]/g, " ").trim();

/** Reads until the page shows this. The page draws a moment after a click. */
export const is = (read, expected, message) => settles(read, expected, true, message);
export const isNot = (read, expected, message) => settles(read, expected, false, message);

/**
 * Presses a link with Ctrl and gives the new tab. The library has to leave such a press to the
 * browser. When no tab comes, the message says who lost it: the page, the browser or Playwright.
 */
export async function newTab(link) {
  const page = link.page();
  const context = page.context();
  await page.evaluate(() => {
    window.heard = [];
    const hear = (event) => {
      const at = event.target.closest?.("a, button")?.textContent.trim() ?? event.target.nodeName;
      window.heard.push({
        type: event.type,
        at,
        key: event.ctrlKey || event.metaKey,
        taken: event.defaultPrevented,
      });
    };
    for (const type of ["pointerdown", "pointerup", "pointercancel", "dragstart", "click"])
      addEventListener(type, hear);
  });
  const opened = context.waitForEvent("page", { timeout: 15_000 }).catch(() => null);
  await link.click({ modifiers: ["ControlOrMeta"] });
  const heard = await page.evaluate(() => window.heard);
  const words = JSON.stringify(heard);
  const click = heard.find(({ type }) => type === "click");
  assert.ok(
    click?.key && !click.taken,
    `The page did not leave the press to the browser: ${words}`,
  );
  const tab = await opened;
  if (tab) return tab;
  if (browserName !== "chromium") throw new Error(`No tab was reported. The page: ${words}`);
  const own = await context.newCDPSession(page);
  const { targetInfo } = await own.send("Target.getTargetInfo");
  const all = await context.browser().newBrowserCDPSession();
  const { targetInfos } = await all.send("Target.getTargets");
  const tabs = targetInfos
    .filter(({ browserContextId }) => browserContextId === targetInfo.browserContextId)
    .map(({ type, url, attached }) => ({ type, url, attached }));
  throw new Error(`No tab was reported. The page: ${words}. The browser: ${JSON.stringify(tabs)}`);
}

/** Runs in the page: whether the browser draws. A click waits for two frames, however fast we are. */
function frames(limit) {
  const [paint] = performance.getEntriesByType("paint");
  const from = performance.now();
  return new Promise((done) => {
    const say = (words) =>
      done(`first paint after ${Math.round(paint?.startTime ?? -1)} ms, two frames ${words}`);
    const timer = setTimeout(say, limit, `not in ${limit} ms`);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(timer);
        say(`in ${Math.round(performance.now() - from)} ms`);
      }),
    );
  });
}

/** Runs in the page: how far its start came, and whether a change of the view is still under way. */
function startOf() {
  const { start = "not said", ready } = document.documentElement.dataset;
  const moving = document.activeViewTransition ? ", a change of the view is under way" : "";
  return `${start}${ready === undefined ? "" : ", ready"}, ${document.readyState}${moving}`;
}

/** The checks in a folder, by file name. A file without any would be left out in silence. */
export async function groups(folder) {
  const path = resolve(import.meta.dirname, folder);
  const found = {};
  for (const file of existsSync(path) ? (await readdir(path)).sort() : [])
    if (file.endsWith(".mjs")) {
      const group = await import(pathToFileURL(join(path, file)).href);
      if (!group.checks) throw new Error(`${file} exports no "checks"`);
      found[file.slice(0, -4)] = group;
    }
  return found;
}

/** The cases with one of these words in their name. A word that none has is a mistake. */
export function named(words, cases) {
  const unknown = words.filter((word) => !cases.some(({ name }) => name.includes(word)));
  if (unknown.length) throw new Error(`No check has "${unknown.join('" or "')}" in its name`);
  return cases.filter(({ name }) => !words.length || words.some((word) => name.includes(word)));
}

/** One part of the cases. PARTS_SHARE says which: "0/3" is the first of three, and together they hold each case once. */
export function share(cases, which) {
  const [part, parts] = which.split("/").map(Number);
  if (!(parts > 0 && part >= 0 && part < parts)) throw new Error(`"${which}" is no part`);
  return cases.filter((_, index) => index % parts === part);
}

/**
 * Runs cases side by side, each in a fresh context. A case has a name, options for the context,
 * an optional script for every page and a run function. Words on the command line choose cases.
 * "warm" is an address to open once before the first case. PARTS_AGAIN=100 runs the chosen
 * cases 100 times more. That finds a failure that is rare. A case with "alone" runs after all
 * the others and beside none.
 */
/** What a page answers in this time. One that is busy for ever would hold the whole run. */
async function within(time, answer, otherwise) {
  let limit;
  const late = new Promise((done) => {
    limit = setTimeout(done, time, otherwise);
  });
  try {
    return await Promise.race([answer.catch(() => otherwise), late]);
  } finally {
    clearTimeout(limit);
  }
}

/** The slowest check needed two minutes on a busy computer. PARTS_LIMIT sets other seconds. */
const LIMIT = Number(process.env.PARTS_LIMIT ?? 300) * 1000;

export async function runCases(cases, { out, prepare, warm = "about:blank" }) {
  const words = process.argv.slice(2);
  const which = process.env.PARTS_SHARE ?? "0/1";
  const again = Number(process.env.PARTS_AGAIN ?? 0);
  const chosen = named(words, cases);
  const more = Array.from({ length: again }, (_, turn) =>
    chosen.map((one) => ({ ...one, name: `${one.name}, again ${turn + 1}` })),
  ).flat();
  const all = [...chosen, ...more];
  const queue = share(all, which);
  const together = queue.filter(({ alone }) => !alone);
  const count = queue.length;
  const results = {};
  // An answer to a request of the page can fail while no check waits for it. Without this it would end the whole run,
  // and nobody would learn what the other checks found.
  const outside = [];
  process.on("unhandledRejection", (error) => {
    outside.push(String(error?.stack ?? error).slice(0, 1200));
    console.log("FAILED outside a check:", outside.at(-1));
  });
  await mkdir(out, { recursive: true });
  // The first page of a fresh browser takes long. No check should have to wait for that.
  async function begin() {
    const browser = await launch();
    const first = await browser.newPage();
    await first.goto(warm, { timeout: 60_000, waitUntil: "networkidle" });
    console.log("The first page:", await first.evaluate(frames, 60_000));
    await first.close();
    return browser;
  }
  let started = begin();
  /** A check can end the browser. The others go on in a new one. */
  async function running() {
    const now = started;
    if ((await now).isConnected()) return now;
    if (started === now) {
      console.log("The browser has ended. The next checks begin in a new one.");
      started = begin();
    }
    return started;
  }

  async function run({ name, context: options, run: check }) {
    const browser = await running();
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "en-US",
      timezoneId: "Europe/Berlin",
      ...options,
    });
    // A fault that somebody plants to try a check asks for this name, so that it works only there.
    await context.addInitScript((running) => {
      globalThis.jsyCheck = running;
    }, name);
    if (browserName === "webkit") await context.addInitScript(likeSafari);
    const page = await context.newPage();
    // How fast a busy machine answers is not what these checks are about.
    page.setDefaultTimeout(15_000);
    page.setDefaultNavigationTimeout(20_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && !/Failed to load resource/.test(message.text()))
        errors.push(message.text());
    });
    // Checks refuse and stop requests on purpose, so this is no failure by itself. It explains a page that stayed empty.
    const missing = [];
    page.on("requestfailed", (request) => {
      missing.push(`${new URL(request.url()).pathname} ${request.failure()?.errorText}`);
    });
    const begun = Date.now();
    let limit;
    try {
      // A page that never answers would hold the whole run without a word.
      const tooLong = new Promise((_, reject) => {
        limit = setTimeout(() => reject(new Error(`No end after ${LIMIT / 1000} s`)), LIMIT);
      });
      await Promise.race([
        tooLong,
        (async () => {
          await prepare?.({ page, context });
          await check({ page, context });
        })(),
      ]);
      if (errors.length) throw new Error("Errors in the console");
      results[name] = "passed";
    } catch (error) {
      if (error instanceof LeftOut) {
        results[name] = `left out: ${error.message}`;
        console.log("LEFT OUT", name);
        return await context.close();
      }
      const drawing = await within(5000, page.evaluate(frames, 2000), "no answer");
      const start = await within(5000, page.evaluate(startOf), "no answer");
      results[name] =
        `${String(error.stack ?? error).slice(0, 1200)}\nDrawing: ${drawing}\nStart: ${start}\nNot loaded: ${missing.join(" | ").slice(0, 600)}\nConsole: ${errors.join(" | ").slice(0, 600)}`;
      const picture = join(out, `${name.replaceAll(/\W+/g, "-").slice(0, 80)}.png`);
      await page.screenshot({ path: picture }).catch(() => {});
    } finally {
      clearTimeout(limit);
    }
    const passed = results[name] === "passed";
    console.log(passed ? "ok" : "FAILED", name, `${Date.now() - begun} ms`);
    if (!passed) console.log(results[name]);
    // A page that never answers does not close either. Its browser goes with it.
    const closed = await within(
      30_000,
      context.close().then(() => true),
      false,
    );
    if (!closed) await within(30_000, browser.close());
  }

  await Promise.all(
    Array.from({ length: Number(process.env.PARTS_SIDE_BY_SIDE ?? 4) }, async () => {
      while (together.length) await run(together.shift());
    }),
  );
  for (const one of queue.filter(({ alone }) => alone)) await run(one);
  await (await started).close();
  await writeFile(join(out, "result.json"), JSON.stringify(results, null, 1));
  // tests/together.mjs reads the lists of all parts and says whether each check ran once.
  const list = {
    browser: browserName,
    test: basename(process.argv[1], ".browser.mjs"),
    share: which,
    all: all.map(({ name }) => name),
    results,
    outside,
  };
  await writeFile(join(out, "checks.json"), JSON.stringify(list, null, 1));
  const left = Object.values(results).filter((result) => result.startsWith("left out")).length;
  const passed = Object.values(results).filter((result) => result === "passed").length;
  const failed = count - left - passed;
  if (outside.length) console.log(`${outside.length} errors outside a check`);
  console.log(`${passed} of ${count} passed${left ? `, ${left} left out` : ""}`);
  process.exitCode = failed || outside.length || !count ? 1 : 0;
}
