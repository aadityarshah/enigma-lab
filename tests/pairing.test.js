import { test } from "node:test";
import assert from "node:assert/strict";
import { Enigma, ROTORS, NOTCHES, REFLECTORS, identity, mul, equal, cycleType,
  pairCycles, involutionFromAlignment, alignmentFor } from "../engine/index.js";

test("true A1 is one of the mirror-rule alignments, and guesses pin it", () => {
  const e = new Enigma({ L: ROTORS.III, M: ROTORS.II, N: ROTORS.I, R: REFLECTORS.B, S: identity(26),
    notches: { L: NOTCHES.III, M: NOTCHES.II, N: NOTCHES.I }, ground: [4, 11, 2] });
  const A = e.indicatorPerms();
  for (const i of [0, 1, 2]) {
    const Y = mul(A[i + 3], A[i]);
    const t = cycleType(Y);
    for (let j = 0; j < t.length; j += 2) assert.equal(t[j], t[j + 1]);  // pairing theorem
    const pairs = pairCycles(Y);
    if (!pairs) continue;                                                 // ambiguous partners: skipped here
    // Guess A1(x) for one letter of each pair: the forced alignments rebuild A1 exactly.
    const s = pairs.map(({ C }) => alignmentFor(pairs, C[0], A[i][C[0]]).s);
    const A1 = involutionFromAlignment(pairs, s, 26);
    assert.ok(equal(A1, A[i]));
    assert.ok(equal(mul(Y, A1), A[i + 3]));
  }
});
