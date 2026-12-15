// Chapter 10 (Theorem 5.1(b)): one machine for each r, all reproducing every day of both months.
// A third rotor order, as in the manual's test message, picks the real one.
import { signal } from "../lib/bus.js";
import { ALPHABET, Enigma, fromString, toString, equal, cycleString } from "../../engine/index.js";
import { h, clear } from "../lib/svg.js";
import { size, physical, monthDays, recovery } from "../lib/machines.js";
import { reproduces } from "../../engine/index.js";

const sub = (i) => `<sub>${i}</sub>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function mountCh10(root) {
  function build() {
    clear(root);
    const n = size.n;
    const phys = physical();
    const D = monthDays();
    const rec = recovery();
    const all = [D.sep0, D.oct0, ...D.turnovers, D.double, ...D.bPair, ...D.tPair];

    const p0 = h("div", { class: "panel" }, root);
    h("h3", { text: `${n} machines` }, p0);
    h("p", { class: "caption", html: `Each value of r gives N, M, L and R. Theorem 5.1(b) says these all produce the same letter involutions on every September and October day: turning N by r is undone by turning M, L and R to match, in both rotor orders at once. Check them against all ${all.length} days we used.` }, p0);
    const wrap = h("div", { class: "scroll-x" }, p0);
    const tbl = h("table", { class: "cands" }, wrap);
    const hd = h("tr", {}, tbl);
    for (const t of ["r", "N", "M", "L", "R", "all days", "test message"]) h("th", { text: t }, hd);
    const rows = rec.candidates.map((c) => {
      const tr = h("tr", {}, tbl);
      h("td", { text: String(c.r) }, tr);
      for (const k of ["N", "M", "L"]) h("td", { text: toString(c[k]) }, tr);
      h("td", { text: n === 10 ? cycleString(c.R) : toString(c.R) }, tr);
      return { tr, days: h("td", { text: "–" }, tr), test: h("td", { text: "" }, tr), c };
    });
    const r0 = h("div", { class: "row", style: "margin-top:0.75rem" }, p0);
    const chk = h("button", { class: "primary", text: "Check every machine against every day" }, r0);
    chk.addEventListener("click", async () => {
      chk.disabled = true;
      for (const row of rows) {
        const ok = all.every((d) => reproduces(row.c, phys, d));
        row.days.innerHTML = ok ? `<span class="g">✓ all ${all.length}</span>` : `<span class="r">✗</span>`;
        await wait(n === 10 ? 80 : 40);
      }
      signal("ch10:checked");
    });

    const T = D.test;
    const p1 = h("div", { class: "panel" }, root);
    h("h3", { text: "The test message" }, p1);
    const ord = T.order.join(", ");
    h("p", { class: "caption", html: `The 1930 operating manual printed a worked example: rotor order, settings, plaintext and ciphertext. Here is the hidden machine's version. Its rotor order is a third one, (${ord}), neither September's nor October's, so the cancellation behind Theorem 5.1(b) no longer works. Type the plaintext on every candidate.` }, p1);
    h("p", { class: "ui", html: `Order (${ord}); rings ${T.ring.map((v) => ALPHABET[v]).join("")}, windows ${T.ground.map((v) => ALPHABET[v]).join("")}, plugboard <code>${cycleString(T.S)}</code><br>Plaintext <code>${T.plain}</code><br>Ciphertext <code>${T.cipher}</code>` }, p1);
    const go = h("button", { class: "primary", text: "Type it on every machine" }, h("div", { class: "row" }, p1));
    const verdict = h("div", { class: "ui", style: "margin-top:0.5rem" }, p1);
    go.addEventListener("click", async () => {
      go.disabled = true;
      const outs = rows.map(({ c }) => {
        const rot = { L: c.L, M: c.M, N: c.N };
        const e = new Enigma({ L: rot[T.order[0]], M: rot[T.order[1]], N: rot[T.order[2]], R: c.R, S: T.S,
          notches: { L: phys.notches[T.order[0]], M: phys.notches[T.order[1]], N: phys.notches[T.order[2]] }, ring: T.ring, ground: T.ground });
        return toString(e.encrypt(fromString(T.plain)));
      });
      for (let k = 1; k <= T.plain.length; k++) {
        rows.forEach((row, i) => {
          row.test.innerHTML = [...outs[i].slice(0, k)].map((ch, j) => `<span class="${ch === T.cipher[j] ? "g" : "r"}">${ch}</span>`).join("");
        });
        await wait(n === 10 ? 90 : 45);
      }
      const win = outs.findIndex((o) => o === T.cipher);
      rows[win].tr.classList.add("true");
      const c = rows[win].c;
      const real = equal(c.N, phys.N) && equal(c.M, phys.M) && equal(c.L, phys.L) && equal(c.R, phys.R);
      signal("ch10:matched", { real });
      verdict.innerHTML = `Only r = ${win} reproduces the ciphertext. ${real ? `<span class="ok">It is the hidden machine: every rotor and the reflector recovered.</span>` : `<span class="bad">It differs from the hidden machine.</span>`}`;
    });

    const p2 = h("div", { class: "panel" }, root);
    h("h3", { text: "What it took" }, p2);
    h("p", { html: `Traffic and day keys for two months with the middle rotor in place, and one example message in a third order. The steps: the indicator attack (chapters 2&ndash;3), Prop 3.1 in each month (4&ndash;5), the notches (6), the middle rotor from turnovers (7), its twist from the reflector being constant (8), L's twist and the reflector from October (9), and the test message (10).` }, p2);
    h("p", { class: "caption", html: `The paper finds the same on Enigma I: exactly 26 candidates after both months, which a third rotor order narrows to one.` }, p2);
  }
  build();
  document.addEventListener("sizechange", build);
}
