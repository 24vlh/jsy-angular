import assert from "node:assert/strict";
import { test } from "node:test";
import { empty, lifetime } from "../projects/panel-pilot/src/panel.ts";
import { sample } from "../projects/panel-pilot/src/simulator.ts";
import {
  assess,
  checkLifetime,
  reportCertificate,
  sampleSignIn,
  scopes,
} from "../projects/panel-pilot/src/trust-state.ts";

const t = 100_000_000;
const gateway = sample(empty, t, "normal", "none");
const first = reportCertificate(null, gateway, "renewed", t);
const observe = (state, scope, result = "confirmed", at = t + 2) => ({
  ...state,
  observations: { ...state.observations, [scope]: sampleSignIn(state, gateway, scope, result, at) },
});
const read = (state, at = t + 5, report = gateway) => assess(state, report, at, lifetime);
const backup = { device: gateway.device, boot: gateway.boot, at: t + 1, available: true };
const both = observe(observe(first, "local"), "outside");
const ready = { ...both, fallback: backup };
const addresses = (state) => read(state).routes.map((row) => row.address);

test("local sign-in and on-site help cannot stand in for an outside observation", () => {
  assert.equal(read(first).count, 0);
  assert.equal(read(both).ready, false);
  assert.equal(read(ready).ready, true);
  assert.deepEqual(addresses(ready), ["dock.example", "passage.example"]);
  for (const result of ["denied", "unavailable", "wrong", "mismatch"]) {
    const failed = observe(ready, "outside", result, t + 4);
    assert.deepEqual(addresses(failed), ["dock.example", null]);
    assert.equal(read(failed).ready, false);
  }
  for (const invalid of [
    { available: false },
    { device: "GW-08" },
    { boot: 90 },
    { at: t + 6 },
    { at: t - checkLifetime },
  ])
    assert.equal(read({ ...ready, fallback: { ...backup, ...invalid } }).ready, false);
});

test("renewal withdraws both addresses until each route independently confirms the replacement", () => {
  const changed = reportCertificate(ready, gateway, "renewed", t + 3);
  assert.equal(read(changed).count, 1);
  assert.deepEqual(addresses(changed), [null, null]);
  assert.deepEqual(addresses({ ...changed, observations: ready.observations }), [null, null]);
  const after = observe(changed, "outside", "confirmed", t + 4);
  assert.deepEqual(addresses(after), [null, "passage.example"]);
  assert.ok(read(observe(after, "local", "confirmed", t + 4)).ready);
});

test("a missing or invalid destination never falls back to a constructed address", () => {
  const partial = reportCertificate(ready, gateway, "partial", t + 3);
  const updated = observe(
    observe(partial, "local", "confirmed", t + 4),
    "outside",
    "confirmed",
    t + 4,
  );
  assert.deepEqual(addresses(updated), ["dock.example", null]);
  assert.equal(read(updated).routes[1].allowed, false);
  for (const address of [
    "",
    "dock.example",
    "other.example",
    "passage.example/path",
    "passage.example:8443",
  ]) {
    const state = {
      ...ready,
      certificate: {
        ...ready.certificate,
        destinations: { ...ready.certificate.destinations, outside: address },
      },
    };
    assert.equal(addresses(observe(state, "outside"))[1], null);
  }
});

test("a route needs the right scope, source, boot, certificate, address and observation time", () => {
  for (const scope of scopes) {
    const sample = ready.observations[scope];
    for (const change of [
      { source: "Unknown" },
      { scope: "another" },
      { device: "GW-08" },
      { boot: 0 },
      { serial: 0 },
      { address: "moved.example" },
      { observedAt: t - 1 },
      { observedAt: t + 10 },
    ]) {
      const altered = {
        ...ready,
        observations: { ...ready.observations, [scope]: { ...sample, ...change } },
      };
      assert.equal(read(altered).ready, false);
      assert.equal(addresses(altered)[scopes.indexOf(scope)], null);
    }
  }
});

test("certificate, gateway and check expiry each withdraw access evidence", () => {
  for (const scenario of ["missing", "expired"]) {
    const state = reportCertificate(ready, gateway, scenario, t + 3);
    const stale = { ...state, observations: ready.observations };
    assert.deepEqual(addresses(stale), [null, null]);
    assert.ok(read(stale).routes.every((row) => !row.allowed));
  }
  for (const bad of [
    { device: "GW-08" },
    { serial: 0 },
    { issuedAt: t + 10 },
    { expiresAt: t + 5 },
  ]) {
    assert.deepEqual(addresses({ ...ready, certificate: { ...ready.certificate, ...bad } }), [
      null,
      null,
    ]);
  }
  assert.equal(read(ready, t + checkLifetime).ready, true);
  assert.equal(read(ready, t + checkLifetime + 1).ready, false);
  assert.equal(read(ready, t + checkLifetime + 2).count, 0);
  for (const change of [{ boot: 43 }, { observedAt: t - lifetime }, { access: "checking" }]) {
    const result = read(ready, t + 4, { ...gateway, ...change });
    assert.equal(result.count, 0);
    assert.ok(result.routes.every((row) => !row.allowed && !row.address));
  }
});
