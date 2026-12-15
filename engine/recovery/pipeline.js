// The whole middle-rotor-fixed recovery, end to end. Used by the tests and by tools/find_days.js.
// days: { sep0, oct0, turnovers: [3 Sept days], bPair: [2 Sept days, different z], tPair: [2 Oct days, same z] }
import { mul, inv, shift, equal, cycles } from "../perm.js";
import { peel, products, kappaStages, rotorFromKappa } from "./prop31.js";
import { dayData, kappaTest, notchesFromTest, hats, chiStages, Bstar, Bright, reflectorFrom } from "./month.js";

const P = (n, k) => shift(n, k);

export function recoverMiddleFixed(phys, days) {
  const n = phys.R.length;
  const out = { n };

  // Prop 3.1, September: N up to twist.
  const s0 = dayData(phys, days.sep0);
  const kN = kappaStages(products(peel(s0.As, days.sep0.S, s0.start[2]))).nCycles;
  if (kN.length !== 1) return { ...out, fail: "kappa_N not unique" };
  out.kappaN = kN[0];
  out.N0 = rotorFromKappa(out.kappaN, 0);

  // Prop 3.1, October: L up to twist.
  const o0 = dayData(phys, days.oct0);
  const kL = kappaStages(products(peel(o0.As, days.oct0.S, o0.start[2]))).nCycles;
  if (kL.length !== 1) return { ...out, fail: "kappa_L not unique" };
  out.kappaL = kL[0];
  out.L0 = rotorFromKappa(out.kappaL, 0);

  // Prop 5.3 on the turnover days, then Prop 5.5.
  out.turn = days.turnovers.map((d) => {
    const dd = dayData(phys, d);
    const t = notchesFromTest(kappaTest(dd.As, d.S, dd.start[2], out.kappaN), d.ground, n);
    return { d, dd, t };
  });
  if (out.turn.some(({ t }) => !t.turnoverKey || t.turnoverKey < 2 || t.nM !== undefined)) return { ...out, fail: "bad turnover day" };
  const nN = out.turn[0].t.nN;
  if (out.turn.some(({ t }) => t.nN !== nN)) return { ...out, fail: "notch disagreement" };
  out.nN = nN;
  out.hatPairs = out.turn.map(({ d, dd, t }) => {
    const j1 = t.turnoverKey - 2;            // 0-based index of key j1 = turnoverKey - 1
    return hats(dd.As[j1], dd.As[j1 + 1], d.S, out.N0, dd.sets[j1]);
  });
  const chi = chiStages(out.hatPairs);
  out.chiStages = chi;
  if (chi.nCycles.length !== 1) return { ...out, fail: `chi not unique (${chi.nCycles.length})` };
  out.chi = chi.nCycles[0];
  out.Ms0 = rotorFromKappa(out.chi, 0);

  // Method 5.8: p from two September days with different z.
  const bd = days.bPair.map((d) => ({ d, dd: dayData(phys, d) }));
  const Bs = (p) => bd.map(({ d, dd }) => Bstar(p, dd.As[0], d.S, out.L0, out.Ms0, out.N0, dd.sets[0]));
  out.pOk = [...Array(n).keys()].filter((p) => { const [a, b] = Bs(p); return equal(a, b); });
  if (out.pOk.length !== 1) return { ...out, fail: `p not unique (${out.pOk.length})` };
  out.p = out.pOk[0];
  out.Bp = Bs(out.p)[0];

  // Method 5.6 in October for each r: t, then R; candidate machines.
  const td = days.tPair.map((d) => ({ d, dd: dayData(phys, d) }));
  out.candidates = [];
  for (let r = 0; r < n; r++) {
    const Nr = mul(P(n, r), out.N0);
    const Mr = mul(P(n, out.p), out.Ms0, P(n, -r));
    const ts = [...Array(n).keys()].filter((t) => {
      const [a, b] = td.map(({ d, dd }) => Bright(t, dd.As[0], d.S, Mr, out.L0, dd.sets[0]));
      return equal(a, b);
    });
    if (ts.length !== 1) return { ...out, fail: `t not unique for r=${r} (${ts.length})` };
    const Lr = mul(P(n, ts[0]), out.L0);
    const R = reflectorFrom({ left: Lr, middle: Mr, right: Nr }, s0.As[0], days.sep0.S, s0.sets[0]);
    out.candidates.push({ r, t: ts[0], N: Nr, M: Mr, L: Lr, R });
  }
  out.delta = (out.candidates[0].t - 0 + n) % n;
  out.deltaConstant = out.candidates.every((c) => (c.t - c.r - out.delta) % n === 0);
  out.trueIndex = out.candidates.findIndex((c) => equal(c.N, phys.N) && equal(c.M, phys.M) && equal(c.L, phys.L) && equal(c.R, phys.R));
  return out;
}

// Does a candidate machine reproduce a day's six letter involutions?
export function reproduces(cand, phys, day) {
  const c = { L: cand.L, M: cand.M, N: cand.N, R: cand.R, notches: phys.notches };
  const a = dayData(c, day).As, b = dayData(phys, day).As;
  return a.every((A, i) => equal(A, b[i]));
}
