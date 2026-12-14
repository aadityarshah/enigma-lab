// Guided journeys for every chapter except 2 (see ch2.js). Cards reuse the chapter's interactive panels
// (embedGroups) and unlock on signals the widgets send when the learner does the thing.
import { lesson } from "../lib/lesson.js";
import { embedGroups } from "./registry.js";
import { resetEmbeds } from "../lib/embed.js";
import { bus } from "../lib/bus.js";
import { hiddenDay } from "../lib/machines.js";
import { ALPHABET } from "../../engine/index.js";

const sub = (i) => `<sub>${i}</sub>`;
const E = (id, ...idx) => (stage) => embedGroups(stage, id, idx);       // build: show these panels
const R = (id, ...idx) => (stage) => embedGroups(stage, id, idx);       // reveal after a right answer
const yes = (t, why) => ({ t, ok: true, why });
const no = (t, why) => ({ t, ok: false, why });
const recap = (items, next, build) => ({ kicker: "Recap", title: "What you now know", build,
  say: `<ul class="sumlist">${items.map((x) => `<li>${x}</li>`).join("")}</ul>${next ? `<p>${next}</p>` : ""}` });
// gate on a signal: pass(detail, state) -> true when the goal is met; text(state) -> progress string
const gate = (name, pass, text, init = () => ({})) => (stage, api, id, idx) => {};

let current = null;   // the journey on screen
function run(root, id, cards, nextHash) {
  const L = current = lesson(root, { id, cards, onFinish: () => { location.hash = nextHash || ""; } });
  document.addEventListener("sizechange", () => L.rerender());
}
// A card that embeds panels and unlocks when `test` returns true for a signal.
// The count lives with the card, not with each drawing of it: the panel keeps its own state when you leave
// and come back, so the counter has to keep its state too.
// Presses also finish a moment after the click (the current is animated), so the card listens for good
// and only draws the result if its own stage is still on screen.
function doCard(meta, id, idx, sig, test, label) {
  const st = { n: 0, seen: new Set(), text: "", ok: false };
  let live = null;   // { stage, api } of the drawing on screen
  bus.addEventListener(sig, (ev) => {
    if (st.ok || !live) return;   // counts only once the card has been shown
    st.n++;
    const r = test(ev.detail, st);
    if (r === true) st.ok = true; else if (typeof r === "string") st.text = r;
    if (live && live.stage.isConnected) { if (st.ok) live.api.complete(); else if (st.text) live.api.progress(st.text); }
  });
  return { ...meta, gate: label, build: (stage, api) => {
    if (meta.hide) stage.classList.add("hide-" + meta.hide);
    embedGroups(stage, id, idx);
    if (meta.restart) api.on(meta.restart + ":restart", () => { st.n = 0; st.seen.clear(); st.text = ""; st.ok = false; resetEmbeds(); current.rerender(); });
    live = { stage, api };
    if (st.ok) api.complete(); else if (st.text) api.progress(st.text);
  } };
}

export const JOURNEYS = {
  // ---------------------------------------------------------------------------------------- 1
  ch1: (root) => run(root, "ch1", [
    { kicker: "Predict", title: "Press the same key twice", eg: `Press A twice. The right rotor turns in between, so the current takes a new path.`,
      say: `An Enigma lights a lamp for each key you press. The current runs through the plugboard, three rotors and a reflector.`,
      choice: { q: "You press A, then A again. What lights up?", options: [
        no("The same lamp both times", "Before each press the right rotor turns, so the wiring has changed."),
        yes("Probably two different lamps", "The rotor turned in between. Try it."),
        no("A lamp is never lit", "It always is: the reflector sends the current back to a lamp."),
      ] }, reveal: R("ch1", 0) },
    doCard({ kicker: "Try it", title: "Type, and follow the current",
      say: `Orange goes in, green comes back. Watch the rotors turn first.` }, "ch1", [0], "ch1:press", (d, st) => { st.seen.add(d.out); return st.n >= 3 ? true : `Press 3 keys (${st.n} of 3)`; }, "Press 3 keys (0 of 3)"),
    { kicker: "Predict", title: "A lamp never lights its own letter",
      say: `Because the reflector sends the current back along a different path.`,
      choice: { q: "A lights B. What would B light?", options: [
        yes("A", "The reflector pairs letters up, so the machine is an involution at each key: if A→B then B→A."),
        no("C", "Each key's permutation swaps letters in pairs."),
        no("B", "Never: a letter can't light itself."),
      ] } },
    doCard({ kicker: "Settings", title: "Ground setting: the window letters", hide: "together",
      say: `The letter in each window is the <b>ground setting</b> (Grundstellung): where you start. Turn one with &#9650;&#9660;.` }, "ch1", [1], "ch1:ground", () => true, "Turn a window letter"),
    doCard({ kicker: "Settings", title: "Ring setting: the band on the core", hide: "together",
      say: `The <b>ring setting</b> r slides the lettered ring over the wired core (small numbers). Same window letter, different wiring behind it.` }, "ch1", [1], "ch1:ring", () => true, "Turn a ring setting"),
    { kicker: "Predict", title: "Turn ring and window together",
      say: `What the wiring feels is x = G &minus; r.`,
      choice: { q: "Raise every ring and every window by 1. Does the encryption change?", options: [
        no("Yes, every letter shifts", "The letters shift, but x = G − r stays the same."),
        yes("No: x is unchanged", "Only the lettering and notches moved. Press the button to watch."),
      ] }, reveal: R("ch1", 1) },
    { kicker: "Predict", title: "When does the middle rotor turn?",
      say: `N turns on every press. The others turn only when a notch lets them.`,
      choice: { q: "When does M turn?", options: [
        no("Every other press", "That is not how the notch works."),
        yes("When N's window shows its notch letter", "The pawl drops into the notch and also pushes M."),
        no("Randomly", "It is completely deterministic."),
      ] }, reveal: R("ch1", 2) },
    doCard({ kicker: "Try it", title: "Make the middle rotor turn", eg: `On the real rotor I the notch letter is Q. With Q in N's window, the next press also turns M.`,
      say: `Put N just before its notch, then press twice: the first press brings N onto its notch, the second turns M.` }, "ch1", [2], "ch1:turnover", () => true, "Make M turn"),
    doCard({ kicker: "Quirk", title: "The double step",
      say: `When M itself sits on its notch, the next press turns M <em>again</em>, and L with it.` }, "ch1", [2], "ch1:turnover", (d) => d.stepping.length === 3, "Set up a double step, then press twice"),
    { kicker: "Formula", title: "One formula for every key",
      say: `Read right to left: plugboard, the three rotors at x, y, z, the reflector, and back.`,
      build: E("ch1", 3),
      choice: { q: "In the formula, what does x mean?", options: [
        no("The letter in N's window", "That is G. The wiring uses the contact at the window."),
        yes("G − r: the window letter minus the ring setting", "Hover the formula to see each part light up in the machine."),
      ] } },
    recap([`Each key press first turns the rotors, then sends the current through S, N, M, L, R and back.`, `The window shows the ground setting G, the ring is r, and the wiring feels x = G − r.`, `N turns every press, a notch lets the next rotor turn, and M can double-step.`], "Next: how a doubled key leaks."),
  ], "formal"),

  // ---------------------------------------------------------------------------------------- 3
  ch3: (root) => run(root, "ch3", [
    { kicker: "Predict", title: "Cycles in a product of two pairings", eg: `If A<sub>4</sub>A<sub>1</sub> = (A B C)(D E F)(G H)(I J), the two 3-cycles are twins, and so are the two 2-cycles.`,
      say: `A${sub(4)}A${sub(1)} is a product of two involutions with no fixed points.`,
      choice: { q: "What do you expect of its cycles?", options: [
        no("All the same length", "Not in general."),
        yes("They come in pairs of equal length", "That is the pairing theorem. Trace the necklace to see why."),
        no("One long cycle", "It breaks into several."),
      ] }, reveal: R("ch3", 0) },
    { kicker: "Predict", title: "From pairs of cycles back to A₁", eg: `Pair (A B C) with (D E F). A<sub>1</sub> swaps each letter of one with a letter of the other, running the opposite way.`,
      say: `Two equal cycles, one running each way. A${sub(1)} swaps letters between them.`,
      choice: { q: "How does A₁ connect a pair of cycles?", options: [
        yes("Like rungs of a ladder (the mirror rule)", "A₁ carries each cycle onto its twin, so it is a set of rungs."),
        no("Within a single cycle", "Then the cycles would not need to pair."),
      ] }, reveal: R("ch3", 1) },
    doCard({ kicker: "Try it", title: "Guess a lazy key", restart: "ch3",
      say: `Some operators typed one letter three times, like <code>GGG</code>. If an intercept came from <code>XXX</code>, its first three letters are A<sub>1</sub>(X), A<sub>2</sub>(X), A<sub>3</sub>(X). That pins down one pair of cycles.<br><br><b>Click an intercept, then a key.</b>` },
      "ch3", [2], "ch3:locked", () => true, "Click an intercept, then a key such as GGG"),
    { kicker: "Try it", title: "Fix every pair of cycles", gate: "Fix all the rings, then read the keys",
      say: `Keep going until every ring is fixed. Right guesses show the lazy keys as <b style="color:var(--good)">green</b> triples. If it looks wrong, press <i>Start over</i>.`,
      build: (stage, api) => {
        embedGroups(stage, "ch3", [2]);
        api.on("ch3:restart", () => { resetEmbeds(); current.rerender(); });   // the chapter rebuilt itself: embed the fresh copy
        // Everything may already have been solved on the previous card.
        if (stage.querySelector(".keys-out") && stage.querySelector(".fade-in .ok")) api.complete();
        let wrong = 0;
        const { keys, inds } = hiddenDay();
        api.on("ch3:decoded", (d) => {
          if (d.right) { api.complete(); return; }
          wrong++;
          const j = keys.findIndex((k) => k[0] === k[1] && k[1] === k[2]);
          const word = inds[j].map((v) => ALPHABET[v]);
          const x = ALPHABET[keys[j][0]];
          api.progress(wrong < 2 ? "Not the right machine. Press Start over and try other guesses."
            : `Hint: intercept ${word.slice(0, 3).join("")} ${word.slice(3).join("")} came from key ${x}${x}${x}.`);
        });
      } },
    recap([`A product of two pairings has cycles in equal-length pairs.`, `Each pair of cycles is a ladder: its rungs are the involution.`, `Lazy keys fix how the rings line up, which recovers A₁…A₆.`], "Next: use the six involutions to find a rotor."),
  ], "ch4"),

  // ---------------------------------------------------------------------------------------- 4
  ch4: (root) => run(root, "ch4", [
    { kicker: "Predict", title: "What changes between two keys?",
      say: `We have A${sub(1)}, …, A${sub(6)} of one quiet day.`,
      choice: { q: "Between two key presses, which rotor moves?", options: [
        yes("Only the right rotor N, by one place", "The middle and left stay put on a quiet day."),
        no("All three", "Only N turns unless a notch fires."),
        no("The reflector", "It is fixed."),
      ] }, reveal: R("ch4", 0) },
    doCard({ kicker: "Try it", title: "Peel off what we know",
      say: `Strip the plugboard and the known shifts from each A${sub("i")}.` }, "ch4", [1], "ch4:peel", (d) => d.k === 2, "Peel S, then the shifts"),
    { kicker: "Predict", title: "Same shape, renamed letters", eg: `If X<sub>2</sub>X<sub>1</sub> = (A B C) and X<sub>3</sub>X<sub>2</sub> = (D E F), then &kappa; sends A to D, B to E, C to F.`,
      say: `Neighbouring products X${sub(2)}X${sub(1)} and X${sub(3)}X${sub(2)} differ by &kappa;.`,
      choice: { q: "What stays the same under conjugation by κ?", options: [
        yes("The cycle shape", "Conjugating only renames letters."),
        no("The letters in each cycle", "Those are exactly what changes."),
      ] }, reveal: R("ch4", 2) },
    doCard({ kicker: "Hunt", title: "Add a relation",
      say: `Each square is a renaming that fits relation 1. A second relation kills most.` }, "ch4", [3], "hunt:stage", (d) => d.st >= 2, "Add relation 2"),
    doCard({ kicker: "Hunt", title: "One survivor",
      say: `Keep only renamings that are a single cycle, as N<sup>&minus;1</sup>PN must be.` }, "ch4", [3], "hunt:found", () => true, "Keep only single cycles"),
    doCard({ kicker: "Check", title: "Rename by κ",
      say: `Rename X${sub(2)}X${sub(1)} by &kappa; and compare.` }, "ch4", [3], "ch4:renamed", () => true, "Press Rename by κ"),
    doCard({ kicker: "From κ to N", title: "Turn the twist", eg: `N, PN and P<sup>2</sup>N all give the same &kappa;. So &kappa; fixes N only up to a rotation.`,
      say: `&kappa; says how N’s cycle sits on P’s, but not at which rotation. Turn the outer ring.` }, "ch4", [4], "dial:peek", () => true, "Turn the dial, then peek at the real twist"),
    recap([`Only N moves between keys, so neighbouring products differ by κ = N⁻¹PN.`, `Hunt κ among renamings. The single-cycle check leaves one.`, `κ gives N up to a twist r that no message reveals.`], "Next: October gives the left rotor."),
  ], "ch5"),

  // ---------------------------------------------------------------------------------------- 5
  ch5: (root) => run(root, "ch5", [
    { kicker: "Predict", title: "New order, new right-hand rotor",
      say: `In October the order is (N, M, L).`,
      choice: { q: "Which rotor steps on every press now?", options: [
        no("N", "N is on the left in October."),
        yes("L", "So chapter 4's argument now applies to L."),
        no("M", "M is in the middle."),
      ] }, reveal: R("ch5", 0, 1) },
    doCard({ kicker: "Hunt", title: "Same method, now for L",
      say: `Peel, add relations, keep the single cycle. You know the drill: find κ.` }, "ch5", [4], "hunt:found", () => true, "Find the one survivor"),
    recap([`N and L are now known, each up to its own twist.`], "Next: where the middle rotor turns."),
  ], "ch6"),

  // ---------------------------------------------------------------------------------------- 6
  ch6: (root) => run(root, "ch6", [
    { kicker: "Predict", title: "A ✗ in the κ test",
      say: `X${sub("i+1")} = &kappa;X${sub("i")}&kappa;<sup>&minus;1</sup> holds while only N moves.`,
      choice: { q: "The relation fails between two keys. What happened?", options: [
        yes("The middle rotor turned", "That adds a second change, so κ alone no longer explains it."),
        no("The plugboard changed", "The plugboard is fixed for the day."),
        no("Nothing: just noise", "The test is exact: no noise."),
      ] }, reveal: R("ch6", 0) },
    doCard({ kicker: "Try it", title: "Run the test on a day", eg: `Window starts at A. Pattern &check; &check; &cross; &check; &check;: M turned at press 4, when N's window showed D. So N's notch is D.`,
      say: `Pick a day (A, B or C) and run the κ test. The first ✗ marks the turnover.` }, "ch6", [0], "ch6:ran", (d) => d.turned === true, "Run the κ test on a day with a turnover"),
    doCard({ kicker: "Try it", title: "A double step",
      say: `Day D has a double step: two ✗ in a row.` }, "ch6", [0], "ch6:ran", (d) => d.double === true, "Run the test on Day D"),
    doCard({ kicker: "Watch", title: "See what really happened",
      say: `The rotors, turning key by key.` }, "ch6", [0], "ch6:revealed", () => true, "Show what the rotors really did"),
    { kicker: "Result", title: "What the test told us",
      say: `A ✗ at key i means N's window showed its notch just before.`, build: E("ch6", 1),
      choice: { q: "What did the first ✗ reveal?", options: [
        yes("N's notch: the window letter at that press", "n_N = g_N + (index). The double step also gave M's notch."),
        no("N's wiring", "κ already gave that."),
      ] } },
    { kicker: "Think", title: "Could cycle shapes do it?",
      say: `Without κ we only see the cycle shapes C${sub("j")}.`, reveal: R("ch6", 2),
      choice: { q: "Do cycle shapes always find the turnover?", options: [
        no("Yes, always", "Look at Days A and B: the shapes stay equal across a turnover."),
        yes("No: sometimes they miss it or cannot say which key", "That is why we use the κ test."),
      ] } },
    recap([`The κ test breaks exactly where the middle rotor turned.`, `That gives N's notch (and M's notch from a double step).`], "Next: the middle rotor itself."),
  ], "ch7"),

  // ---------------------------------------------------------------------------------------- 7
  ch7: (root) => run(root, "ch7", [
    { kicker: "Predict", title: "When does the middle rotor show itself?",
      say: `On a quiet day M hides inside θ.`,
      choice: { q: "Which event lets us see M?", options: [
        yes("A turnover: M moves exactly one place", "Just like N between keys, so we get M's own κ."),
        no("Any key press", "M does not move on quiet presses."),
      ] }, reveal: R("ch7", 0) },
    { kicker: "Read", title: "Before and after a turnover", eg: `Presses 3 and 4 straddle the turnover. They differ by one extra step of M: that is what &chi; measures.`,
      say: `Peel S, the shifts and N₀ from the keys around the turnover.`, build: E("ch7", 1),
      choice: { q: "What is χ?", options: [
        yes("M*⁻¹PM*: the middle rotor's version of κ", "M* = MP^r is M seen through N's twist."),
        no("N⁻¹PN", "That was κ."),
      ] } },
    doCard({ kicker: "Hunt", title: "Hunt for χ",
      say: `Add the second relation, then keep the single cycle.` }, "ch7", [2], "hunt:found", () => true, "Find χ"),
    recap([`A turnover moves M by one place, giving χ = M*⁻¹PM*.`, `Hunting χ gives M* up to a twist p.`], "Next: fix p with the reflector."),
  ], "ch8"),

  // ---------------------------------------------------------------------------------------- 8
  ch8: (root) => run(root, "ch8", [
    { kicker: "Predict", title: "Peel all three rotors",
      say: `N₀, M*₀, L₀ are known. Peel them and S off a day's first key.`,
      choice: { q: "What is left?", options: [
        yes("The reflector (turned by L's twist)", "Everything else has been peeled."),
        no("The plugboard", "S was peeled first."),
        no("Nothing", "The reflector remains."),
      ] }, reveal: R("ch8", 0) },
    doCard({ kicker: "Try it", title: "Find the twist p", eg: `Wrong p: the two days give different circles. Right p: the same circle, all green.`,
      say: `The reflector is the same every day. Slide p until two days agree.` }, "ch8", [1], "ch8:found", () => true, "Find the p where both circles go green"),
    recap([`Peeling N, M, L and S leaves the reflector, up to L's twist.`, `Only one p makes two days agree: that fixes M up to r.`], "Next: October fixes L's twist."),
  ], "ch9"),

  // ---------------------------------------------------------------------------------------- 9
  ch9: (root) => run(root, "ch9", [
    { kicker: "Predict", title: "Two twists left",
      say: `We know M once p is fixed. N has twist r, L has twist t.`,
      choice: { q: "How many twists are still unknown?", options: [
        yes("Two: r and t", "October will tie t to r."),
        no("None", "Both are still unknown."),
        no("One", "Both r and t are free so far."),
      ] }, reveal: R("ch9", 0) },
    doCard({ kicker: "Try it", title: "Pick r, find t", eg: `r = 0 gives some t<sub>0</sub>, r = 1 gives t<sub>0</sub> + 1, and r = 2 gives t<sub>0</sub> + 2.`,
      say: `For each r, only one t makes two October days agree. Try three values of r.` }, "ch9", [1], "ch9:r", (d) => (d.count >= 3 ? true : `Try 3 values of r (${d.count} of 3)`), "Try 3 values of r (0 of 3)"),
    { kicker: "Pattern", title: "What do you notice?",
      say: `Look back at the t you got for each r.`,
      choice: { q: "What stays fixed?", options: [
        yes("t − r is constant (δ)", "So L's twist moves with N's: one free parameter remains."),
        no("t itself", "t changes with r."),
      ] } },
    { kicker: "Result", title: "The reflector",
      say: `Peel all three rotors for the chosen r: the reflector is what is left.`, build: E("ch9", 2) },
    recap([`October fixes t for each r: t − r = δ.`, `One free parameter r remains.`], "Next: the last ambiguity."),
  ], "ch10"),

  // --------------------------------------------------------------------------------------- 10
  ch10: (root) => run(root, "ch10", [
    { kicker: "Predict", title: "Why not fix r too?",
      say: `Each r gives N, M, L, R.`,
      choice: { q: "Why can't September and October traffic tell the machines apart?", options: [
        yes("Turning N by r is undone by the other parts: a symmetry of the data", "Both months look identical for every r."),
        no("We did not collect enough messages", "More traffic would not help."),
      ] }, reveal: R("ch10", 0) },
    doCard({ kicker: "Check", title: "Do all machines fit?",
      say: `Test each candidate on every day we used.` }, "ch10", [0], "ch10:checked", () => true, "Check every machine against every day"),
    doCard({ kicker: "Break the symmetry", title: "A third rotor order", eg: `The months used (L, M, N) and (N, M, L). The test message uses (M, L, N), which the candidates disagree on.`,
      say: `The manual's test message uses an order the symmetry does not carry over to.` }, "ch10", [1], "ch10:matched", () => true, "Type the test message on every machine"),
    recap([`Both months fit all ${"candidates"} (one per r).`, `A message in a third order picks the true one: rotors and reflector recovered.`], "", E("ch10", 2)),
  ], ""),
};
