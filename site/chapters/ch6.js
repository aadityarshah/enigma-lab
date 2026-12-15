// Chapter 6 (Prop 5.3, Remark 5.4): the kappa test finds the key where the middle rotor turned,
// and so the right rotor's notch, and a double step also gives the middle rotor's notch.
import { signal } from "../lib/bus.js";
import { ALPHABET, peel, mul, conj, equal, cycleType, kappaTest, notchesFromTest, Enigma, dayMachine } from "../../engine/index.js";
import { h, clear } from "../lib/svg.js";
import { size, physical, monthDays, dayOf, recovery } from "../lib/machines.js";
import { drumStack } from "../lib/drums.js";
import { tween } from "../lib/svg.js";

const sub = (i) => `<sub>${i}</sub>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function mountCh6(root) {
  function build() {
    clear(root);
    const n = size.n;
    const phys = physical();
    const D = monthDays();
    const rec = recovery();
    const kappa = rec.kappaN;
    const days = [
      { name: "Day A", day: D.turnovers[0] }, { name: "Day B", day: D.turnovers[1] }, { name: "Day C", day: D.turnovers[2] },
      { name: "Day D", day: D.double }, { name: "Day E", day: D.sep0 },
    ];
    const p0 = h("div", { class: "panel" }, root);
    h("h3", { text: "The test" }, p0);
    h("p", { class: "caption", html: `For each key compute X${sub("i")} = P<sup>x+i</sup>SA${sub("i")}S<sup>−1</sup>P<sup>−(x+i)</sup> as if only the right rotor moved. While the middle and left rotors stand still, &theta; is the same and X${sub("i+1")} = &kappa;X${sub("i")}&kappa;<sup>−1</sup> with the &kappa; from chapter 4. When the middle rotor turns, &theta; changes, and the relation breaks. (Prop 5.3 assumes every step of the middle or left rotor changes &theta;. For Enigma I that holds at every position.)` }, p0);
    const tabs = h("div", { class: "tabs" }, p0);
    const tbtn = days.map((d, i) => h("button", { text: d.name, onclick: () => show(i) }, tabs));
    const view = h("div", {}, p0);
    const found = h("div", { class: "panel" }, root);
    h("h3", { text: "What we have learned" }, found);
    const foundTxt = h("div", { class: "ui" }, found);
    const learned = {};
    const refreshFound = () => {
      foundTxt.innerHTML = (learned.nN !== undefined ? `<p>Right rotor N kicks the middle rotor when its window shows <b>${ALPHABET[learned.nN]}</b> (n${sub("N")} = ${learned.nN}).</p>` : `<p>Run the test on a day to find N's notch.</p>`) +
        (learned.nM !== undefined ? `<p>Middle rotor M kicks the left rotor when its window shows <b>${ALPHABET[learned.nM]}</b> (n${sub("M")} = ${learned.nM}).</p>` : `<p>A day with a double step would also give M's notch.</p>`) +
        `<p class="caption">October's days give L's notch the same way, since L is on the right there.</p>`;
    };
    refreshFound();

    // Cycle-structure version (Remark 5.4).
    const p2 = h("div", { class: "panel" }, root);
    h("h3", { text: "Could cycle shapes alone do it?" }, p2);
    h("p", { class: "caption", html: `Without &kappa;, one can only compare the cycle shapes C${sub("j")} of X${sub("j+1")}X${sub("j")}. A change from C${sub("j")} to C${sub("j+1")} says the turnover is at key j+1 or j+2. If C${sub("j+2")} differs again it is key j+2, otherwise this cannot decide (Remark 5.4). Shapes can also stay the same across a turnover by coincidence.` }, p2);
    const shapes = h("div", {}, p2);

    async function show(i) {
      tbtn.forEach((b, j) => b.classList.toggle("on", j === i));
      clear(view); clear(shapes);
      const { day } = days[i];
      const dd = dayOf(day);
      const x = dd.start[2];
      const Xs = peel(dd.As, day.S, x);
      const holds = kappaTest(dd.As, day.S, x, kappa);
      const g = day.ground;
      // The real windows, for the reveal.
      const e = new Enigma(dayMachine(phys, day));
      const real = [];
      for (let k = 0; k < 6; k++) { e.ground = e.nextGround(); real.push([...e.ground]); }

      h("p", { class: "ui", html: `Day key windows (L, M, N): <b>${ALPHABET[g[0]]} ${ALPHABET[g[1]]} ${ALPHABET[g[2]]}</b>. Keys use right rotor positions x+1, &hellip;, x+6.` }, view);
      const tl = h("div", { class: "timeline" }, view);
      const keyEls = [], links = [], winM = [];
      for (let k = 0; k < 6; k++) {
        if (k) links.push(h("div", { class: "link", text: "?" }, tl));
        const kd = h("div", { class: "tkey" }, tl);
        h("div", { text: `key ${k + 1}` }, kd);
        keyEls.push(h("div", { class: "box", html: `X${sub(k + 1)}` }, kd));
        h("div", { class: "win", text: `N: ${ALPHABET[(g[2] + k + 1) % n]}` }, kd);
        winM.push(h("div", { class: "win", text: `M: ?` }, kd));
      }
      h("p", { class: "caption dupe", style: "margin-bottom:0", html: `The three rotors as the operator would see them. They stay at the start of the day until you press "Show what the rotors really did".` }, view);
      const drums = drumStack(h("div", {}, view), { n, notches: phys.notches });
      let xs = g.map((v, j) => ((v - day.ring[j]) % n + n) % n);
      drums.set({ x: xs, ring: day.ring });
      const r = h("div", { class: "row", style: "justify-content:center" }, view);
      const run = h("button", { class: "primary", text: "Run the κ test" }, r);
      const reveal = h("button", { class: "b-reveal", text: "Show what the rotors really did" }, r);
      const verdict = h("div", { class: "ui", style: "min-height:4rem" }, view);
      reveal.addEventListener("click", async () => {
        reveal.disabled = true;
        signal("ch6:revealed");
        let prev = g;
        for (const w of real) {
          const from = xs, moved = w.map((v, j) => (v !== prev[j] ? 1 : 0));
          await tween(380, (t) => drums.set({ x: from.map((v, j) => v + moved[j] * t), ring: day.ring }));
          xs = from.map((v, j) => v + moved[j]);
          prev = w;
          await new Promise((res) => setTimeout(res, 250));
        }
        real.forEach((w, k) => {
          const prevM = k ? real[k - 1][1] : g[1];
          winM[k].textContent = `M: ${ALPHABET[w[1]]}${w[0] !== (k ? real[k - 1][0] : g[0]) ? " L↑" : ""}`;
          winM[k].classList.toggle("moved", w[1] !== prevM);
        });
      });
      run.addEventListener("click", async () => {
        run.disabled = true;
        for (let k = 0; k < 5; k++) {
          await wait(320);
          links[k].textContent = holds[k] ? "✓" : "✗";
          links[k].classList.add(holds[k] ? "ok" : "no");
        }
        const res = notchesFromTest(holds, g, n);
        if (!res.fails.length) {
          verdict.innerHTML = `Every link holds: the middle rotor did not move during this day's six keys. (This is the quiet day used in chapter 4.)`;
          signal("ch6:ran", { turned: false });
          return;
        }
        const nf = res.fails[0];
        keyEls[nf].classList.add("turn");
        let txt = `The first break is between X${sub(nf)} and X${sub(nf + 1)}: the middle rotor turned as key ${nf + 1} was pressed. It turns when N's window shows its notch just before the press, and that window was g${sub("N")} + ${nf} = ${ALPHABET[g[2]]} + ${nf} = <b>${ALPHABET[res.nN]}</b>. So n${sub("N")} = ${res.nN}.`;
        learned.nN = res.nN;
        if (res.nM !== undefined) {
          keyEls[nf + 1].classList.add("turn");
          txt += ` The relation breaks again at the very next key: a double step. M reached its own notch at g${sub("M")} + 1 = <b>${ALPHABET[res.nM]}</b>, so n${sub("M")} = ${res.nM}.`;
          learned.nM = res.nM;
        } else if (res.fails.length > 1) {
          txt += ` (Later breaks: keys ${res.fails.slice(1).map((f) => f + 1).join(", ")}.)`;
        }
        verdict.innerHTML = txt;
        signal("ch6:ran", { turned: true, double: res.nM !== undefined });
        refreshFound();
      });

      // Shapes.
      const Cs = Xs.slice(1).map((X, j) => cycleType(mul(X, Xs[j])).join(","));
      const row = h("div", { class: "chips" }, shapes);
      Cs.forEach((c, j) => {
        const ch = h("span", { class: "chip", html: `C${sub(j + 1)} = X${sub(j + 2)}X${sub(j + 1)}: (${c})` }, row);
        if (j && Cs[j] !== Cs[j - 1]) ch.style.outline = "2px solid var(--fwd)";
      });
      const jj = Cs.findIndex((c, j) => j + 1 < Cs.length && Cs[j + 1] !== c);
      let msg;
      if (jj < 0) msg = `All five shapes are equal: the shapes see no turnover${holds.every(Boolean) ? "" : ", even though the &kappa; test found one"}.`;
      else if (jj + 2 < Cs.length && Cs[jj + 2] !== Cs[jj + 1]) msg = `C${sub(jj + 1)} &ne; C${sub(jj + 2)} &ne; C${sub(jj + 3)}: the shapes point to key ${jj + 3}.`;
      else msg = `C${sub(jj + 1)} &ne; C${sub(jj + 2)}: the turnover is at key ${jj + 2} or ${jj + 3}, and the shapes cannot say which.`;
      h("p", { class: "ui", html: msg }, shapes);
    }
    show(0);
  }
  build();
  document.addEventListener("sizechange", build);
}
