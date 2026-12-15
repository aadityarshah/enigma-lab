// Chapter 9 (Method 5.6 in October): for each N twist r, M is known exactly; two October days with the same
// left position z agree on B(t) only for the right twist t of L. Then t = r + delta, and R drops out.
import { signal } from "../lib/bus.js";
import { ALPHABET, mul, shift, equal, Bright, cycleString } from "../../engine/index.js";
import { h, clear } from "../lib/svg.js";
import { size, monthDays, dayOf, recovery } from "../lib/machines.js";
import { chordCircle, bars } from "../lib/chords.js";

const sub = (i) => `<sub>${i}</sub>`;

export function mountCh9(root) {
  function build() {
    clear(root);
    const n = size.n;
    const rec = recovery();
    const D = monthDays();
    const two = D.tPair.map((d) => ({ d, dd: dayOf(d) }));
    const Mr = (r) => mul(shift(n, rec.p), rec.Ms0, shift(n, -r));
    const scores = (r) => [...Array(n).keys()].map((t) => {
      const [a, b] = two.map(({ d, dd }) => Bright(t, dd.As[0], d.S, Mr(r), rec.L0, dd.sets[0]));
      return a.filter((v, i) => v === b[i]).length;
    });

    const p0 = h("div", { class: "panel" }, root);
    h("h3", { text: "Back to October" }, p0);
    h("p", { html: `In October the order is (N, M, L): L on the right, M in the middle, N on the left. Pick a value of N's twist r. Then M = P<sup>p</sup>M*${sub(0)}P<sup>−r</sup> is known exactly, and L = P<sup>t</sup>L${sub(0)} is the only rotor with an unknown twist. Peel M and L off an October day's first key:` }, p0);
    h("p", { class: "eq", html: `B(t) = P<sup>z</sup> Q A Q<sup>−1</sup> P<sup>−z</sup>, &nbsp; Q = P<sup>−y</sup>MP<sup>y</sup>P<sup>−x</sup>P<sup>t</sup>L${sub(0)}P<sup>x</sup>S, &nbsp; and with the right t, &nbsp; B(t) = N<sup>−1</sup>P<sup>z</sup>RP<sup>−z</sup>N` }, p0);
    h("p", { class: "caption", html: `Two October days with the same left position z but different middle positions y must agree for the right t (Method 5.6, case d = 0). Days used: (z, y, x) = (${two[0].dd.sets[0].join(", ")}) and (${two[1].dd.sets[0].join(", ")}).` }, p0);

    const p1 = h("div", { class: "panel" }, root);
    h("h3", { text: "Pick r, find t" }, p1);
    const ctl = h("div", { class: "row ui", style: "justify-content:center" }, p1);
    h("span", { text: "N's twist" }, ctl);
    const slider = h("input", { type: "range", min: 0, max: n - 1, step: 1, value: 0, style: "width:220px", "aria-label": "r" }, ctl);
    const rl = h("span", {}, ctl);
    const barBox = h("div", {}, p1);
    h("p", { class: "caption", style: "text-align:center", text: "Letters on which the two October days agree, for each t" }, p1);
    const res = h("p", { class: "ui", style: "text-align:center" }, p1);
    const table = h("p", { class: "ui", style: "text-align:center;font-family:var(--mono)" }, p1);
    const p2 = h("div", { class: "panel" }, root);
    h("h3", { text: "The reflector" }, p2);
    h("p", { class: "caption", html: `With N, M, L all fixed for this r, peel them off any day: R = KAK<sup>−1</sup>, where K is everything to the right of R in eq. (4).` }, p2);
    const rbox = h("div", {}, p2);
    const seen = new Map();
    function setR(r) {
      slider.value = r; rl.textContent = `r = ${r}`;
      const sc = scores(r);
      const t = sc.indexOf(n);
      bars(barBox, sc, n, { hi: t });
      const delta = (((t - r) % n) + n) % n;
      seen.set(r, t); signal("ch9:r", { count: seen.size });
      res.innerHTML = `<span class="ok">Only t = ${t} makes the two days agree.</span> t &minus; r = ${delta}.`;
      table.innerHTML = [...seen].sort((a, b) => a[0] - b[0]).map(([rr, tt]) => `r=${rr}&rarr;t=${tt}`).join(" &nbsp; ") +
        (seen.size > 2 ? `<br><span class="caption">t &minus; r is always ${delta}: call it &delta;. L's twist moves with N's.</span>` : `<br><span class="caption">Try a few more values of r.</span>`);
      clear(rbox);
      const c = rec.candidates[r];
      rbox.appendChild(chordCircle(c.R, { title: `R for r = ${r}` }));
      h("p", { class: "ui", style: "text-align:center", html: `R = <code>${cycleString(c.R)}</code>` }, rbox);
      h("p", { class: "caption", style: "text-align:center", html: `A different r gives a different R (it turns with the rotors). Every r gives a complete machine.` }, rbox);
    }
    slider.addEventListener("input", () => setR(Number(slider.value)));
    setR(0);
  }
  build();
  document.addEventListener("sizechange", build);
}
