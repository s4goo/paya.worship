import assert from "node:assert/strict";
import { test } from "node:test";
import { isId } from "./ids.ts";
import { createPart, invalidPartMessage, PART_MEMO_LIMIT, PART_OPTIONS, partLabel, readParts } from "./parts.ts";

test("offers the requested parts in order and preserves unnumbered parts on reload", () => {
  const expected = ["Intro", "V", "V1", "V2", "V3", "V4", "C", "C1", "C2", "C3", "C4", "B", "B1", "B2", "Tag", "Outro"];
  assert.deepEqual(PART_OPTIONS.map(({ label }) => label), expected);
  const parts = PART_OPTIONS.map(({ type, number }) => createPart(type, number));
  assert.equal(invalidPartMessage(parts), null);
  assert.deepEqual(readParts(JSON.parse(JSON.stringify(parts))).map(partLabel), expected);
});

test("reads saved parts and older section references without losing their order", () => {
  const verse = { id: crypto.randomUUID(), type: "verse", label: "Verse 2" };
  const middle = { id: crypto.randomUUID(), type: "instrumental", label: "Instrumental" };
  const bridge = { id: crypto.randomUUID(), type: "bridge", label: "Bridge 2" };
  const legacy = [verse, middle, bridge];
  const fromReferences = readParts(legacy.map(({ id }) => id), legacy);
  assert.deepEqual(fromReferences.map(partLabel), ["V2", "간주", "B"]);
  assert.deepEqual(readParts(legacy.map(({ id, type }) => ({ id, type }))).map(partLabel), ["V1", "간주", "B"]);
  assert.deepEqual(fromReferences.map(({ memo }) => memo), ["", "", ""]);
  assert.equal(invalidPartMessage(fromReferences), null);
});

test("keeps notes associated with their own instance of a repeated part", () => {
  const first = { ...createPart("chorus"), memo: "조용하게\n한 번" };
  const second = { ...createPart("chorus"), memo: "다 같이" };
  const reloaded = readParts(JSON.parse(JSON.stringify([second, first])));
  assert.deepEqual(reloaded, [second, first]);
  assert.equal(invalidPartMessage(reloaded), null);
  assert.ok(invalidPartMessage([{ ...first, memo: "a".repeat(PART_MEMO_LIMIT + 1) }]));
  assert.ok(invalidPartMessage([{ ...first, type: "bridge", number: 3 }]));
});

test("adds parts when the browser lacks randomUUID on local HTTP", () => {
  const original = Object.getOwnPropertyDescriptor(crypto, "randomUUID");
  Object.defineProperty(crypto, "randomUUID", { configurable: true, value: undefined });
  try {
    const intro = createPart("intro");
    assert.ok(isId(intro.id));
    assert.equal(intro.id[14], "4");
    assert.notEqual(intro.id, createPart("intro").id);
  } finally {
    if (original) Object.defineProperty(crypto, "randomUUID", original);
    else Reflect.deleteProperty(crypto, "randomUUID");
  }
});
