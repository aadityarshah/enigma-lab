// A 3D picture of the three rotors as drums, seen from the front like the operator would.
// Two layers per drum: the CORE (small numbers: contacts of the wiring, A = 0) turns with the rotor,
// and the RING (letters, with the notch) sits on it, turned by the ring setting r.
// The tile in the lit window frame is the ground setting G; the core number beside it is x = G - r.
import { ALPHABET } from "../../engine/index.js";
import { h } from "./svg.js";

export function drumStack(box, { n, notches }) {
  const tileH = n === 10 ? 46 : 27;
  const R = Math.round(tileH / (2 * Math.tan(Math.PI / n)));
  const step = 360 / n;
  const names = ["L", "M", "N"];
  const W = 112, gap = 40, total = 3 * W + 2 * gap;
  const stage = h("div", { class: "stage", style: `height:${2 * R + 56}px` }, box);
  const scene = h("div", { class: "scene3d", style: `width:${total}px;height:${2 * R + 56}px` }, stage);
  const drums = names.map((r, i) => {
    const wrap = h("div", { class: "drumwrap", style: `left:${i * (W + gap)}px;top:${R + 28}px;width:${W}px` }, scene);
    const drum = h("div", { class: "drum" }, wrap);
    const nums = [];
    for (let c = 0; c < n; c++) {
      const t = h("div", { class: "cnum", text: String(c), style: `top:${-tileH / 2}px;height:${tileH - 1}px;line-height:${tileH - 1}px;transform:rotateX(${c * step}deg) translateZ(${R + 1}px)` }, drum);
      nums.push(t);
    }
    const ringLayer = h("div", { class: "ringlayer" }, drum);
    const tiles = [];
    for (let l = 0; l < n; l++) {
      const t = h("div", { class: "tile" + (i > 0 && l === notches[r] ? " hasnotch" : ""), style: `top:${-tileH / 2}px;height:${tileH - 1}px;line-height:${tileH - 1}px;transform:rotateX(${l * step}deg) translateZ(${R}px)` }, ringLayer);
      h("b", { text: ALPHABET[l] }, t);
      h("i", { class: "notch" }, t);
      tiles.push(t);
    }
    h("div", { class: "frame", style: `top:${-tileH / 2 - 2}px;height:${tileH + 3}px;transform:translateZ(${R + 3}px)` }, wrap);
    h("div", { class: "dname", text: { L: "left L", M: "middle M", N: "right N" }[r], style: `top:${-R - 30}px` }, wrap);
    return { drum, ringLayer, tiles, nums };
  });
  const fade = (a) => { a = ((a % n) + n) % n; if (a > n / 2) a -= n; return Math.max(0.12, Math.cos((a * 2 * Math.PI) / n)).toFixed(2); };
  // x: absolute core positions, ring: ring settings. Both may be fractional while animating.
  function set({ x, ring }) {
    drums.forEach((d, i) => {
      d.drum.style.transform = `rotateX(${-x[i] * step}deg)`;
      d.ringLayer.style.transform = `rotateX(${-ring[i] * step}deg)`;
      d.nums.forEach((t, c) => { t.style.opacity = fade(c - x[i]); });
      d.tiles.forEach((t, l) => { t.style.opacity = fade(l - x[i] - ring[i]); });
    });
  }
  return { set };
}
