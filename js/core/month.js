// The two months of the worked example, and the paper's tests on them.
// Port of documentation/paper/example/example.py (enigma-rotor-recovery).
import { MONTH } from '../data/month.js';
import { W, ABC, mod, mul, inv, Pk, at, conj, same, conjSolutions, normalised, is26cycle, ROTORS, step, enigma, plugboard } from './enigma.js';

const load = (days) => days.map((d) => ({ g: W(d.g), S: W(d.S), A: d.A.map(W) }));
export const SEPT = load(MONTH.sept);
export const OCT = load(MONTH.oct);
export const RING_S = W(MONTH.ringS);
export const RING_O = W(MONTH.ringO);
export const MANUAL = MONTH.manual;
export const TURN_DAYS = MONTH.turnDays.map(([tag, k, i]) => ({ tag, k, i }));
export const NOTCH_N = ROTORS.III.notch; // September's right rotor, V
export const NOTCH_L = ROTORS.I.notch;   // October's right rotor, Q

// X_i = P^x S A_i S^-1 P^-x, for press i = 1..6
export function Xlist(day, ring) {
  return day.A.map((A, k) => {
    const x = mod(day.g[2] + k + 1 - ring[2]);
    return mul(Pk(x), day.S, A, inv(day.S), Pk(-x));
  });
}

let cache;
// Rejewski's step on both months: kappa and the right rotors up to twist.
export function rightRotors() {
  if (cache) return cache;
  const solve = (month, ring) => {
    for (const day of month) {
      const X = Xlist(day, ring);
      const sols = conjSolutions([0, 1, 2, 3, 4].map((i) => [X[i], X[i + 1]]), 3).filter(is26cycle);
      if (sols.length === 1) {
        const kappa = sols[0];
        return { kappa, zero: normalised(conjSolutions([[kappa, Pk(1)]], 1)[0]), day };
      }
    }
    throw new Error('no usable day');
  };
  const s = solve(SEPT, RING_S), o = solve(OCT, RING_O);
  cache = { kappaN: s.kappa, N0: s.zero, kappaL: o.kappa, L0: o.zero };
  return cache;
}

// For each press i = 1..5: does X_{i+1} = kappa X_i kappa^-1 hold?
export function notchChecks(day, ring, kappa) {
  const X = Xlist(day, ring);
  return [0, 1, 2, 3, 4].map((i) => same(X[i + 1], conj(kappa, X[i])));
}
export function notchVotes(month, ring, kappa) {
  const votes = new Array(26).fill(0);
  for (const day of month) {
    const i = notchChecks(day, ring, kappa).indexOf(false);
    if (i >= 0) votes[mod(day.g[2] + i + 1)]++;
  }
  return votes;
}

// C = P^y (N0)_x S A_i S^-1 (N0)_x^-1 P^-y  (press i = 1..6)
function peelC(day, ring, i, N0, y) {
  const x = mod(day.g[2] + i - ring[2]);
  const T = mul(Pk(y), at(N0, x), day.S);
  return conj(T, day.A[i - 1]);
}
// The pair (C before the middle rotor step, C after it) of one turnover day.
export function turnPair({ tag, k, i }) {
  const sept = tag === 'Sep';
  const day = (sept ? SEPT : OCT)[k], ring = sept ? RING_S : RING_O;
  const zero = sept ? rightRotors().N0 : rightRotors().L0;
  const y0 = mod(day.g[1] - ring[1]);
  return [peelC(day, ring, i - 1, zero, y0), peelC(day, ring, i, zero, y0 + 1)];
}

// All 26-cycles chi that satisfy the three turnover days, October turned by e.
export function chiFor(e) {
  const pairs = TURN_DAYS.map((t) => {
    const [a, b] = turnPair(t);
    return t.tag === 'Sep' ? [a, b] : [conj(Pk(e), a), conj(Pk(e), b)];
  });
  return conjSolutions(pairs, 3).filter(is26cycle);
}
// How far the three relations can be satisfied, for the on-screen meter.
export function daysSatisfiable(e) {
  const pairs = TURN_DAYS.map((t) => {
    const [a, b] = turnPair(t);
    return t.tag === 'Sep' ? [a, b] : [conj(Pk(e), a), conj(Pk(e), b)];
  });
  let n = 1;
  while (n < pairs.length && conjSolutions(pairs.slice(0, n + 1), 1).length) n++;
  return n;
}

let chiCache;
export function middle() {
  if (chiCache) return chiCache;
  for (let e = 0; e < 26; e++) {
    const sols = chiFor(e);
    if (sols.length) {
      chiCache = { e, chi: sols[0], M0: normalised(conjSolutions([[sols[0], Pk(1)]], 1)[0]) };
      return chiCache;
    }
  }
  throw new Error('no chi');
}

// Absolute settings at the first key press (needs the right rotor's notch only).
export function press1(month, ring, k, notchRight) {
  const [z, y, x] = month[k].g;
  return [mod(z - ring[0]), mod(y + (x === notchRight ? 1 : 0) - ring[1]), mod(x + 1 - ring[2])];
}

// B*(p): the reflector (turned by the unknown twist of L) as day k sees it.
export function Bstar(p, k) {
  const { N0, L0 } = rightRotors(), { M0 } = middle();
  const [z, y, x] = press1(SEPT, RING_S, k, NOTCH_N);
  const C = conj(mul(Pk(y), at(N0, x), SEPT[k].S), SEPT[k].A[0]);
  const Q = mul(Pk(-y), conj(mul(Pk(p), M0), C), Pk(y));
  return conj(at(L0, z), Q);
}
export const Mstar = () => mul(Pk(9), middle().M0); // p = 9, found on screen

// October: B(t) for day k, with the middle rotor M = M* P^-r.
export function Bt(t, k, M) {
  const { L0 } = rightRotors();
  const [z, y, x] = press1(OCT, RING_O, k, NOTCH_L);
  const T = mul(Pk(z), at(M, y), at(mul(Pk(t), L0), x), OCT[k].S);
  return conj(T, OCT[k].A[0]);
}
// Pairs of October days with equal left setting and different middle setting.
export function equalLeftPairs() {
  const out = [];
  for (let a = 0; a < 30; a++) {
    for (let b = a + 1; b < 30; b++) {
      const [za, ya] = press1(OCT, RING_O, a, NOTCH_L), [zb, yb] = press1(OCT, RING_O, b, NOTCH_L);
      if (za === zb && ya !== yb) out.push([a, b]);
    }
  }
  return out;
}

// The machine of the family for a given twist r of the right rotor.
export function candidate(r) {
  const { N0, L0 } = rightRotors();
  const N = mul(Pk(r), N0), M = mul(Mstar(), Pk(-r)), L = mul(Pk(r + 3), L0);
  const [z, y, x] = press1(SEPT, RING_S, 0, NOTCH_N);
  const T = mul(at(L, z), at(M, y), at(N, x), SEPT[0].S);
  return { N, M, L, R: conj(T, SEPT[0].A[0]) };
}

// How many of the 60 days (first key press, real stepping) a candidate machine reproduces.
export function daysReproduced(c) {
  let n = 0;
  for (const [month, ring, L, R, notch] of [[SEPT, RING_S, c.L, c.N, NOTCH_N], [OCT, RING_O, c.N, c.L, NOTCH_L]]) {
    for (const day of month) {
      const [z, y, x] = step(day.g, ROTORS.II.notch, notch).map((g, j) => mod(g - ring[j]));
      if (same(enigma(L, c.M, R, c.R, day.S, z, y, x), day.A[0])) n++;
    }
  }
  return n;
}

// Decrypt the manual's message (order II, I, III) with the candidate of twist r.
export function manualDecrypt(r) {
  const c = candidate(r);
  const ring = W(MANUAL.ring), S = W(MANUAL.S);
  let g = W(MANUAL.ground);
  return W(MANUAL.cipher).map((ch) => {
    g = step(g, NOTCH_L, NOTCH_N);
    const [z, y, x] = g.map((v, j) => mod(v - ring[j]));
    return ABC[enigma(c.M, c.L, c.N, c.R, S, z, y, x)[ch]];
  }).join('');
}
export { plugboard };
