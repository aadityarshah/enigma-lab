// The quantities of the middle-rotor-fixed reconstruction, as notebook steps.
//
// Each catalogue entry says what the quantity means, which stage introduces it, what it depends on, how to
// compute it with the engine's own functions, and (where one exists) how to validate it. A checker returns
//   { ok, determines, reason, evidence, resolved? }
// ok = every condition tested holds; determines = those conditions pin the value down, under the model
// assumptions listed in ASSUMPTIONS. Only ok && determines promotes an entry to established.
//
// Nothing here reads the hidden machine: every input is a notebook entry (day keys, traffic, a test
// message, or something recovered earlier). See AUDIT.md for the quantities, the graph and the gaps.
import { Enigma } from "../enigma.js";
import { identity, mul, inv, shift, equal, conj, cycles, isInvolution, isFixedPointFree } from "../perm.js";
import { conjugators } from "../recovery/conjugators.js";
import { peel, products, kappaStages, rotorFromKappa } from "../recovery/prop31.js";
import { productFromTraffic, pairCycles, involutionFromAlignment, alignmentFor } from "../recovery/pairing.js";
import { ORDERS, kappaTest, notchesFromTest, hats, chiStages, Bstar, Bright, reflectorFrom, dayData } from "../recovery/month.js";
import { Notebook } from "./notebook.js";

export const ASSUMPTIONS = [
  "The day keys (plugboard, ring settings, ground settings) are known for every day used.",
  "The middle rotor is the same rotor, in the middle position, in both months (September L, M, N; October N, M, L).",
  "All messages of a day start from the day's ground setting, so the six indicator keys of a day share one machine state.",
  "Indicator days used for kappa and the twists are quiet: no turnover during the six keys; no turnover at the first key.",
  "theta changes at every middle or left step (checked exhaustively for the Enigma I wirings; not a theorem for arbitrary wirings).",
];

const mod = (a, n) => ((a % n) + n) % n;
const P = (n, k) => shift(n, k);
const NOTCH_OF_RIGHT = { sep: "N", oct: "L" };            // the physical rotor on the right in each month
const RIGHT_ROTOR_MONTH = { N: "sep", L: "oct" };

// ---- helpers ------------------------------------------------------------------------------------
export const day = (nb, name) => nb.raw(`day:${name}`).value;
const A = (nb, name) => nb.raw(`A:${name}`).value;
const n_ = (nb) => nb.raw("model").value.n;
export const absStart = (d, n) => d.ground.map((g, i) => mod(g - d.ring[i], n));       // [z, y, x] before the first key

function need(nb, id) {
  const e = nb.raw(id);
  if (e.stale) throw new Error(`"${id}" is stale`);
  return e.value;
}
// A value that exists only once a candidate set has been narrowed to one by validation.
function resolvedValue(nb, id, field) {
  const v = need(nb, id)[field];
  if (v === null || v === undefined) throw new Error(`"${id}" is not resolved yet: validate it first`);
  return v;
}
const repOf = (nb, id) => need(nb, id).rep;
const notchesOf = (nb) => {
  const out = {};
  for (const r of ["N", "M", "L"]) if (nb.has(`notch:${r}`)) out[r] = nb.raw(`notch:${r}`).value.notch;
  return out;
};

// A machine with identity wirings: only its stepping is real. Used to follow the settings of a day from the
// day key and the notches recovered so far (the wirings play no part in stepping).
function skeleton(n, d, notches) {
  const [a, b, c] = ORDERS[d.month];
  const slot = { L: notches[a] ?? 0, M: notches[b], N: notches[c] };
  if (slot.N === undefined) throw new Error(`the notch of rotor ${c} is needed to step a ${d.month} day`);
  if (slot.M === undefined) throw new Error("the notch of rotor M is needed to step a day");
  return new Enigma({ L: identity(n), M: identity(n), N: identity(n), R: identity(n), S: identity(n), notches: slot, ring: d.ring, ground: d.ground });
}
function settingsAfter(nb, name, k) {
  const e = skeleton(n_(nb), day(nb, name), notchesOf(nb));
  for (let i = 0; i < k; i++) e.ground = e.nextGround();
  return e.settings();
}

// Predicted pattern of the kappa test for a day, from the stepping model. relation j (between X_j and X_(j+1))
// holds iff neither the middle nor the left rotor moved when key j+1 was pressed.
function predictHolds(n, d, notches) {
  const [a, b, c] = ORDERS[d.month];
  const slot = { L: notches[a] ?? 0, M: notches[b], N: notches[c] };
  const e = new Enigma({ L: identity(n), M: identity(n), N: identity(n), R: identity(n), S: identity(n), notches: slot, ring: d.ring, ground: d.ground });
  const moved = [];
  for (let i = 0; i < 6; i++) { const g = e.ground, nx = e.nextGround(); moved.push(nx[0] !== g[0] || nx[1] !== g[1]); e.ground = nx; }
  return moved.slice(1).map((m) => !m);
}

export const isSingleCycle = (p) => cycles(p).length === 1;
const sameSet = (xs, ys) => xs.length === ys.length && xs.every((x) => ys.some((y) => equal(x, y)));

// All c with c a c^-1 = P must be exactly the n twists P^k N0: the class of rotors with N^-1 P N = kappa.
export function checkClass(nb, e, kappaLike) {
  const n = n_(nb), rep = e.value.rep;
  const sols = conjugators([[kappaLike, P(n, 1)]]);
  const twists = Array.from({ length: n }, (_, k) => rotorFromKappa(kappaLike, k));
  const eqn = twists.every((N) => equal(mul(inv(N), P(n, 1), N), kappaLike));
  const repOk = equal(rep, rotorFromKappa(kappaLike, 0));
  const ok = eqn && repOk && sameSet(sols, twists);
  return { ok, determines: ok, reason: ok ? "the n solutions of N^-1 P N = kappa are exactly the twists of the representative" : "twist class does not match the conjugator enumeration",
    evidence: { solutions: sols.length, n } };
}

// ---- the catalogue ------------------------------------------------------------------------------
const key = (...parts) => parts.join(":");
export const CATALOGUE = {
  // Stage 0: what the cryptanalyst is given.
  model: {
    id: () => "model", deps: () => [], status0: "observation", kind: "struct", stage: 0,
    quantity: () => "model", meaning: "Alphabet size, rotor orders of the two months, and the assumptions the method rests on.",
    compute: (nb, { n }) => ({ n, orders: ORDERS, assumptions: ASSUMPTIONS }),
  },
  day: {
    id: ({ name }) => key("day", name), deps: () => ["model"], status0: "observation", kind: "struct", stage: 0,
    quantity: ({ name }) => `day ${name}`, meaning: "A day key: plugboard S, ring settings and ground settings [left, middle, right], and the month (rotor order).",
    compute: (nb, { month, S, ring, ground }) => {
      if (!ORDERS[month]) throw new Error(`unknown month "${month}"`);
      if (S.length !== n_(nb)) throw new Error("plugboard size differs from the model's alphabet size");
      return { month, S, ring, ground };
    },
  },
  traffic: {
    id: ({ day: d }) => key("traffic", d), deps: ({ day: d }) => [key("day", d)], status0: "observation", kind: "struct", stage: 2,
    quantity: ({ day: d }) => `traffic ${d}`, meaning: "The intercepted doubled indicators of a day, six letters each: c1..c6.",
    compute: (nb, { indicators }) => ({ indicators }),
  },

  // Stage 2: the products of involutions read from traffic.
  products: {
    id: ({ day: d }) => key("Y", d), deps: ({ day: d }) => [key("traffic", d)], status0: "observation", kind: "struct", stage: 2,
    quantity: ({ day: d }) => `A4A1, A5A2, A6A3 (${d})`,
    meaning: "Y_k = A_(k+3) A_k read off the traffic as the arrows c_k -> c_(k+3). A partial permutation (-1 = not seen yet) until every letter has appeared.",
    compute: (nb, { day: d }) => {
      const n = n_(nb), ind = nb.raw(key("traffic", d)).value.indicators;
      const Y = [0, 1, 2].map((k) => productFromTraffic(ind, n, k));
      return { Y, complete: Y.map((y) => y.every((v) => v >= 0)) };
    },
  },

  // Stage 3: pulling the products apart.
  pairing: {
    id: ({ day: d }) => key("pairing", d), deps: ({ day: d }) => [key("Y", d)], status0: "derived", kind: "struct", stage: 3,
    quantity: ({ day: d }) => `cycle pairs of the products (${d})`,
    meaning: "The pairing theorem: the cycles of a product of two proper involutions come in equal-length pairs. Defined only when every cycle length occurs exactly twice.",
    compute: (nb, { day: d }) => {
      const y = nb.raw(key("Y", d)).value;
      if (!y.complete.every(Boolean)) throw new Error("a product is not complete yet: more traffic is needed");
      const pairs = y.Y.map((Y) => pairCycles(Y));
      if (pairs.some((p) => p === null)) throw new Error("a cycle length occurs more than twice: the partner cycles are not forced (not handled)");
      return { pairs };
    },
  },
  lazy: {
    id: ({ day: d, j }) => key("lazy", d, j), deps: ({ day: d }) => [key("traffic", d), key("pairing", d)], status0: "candidate", kind: "struct", stage: 3,
    quantity: ({ day: d, j, letter }) => `intercept ${j} of ${d} came from key ${letter}${letter}${letter}`,
    meaning: "A hypothesis: the operator typed the same letter three times. It fixes A1(x), A2(x), A3(x) from the intercept.",
    compute: (nb, { day: d, j, letter }) => {
      const ind = nb.raw(key("traffic", d)).value.indicators;
      if (!ind[j]) throw new Error(`no intercept ${j}`);
      return { intercept: j, letter };
    },
    check: (nb, e) => {
      const { day: d, j, letter } = e.op.params;
      const ind = nb.raw(key("traffic", d)).value.indicators[j];
      if (!nb.has(key("pairing", d))) return { ok: false, determines: false, reason: "the cycle pairs are not available yet" };
      const pr = nb.raw(key("pairing", d)).value.pairs;
      const forced = [0, 1, 2].map((k) => alignmentFor(pr[k], letter, ind[k]));
      const ok = forced.every(Boolean);
      return { ok, determines: false, reason: ok ? "consistent with the cycle structure; a hypothesis is not proved by consistency" : "contradicts the cycle structure of a product", evidence: { forced } };
    },
  },
  A: {
    id: ({ day: d }) => key("A", d),
    deps: ({ day: d, via, lazy = [] }) => (via === "supplied" ? [key("day", d)] : [key("pairing", d), key("Y", d), ...lazy]),
    status0: "derived", kind: "perms", stage: 3,
    quantity: ({ day: d }) => `A1..A6 (${d})`,
    meaning: "The six letter involutions of the day, the permutation of each of the first six key presses (proper involutions: self-inverse, no fixed point).",
    compute: (nb, p) => {
      const n = n_(nb);
      if (p.via === "supplied") return p.As;
      const { day: d, lazy = [] } = p;
      const pairs = nb.raw(key("pairing", d)).value.pairs, Y = nb.raw(key("Y", d)).value.Y;
      const ind = nb.raw(key("traffic", d)).value.indicators;
      const align = pairs.map((ps) => ps.map(() => null));
      for (const id of lazy) {
        const { intercept, letter } = nb.raw(id).value;
        for (let k = 0; k < 3; k++) {
          const f = alignmentFor(pairs[k], letter, ind[intercept][k]);
          if (!f) throw new Error(`hypothesis ${id} contradicts the cycle structure of product ${k + 1}`);
          if (align[k][f.pair] !== null && align[k][f.pair] !== f.s) throw new Error(`hypotheses contradict each other on product ${k + 1}`);
          align[k][f.pair] = f.s;
        }
      }
      if (align.some((a) => a.some((s) => s === null))) throw new Error("the alignments are not all pinned down yet: more hypotheses are needed");
      const first = [0, 1, 2].map((k) => involutionFromAlignment(pairs[k], align[k], n));
      return [...first, ...first.map((a, k) => mul(Y[k], a))];
    },
    // Necessary conditions only. Traffic alone cannot prove an alignment right (see AUDIT.md, gap 1).
    check: (nb, e) => {
      const As = e.value;
      const proper = As.every((a) => isInvolution(a) && isFixedPointFree(a));
      let products = true;
      const d = e.op.params.day;
      if (nb.has(key("Y", d))) {
        const Y = nb.raw(key("Y", d)).value.Y;
        products = [0, 1, 2].every((k) => { const prod = mul(As[k + 3], As[k]); return Y[k].every((v, c) => v < 0 || prod[c] === v); });
      }
      const ok = proper && products;
      return { ok, determines: false, reason: ok ? "proper involutions matching the observed products; these conditions do not single out one factorisation" : "not a valid set of proper involutions for the traffic",
        evidence: { proper, products } };
    },
  },

  // Stages 4 and 5: Prop 3.1.
  kappa: {
    id: ({ month }) => key("kappa", month), deps: ({ day: d }) => [key("A", d), key("day", d)], status0: "candidate", kind: "set", stage: 4,
    quantity: ({ month }) => (month === "sep" ? "kappa_N" : "kappa_L"),
    meaning: "kappa = R^-1 P R for the rotor R on the right that month (N in September, L in October): X_(i+1) = kappa X_i kappa^-1 on a quiet day. A single n-cycle conjugate to P.",
    compute: (nb, { month, day: d }) => {
      const dd = day(nb, d), n = n_(nb);
      if (dd.month !== month) throw new Error(`day "${d}" is a ${dd.month} day, not ${month}`);
      const Xs = peel(A(nb, d), dd.S, absStart(dd, n)[2]);
      const ks = kappaStages(products(Xs));
      return { candidates: ks.nCycles, perRelation: ks.stages.map((s) => s.candidates.length), truncated: ks.stages.at(-1).truncated, kappa: null };
    },
    check: (nb, e) => {
      const { month, day: d } = e.op.params, dd = day(nb, d), n = n_(nb);
      const v = e.value;
      if (v.truncated) return { ok: false, determines: false, reason: "the candidate search was truncated, so uniqueness cannot be claimed" };
      const Xs = peel(A(nb, d), dd.S, absStart(dd, n)[2]);
      const good = v.candidates.filter((k) => isSingleCycle(k) && Xs.slice(1).every((X, j) => equal(conj(k, Xs[j]), X)));
      if (good.length === 0) return { ok: false, determines: false, reason: "no single n-cycle kappa reproduces the neighbouring-key relations: an assumption fails or an input is wrong", evidence: { candidates: v.candidates.length } };
      if (good.length > 1) return { ok: true, determines: false, reason: `${good.length} candidates satisfy every relation: kappa is not determined by this day`, evidence: { survivors: good.length } };
      return { ok: true, determines: true, reason: "the only single n-cycle satisfying X_(i+1) = kappa X_i kappa^-1 for all i", evidence: { survivors: 1, month },
        resolved: { ...v, candidates: [good[0]], kappa: good[0] } };
    },
  },
  rotor: {
    id: ({ name }) => key("rotor", name), deps: ({ name }) => [key("kappa", RIGHT_ROTOR_MONTH[name])], status0: "derived", kind: "class", stage: 4,
    quantity: ({ name }) => `${name} up to twist`,
    meaning: "The right rotor of a month, known only up to N -> P^k N (a rotation of which contact is called A). The twist stays unresolved until the test message.",
    compute: (nb, { name }) => {
      const kappa = resolvedValue(nb, key("kappa", RIGHT_ROTOR_MONTH[name]), "kappa"), n = n_(nb);
      return { rep: rotorFromKappa(kappa, 0), side: "left", param: name === "N" ? "r" : "t", n };
    },
    check: (nb, e) => checkClass(nb, e, resolvedValue(nb, key("kappa", RIGHT_ROTOR_MONTH[e.op.params.name]), "kappa")),
  },

  // Stage 6: Prop 5.7.
  holds: {
    id: ({ day: d }) => key("holds", d),
    deps: ({ day: d }, nb) => [key("A", d), key("day", d), key("kappa", nb.raw(key("day", d)).value.month)],
    status0: "derived", kind: "struct", stage: 6,
    quantity: ({ day: d }) => `kappa test (${d})`,
    meaning: "For relation j: does X_(j+1) = kappa X_j kappa^-1 hold? It fails exactly where the middle or left rotor moved (Prop 5.7).",
    compute: (nb, { day: d }) => {
      const dd = day(nb, d), n = n_(nb);
      return { holds: kappaTest(A(nb, d), dd.S, absStart(dd, n)[2], resolvedValue(nb, key("kappa", dd.month), "kappa")) };
    },
  },
  notch: {
    id: ({ rotor }) => key("notch", rotor),
    deps: ({ rotor, days }, nb) => {
      const hs = days.map((d) => key("holds", d));
      if (rotor !== "M") return hs;
      const months = new Set(days.map((d) => nb.raw(key("day", d)).value.month));
      return [...hs, ...(months.has("sep") ? ["notch:N"] : []), ...(months.has("oct") ? ["notch:L"] : [])];
    },
    status0: "derived", kind: "struct", stage: 6,
    quantity: ({ rotor }) => `notch of ${rotor}`,
    meaning: "The window letter at which this rotor kicks its left neighbour. The right rotor's notch from the first break of the kappa test; the middle rotor's from a double step.",
    compute: (nb, { rotor, days }) => {
      const n = n_(nb), per = {};
      for (const d of days) {
        const dd = day(nb, d), res = notchesFromTest(nb.raw(key("holds", d)).value.holds, dd.ground, n);
        if (rotor === "M") { if (res.nM !== undefined) per[d] = res.nM; }
        else {
          if (dd.month !== RIGHT_ROTOR_MONTH[rotor]) throw new Error(`day "${d}" is a ${dd.month} day: rotor ${rotor} is not on the right then`);
          if (res.nN !== undefined) per[d] = res.nN;
        }
      }
      const vals = Object.values(per);
      if (!vals.length) throw new Error(rotor === "M" ? "no double step among the days given" : "no break of the kappa test among the days given");
      if (vals.some((v) => v !== vals[0])) throw new Error(`the days disagree on the notch of ${rotor}: ${JSON.stringify(per)}`);
      return { notch: vals[0], perDay: per };
    },
    // The stepping model with this notch must reproduce the observed kappa-test pattern of every day of the
    // notebook (days with a double step are explained only once the middle notch is known).
    check: (nb, e) => {
      const { rotor } = e.op.params, n = n_(nb), known = { ...notchesOf(nb), [rotor]: e.value.notch };
      const used = [], bad = [];
      for (const h of nb.entries.values()) {
        if (!(h.op && h.op.q === "holds") || h.stale) continue;
        const d = h.op.params.day, dd = day(nb, d);
        const right = dd.month === "sep" ? "N" : "L";
        const fails = h.value.holds.filter((v) => !v).length;
        // A day with at most one break is explained without the middle notch (it was not reached); a day with
        // a double step needs it.
        const k = { ...known };
        if (k.M === undefined && fails <= 1) k.M = -1;
        if (k[right] === undefined || k.M === undefined) continue;        // cannot be explained yet
        used.push(d);
        if (!equal(predictHolds(n, dd, k).map(Number), h.value.holds.map(Number))) bad.push(d);
      }
      if (bad.length) return { ok: false, determines: false, reason: `the stepping model with this notch contradicts the kappa test on ${bad.join(", ")}`, evidence: { used, bad } };
      if (!used.length) return { ok: false, determines: false, reason: "no day to test the notch against yet", evidence: { used } };
      return { ok: true, determines: true, reason: "the stepping model reproduces the kappa-test pattern of every day it can explain", evidence: { used } };
    },
  },

  // Stage 7: Prop 5.12.
  chi: {
    id: () => "chi",
    deps: ({ days }) => [...days.flatMap((d) => [key("A", d), key("day", d), key("holds", d)]), "rotor:N", "notch:N", "notch:M"],
    status0: "candidate", kind: "set", stage: 7,
    quantity: () => "chi",
    meaning: "chi = M*^-1 P M*, with M* = M P^r the middle rotor seen through the right rotor's twist r. On a turnover day the extra step puts one more P inside the middle rotor.",
    compute: (nb, { days }) => {
      const n = n_(nb), N0 = repOf(nb, "rotor:N"), nN = nb.raw("notch:N").value.notch;
      const hp = days.map((d) => {
        const dd = day(nb, d), t = notchesFromTest(nb.raw(key("holds", d)).value.holds, dd.ground, n);
        if (dd.month !== "sep") throw new Error(`turnover day "${d}" must be a September day`);
        if (!t.turnoverKey || t.turnoverKey < 2) throw new Error(`day "${d}" has no usable turnover (none seen, or at the first key)`);
        if (t.nM !== undefined) throw new Error(`day "${d}" has a double step: Prop 5.12 needs plain turnover days`);
        if (t.nN !== nN) throw new Error(`day "${d}" disagrees with the notch of N`);
        const j1 = t.turnoverKey - 2, As = A(nb, d);
        return hats(As[j1], As[j1 + 1], dd.S, N0, settingsAfter(nb, d, j1 + 1));
      });
      const cs = chiStages(hp);
      return { candidates: cs.nCycles, relations: cs.pairs.length, truncated: cs.first.length >= 20000, chi: null };
    },
    check: (nb, e) => {
      const v = e.value;
      if (v.truncated) return { ok: false, determines: false, reason: "the candidate search was truncated" };
      const { days } = e.op.params, n = n_(nb), N0 = repOf(nb, "rotor:N");
      const hp = days.map((d) => {
        const dd = day(nb, d), t = notchesFromTest(nb.raw(key("holds", d)).value.holds, dd.ground, n), j1 = t.turnoverKey - 2, As = A(nb, d);
        return hats(As[j1], As[j1 + 1], dd.S, N0, settingsAfter(nb, d, j1 + 1));
      });
      const pairs = [];
      for (let k = 0; k + 1 < hp.length; k++) pairs.push([mul(hp[k + 1][0], hp[k][0]), mul(hp[k + 1][1], hp[k][1])]);
      const good = v.candidates.filter((c) => isSingleCycle(c) && pairs.every(([a, b]) => equal(conj(c, a), b)));
      if (!good.length) return { ok: false, determines: false, reason: "no single n-cycle chi satisfies the relations between the turnover days" };
      if (good.length > 1) return { ok: true, determines: false, reason: `${good.length} candidates survive: more turnover days are needed`, evidence: { survivors: good.length } };
      return { ok: true, determines: true, reason: "the only single n-cycle conjugating every pair of day relations", evidence: { relations: pairs.length },
        resolved: { ...v, candidates: [good[0]], chi: good[0] } };
    },
  },
  Mstar: {
    id: () => "Mstar", deps: () => ["chi"], status0: "derived", kind: "class", stage: 7,
    quantity: () => "M* up to twist",
    meaning: "M* = M P^r: the middle rotor seen through the right rotor's twist, known up to M* -> P^p M*. The position p is fixed in stage 8; r stays unresolved.",
    compute: (nb) => ({ rep: rotorFromKappa(resolvedValue(nb, "chi", "chi"), 0), side: "left", param: "p", n: n_(nb) }),
    check: (nb, e) => checkClass(nb, e, resolvedValue(nb, "chi", "chi")),
  },

  // Stage 8: Def 5.14, Prop 5.15.
  p: {
    id: () => "p",
    deps: ({ days }) => [...days.flatMap((d) => [key("A", d), key("day", d)]), "rotor:L", "rotor:N", "Mstar", "notch:N", "notch:M"],
    status0: "candidate", kind: "set", stage: 8,
    quantity: () => "p",
    meaning: "Where M* sits in its class: M* = P^p M*0. With the right p, B(p) = P^-t R P^t is the same on every day; with a wrong p, two days with different z disagree.",
    compute: (nb, { days }) => {
      const n = n_(nb);
      const rows = pRows(nb, days);
      const Bs = (p) => rows.map((r) => Bstar(p, r.A1, r.S, r.L0, r.Ms0, r.N0, r.set));
      const ok = [...Array(n).keys()].filter((p) => { const b = Bs(p); return b.every((x) => equal(x, b[0])); });
      return { candidates: ok, zs: rows.map((r) => r.set[0]), p: null };
    },
    check: (nb, e) => {
      const v = e.value;
      if (new Set(v.zs).size < 2) return { ok: false, determines: false, reason: "the days must have different left positions z: equal z cannot expose a wrong p" };
      const rows = pRows(nb, e.op.params.days), n = n_(nb);
      const good = [...Array(n).keys()].filter((p) => { const b = rows.map((r) => Bstar(p, r.A1, r.S, r.L0, r.Ms0, r.N0, r.set)); return b.every((x) => equal(x, b[0])); });
      if (!good.length) return { ok: false, determines: false, reason: "no p makes the days agree" };
      if (good.length > 1) return { ok: true, determines: false, reason: `${good.length} values of p make the days agree: more days are needed`, evidence: { survivors: good } };
      return { ok: true, determines: true, reason: "the only p for which B(p) agrees on days with different z", evidence: { days: rows.length }, resolved: { ...v, candidates: [good[0]], p: good[0] } };
    },
  },
  reflector: {
    id: () => "reflector", deps: ({ days }) => [...days.flatMap((d) => [key("A", d), key("day", d)]), "rotor:L", "rotor:N", "Mstar", "p", "notch:N", "notch:M"],
    status0: "derived", kind: "class", stage: 8,
    quantity: () => "R up to conjugation by P^t",
    meaning: "B(p) = P^-t R P^t: the reflector turned by the left rotor's twist t. Known only up to that conjugation until t is fixed.",
    compute: (nb, { days }) => {
      const rows = pRows(nb, days), p = resolvedValue(nb, "p", "p"), r = rows[0];
      return { rep: Bstar(p, r.A1, r.S, r.L0, r.Ms0, r.N0, r.set), side: "conjugate", param: "t", n: n_(nb) };
    },
    check: (nb, e) => {
      const B = e.value.rep, ok = isInvolution(B) && isFixedPointFree(B);
      return { ok, determines: ok, reason: ok ? "a proper involution (a reflector), the same on all days" : "not a proper involution", evidence: {} };
    },
  },

  // Stage 9: Prop 5.9.
  delta: {
    id: () => "delta",
    deps: ({ days }) => [...days.flatMap((d) => [key("A", d), key("day", d)]), "rotor:L", "Mstar", "p", "notch:L", "notch:M"],
    status0: "candidate", kind: "struct", stage: 9,
    quantity: () => "delta = t - r",
    meaning: "In October (order N, M, L) each value of N's twist r gives M exactly, and then only one twist t of L makes two days with equal z agree. Prop 5.9: t - r is the same for every r.",
    compute: (nb, { days }) => {
      const n = n_(nb), p = resolvedValue(nb, "p", "p"), rows = octRows(nb, days), Ms0 = repOf(nb, "Mstar"), L0 = repOf(nb, "rotor:L");
      const perR = [...Array(n).keys()].map((r) => {
        const Mr = mul(P(n, p), Ms0, P(n, -r));
        return [...Array(n).keys()].filter((t) => { const b = rows.map((x) => Bright(t, x.A1, x.S, Mr, L0, x.set)); return b.every((y) => equal(y, b[0])); });
      });
      return { perR, zs: rows.map((x) => x.set[0]), ys: rows.map((x) => x.set[1]), delta: null };
    },
    check: (nb, e) => {
      const v = e.value, n = n_(nb);
      if (new Set(v.zs).size !== 1) return { ok: false, determines: false, reason: "the October days must have the same left position z" };
      if (new Set(v.ys).size < 2) return { ok: false, determines: false, reason: "the October days must have different middle positions y" };
      if (v.perR.some((ts) => ts.length !== 1)) return { ok: false, determines: false, reason: "for some r the twist t is not unique", evidence: { counts: v.perR.map((t) => t.length) } };
      const ts = v.perR.map((x) => x[0]), d0 = mod(ts[0], n);
      if (!ts.every((t, r) => mod(t - r, n) === d0)) return { ok: false, determines: false, reason: "t - r is not constant over r", evidence: { ts } };
      return { ok: true, determines: true, reason: "for every r exactly one t agrees, and t - r is constant (checked for all r)", evidence: { delta: d0 }, resolved: { ...v, perR: ts.map((t) => [t]), delta: d0 } };
    },
  },

  // Stage 10: Prop 5.2.
  machines: {
    id: () => "machines",
    deps: ({ days, sepDay }) => [key("A", sepDay), key("day", sepDay), ...days.map((d) => key("A", d)), ...days.map((d) => key("day", d)),
      "rotor:N", "rotor:L", "Mstar", "p", "delta", "notch:N", "notch:M", "notch:L"],
    status0: "derived", kind: "struct", stage: 10,
    quantity: () => "the n candidate machines",
    meaning: "One machine for each value of N's twist r: N = P^r N0, M = P^p M*0 P^-r, L = P^(r+delta) L0, and R from any known day. All of them produce the same involutions on every day of both months.",
    compute: (nb, { sepDay }) => {
      const n = n_(nb), p = resolvedValue(nb, "p", "p"), delta = resolvedValue(nb, "delta", "delta");
      const N0 = repOf(nb, "rotor:N"), L0 = repOf(nb, "rotor:L"), Ms0 = repOf(nb, "Mstar");
      const d = day(nb, sepDay), set = settingsAfter(nb, sepDay, 1), As = A(nb, sepDay);
      const candidates = [...Array(n).keys()].map((r) => {
        const t = mod(r + delta, n), N = mul(P(n, r), N0), M = mul(P(n, p), Ms0, P(n, -r)), L = mul(P(n, t), L0);
        return { r, t, N, M, L, R: reflectorFrom({ left: L, middle: M, right: N }, As[0], d.S, set) };
      });
      return { candidates };
    },
    check: (nb, e) => {
      const n = n_(nb), notches = notchesOf(nb), { days } = e.op.params;
      const failures = [];
      for (const c of e.value.candidates) for (const d of days) {
        const dd = day(nb, d), a = dayData({ L: c.L, M: c.M, N: c.N, R: c.R, notches }, dd).As, seen = A(nb, d);
        if (!a.every((x, i) => equal(x, seen[i]))) failures.push([c.r, d]);
      }
      const upstream = ["rotor:N", "rotor:L", "Mstar", "p", "delta", "notch:N", "notch:M", "notch:L"].filter((id) => !nb.isCurrentlyEstablished(id));
      if (e.value.candidates.length !== n) return { ok: false, determines: false, reason: "expected one candidate for each r" };
      if (failures.length) return { ok: false, determines: false, reason: "a candidate does not reproduce a day", evidence: { failures: failures.slice(0, 5) } };
      if (upstream.length) return { ok: true, determines: false, reason: `all candidates reproduce every day, but these are not established: ${upstream.join(", ")}`, evidence: { upstream, days: days.length } };
      return { ok: true, determines: true, reason: `all ${n} candidates reproduce the six involutions of all ${days.length} days`, evidence: { days: days.length } };
    },
  },
  test: {
    id: () => "test", deps: () => ["model"], status0: "observation", kind: "struct", stage: 10,
    quantity: () => "test message", meaning: "A worked example in a third rotor order: its settings, plaintext and ciphertext (letter indices).",
    compute: (nb, { order, S, ring, ground, plain, cipher }) => ({ order, S, ring, ground, plain, cipher }),
  },
  machine: {
    id: () => "machine", deps: () => ["machines", "test", "notch:N", "notch:M", "notch:L"], status0: "candidate", kind: "set", stage: 10,
    quantity: () => "the machine",
    meaning: "The candidates that reproduce the test message. A third rotor order is the only evidence that fixes r.",
    compute: (nb) => ({ matches: matchingCandidates(nb), machine: null }),
    check: (nb, e) => {
      const T = nb.raw("test").value, orders = ORDERS;
      const used = Object.values(orders).some((o) => o.join() === T.order.join());
      const m = matchingCandidates(nb);
      if (used) return { ok: false, determines: false, reason: "the test order is one already used: it cannot separate the candidates" };
      if (m.length === 0) return { ok: false, determines: false, reason: "no candidate reproduces the test message" };
      if (m.length > 1) return { ok: true, determines: false, reason: `${m.length} candidates reproduce the message: a longer message is needed`, evidence: { matches: m } };
      const cand = nb.raw("machines").value.candidates.find((c) => c.r === m[0]);
      return { ok: true, determines: true, reason: "exactly one candidate reproduces the test message, whose order differs from both months'", evidence: { r: m[0] }, resolved: { matches: m, machine: cand } };
    },
  },
};

// ---- shared pieces ------------------------------------------------------------------------------
function pRows(nb, days) {
  return days.map((d) => { const dd = day(nb, d);
    return { A1: A(nb, d)[0], S: dd.S, L0: repOf(nb, "rotor:L"), Ms0: repOf(nb, "Mstar"), N0: repOf(nb, "rotor:N"), set: settingsAfter(nb, d, 1) }; });
}
function octRows(nb, days) {
  return days.map((d) => { const dd = day(nb, d);
    if (dd.month !== "oct") throw new Error(`day "${d}" must be an October day`);
    return { A1: A(nb, d)[0], S: dd.S, set: settingsAfter(nb, d, 1) }; });
}
function matchingCandidates(nb) {
  const T = nb.raw("test").value, notches = notchesOf(nb);
  return nb.raw("machines").value.candidates.filter((c) => {
    const rot = { L: c.L, M: c.M, N: c.N };
    const e = new Enigma({ L: rot[T.order[0]], M: rot[T.order[1]], N: rot[T.order[2]], R: c.R, S: T.S,
      notches: { L: notches[T.order[0]], M: notches[T.order[1]], N: notches[T.order[2]] }, ring: T.ring, ground: T.ground });
    const out = e.encrypt(T.plain);
    return out.length === T.cipher.length && out.every((v, i) => v === T.cipher[i]);
  }).map((c) => c.r);
}

// After the evidence is established, resolve the twists it fixes. p resolves M*; the test message resolves r and t.
export function resolveTwists(nb) {
  const done = [];
  if (nb.has("p") && nb.isCurrentlyEstablished("p") && nb.has("Mstar")) { nb.resolve("Mstar", nb.raw("p").value.p, "p"); done.push("Mstar"); }
  if (nb.has("machine") && nb.isCurrentlyEstablished("machine")) {
    const c = nb.raw("machine").value.machine;
    nb.resolve("rotor:N", c.r, "machine"); nb.resolve("rotor:L", c.t, "machine"); nb.resolve("reflector", c.t, "machine");
    done.push("rotor:N", "rotor:L", "reflector");
  }
  return done;
}

export const createNotebook = (n) => { const nb = new Notebook(CATALOGUE); nb.compute("model", { n }); return nb; };

// Doubled indicators of a day's messages: each key typed twice, from the day's six involutions.
export function indicatorsOfDay(phys, d, keys) {
  const As = dayData(phys, d).As;
  return keys.map((k) => [0, 1, 2, 3, 4, 5].map((i) => As[i][k[i % 3]]));
}
