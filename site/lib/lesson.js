// A guided lesson: one small idea per screen, something to do on every screen, instant feedback,
// and Continue unlocks when the thing is done. Cards:
//   { title, say, build?(stage, api), gate?, choice?: {q, options:[{t, ok, why}]}, hint? }
// - say: one or two short sentences (HTML).
// - build: draws a figure in the stage; call api.complete() when the goal is met, api.progress(text) to report.
// - gate: text shown while Continue is locked (a build card with a gate must call api.complete()).
// - choice: a multiple-choice question; a wrong answer explains why and lets you retry.
import { h, clear } from "./svg.js";
import { size } from "./machines.js";
import { bus } from "./bus.js";
import { revealWords } from "./anim.js";

let cleanups = [];
export function lesson(root, { id, cards, onFinish, playful = false }) {
  const key = `lesson-${id}`;
  // Progress is per visit: later cards depend on what the earlier ones built, so a journey always starts at card 1.
  let i = 0;
  const done = new Set();
  const save = () => {};

  function render(animate = true) {
    cleanups.forEach((f) => f()); cleanups = [];
    clear(root);
    const c = cards[i];
    const wrap = h("div", { class: "lesson" }, root);
    const prog = h("div", { class: "lprog" }, wrap);
    cards.forEach((_, j) => h("button", { class: "seg" + (j === i ? " on" : done.has(j) ? " done" : ""), title: `Card ${j + 1}`, "aria-label": `Card ${j + 1}`, onclick: () => { if (j <= Math.max(i, ...done, -1) + 1 && (j <= i || done.has(j - 1))) { i = j; save(); render(); } } }, prog));
    const body = h("div", { class: "lbody" + (animate ? " lin" : "") }, wrap);
    const left = h("div", { class: "lcol" }, body);
    const stage = h("div", { class: "lstage" }, body);
    h("div", { class: "lkick", text: c.kicker || `Card ${i + 1} of ${cards.length}` }, left);
    if (c.title) h("h3", { class: "ltitle", text: c.title }, left);
    const say = c.say ? h("p", { class: "lsay", html: c.say }, left) : null;
    if (say && playful && animate) revealWords(say);
    // On a question card the example waits until the answer is found, so it never gives the answer away.
    const leg = c.eg ? h("div", { class: "leg", html: `<b>Example</b><span>${c.eg}</span>` }, left) : null;
    if (leg && c.choice && !done.has(i)) leg.hidden = true;
    const fb = h("div", { class: "lfb", "aria-live": "polite" }, left);
    const hintBox = h("div", { class: "lhint" }, left);
    const bar = h("div", { class: "lbar" }, wrap);
    const back = h("button", { text: "← Back", disabled: i === 0, onclick: () => { i--; save(); render(); } }, bar);
    const hintBtn = c.hint ? h("button", { text: "Hint", onclick: () => { hintBox.innerHTML = c.hint; hintBtn.disabled = true; } }, bar) : null;
    const status = h("span", { class: "lstat ui" }, bar);
    const next = h("button", { class: "primary", text: i === cards.length - 1 ? "Finish" : "Continue →", disabled: true, onclick: () => {
      if (i === cards.length - 1) { localStorage.setItem(key + "-finished", "1"); document.dispatchEvent(new CustomEvent("lesson:finished", { detail: { id } })); onFinish && onFinish(); return; }
      i++; save(); render(); window.scrollTo({ top: root.getBoundingClientRect().top + scrollY - 70, behavior: "smooth" });
    } }, bar);

    const complete = (msg) => {
      done.add(i); save();
      next.disabled = false; status.textContent = ""; status.classList.remove("lock");
      next.classList.add("pulse");
      if (msg) fb.innerHTML = msg;
    };
    const on = (name, fn) => { const f = (e) => fn(e.detail); bus.addEventListener(name, f); cleanups.push(() => bus.removeEventListener(name, f)); };
    const api = { n: size.n, on, complete, progress: (t) => { if (!done.has(i)) status.textContent = t; }, stage };

    if (c.choice) {
      h("p", { class: "lq", html: c.choice.q }, left);
      const opts = h("div", { class: "lopts" }, left);
      c.choice.options.forEach((o) => {
        const b = h("button", { class: "lopt", html: o.t }, opts);
        b.addEventListener("click", () => {
          if (o.ok) {
            b.classList.add("good");
            [...opts.children].forEach((x) => { x.disabled = true; });
            fb.innerHTML = `<span class="ok">Yes.</span> ${o.why}`;
            if (leg) leg.hidden = false;
            if (c.reveal) c.reveal(stage, api);
            complete();
          } else {
            b.classList.add("bad"); b.disabled = true;
            fb.innerHTML = `<span class="bad">Not quite.</span> ${o.why}`;
          }
        });
      });
    }
    left.append(fb, hintBox);   // feedback and hint go below the question
    if (c.build) c.build(stage, api);
    if (!c.choice && !c.gate) complete();
    else if (done.has(i)) complete();
    else if (c.gate) { status.textContent = c.gate; status.classList.add("lock"); }
    if (done.has(i) && c.choice) fb.innerHTML = `<span class="ok">Done.</span> ${c.choice.options.find((o) => o.ok).why}`;
  }
  render(playful);
  return { rerender: () => render(false) };
}
