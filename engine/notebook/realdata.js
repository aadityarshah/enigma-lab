// The notebook on real-scale data: the 24 days of the SRIP-2026 notebook (Enigma I, 26 letters, two rotor orders).
//
// What the dataset holds: for each day the plugboard, rotor order, ring and ground settings, and the messages
// with their plaintext message keys. As in that notebook, the intercepted indicators are *simulated* from the
// keys (key typed twice, enciphered on the day's machine); they are not historical intercepts.
// The recovered involutions of two days are copied from that notebook (see site/data/srip.js).
//
// These days do not fit the middle-rotor-fixed chain (the middle rotor is III in one order and II in the
// other), so only the part that needs one quiet day is run here: products, involutions, kappa, right rotor.
import { Enigma } from "../enigma.js";
import { ROTORS, NOTCHES, REFLECTORS } from "../wirings.js";
import { identity, equal, mul, shift } from "../perm.js";
import { kappaStages, peel, products, rotorFromKappa } from "../recovery/prop31.js";
import { Notebook } from "./notebook.js";
import { CATALOGUE, absStart, isSingleCycle, checkClass } from "./reconstruction.js";
import { conj } from "../perm.js";

const L = (c) => c.charCodeAt(0) - 65;

// A dataset record -> the machine of that day.
export function realDay(record) {
  const s = record.settings, S = identity(26);
  for (const [a, b] of Object.entries(s.plugboard)) S[L(a)] = L(b);
  const [a, b, c] = s.rotors;
  return {
    order: [...s.rotors],
    S, ring: [...s.ring_settings].map(L), ground: [...s.rotor_arrangements].map(L),
    machine: { L: ROTORS[a], M: ROTORS[b], N: ROTORS[c], R: REFLECTORS.A, S,
      notches: { L: NOTCHES[a], M: NOTCHES[b], N: NOTCHES[c] }, ring: [...s.ring_settings].map(L), ground: [...s.rotor_arrangements].map(L) },
  };
}
// Simulated indicators: each message key typed twice, enciphered from the day's ground setting.
export function indicatorsOf(record) {
  const e0 = new Enigma(realDay(record).machine);
  return record.messages.map((m) => { const e = e0.clone(); return [...m.key + m.key].map((ch) => e.press()[L(ch)]); });
}
export function permFromCycles(str, n = 26) {
  const p = identity(n);
  for (const m of str.matchAll(/\(([A-Z]+)\)/g)) { const t = [...m[1]].map(L); t.forEach((x, i) => { p[x] = t[(i + 1) % t.length]; }); }
  return p;
}
// The six involutions of the day, from the machine (used only to check a supplied set against the truth in tests).
export function trueInvolutions(record) { return new Enigma(realDay(record).machine).indicatorPerms(); }

const key = (...p) => p.join(":");
const n_ = (nb) => nb.raw("model").value.n;

export const REAL_CATALOGUE = {
  model: { ...CATALOGUE.model, meaning: "Alphabet size 26 and the assumptions of the single-day step (Prop 3.1).",
    compute: (nb, { n }) => ({ n, assumptions: [
      "The day keys (plugboard, ring settings, ground settings) are known.",
      "Indicator traffic is simulated from the dataset's message keys, as in the notebook.",
      "The indicator is quiet: no middle-rotor turnover during the six keys.",
    ] }) },
  day: { id: ({ name }) => key("day", name), deps: () => ["model"], status0: "observation", kind: "struct", stage: 0,
    quantity: ({ name }) => `day ${name}`, meaning: "A day key from the dataset: plugboard S, rotor order, ring and ground settings [left, middle, right].",
    compute: (nb, { record }) => { const d = realDay(record); return { S: d.S, order: d.order, ring: d.ring, ground: d.ground, messages: record.messages.length }; } },
  traffic: CATALOGUE.traffic, products: CATALOGUE.products, pairing: CATALOGUE.pairing, lazy: CATALOGUE.lazy, A: CATALOGUE.A,
  kappa: {
    id: ({ day: d }) => key("kappa", d), deps: ({ day: d }) => [key("A", d), key("day", d)], status0: "candidate", kind: "set", stage: 4,
    quantity: ({ day: d }) => `kappa (${d})`,
    meaning: "kappa = N^-1 P N for the rotor on the right that day: X_(i+1) = kappa X_i kappa^-1 on a quiet day. A single n-cycle conjugate to P.",
    compute: (nb, { day: d }) => {
      const dd = nb.raw(key("day", d)).value, n = n_(nb);
      const ks = kappaStages(products(peel(nb.raw(key("A", d)).value, dd.S, absStart(dd, n)[2])));
      return { candidates: ks.nCycles, perRelation: ks.stages.map((s) => s.candidates.length), truncated: ks.stages.at(-1).truncated, kappa: null };
    },
    check: (nb, e) => {
      const d = e.op.params.day, dd = nb.raw(key("day", d)).value, n = n_(nb), v = e.value;
      if (v.truncated) return { ok: false, determines: false, reason: "the candidate search was truncated, so uniqueness cannot be claimed" };
      const Xs = peel(nb.raw(key("A", d)).value, dd.S, absStart(dd, n)[2]);
      const good = v.candidates.filter((k) => isSingleCycle(k) && Xs.slice(1).every((X, j) => equal(conj(k, Xs[j]), X)));
      if (!good.length) return { ok: false, determines: false, reason: "no single n-cycle kappa satisfies the neighbouring-key relations: the day is not quiet, or an input is wrong", evidence: { perRelation: v.perRelation } };
      if (good.length > 1) return { ok: true, determines: false, reason: `${good.length} candidates satisfy every relation`, evidence: { survivors: good.length } };
      return { ok: true, determines: true, reason: "the only single n-cycle satisfying X_(i+1) = kappa X_i kappa^-1 for all i", evidence: { perRelation: v.perRelation },
        resolved: { ...v, candidates: [good[0]], kappa: good[0] } };
    },
  },
  rotor: {
    id: ({ name }) => key("rotor", name), deps: ({ day: d }) => [key("kappa", d)], status0: "derived", kind: "class", stage: 4,
    quantity: ({ name }) => `rotor ${name} up to twist`,
    meaning: "The rotor on the right that day, known only up to R -> P^k R. The twist stays unresolved.",
    compute: (nb, { day: d }) => {
      const k = nb.raw(key("kappa", d)).value.kappa;
      if (!k) throw new Error("kappa is not resolved yet: validate it first");
      return { rep: rotorFromKappa(k, 0), side: "left", param: "twist", n: n_(nb) };
    },
    check: (nb, e) => { const k = nb.raw(key("kappa", e.op.params.day)).value.kappa; return k ? checkClass(nb, e, k) : { ok: false, determines: false, reason: "kappa is not resolved" }; },
  },
};

export const createRealNotebook = () => { const nb = new Notebook(REAL_CATALOGUE); nb.compute("model", { n: 26 }); return nb; };

// Outside the proof: does a rotor class contain the historical wiring? Reported next to an entry, never used to
// establish anything.
export function matchesHistorical(rep, name) {
  const W = ROTORS[name];
  if (!W) return null;
  const k = Array.from({ length: 26 }, (_, t) => t).find((t) => equal(mul(shift(26, t), rep), W));
  return k === undefined ? { match: false } : { match: true, twist: k };
}
