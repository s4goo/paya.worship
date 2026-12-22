import assert from "node:assert/strict";
import { test } from "node:test";
import { anchorScoreInk, projectScoreInk, scoreLayout, type Measure } from "./score-ink.ts";
import { INK_POINT_LIMIT, isInkStroke, type InkPoint } from "./sheet-ink.ts";

function measure(i: number, x: number, y = 50, width = 100, system = 0): Measure {
  return { id: `${i}:0`, x, y, width, staff: 0, system, targets: [] };
}

const row = scoreLayout(10, [measure(0, 0), measure(1, 100), measure(2, 200)]);
const wrapped = scoreLayout(10, [measure(0, 0, 50, 120), measure(1, 120, 50, 80), measure(2, 0, 170, 150, 1)]);
const stroke = { id: crypto.randomUUID(), tool: "highlight", color: "#facc15" };

test("a fast swipe splits at barlines, stays one edit and never connects across systems", () => {
  const points = anchorScoreInk(row, [[25, 55], [260, 55]], false);
  assert.equal(isInkStroke({ ...stroke, points }), true);
  assert.deepEqual(projectScoreInk(wrapped, points), [
    [[30, 55], [120, 55]], [[120, 55], [200, 55]], [[0, 175], [90, 175]],
  ]);
  const backwards = anchorScoreInk(row, [[260, 55], [25, 55]], false);
  assert.deepEqual(projectScoreInk(wrapped, backwards), projectScoreInk(wrapped, points).reverse().map(line => line.reverse()));
});

test("chord circles and note highlights follow transposition, including a changed symbol width", () => {
  const layout = (x: number, y: number, width: number) => scoreLayout(10, [{
    ...measure(0, 0), targets: [
      { kind: "chord", id: "0:0:0:c0", x, y: 10, width },
      { kind: "note", id: "0:0:1:n0:0", x, y, width: 12 },
    ],
  }]);
  const original = layout(30, 50, 20);
  const changed = layout(80, 35, 30);
  const pen = anchorScoreInk(original, [[20, 0], [60, 20], [20, 0]], false);
  assert.deepEqual(projectScoreInk(changed, pen), [[[65, 0], [125, 20], [65, 0]]]);
  const note = anchorScoreInk(original, [[34, 52]], true);
  assert.deepEqual(projectScoreInk(changed, note), [[[80, 35], [92, 35]]]);
  assert.deepEqual(projectScoreInk(row, note), []);
  assert.ok(isInkStroke({ ...stroke, points: note }));
});

test("dragging between notes marks the intervening notes in score order, excluding chords", () => {
  const layout = scoreLayout(10, [{
    ...measure(0, 0), targets: [
      { kind: "note", id: "0:0:0:n0:0", x: 10, y: 45, width: 12 },
      { kind: "chord", id: "0:0:1:c0", x: 40, y: 10, width: 18 },
      { kind: "note", id: "0:0:1:n0:0", x: 40, y: 40, width: 12 },
      { kind: "note", id: "0:0:2:n0:0", x: 70, y: 55, width: 12 },
    ],
  }]);
  const points = anchorScoreInk(layout, [[75, 55], [15, 45]], true);
  assert.deepEqual(points.segments.map(s => s.anchor), ["0:0:0:n0:0", "0:0:1:n0:0", "0:0:2:n0:0"]);
});

test("smart highlighting covers only the selected staff across a range", () => {
  const layout = scoreLayout(10, [measure(0, 0), { ...measure(0, 0, 140), id: "0:1", staff: 1 }, measure(1, 100)]);
  const points = anchorScoreInk(layout, [[15, 45], [110, 45]], true);
  assert.deepEqual(points.segments.map(s => s.anchor), ["0:0", "1:0"]);
});

test("legacy image coordinates remain valid and invalid or oversized score paths are rejected", () => {
  assert.ok(isInkStroke({ ...stroke, points: [[0, 10000]] }));
  assert.ok(!isInkStroke({ ...stroke, points: [[-1, 0]] }));
  const part = { anchor: "0:0", path: [[0, -120]] };
  for (const segments of [[], [null], [{ ...part, anchor: "invalid" }], [{ ...part, path: [[1.2, 3]] }],
    [part, { ...part, path: Array(INK_POINT_LIMIT).fill([0, 0]) }]]) {
    assert.ok(!isInkStroke({ ...stroke, points: { version: 1, segments } }));
  }
  const long = Array.from({ length: INK_POINT_LIMIT }, (_, i): InkPoint => [i / 8, 50]);
  const points = anchorScoreInk(row, long, false);
  assert.ok(isInkStroke({ ...stroke, points }));
  assert.ok(JSON.stringify({ stroke: { ...stroke, points } }).length < 48 * 1024);
});
