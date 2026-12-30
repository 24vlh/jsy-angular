import assert from "node:assert/strict";
import test from "node:test";
import { computed, signal } from "@angular/core";
import { kept, keptChoice, keptFields } from "../projects/jsy-angular/src/forms/kept.ts";

test("a changed value stays, and an untouched one follows", () => {
  const server = signal("Bergen");
  const place = kept(server);
  server.set("Brest");
  assert.equal(place(), "Brest");
  place.set("Bristol");
  server.set("Bergen");
  assert.equal(place(), "Bristol");
  // Whoever writes back what is given has changed nothing.
  place.set("Bergen");
  server.set("Malmö");
  assert.equal(place(), "Malmö");
});

test("another subject starts with what is given for it", () => {
  const record = signal({ id: 1, name: "North" });
  const name = kept(() => record().name, { subject: () => record().id });
  name.set("Mine");
  record.set({ id: 1, name: "South" });
  assert.equal(name(), "Mine");
  record.set({ id: 2, name: "East" });
  assert.equal(name(), "East");
});

test("each field of a record is kept for itself", () => {
  const server = signal({ name: "North", channel: "12", tags: ["a"] });
  const values = keptFields(server);
  values.update((now) => ({ ...now, name: "Mine" }));
  server.set({ name: "South", channel: "16", tags: ["a"] });
  assert.deepEqual(values(), { name: "Mine", channel: "16", tags: ["a"] });
  // A field that comes later is filled, and one that is gone does not stay behind.
  server.set({ name: "South", channel: "16", power: 5 });
  assert.deepEqual(values(), { name: "Mine", channel: "16", power: 5 });
});

test("the same answer again draws nothing", () => {
  const server = signal({ name: "North", tags: ["a"] });
  const values = keptFields(server);
  const list = kept(() => server().tags);
  let drawn = 0;
  const view = computed(() => {
    drawn++;
    return [values(), list()];
  });
  view();
  server.set({ name: "North", tags: ["a"] });
  view();
  assert.equal(drawn, 1);
});

test("a choice stays while it is offered and never jumps by itself", () => {
  const drives = signal(["a", "b"]);
  const drive = keptChoice(drives, ([first]) => first);
  assert.equal(drive(), "a");
  // Nobody chose "a", but a button beside it may already say so.
  drives.set(["c", "a", "b"]);
  assert.equal(drive(), "a");
  drive.set("b");
  drives.set(null);
  assert.equal(drive(), "b");
  drives.set(["c", "b"]);
  assert.equal(drive(), "b");
  drives.set(["c"]);
  assert.equal(drive(), "c");
  drives.set([]);
  assert.equal(drive(), null);
});

test("a choice that is gone leaves nothing when no other one may take its place", () => {
  const drives = signal(["a"]);
  const drive = keptChoice(drives, () => null);
  assert.equal(drive(), null);
  drive.set("a");
  drives.set(["b"]);
  assert.equal(drive(), null);
  // What is not offered cannot be the usual one.
  assert.equal(keptChoice(drives, () => "z")(), null);
});
