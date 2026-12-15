// From the products read off the traffic to the involutions, by the route of the SRIP notebook:
//   1. the traffic gives only chains of the product Y = A4A1 (some letters were never seen),
//   2. the pairing theorem says which ways of closing the chains into cycles are possible,
//   3. the mirror rule turns each closed product into candidate pairs (A1, A4), product of the cycle lengths of
//      one cycle per pair of them in all,
//   4. a few message keys whose plaintext is known pick out the right pair.
// Pure JavaScript. Permutations are arrays, Y[x] = -1 where the traffic has not shown the image of x.
import { cycles } from "../perm.js";
import { mul, isInvolution, isFixedPointFree } from "../perm.js";

// Chains and complete cycles of a partial product. A chain is a list of letters x0 -> x1 -> ... with the
// image of the last letter unknown. A letter never seen at all is a chain of length 1.
export function chainsOf(Y) {
  const n = Y.length, hasIn = new Array(n).fill(false);
  Y.forEach((y) => { if (y >= 0) hasIn[y] = true; });
  const seen = new Array(n).fill(false), chains = [], full = [];
  for (let x = 0; x < n; x++) {
    if (hasIn[x]) continue;
    const c = [];
    for (let y = x; y >= 0 && !seen[y]; y = Y[y]) { c.push(y); seen[y] = true; }
    chains.push(c);
  }
  for (let x = 0; x < n; x++) {
    if (seen[x]) continue;
    const c = [];
    for (let y = x; !seen[y]; y = Y[y]) { c.push(y); seen[y] = true; }
    full.push(c);
  }
  return { chains, cycles: full };
}

// Every length of a pairing-theorem product occurs an even number of times.
const evenLengths = (lens) => { const m = new Map(); lens.forEach((l) => m.set(l, (m.get(l) || 0) + 1)); return [...m.values()].every((c) => c % 2 === 0); };

// All ways to close the chains of Y into cycles so that the lengths can pair up. maxChains guards the k! search.
export function completions(Y, { maxChains = 9 } = {}) {
  const { chains, cycles: full } = chainsOf(Y), k = chains.length;
  if (k > maxChains) return { chains, cycles: full, candidates: [], tooMany: true };
  const out = [], next = new Array(k), used = new Array(k).fill(false);
  const finish = () => {
    // next[i] is the chain that follows chain i. Read off the cycles of this arrangement.
    const lens = full.map((c) => c.length), seen = new Array(k).fill(false);
    for (let i = 0; i < k; i++) {
      if (seen[i]) continue;
      let l = 0;
      for (let j = i; !seen[j]; j = next[j]) { seen[j] = true; l += chains[j].length; }
      lens.push(l);
    }
    if (!evenLengths(lens)) return;
    const P = Y.slice();
    for (let i = 0; i < k; i++) P[chains[i].at(-1)] = chains[next[i]][0];
    out.push(P);
  };
  const go = (i) => { if (i === k) return finish(); for (let j = 0; j < k; j++) if (!used[j]) { used[j] = true; next[i] = j; go(i + 1); used[j] = false; } };
  go(0);
  return { chains, cycles: full, candidates: out, tooMany: false };
}

// All perfect matchings of a list, as lists of [a, b] pairs.
function* matchings(list) {
  if (!list.length) { yield []; return; }
  const [a, ...rest] = list;
  for (let i = 0; i < rest.length; i++) {
    const b = rest[i], others = rest.slice(0, i).concat(rest.slice(i + 1));
    for (const m of matchings(others)) yield [[a, b], ...m];
  }
}

// Every proper involution A1 that the mirror rule allows for the product Y: each cycle is matched with another
// of the same length and laid onto it backwards, at one of l alignments. The second involution is A4 = Y A1.
export function* involutionCandidates(Y) {
  const n = Y.length, groups = new Map();
  cycles(Y).forEach((c) => { if (!groups.has(c.length)) groups.set(c.length, []); groups.get(c.length).push(c); });
  const lens = [...groups.keys()].sort((a, b) => b - a);
  if (lens.some((l) => groups.get(l).length % 2)) return;
  const A = new Array(n).fill(-1);
  function* byLength(li) {
    if (li === lens.length) { yield; return; }
    const l = lens[li];
    for (const m of matchings(groups.get(l))) yield* byPair(li, m, 0);
  }
  function* byPair(li, m, pi) {
    if (pi === m.length) { yield* byLength(li + 1); return; }
    const [C, D] = m[pi], l = C.length;
    for (let s = 0; s < l; s++) {
      C.forEach((c, i) => { const d = D[(((s - i) % l) + l) % l]; A[c] = d; A[d] = c; });
      yield* byPair(li, m, pi + 1);
    }
  }
  for (const _ of byLength(0)) yield A.slice();
}

// How many candidates involutionCandidates(Y) yields: for each length l occurring 2m times,
// (2m - 1)!! matchings, each with l^m alignments.
export function countCandidates(Y) {
  const byLen = new Map();
  cycles(Y).forEach((c) => byLen.set(c.length, (byLen.get(c.length) || 0) + 1));
  let total = 1;
  for (const [l, c] of byLen) {
    if (c % 2) return 0;
    const m = c / 2;
    for (let i = 2 * m - 1; i > 1; i -= 2) total *= i;
    total *= l ** m;
  }
  return total;
}

// The search space of one position: every (candidate product, A1, A4) that is consistent with the known keys.
// known: [{ k, c1, c4 }], the key letter k and the two indicator letters at this position of a message whose key
// is known. A message gives A1(k) = c1 and A4(k) = c4, for each of the three positions on its own.
export function survivors(candidates, known = [], { limit = 100000 } = {}) {
  const found = [];
  let tried = 0, truncated = false;
  candidates.forEach((Y, ci) => {
    if (truncated) return;
    for (const A1 of involutionCandidates(Y)) {
      if (++tried > limit) { truncated = true; return; }
      if (known.every(({ k, c1, c4 }) => A1[k] === c1 && mul(Y, A1)[k] === c4)) found.push({ cand: ci, A1, A4: mul(Y, A1), Y });
    }
  });
  return { found, tried, truncated };
}

// Sanity check used by the tests: both factors are proper involutions with the right product.
export const isFactorisation = (Y, A1, A4) => isInvolution(A1) && isFixedPointFree(A1) && isInvolution(A4) && isFixedPointFree(A4)
  && mul(A4, A1).every((v, i) => v === Y[i]);
