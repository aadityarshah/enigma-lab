// The Enigma model of the report, for an alphabet of any size n.
//
//   pi = S^-1 P^-x N^-1 P^x P^-y M^-1 P^y P^-z L^-1 P^z R P^-z L P^z P^-y M P^y P^-x N P^x S   (eq. 4)
//
// Settings (z, y, x) are absolute: absolute = ground - ring.
// Stepping (eqs. 1-3) uses ground settings, before each key press:
//   left steps if g_M = n_M; middle steps if g_N = n_N or g_M = n_M; right always steps.
// Indices are 0-based (A = 0). Notch values are the ground position at which the next rotor is kicked.

import { mul, inv, shift } from "./perm.js";

const mod = (a, n) => ((a % n) + n) % n;

export class Enigma {
  constructor({ L, M, N, R, S, notches, ring = [0, 0, 0], ground = [0, 0, 0] }) {
    const n = R.length;
    for (const [name, p] of Object.entries({ L, M, N, S })) {
      if (p.length !== n) throw new Error(`${name} has size ${p.length}, expected ${n}`);
    }
    Object.assign(this, { n, L, M, N, R, S, notches: { ...notches } });
    this.ring = [...ring];
    this.ground = [...ground];
  }

  // Absolute settings [z, y, x].
  settings() {
    return this.ground.map((g, i) => mod(g - this.ring[i], this.n));
  }

  // The permutation pi for the current settings (no stepping).
  perm() {
    const { n, L, M, N, R, S } = this;
    const [z, y, x] = this.settings();
    const P = (k) => shift(n, k);
    const k = mul(P(-z), L, P(z), P(-y), M, P(y), P(-x), N, P(x), S);
    return mul(inv(k), R, k);
  }

  // Ground settings after one key press, without changing this machine.
  nextGround(g = this.ground) {
    const [gL, gM, gN] = g;
    const { L: nL, M: nM, N: nN } = this.notches; // nL unused: the left rotor kicks nothing
    void nL;
    const stepL = gM === nM;
    const stepM = gN === nN || gM === nM;
    return [
      mod(gL + (stepL ? 1 : 0), this.n),
      mod(gM + (stepM ? 1 : 0), this.n),
      mod(gN + 1, this.n),
    ];
  }

  // Step, then return the permutation used for this key.
  press() {
    this.ground = this.nextGround();
    return this.perm();
  }

  encrypt(indices) {
    return indices.map((c) => this.press()[c]);
  }

  // The six permutations A_1..A_6 used for the doubled indicator, from the current ground setting.
  // Does not change this machine.
  indicatorPerms(count = 6) {
    const copy = this.clone();
    return Array.from({ length: count }, () => copy.press());
  }

  clone() {
    return new Enigma({
      L: this.L, M: this.M, N: this.N, R: this.R, S: this.S,
      notches: this.notches, ring: this.ring, ground: this.ground,
    });
  }
}
