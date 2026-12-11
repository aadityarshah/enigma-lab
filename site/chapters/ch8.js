// Chapter 8 (Def 5.14, Prop 5.15): with N0, L0 and M*0 known, peel everything off the first key of a day.
// B(p) = P^-z L0 P^(z-y+p) M*0 P^(y-x) N0 P^x S A S^-1 (...)^-1 P^z equals P^-t R P^t for the right p,
// so it is the same on two days with different z. Wrong p gives different results.
import { signal } from "../lib/bus.js";
import { ALPHABET, equal, cycleString, Bstar, mul, shift, inv } from "../../engine/index.js";
import { h, clear } from "../lib/svg.js";
import { size, monthDays, dayOf, recovery } from "../lib/machines.js";
import { chordCircle, bars } from "../lib/chords.js";

const sub = (i) => `<sub>${i}</sub>`;

export function mountCh8(root) {
  function build() {
    clear(root);
    const n = size.n;
    const rec = recovery();
    const D = monthDays();
    const two = D.bPair.map((d) => ({ d, dd: dayOf(d) }));
    const B = (p) => two.map(({ d, dd }) => Bstar(p, dd.As[0], d.S, rec.L0, rec.Ms0, rec.N0, dd.sets[0]));
    const agree = (p) => { const [a, b] = B(p); return a.filter((v, i) => v === b[i]).length; };
    const scores = [...Array(n).keys()].map(agree);

    const p0 = h("div", { class: "panel" }, root);
    h("h3", { text: "Peel everything" }, p0);
    h("p", { html: `Write N = P<sup>r</sup>N${sub(0)}, L = P<sup>t</sup>L${sub(0)} and M = P<sup>p</sup>M*${sub(0)}P<sup>−r</sup>. Peeling all three representatives and the plugboard off a day's first letter involution A leaves the reflector, turned by L's twist (Def 5.14):` }, p0);
    h("p", { class: "eq", html: `B(p) = P<sup>−z</sup>L${sub(0)}P<sup>z−y+p</sup>M*${sub(0)}P<sup>y−x</sup>N${sub(0)}P<sup>x</sup> S A S<sup>−1</sup> (&hellip;)<sup>−1</sup> = P<sup>−t</sup>RP<sup>t</sup>` }, p0);
    h("p", { class: "caption", html: `r cancels: it only ever appears next to P's. The twist p does not. Right side: the same on every day. So compute B(p) on two days whose left rotor position z differs, and look for the p where they agree.` }, p0);
    const info = h("p", { class: "ui" }, p0);
    two.forEach(({ dd }, k) => { info.innerHTML += `Day ${k + 1}: settings after the first key (z, y, x) = (${dd.sets[0].join(", ")}). `; });

    const p1 = h("div", { class: "panel" }, root);
    h("h3", { text: "Turn p until two days agree" }, p1);
    const ctl = h("div", { class: "row ui", style: "justify-content:center" }, p1);
    const prev = h("button", { text: "◀", "aria-label": "Previous p" }, ctl);
    const slider = h("input", { type: "range", min: 0, max: n - 1, step: 1, value: 0, style: "width:240px", "aria-label": "p" }, ctl);
    const next = h("button", { text: "▶", "aria-label": "Next p" }, ctl);
    const pl = h("span", {}, ctl);
    const pair = h("div", { class: "pair2" }, p1);
    const meter = h("p", { class: "ui", style: "text-align:center" }, p1);
    const barBox = h("div", {}, p1);
    const bl = h("p", { class: "caption", style: "text-align:center" }, p1);
    const scan = h("button", { text: "Scan every p" }, h("div", { class: "row", style: "justify-content:center" }, p1));
    const p2 = h("div", {}, root);
    let shownBars = false;
    function setP(p) {
      p = ((p % n) + n) % n;
      slider.value = p; pl.textContent = `p = ${p}`;
      const [a, b] = B(p);
      clear(pair);
      pair.appendChild(chordCircle(a, { compare: b, title: "B(p) on day 1" }));
      pair.appendChild(chordCircle(b, { compare: a, title: "B(p) on day 2" }));
      const k = scores[p];
      meter.innerHTML = k === n ? `<span class="ok">All ${n} letters agree: p = ${p}.</span>` : `They agree on ${k} of ${n} letters (green), and differ on the rest (red).`;
      if (shownBars) bars(barBox, scores, n, { hi: p });
      signal("ch8:p", { p, agree: k });
      if (k === n) { signal("ch8:found", { p }); done(p, a); }
    }
    function done(p, Bp) {
      if (p2.firstChild) return;
      const q = h("div", { class: "panel fade-in" }, p2);
      h("h3", { text: "What p gives" }, q);
      h("p", { html: `With p = ${p}, the middle rotor is M = P<sup>${p}</sup>M*${sub(0)}P<sup>−r</sup>: one wiring for each value of N's twist r. And B(${p}) = P<sup>−t</sup>RP<sup>t</sup> is the reflector, seen through L's still unknown twist t:` }, q);
      q.appendChild(chordCircle(Bp, { title: "B(p) = P⁻ᵗRPᵗ" }));
      h("p", { class: "caption", html: `It swaps letters in pairs with none fixed, as a reflector must. Remaining unknowns: r and t.` }, q);
    }
    slider.addEventListener("input", () => setP(Number(slider.value)));
    prev.addEventListener("click", () => setP(Number(slider.value) - 1));
    next.addEventListener("click", () => setP(Number(slider.value) + 1));
    scan.addEventListener("click", async () => {
      shownBars = true;
      bl.textContent = "Letters on which the two days agree, for each p";
      for (let p = 0; p < n; p++) { setP(p); await new Promise((r) => setTimeout(r, n === 10 ? 220 : 110)); }
      setP(scores.indexOf(n));
    });
    setP(0);
  }
  build();
  document.addEventListener("sizechange", build);
}
