import { test } from "node:test";
import assert from "node:assert/strict";
import { ROTORS, NOTCHES, REFLECTORS, identity, fromString, dayMachine, dayData, Enigma,
  recoverMiddleFixed, reproduces } from "../engine/index.js";

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ri = (r, n) => Math.floor(r() * n);
function plug(r, n, k) { const p = identity(n); const o = identity(n); for (let i = n - 1; i > 0; i--) { const j = ri(r, i + 1); [o[i], o[j]] = [o[j], o[i]]; } for (let i = 0; i < k; i++) { p[o[2 * i]] = o[2 * i + 1]; p[o[2 * i + 1]] = o[2 * i]; } return p; }

const phys = { L: ROTORS.III, M: ROTORS.II, N: ROTORS.I, R: REFLECTORS.B, notches: { L: NOTCHES.III, M: NOTCHES.II, N: NOTCHES.I } };

function moves(day) {                       // which slots move during the six keys: [left, middle] flags per key
  const e = new Enigma(dayMachine(phys, day));
  const out = [];
  for (let i = 0; i < 6; i++) { const g = e.ground; const nx = e.nextGround(); out.push([nx[0] !== g[0], nx[1] !== g[1]]); e.ground = nx; }
  return out;
}

test("middle-rotor-fixed recovery on Enigma I gives 26 machines, one of them the real one", () => {
  const r = rng(7);
  const rand = (month) => ({ month, S: plug(r, 26, 6), ring: [ri(r, 26), ri(r, 26), ri(r, 26)], ground: [ri(r, 26), ri(r, 26), ri(r, 26)] });
  const quiet = (d) => moves(d).every(([a, b]) => !a && !b);
  const find = (month, ok) => { for (;;) { const d = rand(month); if (ok(d)) return d; } };
  const sep0 = find("sep", quiet), oct0 = find("oct", quiet);
  const turnovers = [];
  while (turnovers.length < 3) {
    const d = rand("sep");
    const m = moves(d);
    const k = m.findIndex(([, b]) => b);
    if (k >= 1 && !m.some(([a]) => a) && m.filter(([, b]) => b).length === 1) turnovers.push(d);
  }
  const b1 = rand("sep"); const b2 = find("sep", (d) => (d.ground[0] - d.ring[0] - b1.ground[0] + b1.ring[0] + 26) % 26 !== 0);
  const t1 = rand("oct"); const t2 = find("oct", (d) => {
    const z1 = (t1.ground[0] - t1.ring[0] + 26) % 26, z2 = (d.ground[0] - d.ring[0] + 26) % 26;
    const y1 = dayData(phys, t1).sets[0][1], y2 = dayData(phys, d).sets[0][1];
    return z1 === z2 && y1 !== y2 && dayData(phys, t1).sets[0][0] === dayData(phys, d).sets[0][0];
  });
  const res = recoverMiddleFixed(phys, { sep0, oct0, turnovers, bPair: [b1, b2], tPair: [t1, t2] });
  assert.equal(res.fail, undefined, res.fail);
  assert.equal(res.nN, NOTCHES.I);
  assert.equal(res.candidates.length, 26);
  assert.ok(res.deltaConstant);
  assert.ok(res.trueIndex >= 0);
  for (const c of res.candidates) for (const d of [sep0, oct0, ...turnovers, b1, b2, t1, t2]) assert.ok(reproduces(c, phys, d));
});
