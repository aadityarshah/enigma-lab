// Products of two proper involutions (chapter 2-3).
//
// For an indicator c1..c6 of a message key k1k2k3 typed twice: c1 = A1(k1) and c4 = A4(k1), so
// A4A1(c1) = c4. Likewise A5A2(c2) = c5 and A6A3(c3) = c6. These products are read off the traffic.
//
// Pairing theorem: a product Y = A4A1 of two proper involutions has its cycles in pairs of equal length.
// Mirror rule: A1 Y A1 = Y^-1, so A1 maps each cycle C = (c_0 ... c_(l-1)) onto its partner
// D = (d_0 ... d_(l-1)) backwards: A1(c_i) = d_(s-i) for one alignment s in 0..l-1. Then A4 = Y A1.
import { mul, cycles } from "../perm.js";

// The partial product read from traffic: Y[c] = target or -1 if not seen yet.
export function productFromTraffic(indicators, n, first) {
  const Y = new Array(n).fill(-1);
  for (const ind of indicators) Y[ind[first]] = ind[first + 3];
  return Y;
}

// Pair the cycles of Y by length. Returns pairs [{ C, D }] with each length used by exactly two cycles,
// or null if some length occurs more than twice (then the partners are not forced).
export function pairCycles(Y) {
  const byLen = new Map();
  for (const c of cycles(Y)) {
    if (!byLen.has(c.length)) byLen.set(c.length, []);
    byLen.get(c.length).push(c);
  }
  const pairs = [];
  for (const [, cs] of [...byLen].sort((a, b) => b[0] - a[0])) {
    if (cs.length !== 2) return null;
    pairs.push({ C: cs[0], D: cs[1] });
  }
  return pairs;
}

// A1 from one alignment per pair.
export function involutionFromAlignment(pairs, s, n) {
  const A = new Array(n).fill(-1);
  pairs.forEach(({ C, D }, p) => {
    const l = C.length;
    C.forEach((c, i) => {
      const d = D[(((s[p] - i) % l) + l) % l];
      A[c] = d; A[d] = c;
    });
  });
  return A;
}

// Assuming A1(x) = y: which pair and alignment does that force? null if impossible.
export function alignmentFor(pairs, x, y) {
  for (let p = 0; p < pairs.length; p++) {
    const { C, D } = pairs[p];
    const ix = C.indexOf(x), jy = D.indexOf(y), jx = D.indexOf(x), iy = C.indexOf(y);
    if (ix >= 0 && jy >= 0) return { pair: p, s: (ix + jy) % C.length };
    if (jx >= 0 && iy >= 0) return { pair: p, s: (iy + jx) % C.length };
  }
  return null;
}

// Both factors from A1 and the product.
export const factors = (Y, A1) => ({ first: A1, second: mul(Y, A1) });
