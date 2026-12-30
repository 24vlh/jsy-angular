import assert from "node:assert/strict";
import test from "node:test";
import {
  developerIndex,
  developerProblem,
} from "../projects/jsy-angular/src/developer/developer-navigation.ts";

const link = (id) => Object.freeze({ id, href: `/book/${id}`, label: "Shared name" });
const group = (id, ...ids) =>
  Object.freeze({ id, label: "Chapter", links: Object.freeze(ids.map(link)) });
const view = (id, ...groups) => Object.freeze({ ...link(id), groups: Object.freeze(groups) });

test("view and chapter links select the owning view without changing the model", () => {
  const overview = view("home", group("index", "home", "setup"));
  const files = view("files", group("index", "config"));
  const index = developerIndex(Object.freeze([overview, files]));
  assert.equal(index.get("home"), overview);
  assert.equal(index.get("setup"), overview);
  assert.equal(index.get("config"), files);
  assert.equal(index.get("absent"), undefined);
  assert.deepEqual([...developerIndex([view("a"), view("b")]).keys()], ["a", "b"]);
});

test("one destination in two places is a mistake that names itself", () => {
  assert.equal(developerProblem([view("home", group("index", "home", "setup")), view("b")]), null);
  for (const input of [
    [view(" ")],
    [view("a"), view("a")],
    [view("a", group("group", "b")), view("b")],
    [view("b"), view("a", group("group", "b"))],
    [view("a", group("one", "x"), group("two", "x"))],
    [view("a", group("one", "x")), view("b", group("one", "x"))],
    [view("a", group("one", "x"), group("one", "y"))],
    [view("a", group("one", ""))],
    [view("a", group("one", "a", "a"))],
    [view("a", { ...group("one"), links: [{ ...link("a"), href: "/other" }] })],
  ]) {
    assert.ok(developerProblem(input), JSON.stringify(input));
    assert.doesNotThrow(() => developerIndex(input), "a finished site still opens");
  }
});
