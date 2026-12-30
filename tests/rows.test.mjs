import assert from "node:assert/strict";
import test from "node:test";
import { computed, signal, untracked } from "@angular/core";
import { arrange } from "../projects/jsy-angular/src/data/arrange.ts";
import { nextPlace, placesOf, SPARE_ROWS } from "../projects/jsy-angular/src/row-range.ts";
import { RowWindow } from "../projects/jsy-angular/src/row-window.ts";
import { rowSearch } from "../projects/jsy-angular/src/search-text.ts";

/** Numbers that look random and are the same in every run. */
const chance = (seed) => () => {
  seed = (seed * 48_271) % 2_147_483_647;
  return seed / 2_147_483_647;
};

/** Does with a list what a browser does with nodes, and notes what happened to the kept one. */
function arranged(drawn, wanted, kept) {
  const nodes = drawn.map((key) => ({ key }));
  const before = nodes.find(({ key }) => key === kept);
  let touched = 0;
  const watch = (node) => {
    if (node === before) touched += 1;
  };
  arrange(drawn, wanted, kept, {
    remove: (at) => watch(nodes.splice(at, 1)[0]),
    move: (from, to) => {
      const [node] = nodes.splice(from, 1);
      watch(node);
      nodes.splice(to, 0, node);
    },
    insert: (key, at) => nodes.splice(at, 0, { key }),
  });
  return { keys: nodes.map(({ key }) => key), touched, nodes, before };
}

test("the drawn rows become the wanted ones and the row with the focus stays where it is", () => {
  const next = chance(7);
  const some = () => {
    const keys = Array.from({ length: 12 }, (_, index) => `r${index}`).filter(() => next() > 0.4);
    for (let at = keys.length - 1; at > 0; at -= 1) {
      const other = Math.floor(next() * (at + 1));
      [keys[at], keys[other]] = [keys[other], keys[at]];
    }
    return keys;
  };
  let both = 0;
  for (let run = 0; run < 3000; run += 1) {
    const drawn = some();
    const wanted = some();
    const kept = drawn[Math.floor(next() * drawn.length)] ?? null;
    const { keys, touched } = arranged(drawn, wanted, kept);
    assert.deepEqual(keys, wanted);
    if (!wanted.includes(kept)) continue;
    both += 1;
    assert.equal(touched, 0, `${kept} moved from ${drawn} to ${wanted}`);
  }
  assert.ok(both > 1000);
});

test("a row that is drawn already keeps its node", () => {
  const { keys, nodes, before } = arranged(["a", "b", "c"], ["c", "x", "b"], "b");
  assert.deepEqual(keys, ["c", "x", "b"]);
  assert.equal(nodes[2], before);
});

test("a search goes to the next place and after the last one to the first", () => {
  const places = placesOf([4, 9, 30]);
  assert.equal(nextPlace(places, 3, 1), 0);
  assert.equal(nextPlace(places, 4, 1), 1);
  assert.equal(nextPlace(places, 30, 1), 0);
  assert.equal(nextPlace(places, 30, -1), 1);
  assert.equal(nextPlace(places, 10, -1), 1);
  assert.equal(nextPlace(places, 4, -1), 2);
});

test("a search finds every word in any order, without accents and capitals", () => {
  const search = rowSearch(({ text }) => text);
  const rows = ["Zürich harbour", "Harbour gate", "Gate of Zurich"].map((text) => ({ text }));
  const found = (query) => rows.filter(search(query) ?? (() => false)).map(({ text }) => text);
  assert.deepEqual(found("ZURICH"), ["Zürich harbour", "Gate of Zurich"]);
  assert.deepEqual(found("gate har"), ["Harbour gate"]);
  assert.equal(search("  "), null);
});

/**
 * A list as a browser shows it: rows of different height in a box that scrolls. `render` does what
 * Angular does after a change, until nothing changes any more.
 */
function page({
  count = 5000,
  height = 400,
  heightOf = (row) => 20 + ((row * 37) % 5) * 15,
  // Browsers move a list by whole pixels when the screen has one pixel for each.
  moved = (place) => place,
} = {}) {
  const total = signal(count);
  const newest = signal(false);
  const order = signal((place) => place);
  const box = { top: 100, scrolled: 0 };
  let drawn = { first: 0, last: 0, before: 0, after: 0 };
  let larger = 1;
  let scrolls = 0;
  let pushed = 0;
  let brought = null;
  const heights = () => {
    const all = [];
    for (let place = drawn.first; place < drawn.last; place += 1)
      all.push(heightOf(untracked(order)(place)) * larger);
    return all;
  };
  const content = () => drawn.before + heights().reduce((a, b) => a + b, 0) + drawn.after;
  const clamp = () => {
    const before = box.scrolled;
    box.scrolled = Math.max(0, Math.min(content() - height, box.scrolled));
    return box.scrolled !== before;
  };
  const rows = () => {
    let top = box.top - box.scrolled + drawn.before;
    return heights().map((own) => {
      const row = { top, bottom: top + own, height: own };
      top += own;
      return {
        getBoundingClientRect: () => row,
        // The box of this page stands in the window as a whole, so only the row is noted.
        scrollIntoView: ({ block }) => {
          brought = { block, top: row.top - box.top };
        },
      };
    });
  };
  const holder = { style: {} };
  const list = new RowWindow({
    count: total,
    fresh: total,
    rows,
    view: () => ({ top: box.top, bottom: box.top + height }),
    following: newest,
    content: () => holder,
    origin: () => box.top - box.scrolled,
    scroll: (by) => {
      scrolls += 1;
      box.scrolled = moved(box.scrolled + by);
      clamp();
    },
  });
  let times = 0;
  // Like the effect of a control, it runs again only when something changed that settle() has read.
  const effect = computed(() => {
    list.settle();
    times += 1;
    return times;
  });
  const render = () => {
    for (let turn = 0; turn < 20; turn += 1) {
      drawn = list.range();
      if (clamp()) pushed += 1;
      const before = times;
      effect();
      if (times === before) return;
    }
    assert.fail("The list draws itself again and again");
  };
  render();
  list.resize();
  render();
  return {
    list,
    total,
    order,
    render,
    scroll(by) {
      box.scrolled += by;
      clamp();
      list.follow();
      render();
    },
    to(share) {
      this.scroll(share * (content() - height) - box.scrolled);
    },
    /** Another width or larger text. The browser changes the rows first and tells it afterwards. */
    resize(share) {
      larger = share;
      clamp();
      list.resize();
      render();
    },
    /** Stands at the last row and goes along with new ones, like a log, until somebody reads. */
    end() {
      newest.set(true);
      render();
      box.scrolled = content();
      clamp();
    },
    read() {
      list.start.set(list.range().first);
      newest.set(false);
      render();
    },
    seen: () => list.visible(),
    /** Where the upper edge of this row stands in the box. */
    top: (place) => rows()[place - drawn.first].getBoundingClientRect().top - box.top,
    drawn: () => drawn,
    scrolls: () => scrolls,
    /** How often a list that got shorter for a moment took the place away from whoever scrolls. */
    pushed: () => pushed,
    holder,
    brought: () => brought,
    /** Rows cover the whole box, so nobody sees an empty place. */
    full() {
      const all = rows().map((row) => row.getBoundingClientRect());
      return all[0].top <= box.top && all.at(-1).bottom >= box.top + height;
    },
  };
}

test("scrolling in small steps shows each row once, and no empty place", () => {
  const view = page();
  let last = view.seen();
  for (let step = 0; step < 400; step += 1) {
    const before = view.seen();
    view.scroll(150);
    const now = view.seen();
    assert.ok(view.full(), `An empty place after step ${step}`);
    // 150 pixels are at most eight of the lowest rows.
    assert.ok(
      now.first >= before.first && now.first <= before.first + 8,
      `${before.first} ${now.first}`,
    );
    last = now;
  }
  assert.ok(last.first > 1000);
  assert.ok(view.drawn().last - view.drawn().first < 4 * SPARE_ROWS);
  // The way back comes to the first row, although the space before was only an estimate.
  for (let step = 0; step < 500 && view.seen().first; step += 1) {
    view.scroll(-150);
    assert.ok(view.full());
  }
  assert.deepEqual(view.seen().first, 0);
});

test("what someone reads moves by what they scroll and by nothing else", () => {
  // The estimate comes from the first rows, and many of the next ones are higher.
  const heightOf = (row) => (row > 100 && row < 300 ? 90 : 20) + ((row * 37) % 5) * 15;
  const view = page({ heightOf });
  view.to(0.5);
  let redrawn = 0;
  const go = (by) => {
    const { first, last } = view.seen();
    const row = by > 0 ? last : first;
    const place = view.top(row);
    const before = view.drawn().first;
    view.scroll(by);
    if (view.drawn().first !== before) redrawn += 1;
    const moved = view.top(row) - place;
    assert.ok(Math.abs(moved + by) < 1.5, `Row ${row} moved by ${moved} and not by ${-by}`);
  };
  for (let step = 0; step < 100; step += 1) go(90);
  for (let step = 0; step < 100; step += 1) go(-90);
  assert.ok(redrawn > 4);
  // Near the start no space is left that could give way, and the box itself has to move.
  view.list.show(250);
  view.render();
  while (view.drawn().first) go(-90);
  while (view.seen().first > 5) go(-90);
});

test("the way up from the last row goes on, also through rows that are lower than usual", () => {
  // The first rows give the estimate, so the space stands for more than the last rows take.
  const view = page({ heightOf: (row) => (row < 1000 ? 90 : 24) });
  view.end();
  view.read();
  const before = view.pushed();
  const first = view.drawn().first;
  for (let step = 0; step < 300; step += 1) {
    const row = view.seen().last;
    const place = view.top(row);
    view.scroll(-11);
    assert.ok(Math.abs(view.top(row) - place - 11) < 1.5, `Row ${row} after step ${step}`);
  }
  assert.ok(view.drawn().first < first - 50);
  assert.equal(view.pushed(), before, "The browser moved the list by itself");
  // Safari would hold the rows too, and every such correction ends the movement of a wheel.
  assert.equal(view.holder.style.overflowAnchor, "none");
});

test("a jump shows the rows that belong to the place, and the end is the last row", () => {
  const view = page({ count: 50_000 });
  view.to(0.5);
  assert.ok(view.full());
  assert.ok(Math.abs(view.seen().first - 25_000) < 1500, `${view.seen().first}`);
  view.to(1);
  view.to(1);
  assert.equal(view.seen().last, 49_999);
  view.to(0);
  assert.equal(view.seen().first, 0);
});

test("a row comes into view from anywhere, also one that is not drawn", () => {
  const view = page({ count: 50_000 });
  for (const place of [49_999, 3, 25_000, 25_003, 0]) {
    view.list.show(place);
    view.render();
    const { first, last } = view.seen();
    assert.ok(first <= place && place <= last, `${place} is not between ${first} and ${last}`);
    assert.ok(view.full());
    // The page around the box comes along, as far as it has to.
    assert.equal(view.brought().block, "nearest");
    assert.equal(view.brought().top, view.top(place));
  }
  // A row that is in view stays where it is.
  view.list.show(20_000, "reading");
  view.render();
  assert.ok(view.seen().first < 20_000);
  view.scroll(60);
  const before = view.seen();
  view.list.show(20_000, "reading");
  view.render();
  assert.deepEqual(view.seen(), before);
});

test("a movement that the browser reports late does not take the wanted row away", () => {
  const view = page({ count: 50_000 });
  for (const place of [49_999, 0, 25_000]) {
    view.list.show(place);
    // The row before was reached with a movement, and its event comes only now.
    view.list.follow();
    view.render();
    const { first, last } = view.seen();
    assert.ok(first <= place && place <= last, `${place} is not between ${first} and ${last}`);
  }
  // Afterwards the list follows as before.
  view.to(0);
  assert.equal(view.seen().first, 0);
  assert.ok(view.full());
});

test("a row keeps its distance from the edge when others come before it", () => {
  const view = page();
  view.to(0.4);
  const { first, offset } = view.seen();
  view.total.set(5003);
  view.order.set((place) => (place < 3 ? 6000 + place : place - 3));
  view.list.hold(first + 3, offset);
  view.render();
  const now = view.seen();
  assert.equal(now.first, first + 3);
  assert.ok(Math.abs(now.offset - offset) < 1.5);
});

test("rows that get another height leave what somebody reads where it is", () => {
  for (const place of [0, 1, 2500, 4999])
    for (const share of [1.3, 3, 0.7]) {
      const view = page();
      view.list.show(place);
      view.render();
      for (const now of [share, 1]) {
        const before = view.seen();
        view.resize(now);
        const { first, last, hidden } = view.seen();
        assert.ok(view.full(), `An empty place at row ${place} with ${now}`);
        // At the end lower rows leave room, so the last one moves down to the edge.
        if (before.last === 4999 && now < 1) assert.equal(last, 4999);
        else {
          assert.equal(first, before.first, `Row ${place} with ${now}`);
          assert.ok(Math.abs(hidden - before.hidden) < 0.06, `${hidden}, before ${before.hidden}`);
        }
      }
    }
});

test("a row does not slip away while someone pulls at the edge of the window", () => {
  for (const moved of [Math.floor, Math.ceil]) {
    const view = page({ moved, heightOf: (row) => 41.3 + ((row * 37) % 5) * 9.1 });
    view.list.show(2500);
    view.render();
    view.scroll(-7);
    const before = view.seen();
    for (let step = 0; step < 60; step += 1) view.resize(step % 2 ? 1 : 1.013);
    const { first, offset } = view.seen();
    assert.equal(first, before.first);
    assert.ok(Math.abs(offset - before.offset) < 1, `${offset} pixels, before ${before.offset}`);
  }
});

test("rows that get another height do not take away a row that was asked for", () => {
  const view = page({ count: 50_000 });
  view.list.show(25_000);
  view.resize(1.5);
  const { first, last } = view.seen();
  assert.ok(first <= 25_000 && 25_000 <= last, `25000 is not between ${first} and ${last}`);
});

test("a log that goes along with its newest lines stays there when they get another height", () => {
  const view = page();
  view.end();
  view.resize(1.5);
  view.end();
  assert.equal(view.seen().last, 4999);
  view.read();
  const before = view.seen();
  view.resize(1);
  assert.equal(view.seen().last, 4999);
  view.resize(1.5);
  assert.ok(view.seen().first <= before.last);
  assert.ok(view.full());
});

test("a short list draws all its rows and leaves no space", () => {
  const view = page({ count: 12 });
  assert.deepEqual(view.drawn(), { first: 0, last: 12, before: 0, after: 0 });
});
