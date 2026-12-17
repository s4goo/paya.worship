import assert from "node:assert/strict";
import { test } from "node:test";
import { isId } from "./ids.ts";
import { createPart, groupConsecutiveParts, invalidPartMessage, PART_MEMO_LIMIT, PART_OPTIONS, partLabel, readParts, sheetPartGroups } from "./parts.ts";

test("offers the requested parts in order and preserves unnumbered parts on reload", () => {
  const expected = ["Intro", "V", "V1", "V2", "V3", "V4", "PC", "C", "C1", "C2", "C3", "C4", "B", "B1", "B2", "Tag", "Outro"];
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

test("groups only consecutive matching parts and keeps all repeat positions", () => {
  const chorus = createPart("chorus");
  const chorusRepeat = { ...createPart("chorus"), memo: "두 번째만 조용히" };
  const chorusOne = createPart("chorus", 1);
  const chorusOneRepeat = createPart("chorus", 1);
  const laterChorus = createPart("chorus");
  const flow = [chorus, chorusRepeat, chorusOne, chorusOneRepeat, laterChorus];
  assert.deepEqual(groupConsecutiveParts([]), []);
  assert.deepEqual(groupConsecutiveParts(flow), [[chorus, chorusRepeat], [chorusOne, chorusOneRepeat], [laterChorus]]);
  assert.deepEqual(groupConsecutiveParts(flow).flat(), flow);
});

test("formats score groups and keeps the note on its own repeat", () => {
  const firstPC = createPart("prechorus");
  const secondPC = { ...createPart("prechorus"), scoreNote: "build up", memo: "밴드가 템포를 유지" };
  const thirdPC = createPart("prechorus");
  const notedVerse = { ...createPart("verse", 2), scoreNote: "여기서 다 같이" };
  const flow = [
    createPart("verse", 1), createPart("verse", 2), firstPC, secondPC, thirdPC,
    createPart("chorus"), createPart("chorus"), createPart("verse", 1), notedVerse,
  ];
  const reloaded = readParts(JSON.parse(JSON.stringify(flow)));
  const groups = sheetPartGroups(reloaded);
  assert.deepEqual(groups.map(({ label }) => label), ["V1,2", "PC×3", "C×2", "V1", "V2"]);
  assert.deepEqual(groups[1].members[1], { part: secondPC, repeat: 2 });
  const split = sheetPartGroups([firstPC, secondPC, { ...thirdPC, scoreNote: "quiet" }]);
  assert.deepEqual(split.map(({ label, members }) => [label, members[0].repeat]), [["PC", 1], ["PC", 2], ["PC", 3]]);
});

test("checks the score note length including spaces without restricting legacy memos", () => {
  const part = { ...createPart("prechorus"), memo: "두 줄\n일반 메모", scoreNote: "가나다라 마바사아 자차카타파" };
  assert.equal(invalidPartMessage([part]), null);
  assert.ok(invalidPartMessage([{ ...part, scoreNote: part.scoreNote + "하" }]));
  assert.ok(invalidPartMessage([{ ...part, scoreNote: "두 줄\n노트" }]));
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
