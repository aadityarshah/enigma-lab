// Chapter 7 (Prop 5.12): on turnover days, peel off S, the shifts and N0; the turnover adds one P
// inside the middle rotor, so hat2 = chi hat1 chi^-1 with chi = M*^-1 P M*, M* = M P^r.
import { ALPHABET, mul, shift, cycleString, cycleType, conj, equal } from "../../engine/index.js";
import { h, clear } from "../lib/svg.js";
import { size, physical, recovery } from "../lib/machines.js";
import { hunt } from "../lib/hunt.js";
import { dial } from "../lib/dial.js";

const sub = (i) => `<sub>${i}</sub>`;

export function mountCh7(root) {
  function build() {
    clear(root);
    const n = size.n;
    const phys = physical();
    const rec = recovery();
    const rTrue = [...Array(n).keys()].find((r) => equal(mul(shift(n, r), rec.N0), phys.N));

    const p0 = h("div", { class: "panel" }, root);
    h("h3", { text: "Three turnover days" }, p0);
    h("p", { class: "caption", html: `Chapter 6 found the key on each day where the middle rotor turned. Call it j${sub(2)}, and the key before it j${sub(1)}. None of these days has a double step, and none turns at key 1.` }, p0);
    const tb = h("div", { class: "perms" }, p0);
    rec.turn.forEach(({ d, dd, t }, k) => {
      const [z, y, x] = dd.sets[t.turnoverKey - 2];
      h("span", { class: "lab", text: `Day ${"ABC"[k]}` }, tb);
      h("span", { html: `turnover at key ${t.turnoverKey}. At key ${t.turnoverKey - 1} the settings are (z, y, x) = (${z}, ${y}, ${x}), at key ${t.turnoverKey} they are (${z}, ${(y + 1) % n}, ${(x + 1) % n})` }, tb);
    });

    const p1 = h("div", { class: "panel" }, root);
    h("h3", { text: "Step 1. Peel down to the middle rotor" }, p1);
    h("p", { html: `Peel S, the shifts, and N's representative N${sub(0)} (N's twist r stays inside) off both keys:` }, p1);
    h("p", { class: "eq", html: `&Acirc;${sub("j1")} = P<sup>y−x</sup>N${sub(0)}P<sup>x</sup>SA${sub("j1")}S<sup>−1</sup>P<sup>−x</sup>N${sub(0)}<sup>−1</sup>P<sup>x−y</sup> = P<sup>−r</sup>M<sup>−1</sup> &middot; (L and R part) &middot; MP<sup>r</sup>` }, p1);
    h("p", { html: `On key j${sub(2)} the middle rotor has turned one more place, which puts one extra P next to M. Moving it outside, just as with N in chapter 4:` }, p1);
    h("p", { class: "eq", html: `&Acirc;${sub("j2")} = &chi; &Acirc;${sub("j1")} &chi;<sup>−1</sup>, &nbsp; &chi; = M*<sup>−1</sup>PM*, &nbsp; M* = MP<sup>r</sup>` }, p1);
    h("p", { class: "caption", html: `M* is the middle rotor seen through N's unknown twist r. Every turnover day gives one such pair. Prop 5.12 combines them across days, exactly as Prop 3.1 combined neighbouring keys.` }, p1);
    const d1 = h("details", {}, p1);
    h("summary", { text: "Show the peeled permutations" }, d1);
    const pm = h("div", { class: "perms math" }, d1);
    rec.hatPairs.forEach(([a, b], k) => {
      h("span", { class: "lab", html: `Day ${"ABC"[k]}: &Acirc;${sub("j1")}` }, pm); h("span", { text: cycleString(a) }, pm);
      h("span", { class: "lab", html: `&Acirc;${sub("j2")}` }, pm); h("span", { text: cycleString(b) }, pm);
    });

    const p2 = h("div", { class: "panel" }, root);
    h("h3", { text: "Step 2. Hunt for χ" }, p2);
    h("p", { class: "caption", html: `Relation 1 combines days A and B, relation 2 days B and C: &Acirc;${sub("j2")}(B)&Acirc;${sub("j2")}(A) = &chi;(&Acirc;${sub("j1")}(B)&Acirc;${sub("j1")}(A))&chi;<sup>−1</sup>, and so on.` }, p2);
    const hb = h("div", {}, p2);
    const p3 = h("div", { class: "panel" }, root);
    h("h3", { text: "Step 3. From χ to M*, up to a twist p" }, p3);
    const db = h("div", { class: "dial" }, p3);
    h("p", { class: "caption", text: "Find χ in step 2 first." }, db);
    hunt(hb, {
      n, name: "&chi;", relations: rec.chiStages.pairs.map(([a, b]) => [a, b]),
      label: (r) => `days ${"ABC"[r - 1]}, ${"ABC"[r]}`,
      onFound: (chi) => {
        h("p", { class: "ui", html: `<span class="ok">Found</span> &chi; = <code>${cycleString(chi)}</code>` }, hb);
        clear(db);
        h("p", { class: "caption", html: `Same dial as chapter 4: M*<sup>−1</sup>PM* = &chi; fixes M* up to M* &rarr; P<sup>p</sup>M*. Then M = M*P<sup>−r</sup>. Two twists are now open, p and r, and the next chapter fixes p.` }, db);
        dial(db, { kappa: chi, rotor: "M*", kname: "&chi;", truth: mul(phys.M, shift(n, rTrue)),
          revealText: (k) => `The hidden machine has p = ${k}. Chapter 8 finds it from the traffic.` });
      },
    });
  }
  build();
  document.addEventListener("sizechange", build);
}
