import assert from "node:assert/strict";
import test from "node:test";
import {
  nearestSample,
  plotTrend,
  retainSample,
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

test("measurements share one scale but split and resume independently", () => {
  const plot = plotTrend(series);
  assert.equal(plot.primary.path, "M0 50 M50 0 L75 100");
  assert.equal(plot.secondary.path, "M0 25 L25 50 M100 75");
  assert.deepEqual(plot.primary.isolated, [{ x: 0, y: 50 }]);
  assert.deepEqual(plot.secondary.isolated, [{ x: 100, y: 75 }]);
  assert.equal(plot.rows[1].y, null);
  assert.equal(plot.rows[1].other, 50);
  assert.equal(plot.rows[0].sample.value, 0);
  assert.equal(plot.rows[3].sample.value, -2);
});

test("no line for an empty period or a lone measurement", () => {
  const only = (value) => ({
    ...series,
    samples: [{ ...series.samples[0], value, comparison: null }],
  });
  assert.equal(plotTrend({ ...series, samples: [] }).hasData, false);
  assert.equal(plotTrend(only(null)).hasData, false);
  const single = plotTrend(only(0));
  assert.equal(single.hasData, true);
  assert.deepEqual(single.primary.isolated, [{ x: 50, y: 50 }]);
  assert.equal(single.secondary.path, "");
  const precise = plotTrend(only(1.2345678901));
  assert.equal(precise.rows[0].sample.value, 1.2345678901);
});

test("reject ambiguous identity, incomplete rows and off-scale readings", () => {
  const sample = series.samples[0];
  for (const change of [
    { seriesId: " " },
    { min: 2 },
    { max: NaN },
    { max: Infinity },
    { min: -Number.MAX_VALUE, max: Number.MAX_VALUE },
    { comparison: "Buy" },
    { comparison: undefined },
    { samples: [sample, sample] },
  ])
    assert.throws(() => plotTrend({ ...series, ...change }));
  for (const field of [
    { id: " " },
    { label: "" },
    { value: -3 },
    { value: NaN },
    { value: Infinity },
    { value: "0" },
    { value: undefined },
    { comparison: undefined },
    { comparison: 3 },
  ])
    assert.throws(() => plotTrend({ ...series, samples: [{ ...sample, ...field }] }));
});

test("preserve the chosen ID within a source and flag an expired slot", () => {
  const previous = { source: series, value: { id: "2", expired: false } };
  const shifted = { ...series, samples: series.samples.slice(1) };
  assert.deepEqual(retainSample(shifted, previous), previous.value);
  const without = { ...series, samples: series.samples.slice(3) };
  assert.deepEqual(retainSample(without, previous), { id: "4", expired: true });
  assert.deepEqual(retainSample({ ...series, seriesId: "replacement" }, previous), {
    id: "4",
    expired: false,
  });
  assert.deepEqual(retainSample({ ...series, samples: [] }, previous), { id: null, expired: true });
  assert.deepEqual(retainSample(series), { id: "4", expired: false });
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
