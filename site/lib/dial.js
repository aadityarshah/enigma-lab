// The twist dial: c^-1 P c = kappa has n solutions c = P^k c0. Inner ring: kappa's cycle; outer ring:
// P's cycle A -> B -> ..., rotated by k. Spokes read off c.
import { ALPHABET, mul, inv, shift, equal, toString, rotorFromKappa } from "../../engine/index.js";
import { s, h, tween, clear } from "./svg.js";
import { signal } from "./bus.js";

const mod = (a, k) => ((a % k) + k) % k;

// opts: kappa, rotor (html name of the unknown, e.g. "N"), kname (html), truth (perm or null),
//       revealText(k) -> html, onChange(k)
export function dial(box, { kappa, rotor = "N", kname = "&kappa;", truth = null, revealText, onChange }) {
  const n = kappa.length;
  const order = [0];
  for (let j = 1; j < n; j++) order.push(kappa[order[j - 1]]);
  const W = 520, c0 = W / 2, rIn = n === 10 ? 115 : 150, rOut = n === 10 ? 195 : 215, fs = n === 10 ? 17 : 12;
  const svg = s("svg", { viewBox: `0 0 ${W} ${W}`, role: "img", "aria-label": "Twist dial", class: "dialsvg" }, box);
  const ang = (j) => -Math.PI / 2 + (j * 2 * Math.PI) / n;
  s("circle", { cx: c0, cy: c0, r: rIn, fill: "none", stroke: "var(--line)" }, svg);
  s("circle", { cx: c0, cy: c0, r: rOut, fill: "none", stroke: "var(--line)" }, svg);
  const lab = (y, t) => s("text", { x: c0, y, "text-anchor": "middle", "font-family": "var(--sans)", "font-size": 13, fill: "var(--muted)", text: t }, svg);
  lab(c0 - 6, "inner: " + kname.replace("&kappa;", "κ").replace("&chi;", "χ"));
  lab(c0 + 14, "outer: P");
  for (let j = 0; j < n; j++) {
    const a = ang(j);
    s("line", { x1: c0 + (rIn + fs) * Math.cos(a), y1: c0 + (rIn + fs) * Math.sin(a), x2: c0 + (rOut - fs) * Math.cos(a), y2: c0 + (rOut - fs) * Math.sin(a), stroke: "var(--fwd)", "stroke-width": 1.5, opacity: 0.7 }, svg);
    s("circle", { cx: c0 + rIn * Math.cos(a), cy: c0 + rIn * Math.sin(a), r: fs * 0.85, fill: "var(--card)", stroke: "var(--c1)" }, svg);
    s("text", { x: c0 + rIn * Math.cos(a), y: c0 + rIn * Math.sin(a), "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--mono)", "font-size": fs, fill: "var(--ink)", text: ALPHABET[order[j]] }, svg);
  }
  const outer = Array.from({ length: n }, (_, L) => {
    const g = s("g", {}, svg);
    s("circle", { r: fs * 0.85, fill: "var(--accent-bg)", stroke: "var(--accent)" }, g);
    s("text", { "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--mono)", "font-size": fs, fill: "var(--accent)", text: ALPHABET[L] }, g);
    return g;
  });
  let k = 0;
  const place = (kk) => outer.forEach((g, L) => { const a = ang(L - kk); g.setAttribute("transform", `translate(${c0 + rOut * Math.cos(a)},${c0 + rOut * Math.sin(a)})`); });
  place(0);
  const ctl = h("div", { class: "row ui", style: "justify-content:center" }, box);
  const prev = h("button", { text: "◀", "aria-label": "Twist back" }, ctl);
  const slider = h("input", { type: "range", min: 0, max: n - 1, step: 1, value: 0, style: "width:240px", "aria-label": "Twist" }, ctl);
  const next = h("button", { text: "▶", "aria-label": "Twist forward" }, ctl);
  const kLab = h("span", {}, ctl);
  const wiring = h("div", { class: "wiring" }, box);
  const check = h("p", { class: "ui", style: "text-align:center" }, box);
  const revealRow = h("div", { class: "row", style: "justify-content:center" }, box);
  const revealTxt = h("p", { class: "caption", style: "text-align:center" }, box);
  let anim = Promise.resolve();
  function setK(target) {
    target = mod(target, n);
    anim = anim.then(async () => {
      const from = k; let d = target - k;
      if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      await tween(Math.min(700, 120 * Math.abs(d) + 150), (t) => place(from + d * t));
      k = target; place(k); slider.value = k; kLab.textContent = `twist ${k}`;
      const c = rotorFromKappa(kappa, k);
      wiring.innerHTML = `${rotor} = <code>${ALPHABET.slice(0, n)}</code> &rarr; <code>${toString(c)}</code>`;
      const ok = equal(mul(inv(c), shift(n), c), kappa);
      check.innerHTML = ok ? `<span class="ok">${rotor}<sup>−1</sup>P${rotor} = ${kname} holds</span> at every twist: turning the outer ring is ${rotor} &rarr; P<sup>k</sup>${rotor}, and P<sup>k</sup> commutes with P.` : `<span class="bad">Check failed.</span>`;
      if (onChange) onChange(k, c);
      signal("dial:move", { k });
    });
  }
  slider.addEventListener("input", () => setK(Number(slider.value)));
  prev.addEventListener("click", () => setK(k - 1));
  next.addEventListener("click", () => setK(k + 1));
  if (truth) h("button", { text: "Peek at the real twist", onclick: () => {
    const kt = [...Array(n).keys()].find((kk) => equal(rotorFromKappa(kappa, kk), truth));
    revealTxt.innerHTML = revealText ? revealText(kt) : `The hidden machine uses twist ${kt}.`;
    setK(kt); signal("dial:peek");
  } }, revealRow);
  setK(0);
  return { setK };
}
