// Draws a permutation as rings, one ring per cycle, so cycle structure can be seen at a glance.
// Returns { svg, labels }, where labels[i] is the <text> showing letter i (for relabelling animations).
import { s } from "./svg.js";
import { cycles, ALPHABET } from "../../engine/index.js";

const HUES = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)", "var(--c6)"];

export function cycleRings(perm, { width = 680, pairColours = true, letterSize = 13 } = {}) {
  const cs = cycles(perm).sort((a, b) => b.length - a.length || a[0] - b[0]);
  const n = perm.length;
  const step = n <= 10 ? 46 : 24;
  const radius = (len) => (len === 1 ? 0 : Math.max(20, (len * step) / (2 * Math.PI)));
  // Equal-length cycles share a colour (products of two involutions come in equal pairs).
  const colourOf = new Map();
  let hue = 0;
  for (const c of cs) if (!colourOf.has(c.length)) colourOf.set(c.length, HUES[hue++ % HUES.length]);

  // Flow layout.
  const items = cs.map((c) => ({ c, r: radius(c.length) }));
  let x = 12, y = 0, rowH = 0;
  const rows = [];
  let row = [];
  for (const it of items) {
    const w = 2 * it.r + 34;
    if (x + w > width && row.length) { rows.push({ row, h: rowH }); row = []; x = 12; rowH = 0; }
    it.cx = x + it.r + 17; x += w; rowH = Math.max(rowH, 2 * it.r + 34); row.push(it);
  }
  rows.push({ row, h: rowH });
  const svg = s("svg", { class: "rings", role: "img" });
  const labels = [];
  for (const { row: r, h } of rows) {
    for (const it of r) {
      const cy = y + h / 2;
      const col = pairColours ? colourOf.get(it.c.length) : "var(--muted)";
      const g = s("g", {}, svg);
      if (it.c.length === 1) {
        s("circle", { cx: it.cx, cy, r: 13, fill: "none", stroke: col, "stroke-dasharray": "2 3" }, g);
      } else {
        s("circle", { cx: it.cx, cy, r: it.r, fill: "none", stroke: col, "stroke-width": 1.5, opacity: 0.55 }, g);
        // Direction marks: small arrowheads midway between consecutive letters.
        it.c.forEach((_, j) => {
          const a = ((j + 0.5) / it.c.length) * 2 * Math.PI - Math.PI / 2;
          const px = it.cx + it.r * Math.cos(a), py = cy + it.r * Math.sin(a);
          const deg = (a * 180) / Math.PI + 90;
          s("path", { d: "M-3.5,-3 L2.5,0 L-3.5,3", fill: "none", stroke: col, "stroke-width": 1.5,
            transform: `translate(${px},${py}) rotate(${deg})` }, g);
        });
      }
      it.c.forEach((letter, j) => {
        const a = (j / it.c.length) * 2 * Math.PI - Math.PI / 2;
        const px = it.cx + it.r * Math.cos(a), py = cy + it.r * Math.sin(a);
        s("circle", { cx: px, cy: py, r: letterSize * 0.85, fill: "var(--paper)", stroke: col }, g);
        labels[letter] = s("text", { x: px, y: py, class: "ring-letter", "font-size": letterSize,
          "text-anchor": "middle", "dominant-baseline": "central", text: ALPHABET[letter] }, g);
      });
    }
    y += h;
  }
  svg.setAttribute("viewBox", `0 0 ${width} ${y}`);
  svg.setAttribute("width", "100%");
  return { svg, labels };
}
