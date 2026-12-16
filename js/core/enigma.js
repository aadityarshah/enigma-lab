// Permutations and the Enigma I. A permutation is an array p with p[i] = image of letter i.
// Conventions of the paper: products compose right to left, P = (A B ... Z), U_k = P^-k U P^k.
// Port of documentation/paper/example/enigma_lib.py (enigma-rotor-recovery).

export const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const W = (s) => [...s].map((c) => ABC.indexOf(c));
export const str = (p) => p.map((i) => ABC[i]).join('');
export const mod = (a, n = 26) => ((a % n) + n) % n;

export const ROTORS = {
  I: { wiring: W('EKMFLGDQVZNTOWYHXUSPAIBRCJ'), notch: ABC.indexOf('Q') },
  II: { wiring: W('AJDKSIRUXBLHWTMCQGZNPYFVOE'), notch: ABC.indexOf('E') },
  III: { wiring: W('BDFHJLCPRTXVZNYEIWGAKMUSQO'), notch: ABC.indexOf('V') },
};
export const REFLECTOR_A = W('EJMZALYXVBWFCRQUONTSPIKHGD');

export const identity = (n = 26) => Array.from({ length: n }, (_, i) => i);

export function mul(...ps) {
  let r = identity(ps[0].length);
  for (let k = ps.length - 1; k >= 0; k--) r = r.map((i) => ps[k][i]);
  return r;
}
export function inv(p) {
  const q = new Array(p.length);
  p.forEach((v, i) => { q[v] = i; });
  return q;
}
export const Pk = (k, n = 26) => Array.from({ length: n }, (_, i) => mod(i + k, n));
export const at = (X, k) => mul(Pk(-k, X.length), X, Pk(k, X.length));
export const conj = (k, a) => mul(k, a, inv(k));
export const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

export function cycles(p) {
  const seen = new Set(), out = [];
  for (let i = 0; i < p.length; i++) {
    if (seen.has(i)) continue;
    const c = [];
    for (let j = i; !seen.has(j); j = p[j]) { seen.add(j); c.push(j); }
    out.push(c);
  }
  return out;
}
export const cycleText = (p, keepFixed = true) =>
  cycles(p).filter((c) => keepFixed || c.length > 1).map((c) => `(${c.map((i) => ABC[i]).join('')})`).join(' ');
export const is26cycle = (p) => cycles(p).length === 1;

// Every tau with tau a = b tau for every pair [a, b] (up to `limit` of them).
export function conjSolutions(pairs, limit = 100) {
  const n = pairs[0][0].length, out = [];
  (function go(beta, used) {
    if (out.length >= limit) return;
    const x = beta.indexOf(-1);
    if (x < 0) { out.push(beta); return; }
    for (let v = 0; v < n; v++) {
      if (used[v]) continue;
      const nb = beta.slice(), nu = used.slice(), queue = [x];
      nb[x] = v; nu[v] = true;
      let ok = true;
      while (queue.length && ok) {
        const t = queue.pop();
        for (const [a, b] of pairs) {
          const u = a[t], w = b[nb[t]];
          if (nb[u] < 0) {
            if (nu[w]) { ok = false; break; }
            nb[u] = w; nu[w] = true; queue.push(u);
          } else if (nb[u] !== w) { ok = false; break; }
        }
      }
      if (ok) go(nb, nu);
    }
  })(new Array(n).fill(-1), new Array(n).fill(false));
  return out;
}

// The member P^j sigma of {P^j sigma} which sends A to A.
export const normalised = (sigma) => mul(Pk(-sigma[0], sigma.length), sigma);

// The machine at absolute rotor settings (z, y, x): pi = T^-1 R T with T = L_z M_y N_x S.
export function halfway(L, M, N, S, z, y, x) {
  return mul(at(L, z), at(M, y), at(N, x), S);
}
export function enigma(L, M, N, R, S, z, y, x) {
  const T = halfway(L, M, N, S, z, y, x);
  return mul(inv(T), R, T);
}

// Window settings [gL, gM, gN] after one key press, double step included.
export function step([z, y, x], notchM, notchN) {
  if (y === notchM) return [mod(z + 1), mod(y + 1), mod(x + 1)];
  if (x === notchN) return [z, mod(y + 1), mod(x + 1)];
  return [z, y, mod(x + 1)];
}

// A whole machine you can type on. rotors = names left to right, e.g. ['I','II','III'].
export class Machine {
  constructor({ rotors = ['I', 'II', 'III'], ring = 'AAA', ground = 'AAA', plugs = [], reflector = REFLECTOR_A } = {}) {
    this.rotors = rotors.map((r) => (typeof r === 'string' ? ROTORS[r] : r));
    this.ring = W(ring);
    this.windows = W(ground);
    this.plugs = plugboard(plugs);
    this.reflector = reflector;
  }

  set(ground) { this.windows = W(ground); }

  // Rotor settings actually seen by the current: window letter minus ring setting.
  settings() { return this.windows.map((g, i) => mod(g - this.ring[i])); }

  // Press one key (letter index): the rotors step first, then current flows.
  press(letter) {
    const [L, M, N] = this.rotors;
    this.windows = step(this.windows, M.notch, N.notch);
    return this.trace(letter);
  }

  // Every station the current visits at the present position.
  trace(letter) {
    const [L, M, N] = this.rotors, [z, y, x] = this.settings(), S = this.plugs;
    const fwd = [S, at(N.wiring, x), at(M.wiring, y), at(L.wiring, z)];
    const path = [letter];
    let c = letter;
    for (const p of fwd) { c = p[c]; path.push(c); }
    c = this.reflector[c]; path.push(c);
    for (let i = fwd.length - 1; i >= 0; i--) { c = inv(fwd[i])[c]; path.push(c); }
    return { out: c, path };
  }

  type(text) { return W(text).map((c) => ABC[this.press(c).out]).join(''); }
}

export function plugboard(pairs) {
  const S = identity();
  for (const pair of pairs) {
    const [a, b] = W(pair);
    S[a] = b; S[b] = a;
  }
  return S;
}

// A small seeded generator so that toy puzzles are the same for every reader.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled(n, random = Math.random) {
  const p = identity(n);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p;
}
// A random involution without fixed points (n even).
export function randomPairing(n, random = Math.random) {
  const order = shuffled(n, random), p = new Array(n);
  for (let i = 0; i < n; i += 2) { p[order[i]] = order[i + 1]; p[order[i + 1]] = order[i]; }
  return p;
}
