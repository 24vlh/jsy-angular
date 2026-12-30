import assert from "node:assert/strict";
import test from "node:test";
import { signal } from "@angular/core";
import { setting } from "../projects/jsy-angular/src/forms/setting-state.ts";

/** A server that answers when the test says so. */
function station(first) {
  const says = signal(first);
  const asked = [];
  return {
    says,
    wishes: () => asked.map(({ wish }) => wish),
    save: (wish) =>
      new Promise((accept, refuse) => {
        asked.push({ wish, accept, refuse });
      }),
    async accept(number, value) {
      asked[number].accept(value);
      await settled();
    },
    async refuse(number, reason) {
      asked[number].refuse(reason);
      await settled();
    },
  };
}
const settled = () => new Promise((done) => setImmediate(done));
const seen = (one) => [one.value(), one.waiting(), one.late(), one.refused(), one.failure()];

test("a wish shows at once and counts when it is confirmed", async () => {
  const server = station(true);
  const lamp = setting({ value: server.says, save: server.save });
  assert.deepEqual(seen(lamp), [true, false, false, false, null]);
  lamp.choose(false);
  assert.deepEqual(seen(lamp), [false, true, false, false, null]);
  await server.accept(0);
  assert.deepEqual(seen(lamp), [false, false, false, false, null]);
  // The next reading decides again.
  server.says.set(false);
  assert.equal(lamp.value(), false);
  server.says.set(true);
  assert.equal(lamp.value(), true);
  // The value that counts already is no wish.
  lamp.choose(true);
  assert.deepEqual(server.wishes(), [false]);
});

test("the server can take something else than the wish", async () => {
  const server = station(10);
  const depth = setting({ value: server.says, save: server.save });
  depth.choose(12);
  await server.accept(0, 11);
  assert.deepEqual(seen(depth), [11, false, false, false, null]);
});

test("a refusal brings the earlier value back with the reason", async () => {
  const server = station(true);
  const lamp = setting({ value: server.says, save: server.save });
  lamp.choose(false);
  await server.refuse(0, new Error("The lamp is locked."));
  assert.deepEqual(seen(lamp), [true, false, false, true, "The lamp is locked."]);
  lamp.choose(false);
  assert.deepEqual(seen(lamp), [false, true, false, false, null]);
  // The words of a browser are not written for people.
  await server.refuse(1, new TypeError("Failed to fetch"));
  assert.deepEqual(seen(lamp), [true, false, false, true, null]);
  // Another value from the server makes the message old.
  server.says.set(false);
  assert.deepEqual(seen(lamp), [false, false, false, false, null]);
});

test("only the newest wish goes out after the one that waits", async () => {
  const server = station("a");
  const channel = setting({ value: server.says, save: server.save });
  for (const wish of ["b", "c", "d"]) channel.choose(wish);
  assert.deepEqual(server.wishes(), ["b"]);
  await server.refuse(0, new Error("No b."));
  // The refusal of a wish that nobody has any more is no news.
  assert.deepEqual(seen(channel), ["d", true, false, false, null]);
  assert.deepEqual(server.wishes(), ["b", "d"]);
  // Whoever goes back to what counts sends nothing.
  channel.choose("a");
  await server.refuse(1, new Error("No d."));
  assert.deepEqual(seen(channel), ["a", false, false, false, null]);
  assert.deepEqual(server.wishes(), ["b", "d"]);
});

test("without an answer the row says so, and a new wish goes out", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const server = station("a");
  const channel = setting({ value: server.says, save: server.save, patience: 1000 });
  channel.choose("b");
  t.mock.timers.tick(999);
  assert.equal(channel.late(), false);
  t.mock.timers.tick(1);
  assert.deepEqual(seen(channel), ["b", true, true, false, null]);
  channel.choose("c");
  assert.deepEqual(server.wishes(), ["b", "c"]);
  assert.deepEqual(seen(channel), ["c", true, false, false, null]);
  // The answer to the earlier wish comes after all and changes nothing.
  await server.refuse(0, new Error("No b."));
  assert.deepEqual(seen(channel), ["c", true, false, false, null]);
  await server.accept(1);
  assert.deepEqual(seen(channel), ["c", false, false, false, null]);
});

test("a reading can bring the news in place of the answer", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const server = station(false);
  const lamp = setting({ value: server.says, save: server.save, patience: 1000 });
  lamp.choose(true);
  t.mock.timers.tick(1000);
  assert.equal(lamp.late(), true);
  server.says.set(true);
  assert.deepEqual(seen(lamp), [true, false, false, false, null]);
});

test("another device starts with what counts there", async () => {
  const device = signal({ id: 1, on: true });
  const asked = [];
  const lamp = setting({
    value: () => device().on,
    subject: () => device().id,
    save: (wish) => new Promise((accept, refuse) => asked.push({ wish, accept, refuse })),
  });
  lamp.choose(false);
  device.set({ id: 2, on: true });
  assert.deepEqual(seen(lamp), [true, false, false, false, null]);
  // The first device still owes its answer. The second one does not wait for it.
  lamp.choose(false);
  assert.equal(asked.length, 2);
  asked[0].refuse(new Error("Locked."));
  await settled();
  assert.deepEqual(seen(lamp), [false, true, false, false, null]);
  asked[1].accept();
  await settled();
  assert.deepEqual(seen(lamp), [false, false, false, false, null]);
});
