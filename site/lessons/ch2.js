// Journey for chapter 2: the doubled key leaks a rule that does not depend on the key.
import { ALPHABET, mul, cycleType } from "../../engine/index.js";
import { h } from "../lib/svg.js";
import { hiddenDay } from "../lib/machines.js";
import { cycleRings } from "../lib/cycles.js";
import { mountCh2 as mountFull } from "../chapters/ch2.js";
import { stripProse } from "../lib/embed.js";
import { lesson } from "../lib/lesson.js";

const sub = (i) => `<sub>${i}</sub>`;
// The card text introduces the figure, so drop the panels' own headings and intros.
const mountCh2 = (stage, opts) => { mountFull(stage, opts); [...stage.children].forEach(stripProse); };

export function mountLesson2(root) {
  const L = lesson(root, {
    id: "ch2",
    onFinish: () => { location.hash = "ch3"; },
    cards: [
      {
        kicker: "The mistake", title: "A key typed twice", eg: "Key ABC is sent as ABCABC. Letters 1 and 4 both come from A.",
        say: `Every message began with a 3-letter key, typed <b>twice</b> to catch garbling. You see six enciphered letters.`,
        choice: { q: "What does the repetition give the eavesdropper?", options: [
          { t: "Nothing. Both copies are scrambled, so they look random.", ok: false, why: "They are scrambled, but by two related settings of the machine, not independent ones." },
          { t: "Letters 1 and 4 come from the same plain letter.", ok: true, why: "That is a relation between cipher letters, whatever the key is. The next cards turn it into a rule." },
          { t: "The key in clear text.", ok: false, why: "The key is enciphered. What leaks is a relation between letters, not the key." },
        ] },
      },
      {
        kicker: "Try it", title: "One key letter, two cipher letters",
        say: `Press 1 uses setting A${sub(1)}. Press 4 uses A${sub(4)}. Pick a key letter and watch what the eavesdropper sees.`,
        gate: "Try 3 different key letters (0 of 3)",
        hint: `Use the dropdown. Notice the top and middle rows: the same k goes through two different settings.`,
        build: (stage, api) => {
          const tried = new Set();
          mountCh2(stage, { parts: ["key"], noResize: true, onKey: (k) => {
            tried.add(k);
            if (tried.size >= 3) api.complete(); else api.progress(`Try 3 different key letters (${tried.size} of 3)`);
          } });
        },
      },
      {
        kicker: "Insight", title: "A rule that ignores the key",
        say: `A${sub(1)} undoes itself, so from c${sub(1)} we can go back to k and forward again: c${sub(4)} = A${sub(4)}A${sub(1)}(c${sub(1)}).`,
        reveal: (stage) => mountCh2(stage, { parts: ["key"], noResize: true }),
        choice: { q: "For two different messages on the same day, is the rule A₄A₁ the same?", options: [
          { t: "Yes: it depends only on the machine and the day.", ok: true, why: "So every message adds another arrow to the same picture, c₁ → c₄. We never need the key." },
          { t: "No: each key letter has its own rule.", ok: false, why: "A₄ and A₁ are the day's settings. The key letter only feeds in." },
        ] },
      },
      {
        kicker: "Collect", title: "Let the traffic draw the picture",
        say: `Each intercepted message gives arrows c${sub(1)} &rarr; c${sub(4)}, c${sub(2)} &rarr; c${sub(5)}, c${sub(3)} &rarr; c${sub(6)}: one in each of three products. Keep intercepting until all three are complete.`,
        gate: "Intercept until all three products are complete",
        hint: `"Intercept the rest" does it in one go. Click a message to see which arrows it gave.`,
        build: (stage, api) => {
          mountCh2(stage, { parts: ["intercepts", "wheels"], noResize: true, onProgress: (p) => {
            if (p.complete) api.complete(); else api.progress(`${p.shown} of ${p.total} messages intercepted`);
          } });
        },
      },
      {
        kicker: "Look closely", title: "Do you see a pattern?",
        say: `Here are the three finished products as cycles, with the length of each cycle listed.`,
        build: (stage) => {
          const { n, As } = hiddenDay();
          const panel = h("div", { class: "panel" }, stage);
          [0, 1, 2].forEach((w) => {
            const Y = mul(As[w + 3], As[w]);
            h("div", { class: "ui", html: `A${sub(w + 4)}A${sub(w + 1)} &nbsp; <span class="chip">cycle lengths (${cycleType(Y).join(", ")})</span>` }, panel);
            panel.appendChild(cycleRings(Y, { width: 680, letterSize: n === 10 ? 14 : 11 }).svg);
          });
        },
        choice: { q: "What do the lengths have in common?", options: [
          { t: "Every length shows up an even number of times, in pairs.", ok: true, why: "This is the pairing theorem, and it is the key to the next chapter: each cycle has a twin." },
          { t: "All cycles have the same length.", ok: false, why: "Compare the lists: lengths differ between cycles." },
          { t: "There is one big cycle.", ok: false, why: "Each product breaks into several cycles." },
        ] },
      },
      {
        kicker: "Recap", title: "What you now know",
        say: `<ul class="sumlist"><li>The doubled key makes c${sub(1)} and c${sub(4)} come from one letter.</li><li>That gives the key-free rule A${sub(4)}A${sub(1)}, one arrow per message.</li><li>One day's arrows give three products whose cycles come in equal pairs.</li></ul>Next: take a product apart into its two involutions.`,
      },
    ],
  });
  document.addEventListener("sizechange", () => L.rerender());
}
