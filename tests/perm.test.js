import { test } from "node:test";
import assert from "node:assert/strict";
import { identity, shift, mul, inv, pow, conj, equal, cycleType, cycleString, fromString } from "../engine/perm.js";

test("composition is right to left", () => {
  const a = [1, 2, 0];   // 0->1->2->0
  const b = [0, 2, 1];   // swap 1,2
  assert.deepEqual(mul(a, b), [a[b[0]], a[b[1]], a[b[2]]]);
});

test("P^n = 1 and P^-1 P = 1", () => {
  for (const n of [10, 26]) {
    assert.ok(equal(pow(shift(n), n), identity(n)));
    assert.ok(equal(mul(shift(n, -1), shift(n)), identity(n)));
    assert.ok(equal(pow(shift(n), 7), shift(n, 7)));
  }
});

test("inverse and conjugation preserve cycle type", () => {
  const p = fromString("EKMFLGDQVZNTOWYHXUSPAIBRCJ");
  const c = fromString("BDFHJLCPRTXVZNYEIWGAKMUSQO");
  assert.ok(equal(mul(p, inv(p)), identity(26)));
  assert.deepEqual(cycleType(conj(c, p)), cycleType(p));
});

test("cycle notation", () => {
  assert.equal(cycleString([1, 0, 3, 4, 2]), "(AB)(CDE)");
});
