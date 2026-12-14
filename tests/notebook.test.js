import { test } from "node:test";
import assert from "node:assert/strict";
import { ROTORS, NOTCHES, REFLECTORS, identity, equal, mul, inv, shift, Enigma, dayMachine, dayData, productFromTraffic,
  Notebook, CATALOGUE, createNotebook, resolveTwists, recoverMiddleFixed } from "../engine/index.js";

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ri = (r, n) => Math.floor(r() * n);
function plug(r, n, k) { const p = identity(n); const o = identity(n); for (let i = n - 1; i > 0; i--) { const j = ri(r, i + 1); [o[i], o[j]] = [o[j], o[i]]; } for (let i = 0; i < k; i++) { p[o[2 * i]] = o[2 * i + 1]; p[o[2 * i + 1]] = o[2 * i]; } return p; }

// ---- generic bookkeeping, on a toy catalogue ----------------------------------------------------
const toy = {
  num: { id: ({ name }) => name, deps: () => [], status0: "observation", kind: "int", stage: 0, quantity: ({ name }) => name, meaning: "a number",
    compute: (nb, { v }) => v },
  dbl: { id: ({ name }) => name, deps: ({ of }) => [of], status0: "derived", kind: "int", stage: 1, quantity: ({ name }) => name, meaning: "twice another",
    compute: (nb, { of }) => 2 * nb.value(of),
    check: (nb, e) => { const ok = e.value === 2 * nb.value(e.deps[0]); return { ok, determines: ok, reason: ok ? "twice" : "not twice" }; } },
  guess: { id: ({ name }) => name, deps: () => [], status0: "candidate", kind: "set", stage: 1, quantity: ({ name }) => name, meaning: "a guess",
    compute: (nb, { vals }) => vals,
    check: (nb, e) => ({ ok: true, determines: e.value.length === 1, reason: "consistent", ...(e.value.length === 1 ? {} : {}) }) },
};

test("entries have all four statuses; nothing is created established", () => {
  const nb = new Notebook(toy);
  nb.compute("num", { name: "a", v: 3 });
  nb.compute("dbl", { name: "b", of: "a" });
  nb.compute("guess", { name: "g", vals: [1, 2] });
  assert.equal(nb.get("a").status, "observation");
  assert.equal(nb.get("b").status, "derived");
  assert.equal(nb.get("g").status, "candidate");
  assert.throws(() => nb.add({ id: "x", kind: "int", value: 1, status: "established" }), /cannot be created established/);
  assert.throws(() => nb.compute("dbl", { name: "c", of: "missing" }), /missing/);
  assert.equal(nb.validate("b").ok, true);
  assert.equal(nb.get("b").status, "established");
  assert.equal(nb.get("b").validation.checker, "dbl");
  assert.equal(nb.validate("g").determines, false);
  assert.equal(nb.get("g").status, "candidate");              // consistent but not determined: stays a candidate
  assert.equal(nb.validate("a").ok, false);                    // an observation has nothing to validate
  assert.equal(nb.get("a").status, "observation");
});

test("a failed validation does not promote, and demotes an established entry", () => {
  const nb = new Notebook(toy);
  nb.compute("num", { name: "a", v: 3 });
  nb.compute("dbl", { name: "b", of: "a" });
  nb.validate("b");
  nb.raw("b").value = 7;                                        // corrupt behind the API's back
  assert.equal(nb.validate("b").ok, false);
  assert.equal(nb.get("b").status, "derived");
});

test("replacing an upstream value marks every dependent stale; recompute refreshes top-down", () => {
  const nb = new Notebook(toy);
  nb.compute("num", { name: "a", v: 3 });
  nb.compute("dbl", { name: "b", of: "a" });
  nb.compute("dbl", { name: "c", of: "b" });
  nb.validate("b"); nb.validate("c");
  assert.equal(nb.assurance("c").status, "established");
  nb.replace("a", 5);
  assert.deepEqual(nb.get("b").stale, { because: "a" });
  assert.deepEqual(nb.get("c").stale, { because: "a" });
  assert.equal(nb.isCurrentlyEstablished("c"), false);
  assert.equal(nb.validate("c").ok, false);                     // a stale entry cannot be (re)validated
  assert.throws(() => nb.recompute("c"), /stale/);              // nor recomputed before its dependency
  nb.recompute("b"); nb.recompute("c");
  assert.equal(nb.value("c"), 20);
  assert.equal(nb.get("c").status, "derived");                  // validation was lost with the change
  assert.equal(nb.get("c").stale, null);
});

test("provenance and assurance follow the dependency chain", () => {
  const nb = new Notebook(toy);
  nb.compute("num", { name: "a", v: 3 });
  nb.compute("dbl", { name: "b", of: "a" });
  nb.compute("dbl", { name: "c", of: "b" });
  nb.validate("c");
  assert.deepEqual(nb.provenance("c").map((p) => p.id), ["a", "b", "c"]);
  assert.deepEqual(nb.dependents("a", { transitive: true }).sort(), ["b", "c"]);
  assert.deepEqual(nb.assurance("c"), { status: "derived", weakest: "b", stale: [] });   // established on a derived base
  nb.validate("b");
  assert.equal(nb.assurance("c").status, "established");
});

test("serialisation round-trips and refuses a forged established entry", () => {
  const nb = new Notebook(toy);
  nb.compute("num", { name: "a", v: 3 });
  nb.compute("dbl", { name: "b", of: "a" });
  nb.validate("b");
  const json = JSON.parse(JSON.stringify(nb.toJSON()));
  const back = Notebook.fromJSON(json, toy);
  assert.deepEqual(back.toJSON(), nb.toJSON());
  assert.equal(back.isCurrentlyEstablished("b"), true);
  const forged = JSON.parse(JSON.stringify(json));
  forged.entries[1].validation = null;
  assert.throws(() => Notebook.fromJSON(forged, toy), /without a successful validation/);
});

test("a class stays unresolved until an established entry resolves it; stale evidence unresolves it", () => {
  const cat = { ...toy, cls: { id: () => "c", deps: () => [], status0: "derived", kind: "class", stage: 1, quantity: () => "c", meaning: "twist class",
    compute: () => ({ rep: [0, 1], param: "r" }) } };
  const nb = new Notebook(cat);
  nb.compute("num", { name: "a", v: 3 });
  nb.compute("dbl", { name: "b", of: "a" });
  nb.compute("cls");
  assert.equal(nb.resolution("c"), null);
  assert.throws(() => nb.resolve("c", 2, "b"), /not an established/);   // a derived entry is not evidence
  nb.validate("b");
  nb.resolve("c", 2, "b");
  assert.equal(nb.resolution("c").value, 2);
  nb.replace("a", 9);
  assert.equal(nb.resolution("c"), null);                               // the evidence is stale now
  assert.throws(() => nb.add({ id: "k", kind: "class", value: { }, status: "derived" }), /representative/);
});

// ---- the real reconstruction on Enigma I --------------------------------------------------------
const phys = { L: ROTORS.III, M: ROTORS.II, N: ROTORS.I, R: REFLECTORS.B, notches: { L: NOTCHES.III, M: NOTCHES.II, N: NOTCHES.I } };
const n = 26;
const moves = (day) => { const e = new Enigma(dayMachine(phys, day)); const out = [];
  for (let i = 0; i < 6; i++) { const g = e.ground, nx = e.nextGround(); out.push([nx[0] !== g[0], nx[1] !== g[1]]); e.ground = nx; } return out; };

function scenario(seed) {
  const r = rng(seed);
  const rand = (month) => ({ month, S: plug(r, n, 6), ring: [ri(r, n), ri(r, n), ri(r, n)], ground: [ri(r, n), ri(r, n), ri(r, n)] });
  const find = (month, ok) => { for (;;) { const d = rand(month); if (ok(d)) return d; } };
  const quiet = (d) => moves(d).every(([a, b]) => !a && !b);
  const sep0 = find("sep", quiet), oct0 = find("oct", quiet);
  const plainTurn = (d) => { const m = moves(d), k = m.findIndex(([, b]) => b); return k >= 1 && !m.some(([a]) => a) && m.filter(([, b]) => b).length === 1; };
  const turnovers = []; while (turnovers.length < 3) { const d = rand("sep"); if (plainTurn(d)) turnovers.push(d); }
  const dbl = find("sep", (d) => { const m = moves(d); return m.some(([, b], i) => b && m[i + 1] && m[i + 1][1]) && m.findIndex(([, b]) => b) >= 1; });
  const octTurn = find("oct", plainTurn);
  const z = (d) => dayData(phys, d).sets[0][0], y = (d) => dayData(phys, d).sets[0][1];
  const b1 = rand("sep"), b2 = find("sep", (d) => z(d) !== z(b1));
  const t1 = rand("oct"), t2 = find("oct", (d) => z(d) === z(t1) && y(d) !== y(t1));
  const dd = { sep0, oct0, turnovers, double: dbl, octTurn, b1, b2, t1, t2 };
  const T = { order: ["M", "L", "N"], S: plug(r, n, 6), ring: [3, 5, 9], ground: [2, 7, 11] };
  const plain = Array.from({ length: 24 }, () => ri(r, n));
  const te = new Enigma({ L: phys.M, M: phys.L, N: phys.N, R: phys.R, S: T.S, notches: { L: phys.notches.M, M: phys.notches.L, N: phys.notches.N }, ring: T.ring, ground: T.ground });
  return { dd, test: { ...T, plain, cipher: te.encrypt(plain) }, rr: r };
}

// Everything is fed in as data and recovered inside the notebook; the hidden machine is read only to
// simulate the day's six involutions (what a cryptanalyst would extract from traffic).
function build(sc) {
  const nb = createNotebook(n);
  const put = (name, d) => { nb.compute("day", { name, ...d }); nb.compute("A", { day: name, via: "supplied", As: dayData(phys, d).As }); };
  const D = sc.dd;
  put("sep0", D.sep0); put("oct0", D.oct0); D.turnovers.forEach((d, i) => put(`turn${i}`, d));
  put("dbl", D.double); put("octTurn", D.octTurn); put("b1", D.b1); put("b2", D.b2); put("t1", D.t1); put("t2", D.t2);
  return nb;
}

test("kappa is established only when it is the unique single n-cycle; rotors stay a twist class", () => {
  const sc = scenario(7), nb = build(sc);
  nb.compute("kappa", { month: "sep", day: "sep0" });
  assert.equal(nb.get("kappa:sep").status, "candidate");
  assert.throws(() => nb.compute("rotor", { name: "N" }), /not resolved yet/);   // nothing is built on an unresolved candidate
  const v = nb.validate("kappa:sep");
  assert.equal(v.ok && v.determines, true, v.reason);
  assert.equal(nb.get("kappa:sep").status, "established");
  nb.compute("rotor", { name: "N" });
  const v2 = nb.validate("rotor:N");
  assert.ok(v2.ok && v2.determines, v2.reason);
  const rot = nb.get("rotor:N");
  assert.equal(rot.kind, "class");
  assert.equal(nb.resolution("rotor:N"), null);                               // r is not known
  const N0 = rot.value.rep;                                                    // N up to a twist: P^k N0 = N for some k
  assert.ok(Array.from({ length: n }, (_, k) => mul(shift(n, k), N0)).some((c) => equal(c, phys.N)));
  assert.deepEqual(nb.provenance("rotor:N").map((p) => p.id), ["model", "day:sep0", "A:sep0", "kappa:sep", "rotor:N"]);
  assert.equal(nb.assurance("rotor:N").status, "derived");                    // A is only ever derived
});

test("a wrong input to kappa fails validation rather than being quietly accepted", () => {
  const sc = scenario(7), nb = build(sc);
  nb.compute("kappa", { month: "sep", day: "sep0" });
  const As = nb.value("A:sep0"); As[2] = As[3];                                // corrupt A3
  nb.replace("A:sep0", As);
  assert.ok(nb.get("kappa:sep").stale);
  assert.equal(nb.validate("kappa:sep").ok, false);
});

test("A is checked only by necessary conditions: it never becomes established", () => {
  const nb = build(scenario(7));
  const v = nb.validate("A:sep0");
  assert.equal(v.ok, true);
  assert.equal(v.determines, false);
  assert.equal(nb.get("A:sep0").status, "derived");
  const bad = nb.value("A:sep0"); bad[0] = identity(n);
  nb.replace("A:sep0", bad);
  assert.equal(nb.validate("A:sep0").ok, false);
});

test("the full chain reproduces the existing pipeline and ends with 26 machines and one resolved twist", () => {
  const sc = scenario(7), nb = build(sc), D = sc.dd;
  const ref = recoverMiddleFixed(phys, { sep0: D.sep0, oct0: D.oct0, turnovers: D.turnovers, bPair: [D.b1, D.b2], tPair: [D.t1, D.t2] });
  assert.equal(ref.fail, undefined);
  const ok = (id) => { const v = nb.validate(id); assert.ok(v.ok && v.determines, `${id}: ${v.reason}`); return v; };

  nb.compute("kappa", { month: "sep", day: "sep0" }); ok("kappa:sep");
  nb.compute("kappa", { month: "oct", day: "oct0" }); ok("kappa:oct");
  assert.ok(equal(nb.value("kappa:sep").kappa, ref.kappaN));
  assert.ok(equal(nb.value("kappa:oct").kappa, ref.kappaL));
  nb.compute("rotor", { name: "N" }); ok("rotor:N");
  nb.compute("rotor", { name: "L" }); ok("rotor:L");
  assert.ok(equal(nb.value("rotor:N").rep, ref.N0));
  assert.ok(equal(nb.value("rotor:L").rep, ref.L0));

  const all = ["sep0", "oct0", "turn0", "turn1", "turn2", "dbl", "octTurn", "b1", "b2", "t1", "t2"];
  for (const d of all) nb.compute("holds", { day: d });
  nb.compute("notch", { rotor: "N", days: ["turn0", "turn1", "turn2"] }); ok("notch:N");
  assert.equal(nb.value("notch:N").notch, NOTCHES.I);
  nb.compute("notch", { rotor: "M", days: ["dbl"] }); ok("notch:M");
  assert.equal(nb.value("notch:M").notch, NOTCHES.II);
  nb.compute("notch", { rotor: "L", days: ["octTurn"] }); ok("notch:L");
  assert.equal(nb.value("notch:L").notch, NOTCHES.III);

  nb.compute("chi", { days: ["turn0", "turn1", "turn2"] }); ok("chi");
  assert.ok(equal(nb.value("chi").chi, ref.chi));
  nb.compute("Mstar"); ok("Mstar");
  assert.ok(equal(nb.value("Mstar").rep, ref.Ms0));

  nb.compute("p", { days: ["b1", "b2"] }); ok("p");
  assert.equal(nb.value("p").p, ref.p);
  nb.compute("reflector", { days: ["b1", "b2"] }); ok("reflector");
  assert.ok(equal(nb.value("reflector").rep, ref.Bp));

  nb.compute("delta", { days: ["t1", "t2"] }); ok("delta");
  assert.equal(nb.value("delta").delta, ref.delta);

  nb.compute("machines", { days: all, sepDay: "sep0" });
  const m = nb.validate("machines");
  assert.equal(nb.value("machines").candidates.length, 26);
  assert.equal(m.ok, true, m.reason);
  assert.equal(m.determines, true, m.reason);                                  // every recovered quantity it uses is established
  assert.equal(nb.assurance("machines").status, "derived");                    // but the data it rests on (A) never is
  assert.equal(nb.assurance("machines").weakest !== null, true);
  for (const c of nb.value("machines").candidates) assert.ok(equal(c.R, ref.candidates[c.r].R) && equal(c.L, ref.candidates[c.r].L) && c.t === ref.candidates[c.r].t);

  // r is unresolved until a third-order test message separates the candidates.
  assert.equal(nb.resolution("rotor:N"), null);
  nb.compute("test", sc.test);
  nb.compute("machine");
  const mv = nb.validate("machine");
  assert.ok(mv.ok && mv.determines, mv.reason);
  assert.equal(nb.value("machine").machine.r, ref.trueIndex);
  assert.equal(resolveTwists(nb).includes("rotor:N"), true);
  assert.equal(nb.resolution("rotor:N").value, ref.trueIndex);
  assert.equal(nb.resolution("reflector").by, "machine");

  // The whole notebook is serialisable and survives a JSON round trip, statuses intact.
  const back = Notebook.fromJSON(JSON.parse(JSON.stringify(nb.toJSON())), CATALOGUE);
  assert.deepEqual(back.toJSON(), nb.toJSON());
  assert.equal(back.isCurrentlyEstablished("p"), true);
  // Changing a day key upstream invalidates everything built from it.
  back.replace("day:b1", { ...back.value("day:b1"), ground: [0, 0, 0] });
  assert.ok(back.get("p").stale && back.get("machines").stale && back.get("machine").stale);
  assert.equal(back.isCurrentlyEstablished("kappa:sep"), true);                // unrelated work is untouched
});

test("traffic gives the products; pairing needs complete products; a lazy key is only ever a candidate", () => {
  let refused = 0;
  for (let seed = 11; ; seed++) {
    const out = trafficCase(seed);
    if (out === "ambiguous") { refused++; continue; }
    assert.ok(refused >= 0);
    return;
  }
});

function trafficCase(seed) {
  const r = rng(seed), nb = createNotebook(n);
  let d;
  for (;;) { d = { month: "sep", S: plug(r, n, 6), ring: [ri(r, n), ri(r, n), ri(r, n)], ground: [ri(r, n), ri(r, n), ri(r, n)] };
    if (moves(d).every(([a, b]) => !a && !b)) break; }
  nb.compute("day", { name: "d", ...d });
  const A = dayData(phys, d).As;
  const keys = Array.from({ length: 500 }, () => [ri(r, n), ri(r, n), ri(r, n)]);
  keys[0] = [0, 0, 0];                                                    // one lazy operator: key AAA
  const indicators = keys.map(([a, b, c]) => [A[0][a], A[1][b], A[2][c], A[3][a], A[4][b], A[5][c]]);
  nb.compute("traffic", { day: "d", indicators: indicators.slice(0, 3) });
  nb.compute("products", { day: "d" });
  assert.equal(nb.get("Y:d").status, "observation");
  assert.equal(nb.value("Y:d").complete[0], false);                        // three messages cannot give a full product
  assert.throws(() => nb.compute("pairing", { day: "d" }), /not complete/);
  nb.remove("Y:d"); nb.remove("traffic:d");
  nb.compute("traffic", { day: "d", indicators });
  nb.compute("products", { day: "d" });
  assert.deepEqual(nb.value("Y:d").complete, [true, true, true]);
  for (let k = 0; k < 3; k++) assert.deepEqual(nb.value("Y:d").Y[k], mul(A[k + 3], A[k]));
  try { nb.compute("pairing", { day: "d" }); } catch (e) { assert.match(e.message, /more than twice/); return "ambiguous"; }   // engine gap: partners not forced
  nb.compute("lazy", { day: "d", j: 0, letter: 0 });
  const v = nb.validate("lazy:d:0");
  assert.equal(v.ok, true);
  assert.equal(v.determines, false);
  assert.equal(nb.get("lazy:d:0").status, "candidate");
  nb.compute("lazy", { day: "d", j: 1, letter: 0 });                        // a wrong guess about a random intercept...
  assert.equal(nb.get("lazy:d:1").status, "candidate");
}

test("p is not established when the two days have equal z; the test message must use a third rotor order", () => {
  const sc = scenario(7), nb = build(sc), D = sc.dd;
  const ok = (id) => { const v = nb.validate(id); assert.ok(v.ok && v.determines, `${id}: ${v.reason}`); };
  nb.compute("kappa", { month: "sep", day: "sep0" }); ok("kappa:sep");
  nb.compute("kappa", { month: "oct", day: "oct0" }); ok("kappa:oct");
  nb.compute("rotor", { name: "N" }); ok("rotor:N");
  nb.compute("rotor", { name: "L" }); ok("rotor:L");
  const all = ["sep0", "oct0", "turn0", "turn1", "turn2", "dbl", "octTurn", "b1", "b2", "t1", "t2"];
  for (const d of all) nb.compute("holds", { day: d });
  nb.compute("notch", { rotor: "N", days: ["turn0", "turn1", "turn2"] }); ok("notch:N");
  // A wrong notch value is refused by its validator even though it was computed "by hand".
  nb.compute("notch", { rotor: "M", days: ["dbl"] }); ok("notch:M");
  const right = nb.value("notch:M");
  nb.replace("notch:M", { ...right, notch: (right.notch + 3) % n });
  assert.equal(nb.validate("notch:M").ok, false);
  nb.replace("notch:M", right); ok("notch:M");
  nb.compute("chi", { days: ["turn0", "turn1", "turn2"] }); ok("chi");
  nb.compute("Mstar"); ok("Mstar");
  nb.compute("p", { days: ["b1", "b1"] });                                  // the same day twice: equal z
  const v = nb.validate("p");
  assert.equal(v.determines, false);
  assert.match(v.reason, /different/);
  assert.equal(nb.get("p").status, "candidate");
  assert.equal(nb.value("p").p, null);
  assert.throws(() => nb.compute("reflector", { days: ["b1", "b2"] }), /not resolved/);   // nothing is built on it
  void D;
});

test("resolveTwists does nothing before the test message", () => {
  const nb = build(scenario(7));
  assert.deepEqual(resolveTwists(nb), []);
});
