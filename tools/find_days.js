// Picks the hidden machines used by the site and checks that each chapter's method works cleanly on them.
// Usage: node tools/find_days.js        (writes site/data/machines.js)
//
// 10 letters: a random machine from a fixed seed, searched until the September day satisfies:
//   - no turnover during the six indicator keys (Prop 3.1 assumes only the right rotor moves);
//   - the first relation leaves a modest number of kappa candidates (so the candidate grid is readable);
//   - one relation is not enough, but all of them pin kappa down to a single n-cycle.
// 26 letters: Enigma I (III, II, I, reflector B), searching over plugboard and day settings the same way.
import { writeFileSync } from "node:fs";
import { Enigma, ROTORS, NOTCHES, REFLECTORS, identity, toString, ALPHABET,
  peel, products, kappaStages, centralizerSize, mul, inv, shift, equal,
  productFromTraffic, pairCycles, alignmentFor, dayMachine, dayData, recoverMiddleFixed, reproduces,
  fromString } from "../engine/index.js";

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const randInt = (r, n) => Math.floor(r() * n);
function randPerm(r, n) {
  const p = identity(n);
  for (let i = n - 1; i > 0; i--) { const j = randInt(r, i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  return p;
}
function randPairs(r, n, k) {        // involution with k swapped pairs (k = n/2: fixed-point free)
  const order = randPerm(r, n), p = identity(n);
  for (let i = 0; i < k; i++) { const a = order[2 * i], b = order[2 * i + 1]; p[a] = b; p[b] = a; }
  return p;
}

function check(m) {
  const n = m.R.length;
  const e = new Enigma(m);
  // No turnover during the indicator: the middle and left rotors must not move.
  let g = e.ground;
  for (let i = 0; i < 6; i++) {
    const next = e.nextGround(g);
    if (next[0] !== g[0] || next[1] !== g[1]) return null;
    g = next;
  }
  const As = e.indicatorPerms();
  // Chapter 3: every cycle length of A4A1, A5A2, A6A3 occurs exactly twice, so partners are forced.
  for (const i of [0, 1, 2]) if (!pairCycles(mul(As[i + 3], As[i]))) return null;
  const Xs = peel(As, m.S, e.settings()[2]);
  const Ys = products(Xs);
  const first = centralizerSize(Ys[0]);
  const { stages, nCycles } = kappaStages(Ys, { limit: 100000 });
  const kappa = mul(inv(m.N), shift(n), m.N);
  if (nCycles.length !== 1 || !equal(nCycles[0], kappa)) return null;
  return { first, counts: stages.map((s) => s.candidates.length), final: nCycles.length };
}

const show = (p) => toString(p);
const out = {};

// 10 letters.
{
  const r = rng(1938);
  for (let tries = 0; tries < 100000; tries++) {
    const n = 10;
    const m = {
      L: randPerm(r, n), M: randPerm(r, n), N: randPerm(r, n), R: randPairs(r, n, n / 2), S: randPairs(r, n, 2),
      notches: { L: randInt(r, n), M: randInt(r, n), N: randInt(r, n) },
      ring: [randInt(r, n), randInt(r, n), randInt(r, n)], ground: [randInt(r, n), randInt(r, n), randInt(r, n)],
    };
    const c = check(m);
    if (!c) continue;
    if (c.first > 400n || c.first < 40n || c.counts[0] < 3) continue;
    console.log("10 letters after", tries + 1, "tries:", { first: String(c.first), counts: c.counts });
    out.ten = { ...Object.fromEntries(["L", "M", "N", "R", "S"].map((k) => [k, show(m[k])])),
      notches: m.notches, ring: m.ring, ground: m.ground, stats: { first: Number(c.first), counts: c.counts } };
    break;
  }
}

// Chapter 1 demo machine (10 letters): any machine, kept separate so the hidden one is not shown.
{
  const r = rng(1919), n = 10;
  const m = { L: randPerm(r, n), M: randPerm(r, n), N: randPerm(r, n), R: randPairs(r, n, n / 2), S: randPairs(r, n, 2) };
  out.demoTen = { ...Object.fromEntries(Object.entries(m).map(([k, v]) => [k, show(v)])),
    notches: { L: 0, M: 4, N: 7 }, ring: [2, 0, 3], ground: [0, 3, 5] };
}

// 26 letters.
{
  const r = rng(1932);
  for (let tries = 0; tries < 100000; tries++) {
    const m = {
      L: ROTORS.III, M: ROTORS.II, N: ROTORS.I, R: REFLECTORS.B, S: randPairs(r, 26, 6),
      notches: { L: NOTCHES.III, M: NOTCHES.II, N: NOTCHES.I },
      ring: [randInt(r, 26), randInt(r, 26), randInt(r, 26)], ground: [randInt(r, 26), randInt(r, 26), randInt(r, 26)],
    };
    const c = check(m);
    if (!c) continue;
    if (c.first > 2000n || c.first < 100n || c.counts[0] < 2) continue;
    console.log("26 letters after", tries + 1, "tries:", { first: String(c.first), counts: c.counts });
    out.twentySix = { ...Object.fromEntries(["L", "M", "N", "R", "S"].map((k) => [k, show(m[k])])),
      rotorNames: ["III", "II", "I"], reflectorName: "B",
      notches: m.notches, ring: m.ring, ground: m.ground, stats: { first: Number(c.first), counts: c.counts } };
    break;
  }
}

// Chapters 2-3: one day of traffic for each hidden machine. Keys are random, except that some operators
// were lazy and typed one letter three times. Checks: the traffic completes all three products, and the
// lazy keys alone fix the mirror-rule alignment of every cycle pair.
function traffic(key, count, seed) {
  const d = out[key];
  const n = d.R.length;
  const opts = (k) => fromStr(d[k]);
  const m = { L: opts("L"), M: opts("M"), N: opts("N"), R: opts("R"), S: opts("S"), notches: d.notches, ring: d.ring, ground: d.ground };
  const As = new Enigma(m).indicatorPerms();
  for (let t = 0; t < 1000; t++) {
    const r = rng(seed + t);
    const keys = Array.from({ length: count }, () => {
      if (r() < 0.15) { const c = randInt(r, n); return [c, c, c]; }
      return [randInt(r, n), randInt(r, n), randInt(r, n)];
    });
    const inds = keys.map((k) => [0, 1, 2, 3, 4, 5].map((i) => As[i][k[i % 3]]));
    const ok = [0, 1, 2].every((i) => {
      const Y = productFromTraffic(inds, n, i);
      if (Y.includes(-1)) return false;
      const pairs = pairCycles(Y);
      const fixed = new Set();
      keys.forEach((k, j) => {
        if (k[0] !== k[1] || k[1] !== k[2]) return;
        const a = alignmentFor(pairs, k[0], inds[j][i]);
        if (a) fixed.add(a.pair);
      });
      return fixed.size === pairs.length;
    });
    if (!ok) continue;
    const lazy = keys.filter((k) => k[0] === k[1] && k[1] === k[2]).length;
    console.log(key, "traffic: seed", seed + t, count, "messages,", lazy, "lazy keys");
    d.keys = keys.map((k) => k.map((c) => ALPHABET[c]).join(""));
    return;
  }
  throw new Error("no traffic found for " + key);
}
const fromStr = (w) => [...w].map((ch) => ALPHABET.indexOf(ch));
traffic("ten", 30, 500);
traffic("twentySix", 90, 900);

// Chapters 5-10: the rest of both months. September (L, M, N), October (N, M, L).
// Picks the special days each chapter needs and checks that the whole recovery succeeds:
// kappa_L unique, notch found, chi unique, p unique, t unique for every r, and the test message
// (a third rotor order) singles out the real machine among the n candidates.
function months(key, seed, plugs, plain) {
  const d = out[key];
  const n = d.R.length;
  const phys = { L: fromStr(d.L), M: fromStr(d.M), N: fromStr(d.N), R: fromStr(d.R), notches: { ...d.notches } };
  const sep0 = { month: "sep", S: fromStr(d.S), ring: d.ring, ground: d.ground };
  const r = rng(seed);
  const rand = (month) => ({ month, S: randPairs(r, n, plugs), ring: [randInt(r, n), randInt(r, n), randInt(r, n)], ground: [randInt(r, n), randInt(r, n), randInt(r, n)] });
  const moves = (day) => {
    const e = new Enigma(dayMachine(phys, day));
    const res = [];
    for (let i = 0; i < 6; i++) { const g = e.ground, nx = e.nextGround(); res.push([nx[0] !== g[0], nx[1] !== g[1]]); e.ground = nx; }
    return res;
  };
  const quiet = (day) => moves(day).every(([a, b]) => !a && !b);
  const turnover = (day) => { const m = moves(day); const k = m.findIndex(([, b]) => b); return k >= 1 && !m.some(([a]) => a) && m.filter(([, b]) => b).length === 1; };
  const doubleStep = (day) => { const m = moves(day); const k = m.findIndex(([, b]) => b); return k >= 1 && k <= 4 && m[k + 1][0] && m[k + 1][1]; };
  const find = (month, ok) => { for (let i = 0; i < 100000; i++) { const x = rand(month); if (ok(x)) return x; } throw new Error("no day"); };
  const zAfter = (day) => dayData(phys, day).sets[0];

  for (let attempt = 0; attempt < 200; attempt++) {
    const oct0 = find("oct", quiet);
    const turnovers = [find("sep", turnover), find("sep", turnover), find("sep", turnover)];
    const dbl = find("sep", doubleStep);
    const b1 = find("sep", quiet);
    const b2 = find("sep", (x) => quiet(x) && zAfter(x)[0] !== zAfter(b1)[0]);
    const t1 = find("oct", quiet);
    const t2 = find("oct", (x) => quiet(x) && zAfter(x)[0] === zAfter(t1)[0] && zAfter(x)[1] !== zAfter(t1)[1]);
    const days = { sep0, oct0, turnovers, bPair: [b1, b2], tPair: [t1, t2] };
    const res = recoverMiddleFixed(phys, days);
    if (res.fail) { console.log(key, "attempt", attempt, res.fail); continue; }
    if (res.trueIndex < 0) continue;
    // Third rotor order for the test message: (M, L, N) in slots (left, middle, right).
    const tOrder = ["M", "L", "N"];
    const test = { S: randPairs(r, n, plugs), ring: [randInt(r, n), randInt(r, n), randInt(r, n)], ground: [randInt(r, n), randInt(r, n), randInt(r, n)] };
    const enc = (rot) => {
      const e = new Enigma({ L: rot[tOrder[0]], M: rot[tOrder[1]], N: rot[tOrder[2]], R: rot.R, S: test.S,
        notches: { L: phys.notches[tOrder[0]], M: phys.notches[tOrder[1]], N: phys.notches[tOrder[2]] }, ring: test.ring, ground: test.ground });
      return toString(e.encrypt(fromStr(plain)));
    };
    const cipher = enc(phys);
    const matching = res.candidates.filter((c) => enc(c) === cipher).length;
    if (matching !== 1) { console.log(key, "attempt", attempt, "test message matches", matching); continue; }
    const allDays = [sep0, oct0, ...turnovers, dbl, b1, b2, t1, t2];
    if (!res.candidates.every((c) => allDays.every((x) => reproduces(c, phys, x)))) throw new Error("candidate fails a day");
    const ser = (x) => ({ month: x.month, S: toString(x.S), ring: x.ring, ground: x.ground });
    d.days = { oct0: ser(oct0), turnovers: turnovers.map(ser), double: ser(dbl), bPair: [ser(b1), ser(b2)], tPair: [ser(t1), ser(t2)] };
    d.test = { order: tOrder, S: toString(test.S), ring: test.ring, ground: test.ground, plain, cipher };
    console.log(key, "months ok: nN", res.nN, "p", res.p, "delta", res.delta, "true r", res.trueIndex,
      "chi stages", res.chiStages.first.length, res.chiStages.all.length);
    return;
  }
  throw new Error("months failed for " + key);
}
months("ten", 4040, 2, "BADGEHEADEDIGBEACH");
months("twentySix", 6060, 6, "FEINDLICHEINFANTERIEKOLONNEBEOBACHTET");

if (!out.ten || !out.twentySix || !out.demoTen) { console.error("search failed", Object.keys(out)); process.exit(1); }
writeFileSync(new URL("../site/data/machines.js", import.meta.url),
  "// Generated by tools/find_days.js. Do not edit by hand.\n" +
  "// Letters are 0-based positions in the alphabet; wirings are images of A, B, C, ...\n" +
  "export const MACHINES = " + JSON.stringify(out, null, 1) + ";\n");
console.log("wrote site/data/machines.js");
