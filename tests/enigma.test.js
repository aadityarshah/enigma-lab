import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Enigma, ROTORS, NOTCHES, REFLECTORS, identity, fromString, toString, mul, isInvolution, isFixedPointFree, shift } from "../engine/index.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/python_reference.json", import.meta.url)));

function plugboard(pairs, n = 26) {
  const s = identity(n);
  for (const [a, b] of pairs.map((p) => fromString(p))) { s[a] = b; s[b] = a; }
  return s;
}

test("matches the Python engine of the joint repository", () => {
  for (const c of fixture) {
    const [l, m, r] = c.order;
    const e = new Enigma({
      L: ROTORS[l], M: ROTORS[m], N: ROTORS[r], R: REFLECTORS[c.reflector],
      S: plugboard(c.plugs), notches: { L: NOTCHES[l], M: NOTCHES[m], N: NOTCHES[r] },
      ring: c.ring, ground: c.ground,
    });
    c.perms.forEach((expected, i) => {
      assert.equal(toString(e.press()), expected, `case ${c.order} ${c.ground}, key ${i + 1}`);
      assert.deepEqual(e.ground, c.groundsAfter[i]);
    });
  }
});

test("every key permutation is a fixed-point-free involution", () => {
  const e = new Enigma({
    L: ROTORS.III, M: ROTORS.II, N: ROTORS.I, R: REFLECTORS.B, S: plugboard(["AQ", "EZ"]),
    notches: { L: NOTCHES.III, M: NOTCHES.II, N: NOTCHES.I }, ground: [3, 4, 15],
  });
  for (let i = 0; i < 100; i++) {
    const p = e.press();
    assert.ok(isInvolution(p) && isFixedPointFree(p));
  }
});

test("double step: middle at its notch moves left and middle together", () => {
  const e = new Enigma({
    L: ROTORS.III, M: ROTORS.II, N: ROTORS.I, R: REFLECTORS.A, S: identity(26),
    notches: { L: 0, M: 4, N: 16 }, ground: [0, 3, 16],
  });
  e.press(); assert.deepEqual(e.ground, [0, 4, 17]);   // right at notch: middle steps
  e.press(); assert.deepEqual(e.ground, [1, 5, 18]);   // middle at notch: double step
});

test("works on a 10-letter alphabet", () => {
  const n = 10;
  const R = [5, 6, 7, 8, 9, 0, 1, 2, 3, 4];
  const rot = (k) => mul(shift(n, k), [0, 3, 6, 9, 2, 5, 8, 1, 4, 7]);
  const e = new Enigma({ L: rot(1), M: rot(2), N: rot(3), R, S: identity(n), notches: { L: 0, M: 2, N: 7 } });
  for (let i = 0; i < 50; i++) {
    const p = e.press();
    assert.ok(isInvolution(p) && isFixedPointFree(p));
  }
});
