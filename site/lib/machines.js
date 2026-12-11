import { fromString } from "../../engine/index.js";
import { MACHINES } from "../data/machines.js";

// Machine options for the Enigma constructor, from the generated data.
export function machine(key) {
  const d = MACHINES[key];
  return {
    L: fromString(d.L), M: fromString(d.M), N: fromString(d.N), R: fromString(d.R), S: fromString(d.S),
    notches: { ...d.notches }, ring: [...d.ring], ground: [...d.ground],
  };
}

// The site's global size switch: 10 or 26 letters.
export const size = {
  n: 10,
  set(n) { this.n = n; document.dispatchEvent(new CustomEvent("sizechange", { detail: n })); },
};

export const hiddenKey = () => (size.n === 10 ? "ten" : "twentySix");
export const demoKey = () => (size.n === 10 ? "demoTen" : "twentySix");

// The hidden September day: the machine, its six letter involutions, and the day's intercepted traffic.
import { Enigma } from "../../engine/index.js";
export function hiddenDay() {
  const key = hiddenKey();
  const m = machine(key);
  const e = new Enigma(m);
  const As = e.indicatorPerms();
  const keys = MACHINES[key].keys.map((w) => fromString(w));
  const inds = keys.map((k) => [0, 1, 2, 3, 4, 5].map((i) => As[i][k[i % 3]]));
  return { n: m.R.length, m, e, As, keys, inds };
}

// ---- Both months (chapters 4-10) --------------------------------------------------------------
import { recoverMiddleFixed, dayData } from "../../engine/index.js";

export function physical() {
  const d = MACHINES[hiddenKey()];
  return { L: fromString(d.L), M: fromString(d.M), N: fromString(d.N), R: fromString(d.R), notches: { ...d.notches } };
}
const dayFrom = (x) => ({ month: x.month, S: fromString(x.S), ring: [...x.ring], ground: [...x.ground] });
export function monthDays() {
  const d = MACHINES[hiddenKey()];
  return {
    sep0: { month: "sep", S: fromString(d.S), ring: [...d.ring], ground: [...d.ground] },
    oct0: dayFrom(d.days.oct0),
    turnovers: d.days.turnovers.map(dayFrom),
    double: dayFrom(d.days.double),
    bPair: d.days.bPair.map(dayFrom),
    tPair: d.days.tPair.map(dayFrom),
    test: { ...d.test, S: fromString(d.test.S) },
  };
}
// Results of the whole recovery, standing in for "what the earlier chapters found".
const cache = {};
export function recovery() {
  const k = hiddenKey();
  if (!cache[k]) cache[k] = recoverMiddleFixed(physical(), monthDays());
  return cache[k];
}
export const dayOf = (day) => dayData(physical(), day);
