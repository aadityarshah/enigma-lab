// Two months of the middle-rotor-fixed case, and the recovery steps after Prop 3.1.
//
// Physical rotors L, M, N and reflector R. September uses order (L, M, N); October (N, M, L).
// A day is { month: "sep" | "oct", S, ring, ground } (ground and ring as [left, middle, right]).
import { Enigma } from "../enigma.js";
import { mul, inv, shift, conj, equal, cycles } from "../perm.js";
import { conjugators } from "./conjugators.js";
import { peel, rotorFromKappa } from "./prop31.js";

export const ORDERS = { sep: ["L", "M", "N"], oct: ["N", "M", "L"] };

// Enigma options for a day, from the physical machine { L, M, N, R, notches: { L, M, N } }.
export function dayMachine(phys, day) {
  const [a, b, c] = ORDERS[day.month];
  return {
    L: phys[a], M: phys[b], N: phys[c], R: phys.R, S: day.S,
    notches: { L: phys.notches[a], M: phys.notches[b], N: phys.notches[c] },
    ring: day.ring, ground: day.ground,
  };
}

// The six letter involutions of a day and the absolute settings [z, y, x] used for each key.
export function dayData(phys, day) {
  const e = new Enigma(dayMachine(phys, day));
  const start = e.settings();
  const As = [], sets = [];
  for (let i = 0; i < 6; i++) { As.push(e.press()); sets.push(e.settings()); }
  return { As, sets, start };
}

// ---- Prop 5.3: the kappa test --------------------------------------------------------------
// X_i computed as if only the right rotor moved; holds[n-1] says whether X_(n+1) = kappa X_n kappa^-1.
export function kappaTest(As, S, x, kappa) {
  const Xs = peel(As, S, x);
  return Xs.slice(1).map((X, j) => equal(X, conj(kappa, Xs[j])));
}

// From the test: the first failure n gives n_N = g_N + n; a second failure at n + 1 gives n_M = g_M + 1.
export function notchesFromTest(holds, ground, n) {
  const fails = holds.map((h, j) => (h ? 0 : j + 1)).filter(Boolean);
  if (!fails.length) return { fails };
  const out = { fails, turnoverKey: fails[0] + 1, nN: (ground[2] + fails[0]) % n };
  if (fails.length > 1 && fails[1] === fails[0] + 1) out.nM = (ground[1] + 1) % n;
  return out;
}

// ---- Prop 5.5: the middle rotor up to twist from turnover days ---------------------------
// For a day whose turnover happens at key j2 (j1 = j2 - 1), with settings (z, y, x) at key j1:
//   hat1 = P^(y-x) N0 P^x S A_j1 S^-1 P^-x N0^-1 P^(x-y)
//   hat2 = P^(y-x) N0 P^(x+1) S A_j2 S^-1 P^-(x+1) N0^-1 P^(x-y)
// and hat2 = chi hat1 chi^-1 with chi = M*^-1 P M*, M* = M P^r.
export function hats(A1, A2, S, N0, set) {
  const n = S.length, P = (k) => shift(n, k);
  const [, y, x] = set;
  const h = (A, xx) => mul(P(y - x), N0, P(xx), S, A, inv(S), P(-xx), inv(N0), P(x - y));
  return [h(A1, x), h(A2, x + 1)];
}

// Relations between consecutive turnover days: hat2(k+1) hat2(k) = chi (hat1(k+1) hat1(k)) chi^-1.
export function chiStages(hatPairs) {
  const pairs = [];
  for (let k = 0; k + 1 < hatPairs.length; k++) {
    pairs.push([mul(hatPairs[k + 1][0], hatPairs[k][0]), mul(hatPairs[k + 1][1], hatPairs[k][1])]);
  }
  const first = conjugators([pairs[0]], { limit: 20000 });
  const all = first.filter((c) => pairs.every(([a, b]) => equal(conj(c, a), b)));
  return { pairs, first, all, nCycles: all.filter((c) => cycles(c).length === 1) };
}

// ---- Def 5.14 / Method 5.8: the twist p ----------------------------------------------------
// B(p) = K0 A K0^-1 with K0 = P^-z L0 P^(z-y+p) M0 P^(y-x) N0 P^x S, using A = A_1 and the settings
// after the first key press. With the right p, B(p) = P^-t R P^t on every day.
export function Bstar(p, A, S, L0, M0, N0, set) {
  const n = S.length, P = (k) => shift(n, k);
  const [z, y, x] = set;
  const K0 = mul(P(-z), L0, P(z - y + p), M0, P(y - x), N0, P(x), S);
  return mul(K0, A, inv(K0));
}

// ---- Method 5.6 in October: the twist t of L, for a given middle rotor M ----------------------
// October order (N, M, L): B(t) = P^z Q A Q^-1 P^-z with Q = P^-y M P^y P^-x P^t L0 P^x S.
// With the right t, B(t) = N^-1 P^z R P^-z N, which is the same on two days with equal z.
export function Bright(t, A, S, M, L0, set) {
  const n = S.length, P = (k) => shift(n, k);
  const [z, y, x] = set;
  const Q = mul(P(-y), M, P(y), P(-x), P(t), L0, P(x), S);
  return mul(P(z), Q, A, inv(Q), P(-z));
}

// The reflector from a known day: A = K^-1 R K, so R = K A K^-1.
export function reflectorFrom(rot, A, S, set) {
  const n = S.length, P = (k) => shift(n, k);
  const [z, y, x] = set;
  const K = mul(P(-z), rot.left, P(z), P(-y), rot.middle, P(y), P(-x), rot.right, P(x), S);
  return mul(K, A, inv(K));
}

export { rotorFromKappa };
