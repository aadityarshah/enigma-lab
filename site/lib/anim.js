// Small playful animations for the story. All of them are skipped when the reader prefers reduced motion,
// and any click on the text finishes the reveal at once.
import { reducedMotion } from "./svg.js";

// Wrap every word of `el` in a span that rises and fades in, one after another. Inline tags are kept.
export function revealWords(el, { total = 1500, max = 40, start = 120 } = {}) {
  if (reducedMotion()) return;
  const spans = [];
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement("span"); w.className = "w"; w.textContent = part; spans.push(w); frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(el);
  const step = Math.min(max, total / Math.max(1, spans.length));
  spans.forEach((w, i) => { w.style.animationDelay = `${start + i * step}ms`; });
  el.classList.add("revealing");
  const finish = () => { el.classList.remove("revealing"); el.classList.add("revealed"); };
  el.addEventListener("click", finish, { once: true });
  setTimeout(finish, start + spans.length * step + 600);
}

// Letters of `el` spin through random letters, then land on the real one, left to right.
export function scrambleIn(el, { each = 55, spin = 420 } = {}) {
  if (reducedMotion()) return;
  const final = el.textContent, A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const t0 = performance.now();
  const tick = (now) => {
    const t = now - t0;
    el.textContent = [...final].map((ch, i) => (ch === " " || t >= i * each + spin ? ch : A[Math.floor(Math.random() * 26)])).join("");
    if (t < final.length * each + spin) setTimeout(() => tick(performance.now()), 40); else el.textContent = final;
  };
  tick(t0);
}
