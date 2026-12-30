import assert from "node:assert/strict";
import { test } from "node:test";
import { plotBars } from "../projects/jsy-angular/src/charts/bar-state.ts";
import {
  chartRows,
  chartScale,
  drawnValues,
  mostSeries,
  periodAt,
  periodLabels,
  placeOf,
  plotChart,
  seriesMarks,
} from "../projects/jsy-angular/src/charts/chart-state.ts";
import { sharesOf } from "../projects/jsy-angular/src/charts/share-state.ts";

const picture = (kind, periods, series, wanted = null) => {
  const marks = seriesMarks(series, wanted, kind);
  const rows = chartRows(periods, series, marks);
  return { marks, rows, plot: plotChart(kind, rows, series, marks) };
};
const twelve = Array.from({ length: 12 }, (_, index) => ({
  name: `Station ${index + 1}`,
  values: [index + 1, 10],
}));

test("a scale begins at zero and goes up in round steps", () => {
  assert.deepEqual(chartScale([3, 41]), { min: 0, max: 60, steps: [60, 40, 20, 0] });
  assert.deepEqual(chartScale([0.1, 0.3]).steps, [0.3, 0.2, 0.1, 0]);
  assert.deepEqual(chartScale([1.2, 2.9]).steps, [3, 2, 1, 0]);
  // Boats are counted in whole ones.
  assert.deepEqual(chartScale([1, 2]).steps, [2, 1, 0]);
  assert.deepEqual(chartScale([0, 0]).steps, [1, 0]);
  assert.deepEqual(chartScale([-7, 12]), { min: -10, max: 15, steps: [15, 10, 5, 0, -5, -10] });
  assert.deepEqual(chartScale([-4, -1]), { min: -4, max: 0, steps: [0, -1, -2, -3, -4] });
  for (const most of [0.007, 0.9, 1, 7, 99, 100, 101, 12_345, 6.02e23]) {
    const { max, steps } = chartScale([most]);
    assert.ok(max >= most && max <= most * 2.5 + 1, `${most} ends at ${max}`);
    assert.ok(steps.length >= 2 && steps.length <= 6, `${most} has ${steps.length} steps`);
    assert.equal(steps.at(-1), 0);
  }
});

test("a gap stays a gap in a line and never becomes zero", () => {
  const { plot } = picture(
    "lines",
    ["May", "June", "July", "August", "September"],
    [{ name: "Tagus", values: [10, null, 5, 0, 10] }],
  );
  assert.equal(plot.scale.max, 10);
  // A lone value has no line, so it is a dot. Zero is a value and lies on the lower edge.
  assert.equal(plot.lines[0].dots, "M0 0h.01");
  assert.equal(plot.lines[0].path.match(/M/g).length, 2);
  assert.ok(plot.lines[0].path.endsWith("M50 50 L75 100 L100 0"), plot.lines[0].path);
  assert.equal(plot.gaps, true);
  assert.equal(plot.zero, null);
});

test("a list that is too short and values that are no numbers leave gaps", () => {
  const { rows, plot } = picture(
    "columns",
    ["May", "June", "July"],
    [{ name: "Tagus", values: [4, Number.NaN] }],
  );
  assert.deepEqual(
    rows.map(({ values }) => values[0]),
    [4, null, null],
  );
  assert.deepEqual(
    plot.columns.columns.map(([part]) => part.kind),
    ["bar", "gap", "gap"],
  );
  assert.equal(picture("lines", ["May"], [{ name: "Tagus", values: [null] }]).plot, null);
  assert.equal(picture("lines", [], [{ name: "Tagus", values: [] }]).plot, null);
  assert.equal(picture("lines", ["May"], []).plot, null);
});

test("a series keeps its mark while others leave and come", () => {
  const all = seriesMarks(twelve, null, "lines");
  assert.deepEqual(
    [...all],
    [
      ["Station 1", 1],
      ["Station 2", 2],
      ["Station 3", 3],
      ["Station 4", 4],
    ],
  );
  const less = seriesMarks(twelve, ["Station 2", "Station 4"], "lines", all);
  assert.deepEqual(
    [...less],
    [
      ["Station 2", 2],
      ["Station 4", 4],
    ],
  );
  const more = seriesMarks(twelve, ["Station 2", "Station 4", "Station 9"], "lines", less);
  assert.deepEqual(
    [...more],
    [
      ["Station 2", 2],
      ["Station 4", 4],
      ["Station 9", 1],
    ],
  );
  // More than people can tell apart are never drawn, whatever an application asks for.
  const names = twelve.map(({ name }) => name);
  assert.equal(seriesMarks(twelve, names, "lines").size, 4);
  assert.equal(seriesMarks(twelve, names, "stacked").size, 5);
  assert.equal(seriesMarks(twelve, [], "lines").size, 0);
  assert.equal(mostSeries("stacked", 6), 6);
});

test("a stack of twelve keeps its true total", () => {
  const { marks, rows, plot } = picture("stacked", ["May", "June"], twelve);
  assert.deepEqual(
    rows.map(({ total, others }) => [total, others]),
    [
      [78, 63],
      [120, 70],
    ],
  );
  const parts = drawnValues(rows[0], twelve, marks, "stacked");
  assert.deepEqual(parts.map(({ mark, name, value }) => [mark, name, value]).at(-1), [
    "rest",
    null,
    63,
  ]);
  for (const [index, column] of plot.columns.columns.entries())
    assert.equal(
      column.reduce((all, { size }) => all + size, 0),
      rows[index].total,
    );
  assert.ok(plot.scale.max >= 120);
});

test("a stack with an unknown part shows what is known and has no total", () => {
  const { rows, plot } = picture(
    "stacked",
    ["May"],
    [
      { name: "Tagus", values: [4] },
      { name: "Douro", values: [null] },
    ],
  );
  assert.equal(rows[0].total, null);
  assert.deepEqual(
    plot.columns.columns[0].map(({ kind }) => kind),
    ["bar", "gap"],
  );
});

test("a value below zero hangs from zero", () => {
  const series = [
    { name: "Arrived", values: [6, 4] },
    { name: "Left", values: [-4, -8] },
  ];
  const stacked = picture("stacked", ["May", "June"], series).plot;
  assert.deepEqual([stacked.scale.min, stacked.scale.max], [-10, 10]);
  assert.equal(stacked.zero, 50);
  assert.equal(stacked.columns.apart, true);
  assert.deepEqual(stacked.columns.columns[0], [
    { kind: "room", share: 30 },
    { kind: "bar", mark: 2, size: 4 },
    { kind: "room", share: 0 },
    { kind: "bar", mark: 1, size: 6 },
  ]);
  // The first series lies next to zero on both sides, so its bars can be compared.
  const sunk = { name: "Sunk", values: [-1, null] };
  const [may] = picture("stacked", ["May", "June"], [...series, sunk]).plot.columns.columns;
  assert.deepEqual(
    may.filter(({ kind }) => kind === "bar").map(({ mark, size }) => [mark, size]),
    [
      [3, 1],
      [2, 4],
      [1, 6],
    ],
  );
  const beside = picture("columns", ["May", "June"], series).plot;
  // An empty column on each side of the two parts the periods.
  assert.equal(beside.columns.columns.length, 8);
  assert.deepEqual(beside.columns.columns[1], [
    { kind: "room", share: 50 },
    { kind: "bar", mark: 1, size: 6 },
  ]);
  assert.deepEqual(beside.columns.columns[2], [
    { kind: "room", share: 30 },
    { kind: "bar", mark: 2, size: 4 },
    { kind: "room", share: 0 },
  ]);
  const lines = picture("lines", ["May", "June"], series).plot;
  assert.equal(lines.lines[1].path, "M0 70 L100 90");
});

test("a pointer finds the period that lies under it", () => {
  assert.deepEqual(
    [0, 0.12, 0.13, 0.5, 1, 7, -3].map((share) => periodAt("lines", share, 5)),
    [0, 0, 1, 2, 4, 4, 0],
  );
  assert.deepEqual(
    [0, 0.19, 0.21, 0.99, 1].map((share) => periodAt("columns", share, 5)),
    [0, 0, 1, 4, 4],
  );
  assert.equal(periodAt("lines", Number.NaN, 5), -1);
  assert.deepEqual(
    [placeOf("lines", 1, 3), placeOf("columns", 1, 3), placeOf("lines", 0, 1)],
    [50, 50, 0],
  );
});

test("labels below a picture never touch each other", () => {
  const days = Array.from({ length: 90 }, (_, index) => `${index + 1} May`);
  const wide = periodLabels(days, "lines", 60);
  const shown = wide.flatMap((label, index) => (label ? [index] : []));
  assert.equal(wide.length, 90);
  assert.ok(shown.length >= 8 && shown.length <= 15, `${shown.length} labels`);
  // JSY CSS hides every second one in a narrow place. The distance is even, so none is hidden alone.
  assert.ok(shown.every((index) => index % 2 === 0));
  assert.deepEqual(periodLabels(["May", { name: "June 2026", short: "June" }], "lines", 20), [
    "May",
    "June",
  ]);
  // Below a column a long name breaks between its words.
  const names = ["Lower Tagus", "Upper Tagus", "Outer Douro"];
  assert.deepEqual(periodLabels(names, "columns", 18), names);
});

test("small parts of a whole go together and the shares stay true", () => {
  const parts = [40, 1, 20, 2, 15, 3, 10, 9].map((value, index) => ({
    name: `Part ${index}`,
    value,
  }));
  const {
    whole,
    drawn,
    parts: all,
  } = sharesOf([...parts, { name: "Free", value: 100, rest: true }]);
  assert.equal(whole, 200);
  assert.deepEqual(
    drawn.map(({ mark, name, count, value }) => [mark, name, count, value]),
    [
      [1, "Part 0", 1, 40],
      [2, "Part 2", 1, 20],
      [3, "Part 4", 1, 15],
      [4, "Part 6", 1, 10],
      [5, "Part 7", 1, 9],
      [6, null, 3, 6],
      ["rest", "Free", 1, 100],
    ],
  );
  assert.equal(all.length, 9);
  assert.equal(
    all.reduce((sum, { share }) => sum + share, 0),
    1,
  );
  assert.equal(sharesOf(parts.slice(0, 6)).drawn.length, 6);
});

test("a whole with an unknown or a negative part has no shares", () => {
  for (const value of [null, -3, Number.NaN]) {
    const { whole, drawn } = sharesOf([
      { name: "Films", value: 5 },
      { name: "Music", value },
    ]);
    assert.equal(whole, null);
    assert.deepEqual(
      drawn.map(({ share }) => share),
      [null, null],
    );
  }
  assert.equal(sharesOf([{ name: "Films", value: 0 }]).whole, 0);
});

test("bars on both sides of zero have one scale and room for the longest number", () => {
  const write = (value) => (value === null ? "No value" : `${value} m`);
  const both = plotBars(
    [
      { name: "Lisbon", value: 12 },
      { name: "Porto", value: -30 },
      { name: "Faro", value: null },
      { name: "Porto", value: 99 },
    ],
    write,
  );
  assert.deepEqual([both.max, both.below, both.rows.length], [30, true, 3]);
  const small = plotBars([{ name: "Lisbon", value: 1 }], write);
  const large = plotBars([{ name: "Lisbon", value: 1_000_000 }], write);
  assert.ok(Number.parseFloat(large.room) > Number.parseFloat(small.room));
  assert.equal(plotBars([{ name: "Lisbon", value: 0 }], write).max, 1);
});
