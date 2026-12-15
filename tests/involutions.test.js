import { test } from "node:test";
import assert from "node:assert/strict";
import { Enigma, ROTORS, NOTCHES, REFLECTORS, identity, mul, equal, cycleType,
  chainsOf, completions, involutionCandidates, countCandidates, survivors, isFactorisation, productFromTraffic } from "../engine/index.js";

// A pseudo-random day on Enigma I wirings, with random plugboard, ring and ground settings, and random message keys.
function day(seed, messages) {
  let s = seed; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const S = identity(26), pool = identity(26).sort(() => rnd() - 0.5);
  for (let i = 0; i < 12; i += 2) { S[pool[i]] = pool[i + 1]; S[pool[i + 1]] = pool[i]; }
  const e = new Enigma({ L: ROTORS.I, M: ROTORS.II, N: ROTORS.III, R: REFLECTORS.A, S,
    notches: { L: NOTCHES.I, M: NOTCHES.II, N: NOTCHES.III }, ring: [0, 1, 2].map(() => Math.floor(rnd() * 26)), ground: [0, 1, 2].map(() => Math.floor(rnd() * 26)) });
  const As = e.indicatorPerms();
  const keys = Array.from({ length: messages }, () => [0, 1, 2].map(() => Math.floor(rnd() * 26)));
  const inds = keys.map((k) => [0, 1, 2, 3, 4, 5].map((i) => As[i][k[i % 3]]));
  return { As, keys, inds };
}

test("the true product is among the completions of the chains, and the lengths pair up", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const d = day(seed, 90);
    for (const first of [0, 1, 2]) {
      const Y = productFromTraffic(d.inds, 26, first), truth = mul(d.As[first + 3], d.As[first]);
      const r = completions(Y);
      assert.ok(!r.tooMany);
      assert.ok(r.candidates.some((c) => equal(c, truth)), `seed ${seed} position ${first + 1}`);
      for (const c of r.candidates) { const t = cycleType(c); for (let j = 0; j < t.length; j += 2) assert.equal(t[j], t[j + 1]); }
    }
  }
});

test("the candidate count matches the formula, and every candidate is a factorisation of the product", () => {
  const d = day(7, 90);
  for (const first of [0, 1, 2]) {
    const Y = mul(d.As[first + 3], d.As[first]);
    let n = 0, hasTruth = false;
    for (const A1 of involutionCandidates(Y)) { n++; assert.ok(isFactorisation(Y, A1, mul(Y, A1))); if (equal(A1, d.As[first])) hasTruth = true; }
    assert.equal(n, countCandidates(Y));
    assert.ok(hasTruth);
  }
});

test("known keys pick out the true involutions, one position at a time", () => {
  for (const seed of [11, 12, 13]) {
    const d = day(seed, 90);
    for (const first of [0, 1, 2]) {
      const cands = completions(productFromTraffic(d.inds, 26, first)).candidates;
      const known = d.keys.slice(0, 12).map((k, m) => ({ k: k[first], c1: d.inds[m][first], c4: d.inds[m][first + 3] }));
      const r = survivors(cands, known);
      assert.ok(r.found.length >= 1);
      assert.ok(r.found.some((f) => equal(f.A1, d.As[first]) && equal(f.A4, d.As[first + 3])));
      assert.equal(survivors(cands, []).found.length >= r.found.length, true);
    }
  }
});

test("chains: a letter never seen is a chain of its own", () => {
  const Y = [1, -1, 3, 2, -1];   // 0->1, 2<->3 complete, 4 unseen
  const r = chainsOf(Y);
  assert.deepEqual(r.chains, [[0, 1], [4]]);
  assert.deepEqual(r.cycles, [[2, 3]]);
});
