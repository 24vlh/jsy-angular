// An application calls the methods of the library wherever it needs them, also in an effect. So
// every public method keeps two promises. A command reads nothing on behalf of its caller, or the
// effect would run again for a reason that is not its own. And whatever changes nothing writes
// nothing. This calls all of them in a real effect and counts.
import assert from "node:assert/strict";
import test, { after, afterEach, before } from "node:test";
import { inspect } from "node:util";
import { compile, TestBed } from "./node-app.mjs";
import { publicMethods } from "./public-methods.mjs";

const { effect, signal } = await import("@angular/core");
const { SIGNAL, setPostSignalSetFn } = await import("@angular/core/primitives/signals");
const { By } = await import("@angular/platform-browser");
const { provideRouter } = await import("@angular/router");
const { prepareTestDom } = await import("@24vlh/jsy-angular/testing");
const library = Object.assign(
  {},
  ...(await Promise.all(
    [
      "",
      "/calendar",
      "/charts",
      "/consent",
      "/content",
      "/data",
      "/described",
      "/editor",
      "/find",
      "/forms",
      "/frame",
      "/media",
      "/people",
      "/sign-in",
      "/site",
    ].map((entry) => import(`@24vlh/jsy-angular${entry}`)),
  )),
  await import("@24vlh/jsy-angular/operations"),
);

const file = (name) => new File(["wind"], name);
const press = { button: 0, defaultPrevented: false, currentTarget: null };

/**
 * "still" changes nothing and may write nothing. "once" may change something. "again" changes nothing because "once" did it already. "asks" gives an
 * answer that a template follows, so it may read, but it writes nothing.
 */
const calls = {
  "JsyNotify.show": { once: (it) => it.show("Saved") },
  "JsyNotify.remove": {
    still: (it) => it.remove("unknown"),
    once: (it) => it.remove("first"),
  },
  "JsyMessageRef.update": {
    of: "message",
    still: (it) => it.update({ title: "Uploading" }),
    once: (it) => it.update({ title: "Half of it is there" }),
  },
  "JsyMessageRef.remove": { of: "message", once: (it) => it.remove() },
  "JsyConfirm.ask": { once: (it) => void it.ask({ title: "Delete it?", message: "It is gone." }) },
  "JsyProof.ask": { once: (it) => void it.ask({ code: true }, { message: "Delete it." }) },
  "JsyProof.run": {
    still: (it) => void it.run(async () => {}, { message: "Delete it." }),
  },
  "JsyConnection.report": { still: (it) => it.report(true), once: (it) => it.report(false) },
  "JsyRetry.now": { of: "retry", once: (it) => void it.now() },
  "JsyRetry.stop": { of: "retry", still: (it) => it.stop() },
  "JsyJobs.find": { of: "jobs", asks: (it) => it.find("disk") },
  "JsyJobs.isHeld": { of: "jobs", asks: (it) => it.isHeld("disk") },
  "JsyJobs.take": {
    of: "jobs",
    still: (it) => it.take({ id: "copy", title: "Copy", state: "running", records: ["disk"] }),
    once: (it) => it.take({ id: "copy", title: "Copy", state: "done", records: ["disk"] }),
  },
  "JsyJobs.look": { of: "jobs", still: (it) => void it.look() },
  "JsyPreferences.change": {
    still: [(it) => it.change({}), (it) => it.change({ theme: "teal" })],
    once: (it) => it.change({ theme: "blue" }),
  },
  "JsyPreferences.reset": { once: (it) => it.reset(), again: (it) => it.reset() },
  "JsyConsent.allows": { asks: (it) => it.allows("films") },
  "JsyConsent.choose": { once: (it) => it.choose(["films"]) },
  "JsyConsent.allowAll": { once: (it) => it.allowAll() },
  "JsyConsent.refuseAll": { once: (it) => it.refuseAll() },
  "JsyConsent.allow": { once: (it) => it.allow("films"), again: (it) => it.allow("films") },
  "JsyConsent.reopen": { once: (it) => it.reopen(), again: (it) => it.reopen() },
  "JsyConsent.close": { still: (it) => it.close() },
  "JsyCommands.open": { once: (it) => it.open("tide"), again: (it) => it.open("tide") },
  "JsyCommands.close": { still: (it) => it.close() },
  "JsyCommands.add": { once: (it) => it.add(() => [])() },

  "JsySelection.of": { asks: (it) => it.constructor.of(["one"]) },
  "JsySelection.has": { asks: (it) => it.has("one") },
  "JsySelection.count": { asks: (it) => it.count(3) },
  "JsySelection.set": { asks: (it) => it.set(["one"], true) },
  "JsySelection.toggle": { asks: (it) => it.toggle("one") },
  "JsySelection.range": { asks: (it) => it.range(["one", "two"], "one", "two") },
  "JsySelection.shown": { asks: (it) => it.shown(["one"]) },
  "JsySelection.hidden": { asks: (it) => it.hidden(["one"]) },
  "JsySelection.without": { asks: (it) => it.without(["one"]) },

  "JsyDialog.requestClose": { still: (it) => it.requestClose() },
  "JsyFolded.close": { still: (it) => it.close() },
  "JsyFolded.leave": { still: (it) => it.leave() },
  "JsyPopover.close": { still: (it) => it.close() },
  "JsyReading.href": { asks: (it) => it.href("wind") },
  "JsyReading.returnHref": { asks: (it) => it.returnHref("wind", "top") },
  "JsyReading.remember": { still: (it) => it.remember({ ...press, currentTarget: {} }) },
  "JsySidePanel.ask": { still: (it) => it.ask("button") },
  "JsySidePanel.focusHeading": { once: (it) => it.focusHeading() },
  "JsySidePanel.contains": { asks: (it) => it.contains(null) },
  "JsyScopedSelection.focusRecord": { once: (it) => it.focusRecord() },
  "JsySelectRow.focus": { once: (it) => it.focus() },
  "JsySelectShown.focus": { once: (it) => it.focus() },
  "JsyFilterBar.focusResults": { once: (it) => it.focusResults() },
  "JsySearch.focus": { once: (it) => it.focus() },
  "JsySiteHeader.shut": { still: (it) => it.shut() },

  "JsyCalendar.focus": { once: (it) => it.focus() },
  "JsyDateField.focus": { once: (it) => it.focus() },
  "JsyDateField.reset": { still: (it) => it.reset() },
  "JsyPeriodField.focus": { once: (it) => it.focus() },
  "JsyPeriodField.reset": { still: (it) => it.reset() },
  "JsyDateTime.focus": { once: (it) => it.focus() },
  "JsyDateTime.reset": { still: (it) => it.reset() },
  "JsyDateTime.read": { asks: (it) => it.read() },
  "JsyEditor.focus": { once: (it) => it.focus() },
  "JsyEditor.reset": { still: (it) => it.reset() },
  "JsyFileChooser.focus": { once: (it) => it.focus() },
  "JsyFormProblems.focus": { still: (it) => it.focus() },
  "JsyFormStep.focus": { once: (it) => it.focus(true) },
  "JsyGuidedForm.requestStep": {
    still: (it) => it.requestStep("unknown"),
    once: (it) => it.requestStep("summary"),
  },
  "JsyGuidedForm.requestReview": { once: (it) => it.requestReview() },
  "JsyGuidedForm.finishReview": {
    still: (it) => it.finishReview({ stepId: "paper", revision: "1" }),
  },
  "JsyGuidedForm.cancel": { still: (it) => it.cancel() },
  "JsyGuidedForm.focusError": { once: (it) => it.focusError() },
  "JsyMultiSelect.focus": { once: (it) => it.focus() },
  "JsyMultiSelect.reset": { still: (it) => it.reset() },
  "JsyQuantity.focus": { once: (it) => it.focus() },
  "JsyQuantity.reset": { still: (it) => it.reset() },
  "JsyQuantity.read": { asks: (it) => it.read() },
  "JsySearchSelect.focus": { once: (it) => it.focus() },
  "JsySearchSelect.reset": { still: (it) => it.reset() },
  "JsySearchSelect.close": { still: (it) => it.close() },
  "JsyLongTable.show": { still: (it) => it.show("unknown"), once: (it) => it.show("r800") },
  "JsyTagField.focus": { once: (it) => it.focus() },
  "JsyTagField.reset": { still: (it) => it.reset() },
  "JsyFormSession.load": {
    of: "session",
    still: (it, page) => it.load(page.record),
    once: (it) => it.load({ name: "Fulmar" }),
  },
  "JsyFormSession.save": { of: "session", still: (it) => it.save() },
  "JsyFormSession.discard": {
    of: "session",
    still: (it) => it.discard(),
    // Typed and taken back again. The words are the same, only the object is new.
    before: (_, page) => page.draft.set({ ...page.record }),
  },
  "JsyFormSession.keepMine": { of: "session", still: (it) => it.keepMine() },
  "JsyFormSession.useTheirs": { of: "session", still: (it) => it.useTheirs() },
  "JsyFormSession.canLeave": { of: "session", still: (it) => it.canLeave() },
  "JsySettingValue.choose": {
    of: "light",
    still: (it) => it.choose(false),
    once: (it) => it.choose(true),
    again: (it) => it.choose(true),
  },
  "JsyDescribedForm.set": {
    of: "described",
    still: [(it) => it.set("host", "north"), (it) => it.set("port", null)],
    once: (it) => it.set("port", 80),
    again: (it) => it.set("port", 80),
  },
  "JsyDescribedForm.check": {
    of: "described",
    // Each check that finds a problem leads to it again.
    once: (it) => it.check(),
  },
  "JsyUploadQueue.add": {
    of: "queue",
    still: (it) => it.add([]),
    once: (it) => it.add([file("tide.txt")]),
  },
  "JsyUploadQueue.cancel": { of: "queue", still: (it) => it.cancel(99) },
  "JsyUploadQueue.cancelAll": { of: "queue", still: (it) => it.cancelAll() },
  "JsyUploadQueue.retry": { of: "queue", still: (it) => it.retry(99) },
  "JsyUploadQueue.retryAll": { of: "queue", still: (it) => it.retryAll() },
  "JsyUploadQueue.remove": { of: "queue", still: (it) => it.remove(99) },
  "JsyUploadQueue.clear": { of: "queue", still: (it) => it.clear() },

  "JsyEmbed.play": { once: (it) => it.play() },
  "JsyEmbed.pause": { still: (it) => it.pause() },
  "JsyEmbed.seek": { still: (it) => it.seek(-1), once: (it) => it.seek(12) },
  "JsyEmbed.focus": { still: (it) => it.focus() },
  "JsyImageViewer.image": { asks: (it) => it.image("teal") },
  "JsyImageViewer.open": { still: (it) => it.open({ ...press }, "teal") },
  "JsyPlayer.focus": { still: (it) => it.focus() },
  "JsyPlayer.seek": { still: (it) => it.seek(-1), once: (it) => it.seek(12) },
  "JsyPlayer.pause": { still: (it) => it.pause() },
  "JsyPlayer.play": { once: (it) => it.play() },
  "JsyProgrammeQueue.findCurrent": { once: (it) => it.findCurrent() },
  "JsyProgrammeQueue.cancel": { still: (it) => it.cancel() },
  "JsyLogBuffer.append": {
    of: "buffer",
    still: (it) => it.append([]),
    once: (it) => it.append([{ text: "Tide turns" }]),
  },
  "JsyLogBuffer.clear": { of: "buffer", still: (it) => it.clear() },
  "JsyTrend.selectSample": {
    still: (it) => it.selectSample({ seriesId: "", sampleId: "unknown" }),
    once: (it) => it.selectSample({ seriesId: "", sampleId: "a" }),
  },

  "JsyComment.focus": { once: (it) => it.focus() },
  "JsyComposer.focus": { once: (it) => it.focus() },
  "JsyComposer.unsaved": { asks: (it) => it.unsaved() },
  "JsyNewPassword.focus": { once: (it) => it.focus() },
  "JsyOneTimeCode.focus": { once: (it) => it.focus() },
  "JsyPassword.focus": { once: (it) => it.focus() },
  "JsyRecoveryCodes.canLeave": { still: (it) => it.canLeave() },
  "JsyShowPassword.show": { once: (it) => it.show() },
  "JsyShowPassword.hide": { still: (it) => it.hide() },
  "JsyPreview.start": { once: (it) => it.start() },
  "JsyPreview.stop": { still: (it) => it.stop() },
  "JsyShortForm.restart": { still: (it) => it.restart() },
};

let Page;
before(async () => {
  prepareTestDom();
  globalThis.ResizeObserver ??= window.ResizeObserver;
  const load = await compile("tests/parts/tsconfig.json", "commands");
  Page = (await load("commands.js")).Commands;
});

const written = [];
let inside = false;
const previous = setPostSignalSetFn((node) => {
  if (inside) written.push(`a signal, now ${inspect(node.value, { depth: 1 })}`);
  previous?.(node);
});
after(() => setPostSignalSetFn(previous));
afterEach(() => TestBed.resetTestingModule());

function open() {
  const entries = new Map([["parts-display", '{"theme":"teal"}']]);
  // An application may keep its entries in signals.
  const revision = signal(0);
  const store = {
    read(key) {
      revision();
      return entries.get(key) ?? null;
    },
    write(key, value) {
      if (inside) written.push(`"${key}" in the store`);
      if (value === null) entries.delete(key);
      else entries.set(key, value);
    },
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      library.provideJsyPreferences({ key: "parts-display" }),
      library.provideJsyConsent({
        purposes: [
          { id: "films", label: "Films" },
          { id: "visits", label: "Counting visits" },
        ],
      }),
      library.provideJsyProof(() => ({ wanted: () => null, check: async () => {} })),
      { provide: library.JSY_STORE, useValue: store },
    ],
  });
  const fixture = TestBed.createComponent(Page);
  const page = fixture.componentInstance;
  page.notify.show({ id: "first", title: "One" });
  page.message = page.notify.show({ id: "second", title: "Uploading" });
  return { fixture, page };
}

function find({ fixture, page }, name) {
  const { of } = calls[name];
  if (of) return page[of];
  const type = library[name.split(".")[0]];
  if (type === library.JsySelection) return library.JsySelection.of(["one"]);
  const element = fixture.debugElement.query(By.directive(type));
  return element ? element.injector.get(type) : TestBed.inject(type);
}

/** Calls it in an effect and lets the application come to rest. */
async function inEffect(fixture, call) {
  let runs = 0;
  let problem = null;
  written.length = 0;
  const watch = TestBed.runInInjectionContext(() =>
    effect(() => {
      runs += 1;
      if (runs > 5 || problem) return;
      inside = true;
      try {
        call();
      } catch (error) {
        problem = error;
      } finally {
        inside = false;
      }
    }),
  );
  TestBed.tick();
  const reads = watch[SIGNAL].producers !== undefined;
  await fixture.whenStable();
  TestBed.tick();
  watch.destroy();
  if (problem) throw problem;
  return { runs, reads, written: [...written] };
}

test("every public method is in the list", () => {
  const listed = Object.keys(calls).filter(
    (name) => !calls[name].of || library[name.split(".")[0]],
  );
  assert.deepEqual([...publicMethods()].sort(), listed.sort());
});

for (const [name, { before, once, again, still = [], asks }] of Object.entries(calls))
  test(name, async () => {
    const place = open();
    await place.fixture.whenStable();
    const target = find(place, name);
    before?.(target, place.page);
    const run = (call) => inEffect(place.fixture, () => void call(target, place.page));
    if (asks) assert.deepEqual((await run(asks)).written, []);
    const quiet = { runs: 1, reads: false, written: [] };
    for (const call of [still].flat()) assert.deepEqual(await run(call), quiet, String(call));
    if (once) {
      const { runs, reads } = await run(once);
      assert.deepEqual({ runs, reads }, { runs: 1, reads: false }, String(once));
    }
    if (again) assert.deepEqual(await run(again), quiet, `${again}, a second time`);
  });
