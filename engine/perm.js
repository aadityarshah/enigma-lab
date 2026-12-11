// Permutations of {0, ..., n-1}, stored as arrays: p[i] is the image of i.
// Products compose right to left, as in the report: mul(a, b)(i) = a(b(i)).

export const identity = (n) => Array.from({ length: n }, (_, i) => i);

// P^k, where P is the shift i -> i+1 (mod n).
export const shift = (n, k = 1) =>
  Array.from({ length: n }, (_, i) => (((i + k) % n) + n) % n);

export function mul(...ps) {
  if (ps.length === 0) throw new Error("mul needs at least one permutation");
  const n = ps[0].length;
  return Array.from({ length: n }, (_, i) => {
    let x = i;
    for (let j = ps.length - 1; j >= 0; j--) x = ps[j][x];
    return x;
  });
}

export function inv(p) {
  const q = new Array(p.length);
  p.forEach((v, i) => { q[v] = i; });
  return q;
}

export function pow(p, k) {
  let base = k < 0 ? inv(p) : p;
  let e = Math.abs(k);
  let r = identity(p.length);
  while (e > 0) {
    if (e & 1) r = mul(r, base);
    base = mul(base, base);
    e >>= 1;
  }
  return r;
}

// c p c^{-1}
export const conj = (c, p) => mul(c, p, inv(c));

export const equal = (p, q) => p.length === q.length && p.every((v, i) => v === q[i]);

export function cycles(p) {
  const seen = new Array(p.length).fill(false);
  const out = [];
  for (let i = 0; i < p.length; i++) {
    if (seen[i]) continue;
    const c = [];
    for (let x = i; !seen[x]; x = p[x]) { seen[x] = true; c.push(x); }
    out.push(c);
  }
  return out;
}

// Cycle lengths, sorted descending.
export const cycleType = (p) => cycles(p).map((c) => c.length).sort((a, b) => b - a);

export const isInvolution = (p) => p.every((v, i) => p[v] === i);
export const isFixedPointFree = (p) => p.every((v, i) => v !== i);

export function isPerm(p) {
  const seen = new Set(p);
  return seen.size === p.length && p.every((v) => Number.isInteger(v) && v >= 0 && v < p.length);
}

// Letters <-> indices.
export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const fromString = (s) => [...s].map((ch) => ALPHABET.indexOf(ch));
export const toString = (p) => p.map((i) => ALPHABET[i]).join("");

// Readable cycle notation, e.g. "(AB)(CDE)"; fixed points omitted unless keepFixed.
export function cycleString(p, keepFixed = false) {
  return cycles(p)
    .filter((c) => keepFixed || c.length > 1)
    .map((c) => "(" + c.map((i) => ALPHABET[i]).join("") + ")")
    .join("") || "()";
}
