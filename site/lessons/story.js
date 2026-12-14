// The front of the path: the problem as a story (Act I), the permutation mathematics it needs (Act II), and the
// machine written as permutations, so the problem can be stated exactly (Act III, second half).
// The solution (Act IV) is the existing chapters.
import { lesson } from "../lib/lesson.js";
import { scrambleIn } from "../lib/anim.js";
import { h, clear } from "../lib/svg.js";
import { size, hiddenDay } from "../lib/machines.js";
import { chordCircle } from "../lib/chords.js";
import { cycleRings } from "../lib/cycles.js";
import { rng, randPerm, randInvolution, permTable } from "../lib/permtools.js";
import { ALPHABET, mul, inv, conj, cycles, cycleType, equal } from "../../engine/index.js";

const yes = (t, why) => ({ t, ok: true, why });
const no = (t, why) => ({ t, ok: false, why });
const sub = (i) => `<sub>${i}</sub>`;
const recap = (items, next) => ({ kicker: "Recap", title: "What you now have",
  say: `<ul class="sumlist">${items.map((x) => `<li>${x}</li>`).join("")}</ul>${next ? `<p>${next}</p>` : ""}` });
const line = (stage, text = "") => h("p", { class: "pline", html: text }, stage);
const fact = (n) => { let f = 1n; for (let i = 2n; i <= BigInt(n); i++) f *= i; return f; };
const sci = (b) => { const s = b.toString(); return `${s[0]}.${s.slice(1, 3)} &times; 10<sup>${s.length - 1}</sup>`; };

function run(root, id, cards, next) {
  const L = lesson(root, { id, cards, playful: id === "story", onFinish: () => { location.hash = next; } });
  document.addEventListener("sizechange", () => L.rerender());
}

// ------------------------------------------------------------------------------------------ Act I
export const story = (root) => run(root, "story", [
  { kicker: "The situation", title: "A stream of letters",
    say: `A radio channel sends groups of letters that mean nothing to you. They are messages, enciphered by Enigma machines.`,
    build: (stage) => {
      const tape = h("div", { class: "tape" }, stage);
      ["QMJIDO", "ZYAPBX", "HLRMSE", "GWFNKC", "TXVUQD", "BEOLJA"].forEach((g, i) => { const s = h("span", { text: g, class: i === 1 ? "k" : "" }, tape); setTimeout(() => scrambleIn(s), 300 + i * 260); });
      line(stage, "Each message starts with six letters, a secret three-letter key typed twice and enciphered.");
    },
    choice: { q: "What would you need in order to read these messages?", options: [
      yes("The machine's wiring, and the day's settings", "The settings change every day, but the wiring of the rotors is the part that stays the same for years."),
      no("Only a very fast computer", "Without the wiring, no amount of speed tells you what the machine does."),
      no("Nothing: the letters can be read directly", "They are scrambled: the same plain letter gives different cipher letters every time."),
    ] } },
  { kicker: "What you have", title: "The day keys, and a day of traffic",
    say: `Suppose the <b>day keys</b> reach you, as they reached the Polish cryptanalysts: plugboard, ring settings and starting positions. You also have the day's intercepts.`,
    build: (stage) => {
      const d = h("dl", { class: "given" }, stage);
      [["Plugboard S", "five letter pairs, known"], ["Ring settings", "three numbers, known"], ["Ground settings", "three letters, known"], ["Intercepts", "many messages with doubled keys"]].forEach(([a, b]) => { h("dt", { text: a }, d); h("dd", { text: b }, d); });
    },
    choice: { q: "With the day keys in hand, what is still hidden?", options: [
      no("The plaintext, nothing else", "The plaintext is hidden, but only because something else is: the machine itself."),
      yes("What is wired inside each rotor and the reflector", "Exactly. Each is a fixed scrambling of the alphabet, a permutation, and nobody has told you which."),
      no("Which day it is", "That is known: it is on the message."),
    ] } },
  { kicker: "What you want", title: "Four permutations", eg: "Rotor I is the list A&rarr;E, B&rarr;K, C&rarr;M, &hellip; : one letter in, one letter out.",
    say: `A rotor is a fixed scrambling of the alphabet: a <b>permutation</b>. The machine hides three rotors and a reflector: <b>L, M, N and R</b>.`,
    build: (stage) => {
      const n = size.n, r = rng(5), box = h("div", { class: "figrow" }, stage);
      ["L", "M", "N"].forEach((name) => { const w = h("div", {}, box); w.appendChild(chordCircle(randPerm(r, n), { size: 200, title: name + " (an example)" })); });
      line(stage, "Pictures like these are all you will ever need: a letter, an arrow, another letter.");
    },
    gate: false },
  { kicker: "Predict", title: "Why not just try them all?",
    say: `A rotor can be any arrangement of the 26 letters. How many arrangements is that?`,
    build: (stage) => {
      const f = fact(size.n);
      h("div", { class: "bigfig", html: `${size.n}! = ${size.n <= 10 ? f.toString() : sci(f)}` }, stage);
      line(stage, size.n === 10 ? "On the 10-letter machine used here this is small. For the real alphabet it is not." : "Per rotor. Three rotors and a reflector multiply this further.");
    },
    choice: { q: "At a billion tries a second, how long would 26! tries take for one rotor?", options: [
      no("About a day", "A day is under 10<sup>14</sup> tries at that speed."),
      no("About a century", "A century is still only about 3 &times; 10<sup>18</sup> tries."),
      yes("Far longer than the age of the universe", "26! &asymp; 4 &times; 10<sup>26</sup> tries is about 10<sup>10</sup> years at a billion a second: guessing is out. The structure of the machine has to give the wiring away."),
    ] } },
  { kicker: "The way in", title: "A mistake that leaks structure", eg: "Say the key was ABC and the message starts QMJIDO (made-up letters). Q and I both stand for A.",
    say: `The key was typed <b>twice</b>. So letters 1 and 4 of every message come from the same plain letter, enciphered under two settings. That relation ignores the key.`,
    build: (stage) => {
      const t = h("div", { class: "tape" }, stage);
      h("span", { html: `c${sub(1)} c${sub(2)} c${sub(3)} <span class="k">c${sub(4)} c${sub(5)} c${sub(6)}</span>` }, t);
      line(stage, `c${sub(1)} and c${sub(4)} are two enciphered copies of the same letter.`);
    },
    choice: { q: "What makes this useful to an eavesdropper?", options: [
      yes("The relation holds for every message of the day, so it can be learned from many messages", "Many messages give many pairs (c" + sub(1) + ", c" + sub(4) + "). Together they pin down a permutation, without knowing any key."),
      no("It reveals the key directly", "It does not: it reveals a relation, and the key stays secret."),
      no("It lets you skip the day keys", "No: the day keys are still needed later."),
    ] } },
  { kicker: "The plan", title: "How the story continues",
    say: `To use that relation you first need the language it is written in: <b>permutations</b>. So the path is:<ol class="sumlist"><li><b>Mathematics.</b> Permutations, composition, cycles, conjugation, involutions.</li><li><b>The machine</b> and its formal statement, as permutations.</li><li><b>The solution</b>, one proposition of the paper at a time.</li></ol>` },
], "perm");

// ----------------------------------------------------------------------------------------- Act II
export const perm = (root) => run(root, "perm", [
  { kicker: "Permutations", title: "A permutation is a rearrangement",
    say: `Each letter goes to exactly one letter, and every letter is hit once. Top row: the letter. Bottom row: its image. <b>Click a letter.</b>`,
    gate: "Follow 3 letters (0 of 3)",
    build: (stage, api) => {
      const n = api.n, p = randPerm(rng(11), n), seen = new Set(), out = line(stage);
      permTable(stage, p, { name: "a", onPick: (x, y) => { seen.add(x); out.innerHTML = `a sends <b>${ALPHABET[x]}</b> to <b>${ALPHABET[y]}</b>`; seen.size >= 3 ? api.complete() : api.progress(`Follow 3 letters (${seen.size} of 3)`); } });
    } },
  { kicker: "Composition", title: "Do one, then the other", eg: "If b sends A to C and a sends C to F, then ab sends A to F.",
    say: `<b>ab</b> means: apply <b>b</b> first, then <b>a</b>. So ab(x) = a(b(x)). Pick a letter.`,
    build: (stage, api) => {
      const n = api.n, r = rng(21), a = randPerm(r, n), b = randPerm(r, n), ab = mul(a, b), ba = mul(b, a), out = line(stage);
      permTable(stage, a, { name: "a" }); permTable(stage, b, { name: "b" });
      const both = permTable(stage, ab, { name: "ab", onPick: (x) => { out.innerHTML = `<b>${ALPHABET[x]}</b> &rarr;(b) <b>${ALPHABET[b[x]]}</b> &rarr;(a) <b>${ALPHABET[a[b[x]]]}</b> = ab(${ALPHABET[x]})`; } });
      void both;
      stage.dataset.diff = ab.filter((v, i) => v !== ba[i]).length;
    },
    choice: { q: "Is ab always equal to ba?", options: [
      no("Yes: order never matters", "Try it: b-then-a is a different rearrangement."),
      yes("No: order matters", "Composition is not commutative. For the permutations above, ba sends a different letter to a different place for most letters."),
    ], },
    reveal: (stage, api) => { const r = rng(21), a = randPerm(r, api.n), b = randPerm(r, api.n); line(stage, `Here ab and ba differ on <b>${mul(a, b).filter((v, i) => v !== mul(b, a)[i]).length}</b> of ${api.n} letters.`); permTable(stage, mul(b, a), { name: "ba" }); } },
  { kicker: "Cycles", title: "Follow a letter until it returns", eg: "A &rarr; C &rarr; F &rarr; A is a cycle of length 3.",
    say: `Apply a permutation again and again: a letter walks a closed path, a <b>cycle</b>. The cycle lengths are the <b>cycle type</b>. <b>Click a letter</b> to trace its cycle.`,
    gate: "Trace 2 letters (0 of 2)",
    build: (stage, api) => {
      const n = api.n, p = randPerm(rng(33), n), seen = new Set(), out = line(stage);
      const fig = h("div", {}, stage); fig.appendChild(cycleRings(p, { width: 520, letterSize: n === 10 ? 14 : 11 }).svg);
      permTable(stage, p, { name: "a", onPick: (x) => {
        const c = cycles(p).find((c) => c.includes(x)); seen.add(c.join());
        out.innerHTML = `Cycle of <b>${ALPHABET[x]}</b>: ${c.map((i) => ALPHABET[i]).join(" &rarr; ")} &rarr; ${ALPHABET[c[0]]}. Length <b>${c.length}</b>.`;
        seen.size >= 2 ? api.complete() : api.progress(`Trace 2 different cycles (${seen.size} of 2)`);
      } });
      line(stage, `Cycle type of a: <b>${cycleType(p).join(" + ")}</b> (the lengths add up to ${n}).`);
    } },
  { kicker: "Involutions", title: "A permutation that is its own undo", eg: "Swap A with B and C with D. Do it twice: every letter is back.",
    say: `Some permutations are their own undo: letters are swapped in pairs. That is an <b>involution</b>. Enigma at one key press is one, and no letter stays put.`,
    build: (stage, api) => { const n = api.n, a = randInvolution(rng(41), n); stage.appendChild(chordCircle(a, { size: 280, title: "an involution" })); permTable(stage, a, { name: "a" }); },
    choice: { q: "a is an involution with no fixed letter. What is its cycle type, for an alphabet of 10 letters?", options: [
      no("One cycle of length 10", "A cycle of length 10 is not undone by doing it twice."),
      yes("Five cycles of length 2", "Every letter is swapped with a partner. For 26 letters it is thirteen 2-cycles."),
      no("Ten cycles of length 1", "That is the identity: every letter fixed."),
    ] } },
  { kicker: "Conjugation", title: "Rename the letters", eg: "a = (A B C) and c sends A, B, C to D, E, F. Then cac<sup>&minus;1</sup> = (D E F).",
    say: `Rename the letters with <b>c</b>. Then <b>cac<sup>&minus;1</sup></b> does what a does, with new names. The cycle <i>shape</i> stays. Only the letters change.`,
    build: (stage, api) => {
      const n = api.n, r = rng(53), a = randPerm(r, n), cs = [randPerm(r, n), randPerm(r, n), randPerm(r, n)];
      const fig = h("div", {}, stage), out = line(stage, "Pick a relabelling c.");
      fig.appendChild(cycleRings(a, { width: 520, letterSize: n === 10 ? 13 : 10 }).svg);
      const row = h("div", { class: "krow2" }, stage);
      const shown = h("div", {}, stage);
      cs.forEach((c, i) => h("button", { text: `relabel c${i + 1}`, onclick: () => {
        clear(shown); const ca = conj(c, a);
        shown.appendChild(cycleRings(ca, { width: 520, letterSize: n === 10 ? 13 : 10 }).svg);
        out.innerHTML = `Cycle type of a: <b>${cycleType(a).join("+")}</b> &nbsp; of c${i + 1}ac${i + 1}<sup>&minus;1</sup>: <b>${cycleType(ca).join("+")}</b>`;
        api.complete();
      } }, row));
      api.progress("Try one relabelling");
    }, gate: "Try one relabelling" },
  { kicker: "The pairing fact", title: "A product of two involutions comes in pairs", eg: "(A B C)(D E F)(G H)(I J): two 3-cycles and two 2-cycles, each length twice.",
    say: `Multiply two such involutions: <b>y = ab</b>. Its cycles always come in <b>equal-length pairs</b>, and the pairs let you rebuild a and b. This drives the whole solution. Equal lengths share a colour.`,
    build: (stage, api) => {
      const n = api.n, r = rng(61), a = randInvolution(r, n), b = randInvolution(r, n), y = mul(a, b);
      stage.appendChild(cycleRings(y, { width: 520, letterSize: n === 10 ? 14 : 11 }).svg);
      line(stage, `Cycle type of ab: <b>${cycleType(y).join(" + ")}</b>`);
      stage.dataset.type = cycleType(y).join();
    },
    choice: { q: "A product of two proper involutions has a cycle of length 5. What must also be true?", options: [
      yes("Another cycle of length 5", "Cycles come in equal-length pairs, so a length can never occur an odd number of times."),
      no("A fixed letter", "Nothing forces that."),
      no("Nothing", "The pairing is forced: it is a theorem about products of two proper involutions."),
    ] } },
  recap([
    `A <b>permutation</b> rearranges letters. <b>ab</b> means b first, then a, and order matters.`,
    `Every permutation splits into <b>cycles</b>. Their lengths are its cycle type.`,
    `An <b>involution</b> swaps letters in pairs. Enigma at one key press is one.`,
    `<b>Conjugation</b> cac<sup>&minus;1</sup> renames letters and keeps the cycle type.`,
    `A product of two involutions has its cycles in <b>equal pairs</b>.`,
  ], "Next: the machine itself, and how each key press is exactly such a permutation."),
], "ch1");

// ---------------------------------------------------------------------------------------- Act III
export const formal = (root) => run(root, "formal", [
  { kicker: "From machine to symbols", title: "One key press is one permutation",
    say: `Pressing a key sends the current through the plugboard <b>S</b>, the three rotors, the reflector <b>R</b>, and back. For one setting of the rotors the whole trip is a single permutation of the alphabet, which the paper writes as <b>&pi;</b>. Rotors that have turned are the same wirings, shifted by the shift permutation <b>P</b>.`,
    build: (stage) => {
      h("div", { class: "bigfig", html: `&pi; = S<sup>&minus;1</sup> &middot; (rotors, shifted) &middot; R &middot; (rotors, shifted)<sup>&minus;1</sup> &middot; S` }, stage);
      line(stage, "The letters on the lamps are the image of the pressed letter under &pi;.");
    },
    choice: { q: "Which of these parts of &pi; is unknown to the cryptanalyst, with the day keys in hand?", options: [
      no("The plugboard S", "It is part of the day key, so it is known."),
      no("The rotor positions", "Ground and ring settings are in the day key, so the positions are known."),
      yes("The wirings of L, M, N and R", "These are the fixed permutations inside the machine. They are the goal."),
    ] } },
  { kicker: "The six key presses", title: "The six permutations of an indicator",
    say: `An indicator uses six presses, so six permutations <b>A${sub(1)}, &hellip;, A${sub(6)}</b>, each an involution with no fixed letter, as in Act II. The doubled key says the same plain letter was typed at presses <i>k</i> and <i>k</i>+3.`,
    build: (stage) => {
      const d = hiddenDay(), box = h("div", { class: "figrow" }, stage);
      [0, 3].forEach((i) => { const w = h("div", {}, box); w.appendChild(chordCircle(d.As[i], { size: 220, title: `A${i + 1} (an example)` })); });
      line(stage, `From the traffic you will see only the products A${sub(4)}A${sub(1)}, A${sub(5)}A${sub(2)}, A${sub(6)}A${sub(3)}.`);
    },
    choice: { q: "What does Act II say about the cycles of A4A1?", options: [
      yes("They come in equal-length pairs", "It is a product of two proper involutions: the pairing fact."),
      no("They are all of length 2", "That would make A4A1 an involution. In general it is not."),
      no("There is only one cycle", "Not in general: the cycle type depends on the key presses."),
    ] } },
  { kicker: "The problem, exactly", title: "Given, sought, assumed",
    say: `Now the problem can be stated without any story.`,
    build: (stage) => {
      const dl = h("dl", { class: "given" }, stage);
      [["Given", `the day keys (S, ring and ground settings) of two months, and each day's intercepted doubled indicators`],
        ["Sought", `the permutations L, M, N and R`],
        ["Assumed", `September order L, M, N. In October a different rotor is on the right`]].forEach(([a, b]) => { h("dt", { text: a }, dl); h("dd", { html: b }, dl); });
    },
    eg: `The paper handles all three October cases: no rotor fixed (N, L, M), left rotor fixed (L, N, M) and middle rotor fixed (N, M, L). The next chapters work through one of them, the middle rotor fixed.`,
    choice: { q: "Which input would break the assumptions?", options: [
      no("A day with a different plugboard", "Plugboards vary by day and are given."),
      yes("An October with the same rotor on the right as September", "All three cases of the paper put a different rotor on the right in October."),
      no("A different ground setting", "That is a day key, and is given."),
    ] } },
  { kicker: "What “recovered” means", title: "Up to a twist, then pinned down",
    say: `The traffic cannot distinguish a rotor from the same rotor <b>rotated</b>, <b>N</b> versus <b>P<sup>k</sup>N</b>. So the solution comes in stages: first a rotor <i>up to a twist</i>, then the twists tied together, and finally one outside fact that fixes the last one.`,
    build: (stage) => { h("div", { class: "bigfig", html: `N, &nbsp; PN, &nbsp; P<sup>2</sup>N, &nbsp; &hellip; &nbsp; P<sup>${size.n - 1}</sup>N` }, stage); line(stage, `${size.n} candidates for one rotor, until something breaks the tie.`); },
    choice: { q: "How many candidates for the right rotor does one day's traffic leave?", options: [
      no("One", "If it left one, the twist would not matter."),
      yes(`${size.n} (one for each twist)`, "That is the 'up to a twist' of Proposition 3.1. Later stages tie the twists of the three rotors together."),
      no("Millions", "The traffic carries far more information than that."),
    ] } },
  recap([
    `A key press is a permutation &pi;. The day keys give everything but the wirings of <b>L, M, N, R</b>.`,
    `Six presses give six involutions A${sub(1)}&hellip;A${sub(6)}. The traffic shows their products.`,
    `The answer is found <b>up to a twist</b>, and then pinned down.`,
  ], "Next: the solution, one proposition at a time."),
], "ch2");
