// Reuse a chapter's interactive panels inside a lesson card. The chapter is built once (per alphabet size)
// in a detached container; embed() moves the chosen groups into the card's stage, so their state survives
// moving between cards.
import { size } from "./machines.js";
import { groupsOf } from "./groups.js";

const cache = new Map();

export function embed(stage, id, mounts, indices) {
  const key = `${id}-${size.n}`;
  let entry = cache.get(key);
  if (!entry) {
    const container = document.createElement("div");
    const orig = document.addEventListener;
    document.addEventListener = function (t, ...a) { if (t === "sizechange") return; return orig.call(this, t, ...a); };
    try { mounts[id](container); } finally { document.addEventListener = orig; }
    entry = { container, groups: groupsOf(container) };
    entry.groups.forEach((g) => { g.els.forEach(stripProse); g.els = g.els.filter((e) => e.isConnected || e.parentNode); });
    cache.set(key, entry);
  }
  const els = [];
  indices.forEach((i) => entry.groups[i].els.forEach((e) => { stage.appendChild(e); els.push(e); }));
  return els;
}
export const resetEmbeds = () => cache.clear();

// The lesson card already says what this step is about, so drop the panel's own heading and intro text
// (anything before the first widget); keep the widgets, captions that arrive later, and <details> extras.
export function stripProse(el) {
  if (el.tagName === "P" && el.textContent.trim()) { el.remove(); return; }
  if (!el.classList || !el.classList.contains("panel")) return;
  for (const k of [...el.children]) {
    if (k.tagName === "H3") { k.remove(); continue; }
    if ((k.tagName === "P" || k.tagName === "UL" || k.tagName === "OL") && k.textContent.trim()) { k.remove(); continue; }
    if (k.tagName === "BUTTON" && k.textContent.trim() === "more") { k.remove(); continue; }
    break;
  }
}
