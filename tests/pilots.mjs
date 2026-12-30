// Works through the main path of both pilots without a browser. The browser tests cover the rest.
import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { compile, TestBed } from "./node-app.mjs";

const { TestbedHarnessEnvironment } = await import("@angular/cdk/testing/testbed");
const { signal } = await import("@angular/core");
const {
  JsyButtonHarness,
  JsyConfirmHarness,
  JsyDialogHarness,
  JsyMessageHarness,
  JsySelectionHarness,
  JsySidePanelHarness,
  prepareTestDom,
} = await import("@24vlh/jsy-angular/testing");
prepareTestDom();
globalThis.ResizeObserver ??= window.ResizeObserver;
const stored = new Map();
globalThis.sessionStorage = {
  getItem: (key) => stored.get(key) ?? null,
  setItem: (key, value) => stored.set(key, value),
  removeItem: (key) => stored.delete(key),
};
const address = { search: "", pathname: "/", hash: "" };
globalThis.location = address;
const write = (_state, _title, url) => {
  address.hash = url.includes("#") ? url.slice(url.indexOf("#")) : "";
};
globalThis.history = { pushState: write, replaceState: write };
const problems = [];
console.error = (...message) => problems.push(message.join(" "));
afterEach(() => {
  address.hash = "";
  TestBed.resetTestingModule();
  assert.deepEqual(problems.splice(0), []);
});

function open(component) {
  const fixture = TestBed.createComponent(component);
  const root = TestbedHarnessEnvironment.documentRootLoader(fixture);
  const button = (label) => root.getHarness(JsyButtonHarness.with({ label }));
  return {
    root,
    button,
    press: async (label) => (await button(label)).press(),
    /** Follows a link of the menu. This document has no address of its own, so the test tells the page. */
    async go(name) {
      const link = [...fixture.nativeElement.querySelectorAll("nav a")].find((node) =>
        node.textContent.trim().startsWith(name),
      );
      write(null, "", link.getAttribute("href"));
      window.dispatchEvent(new Event("hashchange"));
      await fixture.whenStable();
    },
    text: () => fixture.nativeElement.textContent.replace(/\s+/g, " "),
  };
}

test("the disk pilot connects the chosen disks, checks a lost reply and starts again", async () => {
  const load = await compile("projects/disk-pilot/tsconfig.json", "disk-pilot");
  const { PilotApp } = await load("app.js");
  const { PilotSession } = await load("session.js");
  const { apply, initial } = await load("recovery.js");
  // The connector answers as the simulated one does: Beacon is busy, the reply for Cinder is lost.
  const session = {
    state: signal(initial()),
    ready: signal(true),
    failed: signal(false),
    saving: signal(false),
    interrupt: signal(false),
    problem: signal(null),
    load: async () => false,
    idle: async () => {},
    async save(action) {
      const receipts = (attempt) =>
        attempt.rows.map(({ request }) => ({
          ...request,
          result: request.device === "NV-205" && !attempt.parent ? "busy" : "connected",
        }));
      let state = this.state();
      const known = state.attempts.find((attempt) => attempt.id === action.attempt);
      state = apply(state, known ? { ...action, receipts: receipts(known) } : action);
      if (action.kind === "submit") {
        const attempt = state.attempts.at(-1);
        const replies = receipts(attempt).filter(({ device }) => device !== "NV-306");
        state = apply(state, { kind: "deliver", attempt: attempt.id, receipts: replies });
      }
      this.state.set(state);
      return true;
    },
  };
  TestBed.overrideComponent(PilotApp, {
    set: { providers: [{ provide: PilotSession, useValue: session }] },
  });
  const { root, press, go, text } = open(PilotApp);
  const list = await root.getHarness(JsySelectionHarness);
  assert.deepEqual(await list.selected(), ["Atlas", "Beacon", "Cinder"]);
  await list.open("Delta");
  const panel = await root.getHarness(JsySidePanelHarness.with({ label: "Delta" }));
  assert.match(await panel.text(), /NV-407/);
  await panel.close();
  assert.equal(await panel.isOpen(), false);
  await press("Review connection");
  await press("Connect read-only");
  assert.match(text(), /3 requests recorded/);
  await press(/^Check receipt/);
  await press("Release Beacon");
  assert.match(text(), /Disk released\. Select it to review a retry\./);
  await go("Disks");
  assert.equal(await (await root.getHarness(JsySelectionHarness)).isDisabled("Atlas"), true);
  await press("Simulation controls");
  await press("Reset simulation");
  const question = await root.getHarness(JsyConfirmHarness.with({ label: /^Reset/ }));
  await question.confirm();
  assert.equal(await root.hasHarness(JsyConfirmHarness), false);
  assert.match(text(), /4 available/);
});

test("the control panel updates the service and signs out", async () => {
  const load = await compile("projects/panel-pilot/tsconfig.json", "panel-pilot");
  const { AccessApp } = await load("access.js");
  const { root, press, go, text } = open(AccessApp);
  await press("Review update");
  assert.equal(
    await (await root.getHarness(JsyDialogHarness.with({ label: "Update Relay" }))).isOpen(),
    true,
  );
  await press("Install update");
  await press("Check version");
  await press("Check version");
  assert.match(text(), /Relay 2\.5\.0 verified on GW-07\./);
  await go("Client profile");
  await press("Check Directory");
  await press("Check Relay");
  assert.match(text(), /2 of 2 verified/);
  await press("Edit profile from Relay");
  await press("Continue");
  assert.match(text(), /Choose how clients reach both services/);
  await press("Cancel edit");
  await go("Overview");
  await go("Account");
  await press("Refresh sessions");
  assert.equal(
    await root.hasHarness(JsyMessageHarness.with({ label: "Session list refreshed." })),
    true,
  );
  await press("Sign out");
  await (await root.getHarness(JsyConfirmHarness.with({ label: /^Sign out/ }))).confirm();
  assert.match(text(), /Sign in to the control panel/);
});
