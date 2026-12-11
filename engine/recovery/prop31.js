// Prop 3.1: the right rotor up to twist, from one day's six indicator permutations.
//
// With no turnover during the indicator, key i (i = 1..6) uses right setting x + i, so
//   A_i = S^-1 P^-(x+i) N^-1 P^(x+i) Q P^-(x+i) N P^(x+i) S,
// where Q (middle, left rotors and reflector) is the same for all six keys.
// Peeling the known plugboard and shifts gives
//   X_i = P^(x+i) S A_i S^-1 P^-(x+i) = N^-1 P^(x+i) Q P^-(x+i) N,
// so X_(i+1) = kappa X_i kappa^-1 with kappa = N^-1 P N, and the same holds for the products
//   X_(i+2) X_(i+1) = kappa (X_(i+1) X_i) kappa^-1.
// kappa is found from these relations; then N^-1 P N = kappa fixes N up to N -> P^k N.
import { mul, inv, shift, cycles } from "../perm.js";
import { conjugators } from "./conjugators.js";

// x is the absolute right setting before the first key press.
export function peel(As, S, x) {
  const n = S.length;
  return As.map((A, j) => {
    const e = x + j + 1;
    return mul(shift(n, e), S, A, inv(S), shift(n, -e));
  });
}

// [X2X1, X3X2, ...]
export const products = (Xs) => Xs.slice(1).map((X, j) => mul(X, Xs[j]));

// Candidates for kappa after using the first 1, 2, ... relations between consecutive products,
// and finally after keeping only single n-cycles (kappa is conjugate to P).
// Stage 0 is only counted (it can be large); later stages are listed.
export function kappaStages(Ys, { limit = 5000 } = {}) {
  const n = Ys[0].length;
  const stages = [];
  for (let r = 1; r < Ys.length; r++) {
    const pairs = Ys.slice(0, r + 1).slice(0, -1).map((Y, j) => [Y, Ys[j + 1]]);
    const list = conjugators(pairs, { limit });
    stages.push({ relations: r, candidates: list, truncated: list.length >= limit });
  }
  const last = stages[stages.length - 1].candidates;
  const single = last.filter((k) => cycles(k).length === 1);
  return { stages, nCycles: single, n };
}

// All n solutions of N^-1 P N = kappa: write kappa as one cycle (a_0 a_1 ... a_(n-1)) with a_0 = 0;
// then N(a_j) = j + k for a twist k.
export function rotorFromKappa(kappa, k) {
  const n = kappa.length;
  const N = new Array(n);
  let a = 0;
  for (let j = 0; j < n; j++) { N[a] = ((j + k) % n + n) % n; a = kappa[a]; }
  return N;
}
