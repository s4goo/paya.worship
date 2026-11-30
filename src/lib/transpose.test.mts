import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseChart } from "./chart.ts";
import { canonicalKey, compareKeys, formatKeyShift, signedSemitoneDelta, stepKey, transposeChart } from "./transpose.ts";

describe("canonicalKey", () => {
  it("spells a key the way sheet folders are named", () => {
    assert.equal(canonicalKey("Ab"), "Ab");
    assert.equal(canonicalKey("am"), "Am");
    assert.equal(canonicalKey("H"), null);
  });
});

describe("compareKeys", () => {
  it("orders original keys by pitch, with major before minor", () => {
    assert.deepEqual(["Bb", "C", "Am", "G", "Cm"].sort(compareKeys), ["C", "Cm", "G", "Am", "Bb"]);
  });
});

describe("signedSemitoneDelta", () => {
  it("uses the short distance from the original key", () => {
    assert.equal(signedSemitoneDelta("Ab", "G"), -1);
    assert.equal(signedSemitoneDelta("Ab", "Ab"), 0);
    assert.equal(signedSemitoneDelta("C", "F#"), 6);
  });
});

describe("stepKey", () => {
  it("walks major and minor keys by semitone", () => {
    assert.equal(stepKey("G", 1), "Ab");
    assert.equal(stepKey("G", -1), "F#");
    assert.equal(stepKey("B", 1), "C");
    assert.equal(stepKey("Bb", 1), "B");
    assert.equal(stepKey("Em", 1), "Fm");
    assert.equal(stepKey("Em", 2), "F#m");
    assert.equal(stepKey("Am", -1), "G#m");
  });
});

describe("transposeChart", () => {
  it("moves lyrics with the chords", () => {
    assert.equal(
      transposeChart("[G]주 [C]찬양 [D]하라 [Em]아 [G/B]", "G", "A"),
      "[A]주 [D]찬양 [E]하라 [F#m]아 [A/C#]",
    );
  });

  it("spells flat destination keys with flats", () => {
    assert.equal(transposeChart("[G] [C] [D] [Em]", "G", "F"), "[F] [Bb] [C] [Dm]");
    assert.equal(transposeChart("[G] [C] [D] [Em]", "G", "Bb"), "[Bb] [Eb] [F] [Gm]");
    assert.equal(transposeChart("[C/E]", "C", "Db"), "[Db/F]");
  });

  it("keeps chord suffixes and leaves cues alone", () => {
    assert.equal(
      transposeChart("[Cmaj7] [Dsus4] [F#m7b5] [Gadd9]", "C", "D"),
      "[Dmaj7] [Esus4] [G#m7b5] [Aadd9]",
    );
    assert.equal(transposeChart("할렐루야 [x2] [N.C.]", "C", "D"), "할렐루야 [x2] [N.C.]");
  });

  it("accepts lowercase chord roots", () => {
    assert.equal(transposeChart("[am7] [bb]", "A", "B"), "[Bm7] [C]");
  });
});

describe("formatKeyShift", () => {
  it("uses the short signed distance", () => {
    assert.equal(formatKeyShift("G", "A"), "+2");
    assert.equal(formatKeyShift("G", "F"), "−2");
    assert.equal(formatKeyShift("G", "G"), "원키");
  });
});

describe("parseChart", () => {
  it("pairs each chord with the lyric that follows it", () => {
    const lines = parseChart("[G]아침 [C]함께\n\n[D]");
    assert.deepEqual(lines[0], [
      { chord: "G", text: "아침 " },
      { chord: "C", text: "함께" },
    ]);
    assert.deepEqual(lines[1], []);
    assert.deepEqual(lines[2], [{ chord: "D", text: "" }]);
  });
});
