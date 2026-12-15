// The notebook page: the whole recovery as one page of cells, run top to bottom like a Jupyter notebook.
//   Part 1  from intercepted indicators to the six involutions (the route of the SRIP-2026 notebook),
//   Part 2  from the involutions of a few days to the rotors, the reflector and the notches (the paper's Section 6),
//   Part 3  the 26 candidate machines and the manual's message.
// Each cell has a function `compute` and a function `show`. `compute` is the code on display: the page runs exactly
// that source, and its text comes from compute.toString(). The cells share one workspace W, as notebook cells share
// variables. `show` only draws the result.
import { ALPHABET, Enigma, cycles, identity, mul, shift, equal, fromString, toString, cycleString, cycleType,
  productFromTraffic, completions, involutionCandidates, countCandidates, survivors,
  peel, products, kappaStages, rotorFromKappa, dayData, kappaTest, notchesFromTest, hats, chiStages,
  Bstar, Bright, reflectorFrom, reproduces } from "../../engine/index.js";
import { h, clear } from "../lib/svg.js";
import { size, machine, demoKey, physical, monthDays } from "../lib/machines.js";
import { rng, randPerm } from "../lib/permtools.js";
import { chordCircle } from "../lib/chords.js";

const L = (x) => ALPHABET[x];
const SUB = ["₁", "₂", "₃", "₄", "₅", "₆"];
const A_ = (i) => `A${SUB[i]}`;
const chainStr = (c) => c.map(L).join("→");
const plural = (k, w) => `${k} ${w}${k === 1 ? "" : "s"}`;
const word = (P) => toString(P);

// ---- the simulator: the hidden world. Not part of the method, so it is not shown in a cell --------------------
// One day of Part 1: an Enigma I style machine with a random plugboard, ring and ground settings and random keys.
function simulateDay(n, seed, messages) {
  const r = rng(seed), m = machine(demoKey());
  const S = identity(n), pool = randPerm(r, n), pairs = n === 26 ? 6 : 2;
  for (let i = 0; i < pairs; i++) { const a = pool[2 * i], b = pool[2 * i + 1]; S[a] = b; S[b] = a; }
  m.S = S; m.ring = [0, 1, 2].map(() => Math.floor(r() * n)); m.ground = [0, 1, 2].map(() => Math.floor(r() * n));
  const As = new Enigma(m).indicatorPerms();
  const keys = Array.from({ length: messages }, () => [0, 1, 2].map(() => Math.floor(r() * n)));
  const inds = keys.map((k) => [0, 1, 2, 3, 4, 5].map((i) => As[i][k[i % 3]]));
  return { n, As, keys, inds, order: randPerm(r, messages) };
}

// ---- showing code -----------------------------------------------------------------------------------------------
function dedent(src) {
  const lines = src.split("\n");
  const rest = lines.slice(1).filter((l) => l.trim());
  const pad = rest.length ? Math.min(...rest.map((l) => l.match(/^ */)[0].length)) : 0;
  return [lines[0], ...lines.slice(1).map((l) => l.slice(pad))].join("\n");
}
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function highlight(src) {
  return esc(src).replace(/(\/\/.*$)|(\b(?:const|let|return|for|of|if|else|break|throw|new)\b)|(\b\d+\b)/gm,
    (m, c, k, d) => (c ? `<span class="tk-c">${c}</span>` : k ? `<span class="tk-k">${k}</span>` : `<span class="tk-n">${d}</span>`));
}

export function mountNotebookPage(root) {
  let W = {};
  const cells = [];           // only the cells that run
  let counter = 0;

  function build() {
    clear(root); cells.length = 0; counter = 0; part = 0;
    W = { n: size.n, seed: 1, messages: size.n === 26 ? 60 : 24, known: 3, position: 0, member: 0 };
    const bar = h("div", { class: "nb-bar" }, root);
    h("button", { class: "primary", text: "Run all", onclick: () => { cells.forEach((c, i) => { if (!c.ran) execute(i); }); } }, bar);
    h("button", { text: "New day", onclick: () => { W.seed++; W.member = 0; const a = cells.findIndex((c) => c.part === 1); rerunFrom(a); } }, bar);
    let allOpen = false;
    h("button", { text: "Show all code", onclick: (ev) => { allOpen = !allOpen; root.querySelectorAll(".nbc-src").forEach((d) => { d.open = allOpen; }); ev.target.textContent = allOpen ? "Hide all code" : "Show all code"; } }, bar);
    const jump = h("span", { class: "nb-jump" }, bar);
    const page = h("div", { class: "nb" }, root);
    defineCells(page);
    PARTS.forEach(([id, label]) => h("button", { class: "linklike", text: label, onclick: () => document.getElementById("nbp-" + id)?.scrollIntoView({ behavior: "smooth", block: "start" }) }, jump));
    execute(0);
  }

  // ---- running ----------------------------------------------------------------------------------------------------
  function execute(i) {
    const c = cells[i];
    clear(c.out);
    try {
      if (c.compute) Object.assign(W, c.compute(W));
      c.show(c.out, W);
      c.ran = true; c.el.dataset.state = "ran"; c.tag.textContent = `[${++counter}]`;
    } catch (err) { c.ran = false; c.el.dataset.state = "error"; h("p", { class: "nb-err", text: "This cell could not run: " + err.message }, c.out); }
  }
  const firstOfPart = (i) => cells.findIndex((c) => c.part === cells[i].part);
  const ensure = (i) => { for (let j = firstOfPart(i); j <= i; j++) if (!cells[j].ran) execute(j); };
  function rerunFrom(i) { execute(i); for (let j = i + 1; j < cells.length && cells[j].part === cells[i].part; j++) if (cells[j].ran) execute(j); }

  const PARTS = [["1", "1 · Involutions"], ["2", "2 · The rotors"], ["3", "3 · The machine"]];
  let part = 0;

  // A text cell, like a markdown cell.
  function heading(parent, text, prose) {
    part++;
    const el = h("section", { class: "nbh", id: "nbp-" + part }, parent);
    h("h2", { text }, el);
    h("p", { html: prose }, el);
  }

  // A code cell: a few words, its code (collapsed), its controls and its output.
  function cell(parent, { title, prose, call, compute, show, controls }) {
    const i = cells.length, myPart = part;
    const el = h("section", { class: "nbc", "data-state": "idle" }, parent);
    const tag = h("div", { class: "nbc-tag", text: "[ ]" }, el);
    const main = h("div", { class: "nbc-main" }, el);
    h("h3", { text: title }, main);
    h("p", { class: "nbc-prose", html: prose }, main);
    const box = h("div", { class: "nbc-code" }, main);
    h("button", { class: "nbc-run", "aria-label": "Run this cell", title: "Run this cell", text: "▶", onclick: () => { if (i > firstIdx()) ensure(i - 1); execute(i); for (let j = i + 1; j < cells.length && cells[j].part === myPart; j++) if (cells[j].ran) execute(j); } }, box);
    const det = h("details", { class: "nbc-src" }, box);
    h("summary", { html: `<span class="nbc-sum">Code</span> <span class="nbc-call">${call}</span>` }, det);
    h("pre", { html: highlight(dedent(compute.toString())) }, det);
    const ctl = h("div", { class: "nbc-ctl" }, main);
    if (controls) controls(ctl, () => rerunFrom(i));
    const out = h("div", { class: "nbc-out", "aria-live": "polite" }, main);
    cells.push({ el, tag, out, compute, show, ran: false, part: myPart });
    function firstIdx() { return cells.findIndex((c) => c.part === myPart); }
  }

  // ---- the cells --------------------------------------------------------------------------------------------------
  function defineCells(page) {
    const n = size.n;
    const table = (out, head, rows, cls = "") => {
      const t = h("table", { class: "nb-tab " + cls }, out);
      const hr = h("tr", {}, h("thead", {}, t)); head.forEach((x) => h("th", { html: x }, hr));
      const tb = h("tbody", {}, t);
      rows.forEach((r) => { const tr = h("tr", {}, tb); r.forEach((c) => h("td", { html: c }, tr)); });
      return t;
    };
    const wide = (out) => h("div", { class: "scroll-x" }, out);

    // ================================================================ Part 1
    heading(page, "Part 1. From the intercepted indicators to the involutions",
      `One day of traffic on a machine we simulate and hide. We follow the route of the SRIP notebook: the traffic gives chains of the product A₄A₁ (and of A₅A₂, A₆A₃), the pairing theorem closes the chains, the mirror rule turns each closed product into candidate involutions, and a few message keys we are told choose among them.`);

    cell(page, {
      title: "Collect a day",
      prose: `Each message begins with a key of three letters typed twice, so we see six enciphered letters. The machine, plugboard, settings and keys stay hidden, as they were to the codebreaker.`,
      call: `indicators = collect(day, messages)`,
      compute: ({ n, seed, messages }) => {
        const day = simulateDay(n, seed, messages);   // the hidden machine, its plugboard and the message keys
        return { day, indicators: day.inds };         // all we get to see: six letters per message
      },
      controls: (ctl, changed) => {
        const f = h("label", { class: "nb-field" }, ctl); h("span", { text: "Messages" }, f);
        const inp = h("input", { type: "number", min: 10, max: 200, value: W.messages }, f);
        inp.addEventListener("change", () => { W.messages = Math.max(10, Math.min(200, Number(inp.value) || W.messages)); inp.value = W.messages; changed(); });
      },
      show: (out, W) => {
        h("p", { html: `<b>${W.messages}</b> messages intercepted. The first few:` }, out);
        table(out, ["1", "2", "3", "4", "5", "6"], W.indicators.slice(0, 5).map((ind) => ind.map(L)));
      },
    });

    cell(page, {
      title: "Chains from the traffic",
      prose: `Letters 1 and 4 of every message come from the same key letter. So if the first letter is <b>x</b> and the fourth is <b>y</b>, the product ${A_(3)}${A_(0)} sends x to y. Repeat for the pairs 2, 5 and 3, 6. Letters that never occurred leave gaps, so we only get chains.`,
      call: `chains of A4·A1, A5·A2, A6·A3`,
      compute: ({ indicators, n }) => {
        const traffic = [0, 1, 2].map((first) => productFromTraffic(indicators, n, first));  // x -> y for each message
        const partial = traffic.map((Y) => completions(Y, { maxChains: 9 }));                // chains, cycles, ways to join
        return { traffic, partial };
      },
      show: (out, W) => {
        W.partial.forEach((r, f) => {
          const box = h("div", { class: "nb-pos" }, out);
          h("h4", { html: `Letters ${f + 1} and ${f + 4}: ${A_(f + 3)}${A_(f)}` }, box);
          const lone = r.chains.filter((c) => c.length === 1), long = r.chains.filter((c) => c.length > 1);
          h("p", { html: `${plural(r.cycles.length, "complete cycle")}, ${plural(long.length, "chain")} and ${plural(lone.length, "letter")} never seen${lone.length ? ` (${lone.map((c) => L(c[0])).join(", ")})` : ""}.` }, box);
          if (long.length) { const ul = h("ul", { class: "nb-list mono" }, box); long.slice(0, 6).forEach((c) => h("li", { text: chainStr(c) }, ul)); }
          if (r.cycles.length) h("details", { html: `<summary>Complete cycles</summary><p class="mono">${r.cycles.map((c) => "(" + c.map(L).join("") + ")").join(" ")}</p>` }, box);
        });
      },
    });

    cell(page, {
      title: "Close the cycles",
      prose: `The pairing theorem says the cycles of a product of two proper involutions come in pairs of equal length. Chains can be joined in many ways, but only some give lengths that pair up. Those are the candidates for the product.`,
      call: `candidates = completions(Y)`,
      compute: ({ partial }) => {
        // completions() already tried every way to join the chains and kept the pairable ones.
        const candidates = partial.map((r) => r.candidates);
        const count = candidates.map((c) => c.length);
        return { candidates, count };
      },
      show: (out, W) => {
        W.partial.forEach((r, f) => {
          const box = h("div", { class: "nb-pos" }, out);
          h("h4", { html: `Letters ${f + 1} and ${f + 4}` }, box);
          if (r.tooMany) { h("p", { class: "nb-err", text: `${r.chains.length} chains is too many to try every way of joining them. More messages would shorten the chains.` }, box); return; }
          if (!r.candidates.length) { h("p", { class: "nb-err", text: "No way of closing the chains gives lengths that pair up." }, box); return; }
          h("p", { html: `<b>${plural(r.candidates.length, "candidate")}</b> for the product.` }, box);
          const ul = h("ul", { class: "nb-list" }, box);
          r.candidates.slice(0, 5).forEach((Y) => {
            // A dotted arrow marks a join we chose. The solid arrows were seen in the traffic.
            const cyc = cycles(Y).map((c) => c.map((x) => L(x) + (W.traffic[f][x] === -1 ? "⇢" : "→")).join("").slice(0, -1) + "↺");
            h("li", { html: `lengths <span class="mono">${cycleType(Y).join(" ")}</span><details><summary>the cycles</summary><p class="mono">${cyc.join("<br>")}</p></details>` }, ul);
          });
          if (r.candidates.length > 5) h("li", { text: `and ${r.candidates.length - 5} more` }, ul);
        });
      },
    });

    cell(page, {
      title: "From a product to involutions",
      prose: `Take a candidate product. Match each cycle with a cycle of the same length, and lay one on the other backwards. That is the mirror rule, and every way of doing it gives a pair of involutions ${A_(0)}, ${A_(3)} with the right product. Each pair of cycles of length l can be laid at l alignments. Move the slider through the search space.`,
      call: `for A1 in involutionCandidates(Y): A4 = Y·A1`,
      compute: ({ candidates, position }) => {
        const space = [];
        search: for (const Y of candidates[position])
          for (const A1 of involutionCandidates(Y)) {
            space.push({ Y, A1 });                      // A4 is then Y·A1
            if (space.length === 4000) break search;    // the space can be huge, so we look at the first 4000
          }
        const total = candidates[position].reduce((sum, Y) => sum + countCandidates(Y), 0);
        return { space, total };
      },
      controls: (ctl, changed) => {
        const f = h("label", { class: "nb-field" }, ctl); h("span", { text: "Letters" }, f);
        const sel = h("select", {}, f);
        [0, 1, 2].forEach((k) => h("option", { value: k, text: `${k + 1} and ${k + 4}`, selected: k === W.position }, sel));
        sel.addEventListener("change", () => { W.position = Number(sel.value); W.member = 0; changed(); });
        h("label", { class: "nb-field nb-wide" }, ctl).innerHTML = `<span>Member</span><input type="range" min="0" max="0" value="0" class="nb-slide">`;
        const sl = ctl.querySelector(".nb-slide");
        sl.addEventListener("input", () => { W.member = Number(sl.value); changed(); });
      },
      show: (out, W) => {
        if (!W.space.length) { h("p", { class: "nb-err", text: "There is no candidate product at these letters, so there is nothing to search." }, out); return; }
        const sl = out.parentNode.querySelector(".nb-slide");
        sl.max = W.space.length - 1; W.member = Math.min(W.member, W.space.length - 1); sl.value = W.member;
        const per = W.candidates[W.position].map((Y) => countCandidates(Y));
        h("p", { html: `Search space at letters ${W.position + 1} and ${W.position + 4}: <b>${W.total}</b> pairs${per.length > 1 ? ` (${per.join(" + ")} from the ${per.length} candidate products)` : ""}.` }, out);
        const { Y, A1 } = W.space[W.member], A4 = mul(Y, A1);
        h("p", { html: `Member <b>${W.member + 1}</b> of ${W.space.length}.` }, out);
        const grid = h("div", { class: "nb-pair" }, out);
        [[A1, A_(W.position)], [A4, A_(W.position + 3)]].forEach(([A, nm]) => {
          const b = h("div", {}, grid); b.appendChild(chordCircle(A, { size: 220, title: nm }));
          h("p", { class: "mono nb-cyc", text: cycleString(A) }, b);
        });
        h("p", { html: `${A_(W.position + 3)}${A_(W.position)} equals the product: <b>${equal(mul(A4, A1), Y) ? "yes" : "no"}</b>. Nothing here yet says whether it is the day's pair.` }, out);
      },
    });

    cell(page, {
      title: "Use the keys we know",
      prose: `Suppose the plaintext keys of a few messages are known. A message with key letter k at this position gives ${A_(0)}(k) = c<sub>1</sub> and ${A_(3)}(k) = c<sub>4</sub>, so any pair that disagrees is out. Each position can be filtered on its own. Add keys until each is down to one.`,
      call: `survivors(candidates, known)`,
      compute: ({ day, candidates, known }) => {
        const told = day.order.slice(0, known);           // the messages whose key we are told
        const survived = [0, 1, 2].map((f) => {
          // for message m, the key letter and the two indicator letters at this position
          const facts = told.map((m) => ({ k: day.keys[m][f], c1: day.inds[m][f], c4: day.inds[m][f + 3] }));
          return survivors(candidates[f], facts);          // keep pairs with A1(k) = c1 and A4(k) = c4
        });
        return { told, survived };
      },
      controls: (ctl, changed) => {
        const f = h("label", { class: "nb-field nb-wide" }, ctl); h("span", { text: "Known keys" }, f);
        const sl = h("input", { type: "range", min: 0, max: 12, value: W.known, class: "nb-known" }, f);
        const v = h("b", { text: String(W.known) }, f);
        sl.addEventListener("input", () => { W.known = Number(sl.value); v.textContent = W.known; changed(); });
      },
      show: (out, W) => {
        if (W.told.length) {
          table(out, ["key", "indicator"], W.told.slice(0, 6).map((m) => [W.day.keys[m].map(L).join(""), W.day.inds[m].map(L).join("")]));
          if (W.told.length > 6) h("p", { class: "nbc-more", text: `and ${W.told.length - 6} more` }, out);
        }
        const before = W.candidates.map((cs) => cs.reduce((a, Y) => a + countCandidates(Y), 0));
        const rows = W.survived.map((s, f) => [`${f + 1} and ${f + 4}`, W.partial[f].tooMany ? "-" : String(before[f]), `<span class="${s.found.length === 1 ? "good" : ""}">${W.partial[f].tooMany ? "-" : s.found.length}</span>`]);
        table(out, ["letters", "search space", "left"], rows, "nb-sv");
        const done = W.survived.every((s) => s.found.length === 1);
        if (done) {
          h("p", { html: "<b>One pair left at every position.</b> The six involutions:" }, out);
          const ul = h("ul", { class: "nb-list mono" }, out);
          W.survived.forEach((s, f) => h("li", { text: `${A_(f)} ${cycleString(s.found[0].A1)}` }, ul));
          W.survived.forEach((s, f) => h("li", { text: `${A_(f + 3)} ${cycleString(s.found[0].A4)}` }, ul));
        } else {
          const left = W.survived.map((s, f) => [s, f]).filter(([s]) => s.found.length !== 1);
          if (left.some(([s]) => s.found.length === 0)) h("p", { class: "nb-err", text: "A position has no pair left, so a candidate product was missing." }, out);
          else h("p", { html: `Still ambiguous at letters ${left.map(([, f]) => `${f + 1} and ${f + 4}`).join(", ")}. Add keys.` }, out);
        }
      },
    });

    cell(page, {
      title: "Check against the hidden day",
      prose: `This day was simulated, so the true involutions exist and we can look. A real codebreaker could not. They would check the result against more traffic.`,
      call: `recovered == the day's A1..A6 ?`,
      compute: ({ day, survived }) => {
        const hit = survived.map(({ found }, f) => found.some((x) => equal(x.A1, day.As[f]) && equal(x.A4, day.As[f + 3])));
        return { hit };
      },
      show: (out, W) => {
        const ul = h("ul", { class: "nb-list" }, out);
        W.survived.forEach((s, f) => {
          const hit = W.hit[f];
          const txt = s.found.length === 1 ? (hit ? "recovered, and it is the day's pair." : "recovered, but it is not the day's pair.") : hit ? `the day's pair is among the ${s.found.length} left.` : "the day's pair is not among them.";
          h("li", { html: `Letters ${f + 1} and ${f + 4}: <b class="${hit ? "good" : "bad"}">${txt}</b>` }, ul);
        });
        h("p", { html: `Doing this for every day of two months is the same work again and again. Part 2 starts from the involutions of the days it needs.` }, out);
      },
    });

    // ================================================================ Part 2
    heading(page, "Part 2. From the involutions to the rotors",
      `Now two months. September has rotor order L, M, N and October has N, M, L, so the middle rotor is fixed: the paper's worked case. For each day we are given the plugboard, the ring and ground settings. The six involutions of a day come from Part 1, and here we take them from the simulator to save the repetition. Every cell below uses only what earlier cells found.`);

    cell(page, {
      title: "The data of the two months",
      prose: `A fixed hidden machine, with real Enigma I wirings at 26 letters. We are given a few days: the first day of each month, three September days where the middle rotor turns, two September days with different left settings, and two October days with equal left settings.`,
      call: `days = monthDays();  involutionsOf(day)`,
      compute: () => {
        const phys = physical();                             // the hidden rotors and reflector. The method never reads them.
        const days = monthDays();                            // plugboard, ring and ground settings of the days we are given
        const involutionsOf = (day) => dayData(phys, day);      // the six involutions A1..A6 of a day, and the settings of each press
        return { phys, days, involutionsOf };
      },
      show: (out, W) => {
        const row = (name, d) => [name, d.ground.map(L).join(""), d.ring.map(L).join(""), cycleString(d.S)];
        const { days } = W;
        table(out, ["day", "ground g", "ring r", "plugboard S"], [row("September, day 1", days.sep0), row("October, day 1", days.oct0)]);
        h("p", { html: `Further days: ${days.turnovers.length} turnover days, ${days.bPair.length} + ${days.tPair.length} pair days, and the manual's message.` }, out);
      },
    });

    cell(page, {
      title: "The right rotor N, up to a twist",
      prose: `Peel the plugboard and the shifts off each indicator, giving X<sub>i</sub> = P<sup>x</sup>SA<sub>i</sub>S<sup>−1</sup>P<sup>−x</sup> (Lemma 2.21). While the middle and left rotors stand still, X<sub>i+1</sub> = κX<sub>i</sub>κ<sup>−1</sup> with κ = N<sup>−1</sup>PN. The products give the relations, and κ is the solution that is one cycle (Prop 3.1). Then N is known up to a twist: N = P<sup>r</sup>N<sub>0</sub>.`,
      call: `kappaN, N0 from September day 1 (Prop 3.1)`,
      compute: ({ days, involutionsOf }) => {
        const sep = involutionsOf(days.sep0);                              // A1..A6 and the settings of day 1
        const Xs = peel(sep.As, days.sep0.S, sep.start[2]);             // X_i = P^x S A_i S^-1 P^-x
        const Ys = products(Xs);                                        // X_{i+1} X_i, the relations
        const kappas = kappaStages(Ys).nCycles;                         // solutions of the relations that are one cycle
        if (kappas.length !== 1) throw new Error(`kappa is not unique (${kappas.length} solutions)`);
        const kappaN = kappas[0];
        const N0 = rotorFromKappa(kappaN, 0);                           // the solution with N0(A) = A
        return { sep, kappaN, N0 };
      },
      show: (out, W) => {
        h("p", { html: `Unique solution κ<sub>N</sub> = N<sup>−1</sup>PN: <span class="mono">${cycleString(W.kappaN)}</span>` }, out);
        h("p", { html: `N<sub>0</sub> = <span class="mono">${word(W.N0)}</span>, and N ∈ {P<sup>j</sup>N<sub>0</sub>}.` }, out);
      },
    });

    cell(page, {
      title: "The right rotor of October, L, up to a twist",
      prose: `October has the order N, M, L, so L is the right rotor. The same procedure on October day 1 gives L up to a twist: L = P<sup>t</sup>L<sub>0</sub>.`,
      call: `kappaL, L0 from October day 1 (Prop 3.1)`,
      compute: ({ days, involutionsOf }) => {
        const oct = involutionsOf(days.oct0);
        const Ys = products(peel(oct.As, days.oct0.S, oct.start[2]));
        const kappas = kappaStages(Ys).nCycles;
        if (kappas.length !== 1) throw new Error(`kappa is not unique (${kappas.length} solutions)`);
        const kappaL = kappas[0];
        const L0 = rotorFromKappa(kappaL, 0);
        return { kappaL, L0 };
      },
      show: (out, W) => {
        h("p", { html: `κ<sub>L</sub> = <span class="mono">${cycleString(W.kappaL)}</span>` }, out);
        h("p", { html: `L<sub>0</sub> = <span class="mono">${word(W.L0)}</span>, and L ∈ {P<sup>j</sup>L<sub>0</sub>}.` }, out);
      },
    });

    cell(page, {
      title: "The notches from the days where the test breaks",
      prose: `Test X<sub>i+1</sub> = κX<sub>i</sub>κ<sup>−1</sup> along a day. It fails at the first press where the middle rotor stepped, and since the right rotor moves at every press this gives the notch of the right rotor: n<sub>N</sub> = g<sub>N</sub> + (the last press before the failure) (Prop 5.3).`,
      call: `kappaTest on three September days (Prop 5.3)`,
      compute: ({ days, involutionsOf, kappaN, n }) => {
        const turnovers = days.turnovers.map((day) => {
          const d = involutionsOf(day);
          const holds = kappaTest(d.As, day.S, d.start[2], kappaN);    // does X_{i+1} = kappa X_i kappa^-1 ?
          return { day, d, test: notchesFromTest(holds, day.ground, n) };   // first failure -> turnover and notch
        });
        const nN = turnovers[0].test.nN;
        if (turnovers.some(({ test }) => test.nN !== nN)) throw new Error("the days disagree about the notch");
        return { turnovers, nN };
      },
      show: (out, W) => {
        table(out, ["day", "ground g", "first failure after press", "g<sub>N</sub> + that"],
          W.turnovers.map(({ day, test }, k) => ["ABC"[k], day.ground.map(L).join(""), String(test.fails[0]), `<b>${L(test.nN)}</b>`]));
        h("p", { html: `All three days vote for n<sub>N</sub> = <b>${L(W.nN)}</b>. The notch of N is now known.` }, out);
      },
    });

    cell(page, {
      title: "The middle rotor from the turnovers",
      prose: `On a turnover day the middle rotor steps once between two presses. Peel the plugboard, the shifts and N<sub>0</sub>, and the permutation after the turnover is a conjugate of the one before it, by the same χ = (M*)<sup>−1</sup>PM* on every day, where M* = MP<sup>r</sup> (Prop 5.5). Solve for χ, which is a one-cycle solution, and M* is known up to a twist p.`,
      call: `chi, Ms0 from the turnover days (Prop 5.5)`,
      compute: ({ turnovers, N0 }) => {
        const pairs = turnovers.map(({ day, d, test }) => {
          const j = test.turnoverKey - 2;                              // the press just before the turnover
          return hats(d.As[j], d.As[j + 1], day.S, N0, d.sets[j]);     // [C before, C after]
        });
        const { nCycles } = chiStages(pairs);                          // solve C_after = chi C_before chi^-1 on all days
        if (nCycles.length !== 1) throw new Error(`chi is not unique (${nCycles.length} solutions)`);
        const chi = nCycles[0];
        const Ms0 = rotorFromKappa(chi, 0);                            // M* = P^p Ms0, with Ms0(A) = A
        return { pairs, chi, Ms0 };
      },
      show: (out, W) => {
        h("p", { html: `χ = <span class="mono">${cycleString(W.chi)}</span>` }, out);
        h("p", { html: `M*<sub>0</sub> = <span class="mono">${word(W.Ms0)}</span>, and M* ∈ {P<sup>p</sup>M*<sub>0</sub>}. The twist r of N is not needed for this step.` }, out);
      },
    });

    cell(page, {
      title: "The twist p of the middle rotor",
      prose: `For each candidate p, build B*(p) on two September days with different left settings. With the right p it is P<sup>−t</sup>RP<sup>t</sup> on both, so the two agree. With a wrong p they do not (Method 5.8).`,
      call: `the p for which B*(p) agrees on two days (Method 5.8)`,
      compute: ({ days, involutionsOf, L0, Ms0, N0, n }) => {
        const two = days.bPair.map((day) => ({ day, ...involutionsOf(day) }));   // two days, different left setting z
        const agree = Array.from({ length: n }, (_, p) => {
          const [B1, B2] = two.map(({ day, As, sets }) => Bstar(p, As[0], day.S, L0, Ms0, N0, sets[0]));
          return equal(B1, B2);                                            // do both days give the same B*(p)?
        });
        if (agree.filter(Boolean).length !== 1) throw new Error("p is not unique, so use more days");
        return { agree, p: agree.indexOf(true) };
      },
      show: (out, W) => {
        const strip = h("div", { class: "nb-chips" }, out);
        W.agree.forEach((ok, p) => h("span", { class: "nb-chip" + (ok ? " good" : ""), text: String(p), title: ok ? `p = ${p}: the days agree` : `p = ${p}: they differ` }, strip));
        h("p", { html: `Only <b>p = ${W.p}</b> makes the two days agree. So M* = P<sup>${W.p}</sup>M*<sub>0</sub>, and M = M*P<sup>−r</sup>.` }, out);
      },
    });

    // ================================================================ Part 3
    heading(page, "Part 3. The machine",
      `The twist r of N is still open, and two months cannot fix it. Each value of r gives a whole machine, and they all fit the data. Then a message in a third rotor order picks one.`);

    cell(page, {
      title: "A machine for every r",
      prose: `For each r we have N = P<sup>r</sup>N<sub>0</sub> and M = P<sup>p</sup>M*<sub>0</sub>P<sup>−r</sup>. In October, find the twist t of L with two days that have equal left settings, so L = P<sup>t</sup>L<sub>0</sub> (Method 5.6). Last, peel all the rotors off one September day to get the reflector R.`,
      call: `machines = [N, M, L, R for r = 0..25]`,
      compute: ({ days, involutionsOf, sep, N0, Ms0, L0, p, n }) => {
        const two = days.tPair.map((day) => ({ day, ...involutionsOf(day) }));    // two October days, equal z
        const machines = [];
        for (let r = 0; r < n; r++) {
          const N = mul(shift(n, r), N0);
          const M = mul(shift(n, p), Ms0, shift(n, -r));
          // the t for which B(t) agrees on both days (Method 5.6)
          const t = [...Array(n).keys()].find((t) => {
            const [B1, B2] = two.map(({ day, As, sets }) => Bright(t, As[0], day.S, M, L0, sets[0]));
            return equal(B1, B2);
          });
          if (t === undefined) throw new Error(`no twist t for r = ${r}`);
          const Lr = mul(shift(n, t), L0);
          const R = reflectorFrom({ left: Lr, middle: M, right: N }, sep.As[0], days.sep0.S, sep.sets[0]);
          machines.push({ r, t, N, M, L: Lr, R });
        }
        return { machines };
      },
      show: (out, W) => {
        const c = W.machines, d = c.map((x) => (x.t - x.r + n) % n);
        h("p", { html: `${c.length} machines, one for each r. The twist of L follows r: t − r = <b>${d.every((v) => v === d[0]) ? d[0] : "not constant"}</b> for every r (mod ${n}), as Table 1 of the paper says.` }, out);
        const w = wide(out);
        table(w, ["r", "t", "N", "M", "L", "R"], c.map((x) => [x.r, x.t, word(x.N), word(x.M), word(x.L), n === 26 ? word(x.R) : cycleString(x.R)]), "nb-wire");
      },
    });

    cell(page, {
      title: "Check every machine against every day",
      prose: `Theorem 5.1(b): turning N by r is undone by turning the other rotors and the reflector, in both rotor orders at once. So each of the machines should give the same permutation at every key press of every day we have.`,
      call: `reproduces(machine, day) for every day`,
      compute: ({ machines, phys, days }) => {
        const used = [days.sep0, days.oct0, ...days.turnovers, ...days.bPair, ...days.tPair];
        // the notches are known from the data (the notch of N from above), the machine's other fields are the candidate's
        const fits = machines.map((c) => used.every((day) => reproduces(c, phys, day)));
        return { used, fits };
      },
      show: (out, W) => {
        const ok = W.fits.filter(Boolean).length;
        h("p", { html: `<b class="${ok === W.fits.length ? "good" : "bad"}">${ok} of ${W.fits.length}</b> machines reproduce all ${W.used.length} days. The data of two months cannot tell them apart.` }, out);
      },
    });

    cell(page, {
      title: "The manual's message picks one",
      prose: `The 1930 operating manual gave a worked example in a third rotor order. Type its plaintext on every candidate, in that order, with the notches known so far. Only one machine gives the printed ciphertext (Method 5.9).`,
      call: `encipher(plaintext) on each machine, compare`,
      compute: ({ machines, phys, days }) => {
        const T = days.test;
        const [a, b, c] = T.order;                                        // the manual's order, e.g. II, I, III
        const typeOn = (m) => {
          const rotor = { L: m.L, M: m.M, N: m.N };
          const e = new Enigma({ L: rotor[a], M: rotor[b], N: rotor[c], R: m.R, S: T.S, ring: T.ring, ground: T.ground,
            notches: { L: phys.notches[a], M: phys.notches[b], N: phys.notches[c] } });
          return toString(e.encrypt(fromString(T.plain)));
        };
        const outputs = machines.map(typeOn);
        const winners = machines.filter((_, i) => outputs[i] === T.cipher);
        return { T, outputs, winners };
      },
      show: (out, W) => {
        const { T } = W;
        h("p", { html: `Order (${T.order.join(", ")}), rings ${T.ring.map(L).join("")}, windows ${T.ground.map(L).join("")}.<br>Plaintext <span class="mono">${T.plain}</span><br>Ciphertext <span class="mono">${T.cipher}</span>` }, out);
        const w = wide(out);
        table(w, ["r", "output"], W.outputs.map((o, i) => [W.machines[i].r, [...o].map((ch, j) => `<span class="${ch === T.cipher[j] ? "good" : "bad"}">${ch}</span>`).join("")]), "nb-wire");
        h("p", { html: W.winners.length === 1 ? `Only <b>r = ${W.winners[0].r}</b> gives the ciphertext.` : `<span class="nb-err">${W.winners.length} machines give the ciphertext, so this message does not decide.</span>` }, out);
      },
    });

    cell(page, {
      title: "Compare with the hidden machine",
      prose: `The machine was hidden, so we can now look. A codebreaker would have confirmed it by reading the real traffic of other days.`,
      call: `winner == the hidden machine ?`,
      compute: ({ winners, phys }) => {
        const [win] = winners;
        const same = ["N", "M", "L", "R"].map((k) => equal(win[k], phys[k]));   // each recovered wiring against the real one
        return { win, same };
      },
      show: (out, W) => {
        const names = ["N", "M", "L", "R"];
        table(out, ["", "recovered", "equal"], names.map((k, i) => [`${k}`, `<span class="mono">${k === "R" && n === 10 ? cycleString(W.win[k]) : word(W.win[k])}</span>`, `<b class="${W.same[i] ? "good" : "bad"}">${W.same[i] ? "yes" : "no"}</b>`]));
        h("p", { html: `Twists: r = ${W.win.r} for N, t = ${W.win.t} for L. ${W.same.every(Boolean) ? "<b class='good'>Every rotor and the reflector are recovered.</b>" : "<b class='bad'>Something differs.</b>"} The paper's Section 6 does exactly this on Enigma I and recovers rotors I, II, III and reflector A.` }, out);
      },
    });
  }

  build();
  document.addEventListener("sizechange", build);
}
