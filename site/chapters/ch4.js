// Chapters 4 and 5 (Prop 3.1): peel the known parts off one quiet day's six letter involutions, find
// kappa = W^-1 P W for the rotor W on the right from relations between consecutive products, and read W
// off up to a twist. Chapter 4: September, W = N. Chapter 5: October, W = L.
import { signal } from "../lib/bus.js";
import { ALPHABET, mul, inv, conj, equal, cycleType, cycleString, peel, products } from "../../engine/index.js";
import { h, tween, clear } from "../lib/svg.js";
import { size, physical, monthDays, dayOf } from "../lib/machines.js";
import { cycleRings } from "../lib/cycles.js";
import { hunt } from "../lib/hunt.js";
import { dial } from "../lib/dial.js";

const sub = (i) => `<sub>${i}</sub>`;
const pw = (b, e) => `${b}<sup>${e}</sup>`;

export function mountRotorChapter(root, { month, onFound }) {
  const W = month === "sep" ? "N" : "L";
  function build() {
    clear(root);
    const n = size.n;
    const phys = physical();
    const day = monthDays()[month === "sep" ? "sep0" : "oct0"];
    const { As, start } = dayOf(day);
    const x = start[2];
    const Xs = peel(As, day.S, x);
    const Ys = products(Xs);
    const ringR = day.ring[2], gR = day.ground[2];

    if (month === "oct") {
      const p = h("div", { class: "panel" }, root);
      h("h3", { text: "What changed" }, p);
      h("p", { html: `In October the rotor order is (N, M, L). M stays in the middle, and L, unknown so far, is now on the right, where it steps with every key. So the steps of chapter 4 apply to L word for word: one quiet October day gives L up to a twist t. Here they are again, on that day.` }, p);
    }

    // What we have.
    const p0 = h("div", { class: "panel" }, root);
    h("h3", { text: month === "sep" ? "What we have" : "Step 0. One quiet October day" }, p0);
    h("p", { class: "caption", html: `The six letter involutions of the day${month === "sep" ? ", from chapter 3" : " (found as in chapters 2 and 3)"}, written as pairs.` }, p0);
    const t0 = h("div", { class: "perms" }, p0);
    As.forEach((A, i) => { h("span", { class: "lab", html: `A${sub(i + 1)}` }, t0); h("span", { text: cycleString(A) }, t0); });
    h("p", { class: "ui", style: "margin-top:0.75rem", html: `From the spy: plugboard S = <code>${cycleString(day.S)}</code>. Right rotor ring setting ${ringR}, window ${ALPHABET[gR]} (${gR}), so its position is x = ${gR} &minus; ${ringR} = <b>${x}</b> (mod ${n}). No turnover happens during the six keys.` }, p0);

    // Peel.
    const p1 = h("div", { class: "panel" }, root);
    h("h3", { text: "Step 1. Peel off what we know" }, p1);
    h("p", { class: "caption", html: `Only the right rotor moves, so key i uses position x + i. Everything to the left of ${W}, call it &theta;, is the same for all six keys.` }, p1);
    const cap1 = h("p", { class: "ui", style: "text-align:center;margin-bottom:0" }, p1);
    const toks = h("div", { class: "tokens" }, p1);
    const T = (html, cls = "") => h("span", { class: "tok " + cls, html }, toks);
    const tS1 = T(pw("S", "−1")), tP1 = T(pw("P", "−(x+i)"));
    T(pw(W, "−1"), "core"); T(pw("P", "x+i"), "core"); T("&theta;", "core"); T(pw("P", "−(x+i)"), "core"); T(W, "core");
    const tP2 = T(pw("P", "x+i")), tS2 = T("S");
    const t1 = h("div", { class: "perms" }, p1);
    const rows = As.map((A, i) => { h("span", { class: "lab", html: `A${sub(i + 1)}` }, t1); return h("span", { text: cycleString(A) }, t1); });
    const r1 = h("div", { class: "row", style: "margin-top:0.75rem" }, p1);
    const bS = h("button", { class: "primary", text: "Peel off S", onclick: () => setPeel(1) }, r1);
    const bP = h("button", { text: "Peel off the outer shifts", onclick: () => setPeel(2) }, r1);
    h("button", { text: "Undo", onclick: () => setPeel(0) }, r1);
    const after = h("p", { class: "caption" }, p1);
    function setPeel(k) {
      tS1.classList.toggle("peeled", k >= 1); tS2.classList.toggle("peeled", k >= 1);
      tP1.classList.toggle("peeled", k >= 2); tP2.classList.toggle("peeled", k >= 2);
      bS.disabled = k >= 1; bS.classList.toggle("primary", k === 0);
      bP.disabled = k !== 1; bP.classList.toggle("primary", k === 1);
      const labs = t1.querySelectorAll(".lab");
      As.forEach((A, i) => {
        const shown = k === 0 ? A : k === 1 ? mul(day.S, A, inv(day.S)) : Xs[i];
        labs[i].innerHTML = k === 0 ? `A${sub(i + 1)}` : k === 1 ? `SA${sub(i + 1)}S<sup>−1</sup>` : `X${sub(i + 1)}`;
        rows[i].textContent = cycleString(shown);
        rows[i].classList.remove("flash"); void rows[i].offsetWidth; if (k) rows[i].classList.add("flash");
      });
      signal("ch4:peel", { k });
      cap1.innerHTML = k === 2 ? `X${sub("i")} = ${pw("P", "x+i")}SA${sub("i")}S<sup>−1</sup>${pw("P", "−(x+i)")} =` : k === 1 ? `SA${sub("i")}S<sup>−1</sup> =` : `A${sub("i")} =`;
      after.innerHTML = k === 2 ? `What is left differs from key to key only by one extra P inside. Moving it outside: X${sub("i+1")} = &kappa;X${sub("i")}&kappa;<sup>−1</sup> with &kappa; = ${W}<sup>−1</sup>P${W}. Find &kappa; and we are close to ${W}.` : "";
    }
    setPeel(0);
    const d1 = h("details", {}, p1);
    h("summary", { text: "Show the math" }, d1);
    h("div", { class: "math", html: `<p>X${sub("i+1")} = ${W}<sup>−1</sup>P&middot;${pw("P", "x+i")}&theta;${pw("P", "−(x+i)")}&middot;P<sup>−1</sup>${W} = (${W}<sup>−1</sup>P${W}) X${sub("i")} (${W}<sup>−1</sup>P<sup>−1</sup>${W}).</p><p>Prop 3.1 uses products of neighbours: X${sub(3)}X${sub(2)} = &kappa;(X${sub(2)}X${sub(1)})&kappa;<sup>−1</sup>, X${sub(4)}X${sub(3)} = &kappa;(X${sub(3)}X${sub(2)})&kappa;<sup>−1</sup>, and more if required (Lemma 2.21).</p>` }, d1);

    // Shapes.
    const p2 = h("div", { class: "panel" }, root);
    h("h3", { text: "Step 2. Same shape, renamed letters" }, p2);
    h("p", { class: "caption", html: `Conjugating by &kappa; only renames letters, so every product X${sub("i+1")}X${sub("i")} has the same cycle shape.` }, p2);
    const chips = h("div", { class: "chips" }, p2);
    Ys.forEach((Y, i) => h("span", { class: "chip", html: `X${sub(i + 2)}X${sub(i + 1)}: (${cycleType(Y).join(", ")})` }, chips));
    const rb = h("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:0.75rem" }, p2);
    [0, 1].forEach((i) => {
      const c = h("div", {}, rb);
      h("div", { class: "ui", html: `X${sub(i + 2)}X${sub(i + 1)}` }, c);
      c.appendChild(cycleRings(Ys[i], { width: 330, letterSize: n === 10 ? 13 : 11 }).svg);
    });

    // Hunt.
    const p3 = h("div", { class: "panel" }, root);
    h("h3", { text: "Step 3. Hunt for κ" }, p3);
    h("p", { class: "caption", html: `Each square is one renaming that turns X${sub(2)}X${sub(1)} into X${sub(3)}X${sub(2)}: map each ring onto a ring of the same length, at any rotation. Each further relation keeps only the renamings that also work one key later. Click a square to inspect it.` }, p3);
    const huntBox = h("div", {}, p3);
    const found = h("div", {}, p3);
    const p4 = h("div", { class: "panel" }, root);
    h("h3", { text: `Step 4. From κ to ${W}, and the twist` }, p4);
    const dialBox = h("div", { class: "dial" }, p4);
    h("p", { class: "caption", text: "Find κ in step 3 first." }, dialBox);
    hunt(huntBox, {
      n, relations: Ys.slice(0, -1).map((Y, j) => [Y, Ys[j + 1]]),
      label: (r) => `X${sub(r + 2)}X${sub(r + 1)} = &kappa;(X${sub(r + 1)}X${sub(r)})&kappa;<sup>−1</sup>`,
      onFound: (kappa) => {
        h("p", { class: "ui", html: `<span class="ok">Found</span> &kappa; = <code>${cycleString(kappa)}</code>. Check: rename the letters of X${sub(2)}X${sub(1)} by &kappa;.` }, found);
        const R = cycleRings(Ys[0], { width: 680, letterSize: n === 10 ? 14 : 11 });
        found.appendChild(R.svg);
        const rr = h("div", { class: "row" }, found);
        const res = h("span", { class: "ui" }, rr);
        const btn = h("button", { class: "primary", text: "Rename by κ", onclick: async () => {
          btn.disabled = true;
          await tween(250, (t) => R.labels.forEach((l) => l && l.setAttribute("opacity", 1 - t)));
          R.labels.forEach((l, i) => { if (l) l.textContent = ALPHABET[kappa[i]]; });
          await tween(250, (t) => R.labels.forEach((l) => l && l.setAttribute("opacity", t)));
          signal("ch4:renamed"); res.innerHTML = equal(conj(kappa, Ys[0]), Ys[1]) ? `<span class="ok">These are exactly the cycles of X${sub(3)}X${sub(2)}.</span>` : `<span class="bad">Mismatch.</span>`;
        } }, rr);
        rr.prepend(btn);
        clear(dialBox);
        h("p", { class: "caption dupe", html: `${W}<sup>−1</sup>P${W} = &kappa; says: ${W} carries &kappa;'s cycle (inner ring) onto P's cycle A&rarr;B&rarr;C&rarr;&hellip; (outer ring), letter by letter along the spokes. But the outer ring can sit at any of ${n} rotations. Turn it: every position gives a rotor that fits all the data equally well.` }, dialBox);
        dial(dialBox, { kappa, rotor: W, truth: phys[W], revealText: (k) => `The hidden machine uses twist ${k}. Nothing in ${month === "sep" ? "September" : "October"}'s traffic shows this.${month === "sep" ? " Write N = P<sup>r</sup>N<sub>0</sub>, with N<sub>0</sub> the rotor at twist 0. The twist r stays unknown until the very end." : " Write L = P<sup>t</sup>L<sub>0</sub>, where t is pinned to r in chapter 9."}` });
        if (onFound) onFound(kappa);
      },
    });
  }
  build();
  document.addEventListener("sizechange", build);
}
