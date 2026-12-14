// Small figures for the permutation lessons: a seeded random source, and a two-row table where clicking a
// letter shows where the permutation sends it.
import { ALPHABET, identity, isInvolution } from "../../engine/index.js";
import { h } from "./svg.js";

export function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffled = (r, n) => { const o = identity(n); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
export const randPerm = (r, n) => shuffled(r, n);
// A proper involution: n/2 swaps, no letter fixed.
export function randInvolution(r, n) { const o = shuffled(r, n), p = identity(n); for (let i = 0; i < n; i += 2) { p[o[i]] = o[i + 1]; p[o[i + 1]] = o[i]; } return p; }
export const isProper = (p) => isInvolution(p) && p.every((v, i) => v !== i);

// Two rows, letters over their images. onPick(x) fires when a top letter is clicked.
export function permTable(parent, perm, { name = "", onPick = () => {} } = {}) {
  const box = h("div", { class: "ptable" }, parent);
  if (name) h("span", { class: "pname", html: name }, box);
  const top = h("div", { class: "prow" }, box), bot = h("div", { class: "prow img" }, box);
  const tops = [], bots = [];
  perm.forEach((v, i) => {
    tops.push(h("button", { class: "pcell", text: ALPHABET[i], "aria-label": `${ALPHABET[i]} goes to ${ALPHABET[v]}`, onclick: () => { mark(i); onPick(i, v); } }, top));
    bots.push(h("span", { class: "pcell", text: ALPHABET[v] }, bot));
  });
  const mark = (i) => { tops.forEach((c, j) => c.classList.toggle("on", j === i)); bots.forEach((c, j) => c.classList.toggle("on", j === i)); };
  return { box, mark };
}
