// Chapter 3: split each product into its two proper involutions.
// Pairing theorem: cycles come in equal-length pairs. Mirror rule: A_i maps a cycle onto its partner
// backwards, at one of l alignments. Lazy keys (a letter typed three times) pin the alignments down.
import { signal } from "../lib/bus.js";
import { ALPHABET, mul, equal, cycleString, productFromTraffic, pairCycles, involutionFromAlignment, alignmentFor } from "../../engine/index.js";
import { s, h, tween, clear } from "../lib/svg.js";
import { size, hiddenDay } from "../lib/machines.js";

const sub = (i) => `<sub>${i}</sub>`;
const mod = (a, k) => ((a % k) + k) % k;
const NAMES = [[1, 4], [2, 5], [3, 6]];

// Follow A1, A4, A1, A4, ... from a letter: the swaps form a closed chain a1 a2 ... a2k.
// A4A1 jumps two beads at a time, so the odd beads form one k-cycle and the even beads another,
// running the other way. That is the pairing theorem.
function chainPanel(root, n, X, Y) {
  const p = h("div", { class: "panel" }, root);
  h("h3", { text: "Why the cycles pair up" }, p);
  h("p", { class: "caption", html: `Suppose we knew A${sub(1)} and A${sub(4)} (here, the hidden machine's). Start at a letter and follow its A${sub(1)} swap, then the A${sub(4)} swap of where you land, and so on. The swaps form a closed necklace a${sub(1)}a${sub(2)}&hellip;a${sub("2k")}. Each press of A${sub(4)}A${sub(1)} jumps two beads, so the odd beads make one k-cycle and the even beads another, running backwards. This is the picture behind Lemma 2 in Shah and Agarwal's note on Rejewski's theorem.` }, p);
  const ctl = h("div", { class: "row ui" }, p);
  h("span", { text: "Start at" }, ctl);
  const sel = h("select", {}, ctl);
  for (let i = 0; i < n; i++) h("option", { value: i, text: ALPHABET[i] }, sel);
  const bOdd = h("button", { class: "primary", text: "Trace from a\u2081" }, ctl);
  const bEven = h("button", { text: "Trace from a\u2082" }, ctl);
  const box = h("div", { class: "chain" }, p);
  const outs = [h("p", { class: "ui", style: "margin:0.25rem 0" }, p), h("p", { class: "ui", style: "margin:0.25rem 0" }, p)];
  let out = outs[0];
  let chain = [], beads = [], pos = [], svg, token;
  function draw() {
    clear(box); outs.forEach((o) => { o.innerHTML = ""; }); out = outs[0];
    chain = [Number(sel.value)];
    for (;;) {
      const last = chain[chain.length - 1];
      const nxt = (chain.length % 2 === 1 ? X : Y)[last];
      if (nxt === chain[0]) break;
      chain.push(nxt);
    }
    const L = chain.length, cx = 340, cy = 150, R = Math.min(120, 22 * L);
    svg = s("svg", { viewBox: `0 0 680 300`, role: "img", "aria-label": "Necklace of alternating swaps" }, box);
    pos = chain.map((_, j) => { const a = -Math.PI / 2 + (2 * Math.PI * j) / L; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    chain.forEach((_, j) => {
      const [x1, y1] = pos[j], [x2, y2] = pos[(j + 1) % L];
      const isX = j % 2 === 0;
      s("line", { x1, y1, x2, y2, stroke: isX ? "var(--fwd)" : "var(--back)", "stroke-width": 3, "stroke-dasharray": isX ? "" : "6 4" }, svg);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, ox = (mx - cx) * 0.18, oy = (my - cy) * 0.18;
      s("text", { x: mx + ox, y: my + oy, "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--sans)", "font-size": 11, fill: isX ? "var(--fwd)" : "var(--back)", text: isX ? "A\u2081" : "A\u2084" }, svg);
    });
    beads = chain.map((c, j) => {
      const g = s("g", {}, svg);
      s("circle", { cx: pos[j][0], cy: pos[j][1], r: 15, fill: "var(--card)", stroke: "var(--faint)", "stroke-width": 2 }, g);
      s("text", { x: pos[j][0], y: pos[j][1], "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--mono)", "font-size": 14, fill: "var(--ink)", text: ALPHABET[c] }, g);
      const [lx, ly] = [cx + (pos[j][0] - cx) * 1.28, cy + (pos[j][1] - cy) * 1.28];
      s("text", { x: lx, y: ly, "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--sans)", "font-size": 10, fill: "var(--muted)", text: `a${j + 1}` }, svg);
      return g;
    });
    token = s("circle", { r: 6, fill: "var(--accent)", opacity: 0 }, svg);
    if (L === 2) out.innerHTML = `A${sub(1)} and A${sub(4)} share the swap (${ALPHABET[chain[0]]}${ALPHABET[chain[1]]}), so A${sub(4)}A${sub(1)} fixes both: a pair of 1-cycles.`;
  }
  async function trace(start) {
    if (chain.length === 2) return;
    bOdd.disabled = bEven.disabled = true;
    out = outs[start];
    const L = chain.length, cyc = [];
    let j = start;
    token.setAttribute("opacity", 1);
    do {
      cyc.push(chain[j]);
      beads[j].querySelector("circle").setAttribute("stroke", start === 0 ? "var(--c1)" : "var(--c2)");
      // A1 first, then A4: from an odd bead (index even) that is +1, +1; from an even bead it is -1, -1.
      const dir = j % 2 === 0 ? 1 : -1;
      for (let step = 0; step < 2; step++) {
        const a = pos[j], b = pos[(j + dir + L) % L];
        await tween(260, (t) => { token.setAttribute("cx", a[0] + (b[0] - a[0]) * t); token.setAttribute("cy", a[1] + (b[1] - a[1]) * t); });
        j = (j + dir + L) % L;
      }
      out.innerHTML = `A${sub(4)}A${sub(1)} contains (${cyc.map((c) => ALPHABET[c]).join(" ")}${j === start ? "" : " &hellip;"})`;
    } while (j !== start);
    token.setAttribute("opacity", 0);
    out.innerHTML += ` &mdash; a ${cyc.length}-cycle. ${start === 0 ? "Now trace from a<sub>2</sub>: the even beads give the partner cycle, same length, opposite direction." : "Same length as the odd beads' cycle, opposite direction."}`;
    bOdd.disabled = bEven.disabled = false;
  }
  sel.addEventListener("change", draw);
  bOdd.addEventListener("click", () => trace(0));
  bEven.addEventListener("click", () => trace(1));
  draw();
}

export function mountCh3(root) {
  function build() {
    clear(root);
    const { n, inds, As } = hiddenDay();
    const Ys = [0, 1, 2].map((i) => productFromTraffic(inds, n, i));
    const P = Ys.map((Y) => pairCycles(Y));
    const align = P.map((pairs) => pairs.map(() => 0));
    const locked = P.map((pairs) => pairs.map(() => null));   // guess that fixed it, or null
    const guesses = [];
    let tab = 0;

    // ---- Why the cycles pair up (Lemma 2 of Shah and Agarwal's note on Rejewski's theorem) --
    chainPanel(root, n, As[0], As[3]);

    // ---- Mirror rule ------------------------------------------------------------------------
    const p0 = h("div", { class: "panel" }, root);
    h("h3", { text: "Step 1. The mirror rule" }, p0);
    h("p", { class: "caption", html: `Since A${sub(1)} and A${sub(4)} each swap letters in pairs, A${sub(1)}(A${sub(4)}A${sub(1)})A${sub(1)} = A${sub(1)}A${sub(4)} = (A${sub(4)}A${sub(1)})<sup>−1</sup>. So A${sub(1)} carries each cycle onto a cycle of the same length running the other way: the cycles pair up (the pairing theorem), and A${sub(1)} is a set of rungs between partners. Turn the right ring: each position is a different A${sub(1)}, and every one gives the same product.` }, p0);
    const tabs = h("div", { class: "tabs" }, p0);
    const tabBtns = [0, 1, 2].map((i) => h("button", { html: `A${sub(NAMES[i][1])}A${sub(NAMES[i][0])}`, onclick: () => { tab = i; drawTab(); } }, tabs));
    const pairBox = h("div", {}, p0);
    const result = h("div", { class: "perms", style: "margin-top:0.75rem" }, p0);
    const countTxt = h("p", { class: "ui" }, p0);

    function choicesLeft() {
      let c = 1n;
      P.forEach((pairs, i) => pairs.forEach(({ C }, p) => { if (!locked[i][p]) c *= BigInt(C.length); }));
      return c;
    }

    let rowsState = [];
    function drawTab() {
      tabBtns.forEach((b, i) => b.classList.toggle("on", i === tab));
      clear(pairBox);
      rowsState = P[tab].map((pair, p) => drawPair(pair, p));
      updateResult();
    }

    function drawPair({ C, D }, p) {
      const l = C.length;
      const row = h("div", { class: "pairrow" }, pairBox);
      const ctl = h("div", { class: "row ui" }, row);
      h("span", { text: `Pair of ${l}-cycle${l > 1 ? "s" : ""}` }, ctl);
      const prev = h("button", { text: "◀", "aria-label": "Turn back" }, ctl);
      const lab = h("span", {}, ctl);
      const next = h("button", { text: "▶", "aria-label": "Turn forward" }, ctl);
      const lock = h("span", { class: "locked" }, ctl);
      const fs = n === 10 ? 14 : 11;
      const r = l === 1 ? 0 : Math.max(30, (l * (n === 10 ? 70 : 30)) / (2 * Math.PI));
      const H = 2 * r + 2 * fs + 20, cxL = 340 - r - 70, cxR = 340 + r + 70, cy = H / 2;
      const svg = s("svg", { viewBox: `0 0 680 ${H}`, role: "img", "aria-label": `Rungs of A between two ${l}-cycles` }, row);
      const th = (i) => -Math.PI / 2 + (2 * Math.PI * (i + 0.25)) / l;   // offset: no two letters share a height
      // Rungs: fixed, horizontal, between mirror positions.
      const rungs = C.map((_, i) => {
        const x1 = cxL + r * Math.cos(th(i)), x2 = cxR - r * Math.cos(th(i)), y = cy + r * Math.sin(th(i));
        return s("line", { x1: x1 + fs * 0.9, y1: y, x2: x2 - fs * 0.9, y2: y, stroke: "var(--fwd)", "stroke-width": 1.6, opacity: 0.8 }, svg);
      });
      if (l > 1) {
        s("circle", { cx: cxL, cy, r, fill: "none", stroke: "var(--c1)", opacity: 0.5 }, svg);
        s("circle", { cx: cxR, cy, r, fill: "none", stroke: "var(--c1)", opacity: 0.5 }, svg);
      }
      const marks = s("g", {}, svg);
      C.forEach((c, i) => {
        const x = cxL + r * Math.cos(th(i)), y = cy + r * Math.sin(th(i));
        s("circle", { cx: x, cy: y, r: fs * 0.9, fill: "var(--card)", stroke: "var(--c1)" }, svg);
        s("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--mono)", "font-size": fs, fill: "var(--ink)", text: ALPHABET[c] }, svg);
      });
      const right = D.map((d) => {
        const g = s("g", {}, svg);
        s("circle", { r: fs * 0.9, fill: "var(--accent-bg)", stroke: "var(--accent)" }, g);
        s("text", { "text-anchor": "middle", "dominant-baseline": "central", "font-family": "var(--mono)", "font-size": fs, fill: "var(--accent)", text: ALPHABET[d] }, g);
        return g;
      });
      // d_j sits opposite c_(s-j): at the mirror of angle th(s - j).
      const place = (sv) => {
        D.forEach((_, j) => {
          const a = th(sv - j);
          right[j].setAttribute("transform", `translate(${cxR - r * Math.cos(a)},${cy + r * Math.sin(a)})`);
        });
        clear(marks);
        if (l > 1) for (let j = 0; j < l; j++) {
          // Direction marks: left ring runs clockwise, right ring the other way.
          const aL = th(j + 0.5), aR = th(sv - j - 0.5);
          const mk = (x, y, deg) => s("path", { d: "M-3,-3 L3,0 L-3,3", fill: "none", stroke: "var(--c1)", "stroke-width": 1.4, transform: `translate(${x},${y}) rotate(${deg})` }, marks);
          mk(cxL + r * Math.cos(aL), cy + r * Math.sin(aL), (aL * 180) / Math.PI + 90);
          mk(cxR - r * Math.cos(aR), cy + r * Math.sin(aR), 90 - (aR * 180) / Math.PI);
        }
      };
      let cur = align[tab][p];
      place(cur);
      const t = tab;
      const set = (v, animate = true) => {
        const target = mod(v, l);
        let d = target - cur; if (d > l / 2) d -= l; if (d < -l / 2) d += l;
        const from = cur;
        cur = target; align[t][p] = target;
        tween(animate ? 160 * Math.abs(d) + 120 : 0, (u) => place(from + d * u)).then(() => place(target));
        refreshCtl(); updateResult();
      };
      const refreshCtl = () => {
        lab.textContent = l === 1 ? "only one way" : `position ${cur + 1} of ${l}`;
        const g = locked[t][p];
        prev.disabled = next.disabled = l === 1 || !!g;
        lock.textContent = g ? `fixed by guess ${g}` : "";
      };
      prev.addEventListener("click", () => set(cur - 1));
      next.addEventListener("click", () => set(cur + 1));
      refreshCtl();
      return { set, refreshCtl };
    }

    function updateResult() {
      clear(result);
      const [a, b] = NAMES[tab];
      const A1 = involutionFromAlignment(P[tab], align[tab], n);
      h("span", { class: "lab", html: `A${sub(a)}` }, result); h("span", { text: cycleString(A1) }, result);
      h("span", { class: "lab", html: `A${sub(b)}` }, result); h("span", { text: cycleString(mul(Ys[tab], A1)) }, result);
      const c = choicesLeft();
      countTxt.innerHTML = c === 1n ? `<span class="ok">Every alignment in all three products is fixed.</span>` : `Choices still open across all three products: <b>${c}</b>`;
      if (c === 1n) signal("ch3:solved");
      if (c === 1n && !decodeBox.firstChild) showDecode();
    }

    // ---- Lazy keys --------------------------------------------------------------------------
    const p1 = h("div", { class: "panel" }, root);
    h("h3", { text: "Step 2. Guess a lazy key" }, p1);
    h("p", { class: "caption", html: `Operators often typed the same letter three times as their key. Guessing that an intercept came from key XXX says A${sub(1)}(X) = 1st letter, A${sub(2)}(X) = 2nd, A${sub(3)}(X) = 3rd: one rung in each product, which fixes that pair's ring. Pick an intercept, then a letter. Impossible guesses are refused, with the reason.` }, p1);
    const chips = h("div", { class: "inds" }, p1);
    let sel = -1;
    const chipEls = inds.map((c, j) => h("button", { class: "ind", text: `${ALPHABET[c[0]]}${ALPHABET[c[1]]}${ALPHABET[c[2]]} ${ALPHABET[c[3]]}${ALPHABET[c[4]]}${ALPHABET[c[5]]}`, onclick: () => select(j) }, chips));
    const lrow = h("div", { class: "row ui", style: "margin-top:0.75rem" }, p1);
    h("span", { text: "Key is" }, lrow);
    const letters = h("div", { class: "letters" }, lrow);
    const letterBtns = Array.from({ length: n }, (_, x) => h("button", { text: ALPHABET[x].repeat(3), onclick: () => guess(x) }, letters));
    const r2 = h("div", { class: "row", style: "margin-top:0.5rem" }, p1);
    const hintBtn = h("button", { text: "Show which guesses are possible", onclick: () => { hinting = !hinting; hintBtn.textContent = hinting ? "Hide possible guesses" : "Show which guesses are possible"; markLetters(); } }, r2);
    h("button", { text: "Start over", onclick: () => { build(); signal("ch3:restart"); } }, r2);
    let hinting = false;
    const msg = h("div", { class: "ui", style: "min-height:2.6rem;margin-top:0.5rem" }, p1);
    const log = h("div", { class: "log" }, p1);
    const decodeBox = h("div", {}, root);

    // What guessing key xxx for intercept j would do; { ok, fixes, reason }.
    function evaluate(j, x) {
      const c = inds[j];
      const fixes = [];
      for (let i = 0; i < 3; i++) {
        const a = alignmentFor(P[i], x, c[i]);
        const [lo, hi] = NAMES[i];
        if (!a) return { ok: false, reason: `${ALPHABET[x]} and ${ALPHABET[c[i]]} are not in partner cycles of A${sub(hi)}A${sub(lo)}, so A${sub(lo)} cannot swap them.` };
        if (locked[i][a.pair] && align[i][a.pair] !== a.s) return { ok: false, reason: `It contradicts guess ${locked[i][a.pair]} in A${sub(hi)}A${sub(lo)}.` };
        fixes.push({ i, ...a });
      }
      return { ok: true, fixes };
    }

    function select(j) {
      sel = j;
      chipEls.forEach((b, k) => b.classList.toggle("sel", k === j));
      msg.innerHTML = "";
      markLetters();
    }

    function markLetters() {
      letterBtns.forEach((b, x) => {
        const ev = sel >= 0 && hinting ? evaluate(sel, x) : null;
        b.classList.toggle("no", !!ev && !ev.ok);
        b.classList.toggle("maybe", !!ev && ev.ok);
      });
    }

    function guess(x) {
      if (sel < 0) { msg.innerHTML = `<span class="bad">Pick an intercept first.</span>`; return; }
      const c = inds[sel];
      const word = `${ALPHABET[c[0]]}${ALPHABET[c[1]]}${ALPHABET[c[2]]}`;
      const ev = evaluate(sel, x);
      if (!ev.ok) { msg.innerHTML = `<span class="bad">Key ${ALPHABET[x].repeat(3)} for ${word}&hellip; is impossible.</span> ${ev.reason}`; return; }
      const label = guesses.length + 1;
      let newly = 0;
      for (const f of ev.fixes) {
        if (!locked[f.i][f.pair]) newly++;
        locked[f.i][f.pair] = locked[f.i][f.pair] || label;
        align[f.i][f.pair] = f.s;
      }
      if (newly) signal("ch3:locked", { newly });
      guesses.push(`${label}: ${word}&hellip; from ${ALPHABET[x].repeat(3)}`);
      log.innerHTML = guesses.join(" &nbsp;&middot;&nbsp; ");
      msg.innerHTML = newly ? `<span class="ok">Consistent.</span> It fixed ${newly} ring${newly > 1 ? "s" : ""}.` : `Consistent, but it fixed nothing new.`;
      drawTab();
      markLetters();
    }

    function showDecode() {
      const p2 = h("div", { class: "panel fade-in" }, decodeBox);
      h("h3", { text: "Step 3. Read every key" }, p2);
      const A = [0, 1, 2].map((i) => involutionFromAlignment(P[i], align[i], n));
      h("p", { class: "caption", html: `With A${sub(1)}, A${sub(2)}, A${sub(3)} fixed, every key is k = A${sub(1)}(1st) A${sub(2)}(2nd) A${sub(3)}(3rd). If the guesses were right, the lazy keys stand out.` }, p2);
      const box = h("div", { class: "keys-out" }, p2);
      inds.forEach((c) => {
        const k = [0, 1, 2].map((i) => A[i][c[i]]);
        h("span", { class: k[0] === k[1] && k[1] === k[2] ? "lazy" : "", text: k.map((v) => ALPHABET[v]).join("") }, box);
      });
      const all = [0, 1, 2].flatMap((i) => [A[i], mul(Ys[i], A[i])]);
      const order = [0, 2, 4, 1, 3, 5];                  // all = [A1, A4, A2, A5, A3, A6]
      const right = order.every((k, j) => equal(all[k], As[j]));
      signal("ch3:decoded", { right });
      h("p", { class: "ui", html: right
        ? `<span class="ok">These are the six letter involutions A${sub(1)}&hellip;A${sub(6)} of the hidden machine.</span> Chapter 4 starts from them.`
        : `<span class="bad">Not the right machine:</span> one of your guesses was wrong, even though nothing contradicted it. Press Start over.` }, p2);
    }

    drawTab();
  }
  build();
  document.addEventListener("sizechange", build);
}
