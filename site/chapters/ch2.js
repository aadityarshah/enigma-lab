// Chapter 2: intercepted indicators build the three products A4A1, A5A2, A6A3, one arrow at a time.
import { ALPHABET, mul, cycleType } from "../../engine/index.js";
import { s, h, drawOn, tween, clear } from "../lib/svg.js";
import { size, hiddenDay } from "../lib/machines.js";
import { cycleRings } from "../lib/cycles.js";

const sub = (i) => `<sub>${i}</sub>`;
const NAMES = [`A${sub(4)}A${sub(1)}`, `A${sub(5)}A${sub(2)}`, `A${sub(6)}A${sub(3)}`];
const POS = ["1st → 4th", "2nd → 5th", "3rd → 6th"];

export function mountCh2(root, opts = {}) {
  const want = (k) => !opts.parts || opts.parts.includes(k);
  function build() {
    clear(root);
    const { n, inds, As } = hiddenDay();
    let shown = 0;
    const known = [0, 1, 2].map(() => new Array(n).fill(-1));

    // One key letter, enciphered twice.
    const q = h("div", { class: "panel" }, root);
    h("h3", { text: "One key letter, two cipher letters" }, q);
    h("p", { class: "caption", html: `Pick a key letter. We only ever see the two cipher letters.` }, q);
    const qr = h("div", { class: "row ui" }, q);
    h("span", { text: "Key letter" }, qr);
    const sel = h("select", {}, qr);
    for (let i = 0; i < n; i++) h("option", { value: i, text: ALPHABET[i] }, sel);
    const flow = h("div", { class: "kflow" }, q);
    const note = h("p", { class: "ui kresult" }, q);
    const showFlow = () => {
      const k = Number(sel.value);
      const c1 = As[0][k], c4 = As[3][k];
      const row = (A, c, i) => `<div class="krow2"><span class="tok">k = ${ALPHABET[k]}</span><span class="long"><i>A${sub(A)}</i></span><span class="tok seen">c${sub(i)} = ${ALPHABET[c]}</span><span class="tag2">${i === 1 ? "1st press" : "4th press"}</span></div>`;
      flow.innerHTML = row(1, c1, 1) + row(4, c4, 4);
      note.innerHTML = `<span class="tok seen">${ALPHABET[c1]}</span><span class="long"><i>A${sub(4)}A${sub(1)}</i></span><span class="tok seen">${ALPHABET[c4]}</span><span class="why2">same rule for every key that day</span>`;
    };
    sel.addEventListener("change", () => { showFlow(); opts.onKey && opts.onKey(Number(sel.value)); });
    showFlow();

    const p0 = h("div", { class: "panel" }, root);
    h("h3", { text: "The day's intercepts" }, p0);
    h("p", { class: "caption", html: `Every operator set the machine to the day's ground setting, chose a key k${sub(1)}k${sub(2)}k${sub(3)}, and typed it twice. So the 1st and 4th letters are the same key letter, encrypted by A${sub(1)} and by A${sub(4)}. Click an intercept to see what it tells us.` }, p0);
    const chips = h("div", { class: "inds" }, p0);
    const why = h("div", { class: "ui", style: "min-height:2.6rem;margin-top:0.5rem" }, p0);
    const r0 = h("div", { class: "row" }, p0);
    const b1 = h("button", { class: "primary", text: "Intercept one", onclick: () => add(1) }, r0);
    h("button", { text: "Intercept 5", onclick: () => add(5) }, r0);
    h("button", { text: "Intercept the rest", onclick: () => add(inds.length) }, r0);
    h("button", { text: "Start over", onclick: build }, r0);
    const tally = h("span", { class: "caption" }, r0);

    // Three wheels.
    const p1 = h("div", { class: "panel" }, root);
    h("h3", { text: "Three products, built from traffic alone" }, p1);
    const W = 680, R = n === 10 ? 82 : 92, fs = n === 10 ? 14 : 10, cy = R + 44;
    const svg = s("svg", { viewBox: `0 0 ${W} ${2 * R + 88}`, width: "100%", role: "img", "aria-label": "Arrows of the three products" }, p1);
    const defs = s("defs", {}, svg);
    for (const [id, col] of [["ah", "var(--muted)"], ["ahn", "var(--fwd)"]]) {
      const mk = s("marker", { id: `${id}-c2`, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs);
      s("path", { d: "M1,1 L9,5 L1,9", fill: "none", stroke: col, "stroke-width": 1.6 }, mk);
    }
    const centres = [W / 6, W / 2, (5 * W) / 6];
    const pt = (w, i, rr = R) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return [centres[w] + rr * Math.cos(a), cy + rr * Math.sin(a)];
    };
    const arrowG = [], counters = [];
    const arrows = [0, 1, 2].map(() => new Array(n).fill(null));
    for (let w = 0; w < 3; w++) {
      s("circle", { cx: centres[w], cy, r: R, fill: "none", stroke: "var(--line)" }, svg);
      arrowG.push(s("g", {}, svg));
      for (let i = 0; i < n; i++) {
        const [x, y] = pt(w, i, R + fs * 0.95);
        s("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--mono)", "font-size": fs, fill: "var(--ink)", text: ALPHABET[i] }, svg);
      }
      const t = s("text", { x: centres[w], y: 12, "text-anchor": "middle", "font-family": "var(--sans)", "font-size": 13, fill: "var(--ink)" }, svg);
      t.innerHTML = `${["A₄A₁", "A₅A₂", "A₆A₃"][w]}: ${POS[w]}`;
      counters.push(s("text", { x: centres[w], y: 2 * R + 82, "text-anchor": "middle", "font-family": "var(--sans)", "font-size": 12, fill: "var(--muted)" }, svg));
    }
    const done = h("div", { class: "dupe" }, p1);

    function arrowPath(w, a, b) {
      const [x1, y1] = pt(w, a, R - 4), [x2, y2] = pt(w, b, R - 4);
      if (a === b) {
        const [ox, oy] = pt(w, a, R - 24);
        return `M${x1},${y1} C${ox - 12},${oy} ${ox + 12},${oy} ${x2 + 0.1},${y2}`;
      }
      const k = 0.35;
      const cx = centres[w] + k * ((x1 + x2) / 2 - centres[w]), cyy = cy + k * ((y1 + y2) / 2 - cy);
      return `M${x1},${y1} Q${cx},${cyy} ${x2},${y2}`;
    }

    function count() {
      known.forEach((Y, w) => {
        const c = Y.filter((v) => v >= 0).length;
        counters[w].textContent = c === n ? "complete" : `${c} of ${n} letters known`;
      });
      tally.textContent = `${shown} of ${inds.length} intercepted`;
      if (opts.onProgress) opts.onProgress({ shown, total: inds.length, complete: known.every((Y) => !Y.includes(-1)) });
    }

    function highlight(j) {
      arrows.forEach((list) => list.forEach((a) => a && a.classList.remove("hot")));
      if (j < 0) { why.innerHTML = ""; return; }
      const c = inds[j];
      [0, 1, 2].forEach((w) => arrows[w][c[w]] && arrows[w][c[w]].classList.add("hot"));
      const L = (i) => ALPHABET[c[i]];
      why.innerHTML = `<code>${L(0)}${L(1)}${L(2)} ${L(3)}${L(4)}${L(5)}</code>: the unknown first key letter k${sub(1)} has A${sub(1)}(k${sub(1)}) = ${L(0)} and A${sub(4)}(k${sub(1)}) = ${L(3)}. A${sub(1)} swaps letters in pairs, so k${sub(1)} = A${sub(1)}(${L(0)}), and A${sub(4)}A${sub(1)}(${L(0)}) = ${L(3)}. Same for ${L(1)} &rarr; ${L(4)} and ${L(2)} &rarr; ${L(5)}.`;
    }

    async function add(k) {
      const batch = [];
      for (let t = 0; t < k && shown < inds.length; t++, shown++) batch.push(shown);
      const anims = [];
      for (const j of batch) {
        const c = inds[j];
        const chip = h("button", { class: "ind", text: `${ALPHABET[c[0]]}${ALPHABET[c[1]]}${ALPHABET[c[2]]} ${ALPHABET[c[3]]}${ALPHABET[c[4]]}${ALPHABET[c[5]]}`, onclick: () => highlight(j) }, chips);
        chip.classList.add("flash");
        for (let w = 0; w < 3; w++) {
          const a = c[w], b = c[w + 3];
          if (known[w][a] >= 0) continue;
          known[w][a] = b;
          const path = s("path", { d: arrowPath(w, a, b), class: "arr new", "marker-end": "url(#ahn-c2)" }, arrowG[w]);
          arrows[w][a] = path;
          if (batch.length <= 5) anims.push(drawOn(path, 500).then(() => setTimeout(() => { path.classList.remove("new"); path.setAttribute("marker-end", "url(#ah-c2)"); }, 600)));
          else { path.classList.remove("new"); path.setAttribute("marker-end", "url(#ah-c2)"); }
        }
      }
      if (batch.length) highlight(batch[batch.length - 1]);
      count();
      await Promise.all(anims);
      if (known.every((Y) => !Y.includes(-1)) && !done.firstChild) showCycles();
    }

    function showCycles() {
      h("p", { class: "caption", html: `All three products are complete. Redrawn as cycles, a pattern shows up: every cycle length appears an even number of times. Chapter 3 explains why, and uses it.` }, done);
      [0, 1, 2].forEach((w) => {
        const Y = known[w];
        const row = h("div", { class: "fade-in" }, done);
        h("div", { class: "ui", html: `${NAMES[w]} &nbsp; <span class="chip">(${cycleType(Y).join(", ")})</span>` }, row);
        row.appendChild(cycleRings(Y, { width: 680, letterSize: n === 10 ? 14 : 11 }).svg);
      });
    }

    count();
    if (!want("key")) q.remove();
    if (!want("intercepts")) p0.remove();
    if (!want("wheels")) p1.remove();
  }
  build();
  if (!opts.noResize) document.addEventListener("sizechange", build);
}
