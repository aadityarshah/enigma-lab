// The candidate grid: every renaming c with c a c^-1 = b for the first relation, then each further
// relation and the single-cycle check fade out the ones that fail.
import { ALPHABET, conj, equal, cycles, cycleType, cycleString, conjugators } from "../../engine/index.js";
import { h, clear } from "./svg.js";
import { signal } from "./bus.js";

// relations: [[a, b], ...]; label(r) -> html for relation r (1-based); name: html for the unknown.
export function hunt(box, { relations, n, label, name = "&kappa;", onFound, limit = 6000 }) {
  const cands = conjugators([relations[0]], { limit });
  const survive = cands.map((c) => { let r = 1; while (r < relations.length && equal(conj(c, relations[r][0]), relations[r][1])) r++; return r; });
  const isCycle = cands.map((c) => cycles(c).length === 1);
  const maxRel = relations.length;
  const stats = h("div", { class: "row ui" }, box);
  const cnt = h("span", { class: "count" }, stats);
  const stageTxt = h("span", { class: "caption" }, stats);
  const grid = h("div", { class: "grid" }, box);
  const dots = cands.map((_, i) => h("button", { class: "dot", "aria-label": `candidate ${i + 1}`, onclick: () => inspect(i) }, grid));
  const row = h("div", { class: "row" }, box);
  const btns = [];
  for (let r = 2; r <= maxRel; r++) btns.push(h("button", { html: `Add relation ${r}: ${label(r)}`, onclick: () => setStage(r) }, row));
  const bCyc = h("button", { html: `Keep only single ${n}-cycles`, onclick: () => setStage(maxRel + 1) }, row);
  h("button", { text: "Start over", onclick: () => setStage(1) }, row);
  const info = h("div", { class: "ui", style: "min-height:2.6rem;margin-top:0.5rem" }, box);
  let lastRel = 1;
  const alive = (i, st) => (st <= maxRel ? survive[i] >= st : survive[i] >= lastRel && isCycle[i]);
  let reported = false;
  function setStage(st) {
    if (st <= maxRel) lastRel = st;
    let c = 0;
    dots.forEach((d, i) => { const a = alive(i, st); d.classList.toggle("dead", !a); d.classList.remove("win"); if (a) c++; });
    cnt.textContent = String(c);
    stageTxt.innerHTML = st === 1 ? `candidates satisfy relation 1: ${label(1)}` : st <= maxRel ? `left after relations 1&ndash;${st}` : `left after relations 1&ndash;${lastRel} and the cycle check`;
    btns.forEach((b, j) => { b.disabled = j + 2 !== st + 1; b.classList.toggle("primary", j + 2 === st + 1 && c > 1); });
    bCyc.disabled = st < 2 || st > maxRel; bCyc.classList.toggle("primary", st >= 2 && st <= maxRel && (c === 1 || st === maxRel));
    signal("hunt:stage", { st, count: c, maxRel });
    if (c === 1 && st === maxRel + 1) {
      const i = dots.findIndex((_, j) => alive(j, st));
      dots[i].classList.add("win");
      if (!reported) { reported = true; onFound(cands[i]); signal("hunt:found"); }
    }
  }
  function inspect(i) {
    dots.forEach((d, j) => d.classList.toggle("sel", j === i));
    const c = cands[i];
    let msg = `Candidate ${name} = <code>${cycleString(c)}</code>. `;
    if (survive[i] < maxRel) {
      const r = survive[i];
      const got = conj(c, relations[r][0]), want = relations[r][1];
      const L = got.findIndex((v, j) => v !== want[j]);
      msg += `<span class="bad">Fails relation ${r + 1}:</span> at ${ALPHABET[L]}, the renamed left side gives ${ALPHABET[got[L]]} but the right side gives ${ALPHABET[want[L]]}.`;
    } else if (!isCycle[i]) {
      msg += `<span class="bad">Satisfies every relation but is not a single ${n}-cycle</span> (shape ${cycleType(c).join(", ")}). ${name} is conjugate to P, so it must be one.`;
    } else msg += `<span class="ok">Satisfies every relation and is a single ${n}-cycle.</span>`;
    info.innerHTML = msg;
  }
  setStage(1);
}
