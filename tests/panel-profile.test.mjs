import assert from "node:assert/strict";
import { test } from "node:test";
import { empty, lifetime } from "../projects/panel-pilot/src/panel.ts";
import {
  approveProfile,
  clientSettings,
  deadline,
  defaults,
  differences,
  draftFor,
  initialProfile,
  issue,
  observeRole,
  restoreProfile,
  roleLifetime,
  roles,
  sampleRole,
  validate,
} from "../projects/panel-pilot/src/profile-state.ts";
import { sample } from "../projects/panel-pilot/src/simulator.ts";

const t = 500000;
const gateway = sample(empty, t, "normal", "none");
const initial = initialProfile(gateway);
const draft = draftFor(defaults);
const read = (profile, at = t + 100, g = gateway) =>
  clientSettings(profile, g, at, g.observedAt + lifetime);
const request = {
  sequence: gateway.sequence,
  revision: 1,
  replace: false,
  settings: { ...defaults, relayPort: 4400, publicHost: "coast.example" },
};
const apply = (profile, change = request, at = t + 1) =>
  approveProfile(profile, gateway, change, at, t + lifetime);
const changed = apply(initial);
const check = (profile, role, condition = "current", at = t + 2) =>
  observeRole(profile, gateway, role, sampleRole(profile, gateway, role, condition, at), at);

test("blank ports restore defaults, a blank label clears and the credential stays private", () => {
  const edited = validate({
    ...draft,
    label: "  ",
    directoryPort: "",
    relayPort: "  ",
    publicHost: "unused.example",
  });
  assert.deepEqual(edited.settings, { ...defaults, label: "" });
  assert.equal(edited.replace, false);
  assert.equal(validate({ ...draft, credential: "short" }).valid, false);
  const replacement = validate({ ...draft, credential: "replace" });
  assert.equal(replacement.replace, true);
  assert.deepEqual(replacement.settings, defaults);
  assert.ok(apply(initial, { ...request, settings: defaults, replace: true }).verifying);
  assert.equal(differences({ ...defaults, label: "No label" }, edited.settings).length, 1);
});

test("inapplicable branches cannot reach a review, stored profile or output", () => {
  const raw = { ...draft, access: "public", publicHost: "Coast.example" };
  const external = validate(raw);
  assert.equal(external.settings.publicHost, "coast.example");
  const local = validate({ ...raw, access: "local" });
  assert.equal(Object.hasOwn(local.settings, "publicHost"), false);
  assert.doesNotMatch(
    JSON.stringify(differences(external.settings, local.settings)),
    /coast.example/,
  );
  const active = check(check(changed, "Relay"), "Directory");
  const reverted = apply(active, { ...request, revision: 2, settings: local.settings }, t + 5);
  assert.doesNotMatch(JSON.stringify(reverted), /coast.example/);
  assert.doesNotMatch(
    read(check(check(reverted, "Directory", "current", t + 6), "Relay", "current", t + 7)),
    /coast.example/,
  );
  for (const publicHost of [
    "",
    "gw-07.example",
    "host.test",
    "a/b.example",
    "-a.example",
    "a.example:8080",
  ]) {
    assert.ok(validate({ ...raw, publicHost }).errors.publicHost);
  }
  for (const relayPort of ["0", "-1", "1.5", "4100", "65536", "1e4"])
    assert.ok(validate({ ...draft, relayPort }).errors.relayPort);
});

test("only both current observations for the changed revision release client settings", () => {
  assert.equal(read(changed), null);
  for (const first of roles) {
    const waiting = check(changed, first);
    assert.ok(waiting.verifying);
    const reopened = restoreProfile(structuredClone(waiting), t + 3);
    assert.deepEqual(reopened, waiting);
    assert.equal(read(reopened), null);
    const next = check(reopened, first === "Relay" ? "Directory" : "Relay", "current", t + 4);
    assert.equal(next.verifying, false);
    assert.deepEqual(JSON.parse(read(next)), {
      label: "Harbour",
      access: "public",
      directory: "coast.example:4100",
      relay: "coast.example:4400",
    });
    assert.equal(read(next, t + 2 + roleLifetime), null);
    assert.equal(deadline(next, t + lifetime), t + 2 + roleLifetime);
  }
});

test("a stale, stopped, pending, drifted or invalid role withdraws the whole output", () => {
  for (const role of roles) {
    for (const condition of ["stale", "stopped", "pending", "drift", "invalid"]) {
      const invalid = check(initial, role, condition);
      assert.ok(issue(invalid, gateway, role, t + 3));
      assert.equal(read(invalid), null);
      assert.throws(() => apply(invalid, request, t + 4));
      assert.ok(read(check(invalid, role, "current", t + 5)));
    }
    const stopped = check(initial, role, "stopped", t + 50);
    const late = sampleRole(initial, gateway, role, "current", t + 10);
    assert.equal(read(observeRole(stopped, gateway, role, late, t + 60)), null);
  }
});

test("role identity, gateway boot, time, host and port must agree independently", () => {
  const report = initial.reports.Directory;
  for (const wrong of [
    { device: "GW-08" },
    { role: "Relay" },
    { boot: 41 },
    { revision: 0 },
    { observedAt: t + 1000 },
    { observedAt: t - 1 },
    { host: "other.example" },
    { port: 4101 },
  ]) {
    const profile = observeRole(initial, gateway, "Directory", { ...report, ...wrong }, t + 100);
    assert.equal(read(profile), null);
  }
  assert.equal(read(initial, t + 1, { ...gateway, access: "checking" }), null);
  assert.equal(read(initial, t + 1, { ...gateway, boot: 43 }), null);
  assert.equal(read(initial, t + lifetime), null);
});

test("approval rejects stale reviews, unrecognised values and pending or unchanged profiles", () => {
  for (const changes of [
    { revision: 2 },
    { sequence: 2 },
    { replace: "yes" },
    { settings: defaults },
    { settings: { ...defaults, extra: "unexpected" } },
  ]) {
    assert.throws(() => apply(initial, { ...request, ...changes }));
  }
  assert.throws(() => apply(changed));
  assert.throws(() => apply(initial, request, t + roleLifetime));
  assert.throws(() => restoreProfile({ ...initial, revision: 0 }, t + 2));
  assert.throws(() =>
    restoreProfile({ ...initial, settings: { ...defaults, unknown: true } }, t + 2),
  );
  assert.throws(() =>
    restoreProfile(
      { ...initial, reports: { ...initial.reports, Relay: initial.reports.Directory } },
      t + 2,
    ),
  );
});
