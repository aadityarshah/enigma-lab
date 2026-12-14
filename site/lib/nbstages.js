// What the notebook records as each chapter of the solution is finished, for the site's hidden machine.
// No DOM here. Each stage runs catalogue steps (real engine functions) and asks the validators; the learner
// finishing a chapter only requests that check, it never marks anything established.
import { fromString, Enigma, dayMachine, dayData, createNotebook, resolveTwists, indicatorsOfDay } from "../../engine/index.js";
import { MACHINES } from "../data/machines.js";

const mod = (a, n) => ((a % n) + n) % n;
const dayFrom = (x) => ({ month: x.month, S: fromString(x.S), ring: [...x.ring], ground: [...x.ground] });

// The hidden machine's days, by notebook name. The October day with a break is found deterministically: the
// site data has none, and the left notch cannot be read off a quiet day.
export function demoInputs(key) {
  const d = MACHINES[key], n = d.R.length;
  const phys = { L: fromString(d.L), M: fromString(d.M), N: fromString(d.N), R: fromString(d.R), notches: { ...d.notches } };
  const days = {
    sep0: { month: "sep", S: fromString(d.S), ring: [...d.ring], ground: [...d.ground] },
    oct0: dayFrom(d.days.oct0), dbl: dayFrom(d.days.double),
    b1: dayFrom(d.days.bPair[0]), b2: dayFrom(d.days.bPair[1]), t1: dayFrom(d.days.tPair[0]), t2: dayFrom(d.days.tPair[1]),
  };
  d.days.turnovers.forEach((x, i) => { days[`turn${i}`] = dayFrom(x); });
  const moves = (day) => { const e = new Enigma(dayMachine(phys, day)); const out = [];
    for (let i = 0; i < 6; i++) { const g = e.ground, nx = e.nextGround(); out.push([nx[0] !== g[0], nx[1] !== g[1]]); e.ground = nx; } return out; };
  const base = days.oct0;
  for (let g = 0; g < n * n * n && !days.octTurn; g++) {
    const cand = { ...base, ground: [g % n, Math.floor(g / n) % n, Math.floor(g / (n * n)) % n] };
    const m = moves(cand), k = m.findIndex(([, b]) => b);
    if (k >= 1 && !m.some(([a]) => a) && m.filter(([, b]) => b).length === 1) days.octTurn = cand;
  }
  const test = { ...d.test, S: fromString(d.test.S), plain: [...d.test.plain].map((c) => c.charCodeAt(0) - 65), cipher: [...d.test.cipher].map((c) => c.charCodeAt(0) - 65) };
  return { n, phys, days, test, keys: d.keys.map((w) => fromString(w)) };
}

const ok = (nb, id) => (nb.isCurrentlyEstablished(id) ? nb.raw(id).validation : nb.validate(id));
function ensureDay(nb, inp, name, { supplyA = true } = {}) {
  if (!nb.has(`day:${name}`)) nb.compute("day", { name, ...inp.days[name] });
  if (supplyA && !nb.has(`A:${name}`)) nb.compute("A", { day: name, via: "supplied", As: dayData(inp.phys, inp.days[name]).As, source: "extracted from the day's traffic (simulated)" });
}
const once = (nb, id, f) => { if (!nb.has(id)) f(); };
const ALLDAYS = (nb) => ["sep0", "oct0", "turn0", "turn1", "turn2", "dbl", "octTurn", "b1", "b2", "t1", "t2"].filter((d) => nb.has(`A:${d}`));

// Each stage assumes the earlier ones have run (record() takes care of that).
export const STAGES = {
  ch2: (nb, inp) => {
    ensureDay(nb, inp, "sep0", { supplyA: false });
    once(nb, "traffic:sep0", () => nb.compute("traffic", { day: "sep0", indicators: indicatorsOfDay(inp.phys, inp.days.sep0, inp.keys) }));
    once(nb, "Y:sep0", () => nb.compute("products", { day: "sep0" }));
  },
  ch3: (nb, inp) => {
    once(nb, "pairing:sep0", () => nb.compute("pairing", { day: "sep0" }));
    ensureDay(nb, inp, "sep0"); ok(nb, "A:sep0");
  },
  ch4: (nb) => { once(nb, "kappa:sep", () => nb.compute("kappa", { month: "sep", day: "sep0" })); ok(nb, "kappa:sep");
    once(nb, "rotor:N", () => nb.compute("rotor", { name: "N" })); ok(nb, "rotor:N"); },
  ch5: (nb, inp) => { ensureDay(nb, inp, "oct0"); ok(nb, "A:oct0");
    once(nb, "kappa:oct", () => nb.compute("kappa", { month: "oct", day: "oct0" })); ok(nb, "kappa:oct");
    once(nb, "rotor:L", () => nb.compute("rotor", { name: "L" })); ok(nb, "rotor:L"); },
  ch6: (nb, inp) => {
    for (const d of ["turn0", "turn1", "turn2", "dbl", "octTurn"]) { ensureDay(nb, inp, d); once(nb, `holds:${d}`, () => nb.compute("holds", { day: d })); }
    once(nb, "notch:N", () => nb.compute("notch", { rotor: "N", days: ["turn0", "turn1", "turn2"] })); ok(nb, "notch:N");
    once(nb, "notch:M", () => nb.compute("notch", { rotor: "M", days: ["dbl"] })); ok(nb, "notch:M");
    once(nb, "notch:L", () => nb.compute("notch", { rotor: "L", days: ["octTurn"] })); ok(nb, "notch:L");
  },
  ch7: (nb) => { once(nb, "chi", () => nb.compute("chi", { days: ["turn0", "turn1", "turn2"] })); ok(nb, "chi");
    once(nb, "Mstar", () => nb.compute("Mstar")); ok(nb, "Mstar"); },
  ch8: (nb, inp) => { ensureDay(nb, inp, "b1"); ensureDay(nb, inp, "b2");
    once(nb, "p", () => nb.compute("p", { days: ["b1", "b2"] })); ok(nb, "p");
    once(nb, "reflector", () => nb.compute("reflector", { days: ["b1", "b2"] })); ok(nb, "reflector"); },
  ch9: (nb, inp) => { ensureDay(nb, inp, "t1"); ensureDay(nb, inp, "t2");
    once(nb, "delta", () => nb.compute("delta", { days: ["t1", "t2"] })); ok(nb, "delta"); },
  ch10: (nb, inp) => {
    once(nb, "machines", () => nb.compute("machines", { days: ALLDAYS(nb), sepDay: "sep0" })); ok(nb, "machines");
    once(nb, "test", () => nb.compute("test", inp.test));
    once(nb, "machine", () => nb.compute("machine")); ok(nb, "machine");
    resolveTwists(nb);
  },
};
export const STAGE_ORDER = ["ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8", "ch9", "ch10"];

// Run every stage up to and including `id`. Never throws: a stage that cannot run is reported, and the stages
// after it are skipped (they depend on it).
export function record(nb, inp, id) {
  const notes = [];
  for (const s of STAGE_ORDER.slice(0, STAGE_ORDER.indexOf(id) + 1)) {
    try { STAGES[s](nb, inp); } catch (e) { notes.push({ stage: s, message: e.message }); break; }
  }
  return notes;
}
export { createNotebook };
