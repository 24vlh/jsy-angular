import assert from "node:assert/strict";
import test from "node:test";
import { sparkline } from "../projects/jsy-angular/src/operations/sparkline-state.ts";
import {
  chooseSample,
  nearestSample,
  plotTrend,
  retainSample,
  trendScale,
} from "../projects/jsy-angular/src/operations/trend-state.ts";

const series = {
  seriesId: "branch",
  title: "Meter",
  primary: "Buy",
  comparison: "Sell",
  min: -2,
  max: 2,
  unit: "kW",
  samples: [0, null, 2, -2, null].map((value, i) => ({
    id: String(i),
    label: `12:0${i}`,
    value,
    comparison: [1, 0, null, null, -1][i],
  })),
};
const values = (...list) => ({
  title: "Load",
  primary: "Load",
  samples: list.map((value, i) => ({ label: `12:0${i}`, value })),
});

test("two lines share one scale, and each has its own gaps", () => {
  const plot = plotTrend(series);
  assert.equal(plot.primary.path, "M0 50 M50 0 L75 100");
  assert.equal(plot.primary.area, "M50 0 L75 100 V100 H50 Z");
  assert.equal(plot.secondary.path, "M0 25 L25 50 M100 75");
  assert.deepEqual(plot.primary.isolated, [{ x: 0, y: 50 }]);
  assert.deepEqual(plot.secondary.isolated, [{ x: 100, y: 75 }]);
  assert.equal(plot.rows[1].y, null);
  assert.equal(plot.rows[1].other, 50);
  assert.equal(plot.rows[0].value, 0);
  assert.equal(plot.rows[3].value, -2);
});

test("an empty period has no line and a lone reading is a point", () => {
  assert.equal(plotTrend(values()).hasData, false);
  assert.equal(plotTrend(values(null)).hasData, false);
  const single = plotTrend({ ...values(0), min: -1, max: 1 });
  assert.equal(single.hasData, true);
  assert.deepEqual(single.primary.isolated, [{ x: 50, y: 50 }]);
  assert.equal(single.secondary.path, "");
});

test("a wrong reading never stops the page", () => {
  const plot = plotTrend({ ...values(50, 100.4, NaN, -3, undefined, "7"), min: 0, max: 100 });
  assert.equal(plot.primary.path, "M0 50 L20 0 M60 100");
  assert.equal(plot.rows[1].value, 100.4, "the number stays exact");
  assert.deepEqual(
    plot.rows.map((row) => row.value),
    [50, 100.4, null, -3, null, null],
  );
  const twice = { ...series, samples: [series.samples[0], series.samples[0]] };
  assert.equal(plotTrend(twice).rows.length, 1);
});

test("without limits the scale has round ends around the readings", () => {
  const scale = (...list) => {
    const { min, max } = trendScale(values(...list));
    return [min, max];
  };
  assert.deepEqual(scale(12, 88), [10, 90]);
  assert.deepEqual(scale(7, 7, 7), [6.5, 7.5]);
  assert.deepEqual(scale(), [0, 1]);
  assert.deepEqual(scale(0), [-0.5, 0.5]);
  const [low, high] = scale(-310, 1240);
  assert.ok(low <= -310 && high >= 1240);
  assert.deepEqual(trendScale({ ...values(12, 88), min: 0 }), { min: 0, max: 90 });
  const wrong = trendScale({ ...values(12, 88), min: 100, max: 0 });
  assert.ok(wrong.min < 12 && wrong.max > 88);
});

test("a long recording keeps its peak in a short path", () => {
  const list = Array.from({ length: 50_000 }, (_, i) => 50 + Math.sin(i / 200) * 10);
  list[31_234] = 99;
  list[40_000] = 1;
  const { primary, rows } = plotTrend({ ...values(...list), min: 0, max: 100 });
  assert.equal(rows.length, 50_000);
  assert.ok(primary.path.length < 40_000, String(primary.path.length));
  assert.match(primary.path, / 1(?= |$)/);
  assert.match(primary.path, / 99(?= |$)/);
});

test("a chart follows the newest reading until someone chooses a time", () => {
  const next = {
    ...series,
    samples: [...series.samples.slice(1), { id: "5", label: "12:05", value: 1 }],
  };
  const start = retainSample(series);
  assert.deepEqual(start, { id: "4", chosen: false, lost: null });
  assert.equal(retainSample(next, { source: series, value: start }).id, "5");

  const chosen = chooseSample(series, "1");
  assert.deepEqual(chosen, { id: "1", chosen: true, lost: null });
  assert.equal(retainSample(next, { source: series, value: chosen }), chosen);
  const later = { ...next, samples: next.samples.slice(2) };
  const lost = retainSample(later, { source: next, value: chosen });
  assert.deepEqual(lost, { id: "5", chosen: false, lost: "12:01" });
  assert.equal(retainSample(later, { source: later, value: lost }).lost, "12:01");
  assert.deepEqual(
    retainSample({ ...series, seriesId: "other" }, { source: series, value: chosen }),
    {
      id: "4",
      chosen: false,
      lost: null,
    },
  );
  assert.equal(
    retainSample({ ...series, samples: [] }, { source: series, value: chosen }).id,
    null,
  );
});

test("choosing the newest reading follows again, unless a later period exists", () => {
  assert.equal(chooseSample(series, "4").chosen, false);
  const range = { canGoEarlier: false, canGoLater: true };
  assert.equal(chooseSample({ ...series, range }, "4").chosen, true);
  assert.equal(chooseSample(series, "absent"), null);
});

test("pointer positions resolve to the nearest interval, including a gap", () => {
  for (const [at, index] of [
    [-0.1, 0],
    [0, 0],
    [0.1249, 0],
    [0.125, 1],
    [0.25, 1],
    [0.5, 2],
    [0.9, 4],
    [1.2, 4],
    [NaN, -1],
  ]) {
    assert.equal(nearestSample(at, 5), index);
  }
  assert.equal(nearestSample(0.9, 1), 0);
  assert.equal(nearestSample(0.5, 0), -1);
});

test("a sparkline draws gaps, lone readings and a level line", () => {
  assert.deepEqual(sparkline([0, 5, 10]), {
    line: "M0 100 L50 50 L100 0",
    area: "M0 100 L50 50 L100 0 V100 H0 Z",
    dots: [],
  });
  const gaps = sparkline([1, 2, null, 3, undefined, 1, 1], 0, 4);
  assert.equal(gaps.line, "M0 75 L16.67 50 M83.33 75 L100 75");
  assert.deepEqual(gaps.dots, [{ x: 50, y: 25 }]);
  assert.equal(sparkline([7, 7]).line, "M0 50 L100 50");
  assert.deepEqual(sparkline([7]).dots, [{ x: 50, y: 50 }]);
});

test("a sparkline survives readings outside its scale and none at all", () => {
  assert.equal(sparkline([-5, 50, 500], 0, 100).line, "M0 100 L50 50 L100 0");
  assert.equal(sparkline([1, NaN, 2, 3]).line, "M66.67 50 L100 0");
  for (const values of [[], [null, null]])
    assert.deepEqual(sparkline(values), { line: "", area: "", dots: [] });
  // A long recording must not run into the limit of arguments.
  assert.equal(sparkline(Array.from({ length: 200_000 }, (_, i) => i)).dots.length, 0);
});
