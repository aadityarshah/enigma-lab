// A permutation drawn on a circle: chords for swapped pairs, arrows otherwise.
// With `compare`, each chord is green where the two permutations agree and red where they differ.
import { ALPHABET } from "../../engine/index.js";
import { s } from "./svg.js";

export function chordCircle(perm, { compare = null, size = 300, title = "" } = {}) {
  const n = perm.length, c = size / 2, R = size / 2 - (n === 10 ? 28 : 22), fs = n === 10 ? 15 : 11;
  const svg = s("svg", { viewBox: `0 0 ${size} ${size + (title ? 22 : 0)}`, role: "img", "aria-label": title || "permutation", class: "chords" });
  const g = s("g", { transform: `translate(0,${title ? 22 : 0})` }, svg);
  if (title) s("text", { x: c, y: 14, "text-anchor": "middle", "font-family": "var(--sans)", "font-size": 13, fill: "var(--ink)", text: title }, svg);
  const pt = (i, r = R) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
  s("circle", { cx: c, cy: c, r: R, fill: "none", stroke: "var(--line)" }, g);
  for (let i = 0; i < n; i++) {
    const j = perm[i];
    const pair = perm[j] === i;
    if (pair && j < i) continue;
    const col = !compare ? "var(--accent)" : compare[i] === j && compare[j] === perm[j] ? "var(--good)" : "var(--bad)";
    const [x1, y1] = pt(i, R - 4), [x2, y2] = pt(j, R - 4);
    const k = 0.25, mx = c + k * ((x1 + x2) / 2 - c), my = c + k * ((y1 + y2) / 2 - c);
    s("path", { d: `M${x1},${y1} Q${mx},${my} ${x2},${y2}`, fill: "none", stroke: col, "stroke-width": 1.6, opacity: pair ? 0.9 : 0.5, "stroke-dasharray": pair ? "" : "3 3" }, g);
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = pt(i, R + fs * 0.95);
    s("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--mono)", "font-size": fs, fill: "var(--ink)", text: ALPHABET[i] }, g);
  }
  return svg;
}

// Bars: one per value, height proportional to value / max; highlight index hi.
export function bars(box, values, max, { hi = -1, label = (i) => String(i) } = {}) {
  box.innerHTML = "";
  box.classList.add("bars");
  values.forEach((v, i) => {
    const col = document.createElement("div");
    col.className = "bar" + (v === max ? " full" : "") + (i === hi ? " hi" : "");
    col.innerHTML = `<i style="height:${Math.round((v / max) * 100)}%"></i><span>${label(i)}</span>`;
    box.appendChild(col);
  });
}
