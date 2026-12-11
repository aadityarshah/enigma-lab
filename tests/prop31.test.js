import { test } from "node:test";
import assert from "node:assert/strict";
import { Enigma, ROTORS, NOTCHES, REFLECTORS, identity, fromString, mul, inv, shift, equal,
  conjugators, centralizerSize, peel, products, kappaStages, rotorFromKappa, conj } from "../engine/index.js";

function plugboard(pairs, n = 26) {
  const s = identity(n);
  for (const [a, b] of pairs.map((p) => fromString(p))) { s[a] = b; s[b] = a; }
  return s;
}

test("conjugator search agrees with the centralizer count", () => {
  const a = fromString("BADCFEHGJI").slice(0, 10).map((v) => v % 10); // (AB)(CD)(EF)(GH)(IJ)
  const all = conjugators([[a, a]]);
  assert.equal(BigInt(all.length), centralizerSize(a));                // 2^5 * 5! = 3840
  for (const c of all) assert.ok(equal(conj(c, a), a));
});

test("Prop 3.1 recovers N up to twist on Enigma I", () => {
  const S = plugboard(["AQ", "EZ", "KM", "TX"]);
  const e = new Enigma({
    L: ROTORS.III, M: ROTORS.II, N: ROTORS.I, R: REFLECTORS.B, S,
    notches: { L: NOTCHES.III, M: NOTCHES.II, N: NOTCHES.I }, ring: [1, 4, 9], ground: [7, 2, 0],
  });
  const x = e.settings()[2];
  const Xs = peel(e.indicatorPerms(), S, x);
  const kappaTrue = mul(inv(ROTORS.I), shift(26), ROTORS.I);
  for (let i = 0; i + 1 < Xs.length; i++) assert.ok(equal(Xs[i + 1], conj(kappaTrue, Xs[i])));

  const { stages, nCycles } = kappaStages(products(Xs));
  assert.ok(stages.at(-1).candidates.some((k) => equal(k, kappaTrue)));
  assert.equal(nCycles.length, 1);
  assert.ok(equal(nCycles[0], kappaTrue));

  const twists = Array.from({ length: 26 }, (_, k) => rotorFromKappa(kappaTrue, k));
  assert.ok(twists.some((N) => equal(N, ROTORS.I)));
  for (const N of twists) assert.ok(equal(mul(inv(N), shift(26), N), kappaTrue));
});
