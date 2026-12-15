// Chapter 1: an Enigma you can type on. The rotors step, the current is traced through
// S, N, M, L, R and back, and the formula (eq. 4) updates with the rotor positions.
import { Enigma, ALPHABET } from "../../engine/index.js";
import { s, h, tween, drawOn, clear } from "../lib/svg.js";
import { machine, size, demoKey } from "../lib/machines.js";
import { pow } from "../lib/math.js";
import { signal } from "../lib/bus.js";
import { layoutRows, layoutName } from "../lib/layout.js";
import { drumStack } from "../lib/drums.js";

const mod = (a, n) => ((a % n) + n) % n;
const ROTOR_SLOT = { L: 0, M: 1, N: 2 };       // index into settings (z, y, x)
const SETTING = ["z", "y", "x"];

export function mountCh1(root) {
  let e, n, sp, top, X, Y, blocks, svg, wires, pathF, pathB, ui, queue = Promise.resolve(), inView = false;

  new IntersectionObserver(([en]) => { inView = en.isIntersecting; }).observe(root);
  document.addEventListener("keydown", (ev) => {
    if (!(svg && svg.isConnected && svg.getBoundingClientRect().width > 0) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ALPHABET.indexOf(ev.key.toUpperCase());
    if (k >= 0 && k < n && ev.target === document.body) { ev.preventDefault(); press(k); }
  });

  const yOf = (p) => top + (p + 0.5) * sp;

  function build() {
    clear(root);
    n = size.n;
    e = new Enigma(machine(demoKey()));
    sp = n === 10 ? 30 : 15;
    top = 30;
    blocks = { R: [40, 100], L: [150, 250], M: [300, 400], N: [450, 550], S: [600, 650] };
    const W = 760, H = top + n * sp + 34;
    ui = {};

    h("p", { html: `Press a key (click, or type on your keyboard). Before the current flows, the rotors turn: the right one always, the others sometimes. Then the current runs <b>keyboard &rarr; plugboard S &rarr; N &rarr; M &rarr; L &rarr; reflector R &rarr; back through L, M, N &rarr; plugboard &rarr; lamp</b>. The reflector sends it back, so the lamp is never the letter you typed, and if A lights B then B would light A.` }, root);

    // Rotor windows.
    h("p", { class: "caption", style: "text-align:center;margin:0.5rem 0 0.25rem", html: `<b>Windows</b>: the letter you see on top of each rotor is the <b>ground setting</b> (Grundstellung). The operator turns it by hand to start a message.` }, root);
    // The simulator itself is an instrument panel (no heading, so it stays in the first group).
    const sim = h("div", { class: "panel sim" }, root);
    const wins = h("div", { class: "windows" }, sim);
    ui.wins = {};
    for (const r of ["L", "M", "N"]) {
      const w = h("div", { class: "win" }, wins);
      h("div", { text: { L: "left L", M: "middle M", N: "right N" }[r] }, w);
      h("button", { text: "▲", "aria-label": `Turn ${r} back`, onclick: () => setGround(r, -1) }, w);
      const face = h("div", { class: "face" }, w);
      h("button", { text: "▼", "aria-label": `Turn ${r} forward`, onclick: () => setGround(r, 1) }, w);
      const note = r === "L" ? "has no notch role" : `notch at ${ALPHABET[e.notches[r]]}: turns ${r === "N" ? "M" : "L"}`;
      h("div", { text: note }, w);
      ui.wins[r] = { w, face };
    }
    ui.next = h("p", { class: "caption dupe", style: "text-align:center;margin:0" }, sim);

    // Machine diagram.
    const box = h("div", { class: "machine" }, sim);
    svg = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Signal path through the Enigma" }, box);
    const defs = s("defs", {}, svg);
    const labels = { R: "R", L: "L", M: "M", N: "N", S: "S" };
    const sub = { R: "reflector", L: "left", M: "middle", N: "right", S: "plugboard" };
    ui.blk = {};
    wires = {};
    for (const [b, [x0, x1]] of Object.entries(blocks)) {
      const g = s("g", { class: "blk" }, svg);
      ui.blk[b] = g;
      s("rect", { x: x0, y: top - 6, width: x1 - x0, height: n * sp + 12, rx: 8, fill: "var(--card)", stroke: "var(--faint)" }, g);
      s("text", { x: (x0 + x1) / 2, y: top - 14, "text-anchor": "middle", "font-family": "var(--sans)", "font-size": 14, "font-weight": 600, fill: "var(--ink)", text: labels[b] }, g);
      const pos = s("text", { x: (x0 + x1) / 2, y: top + n * sp + 24, "text-anchor": "middle", "font-family": "var(--mono)", "font-size": 12, fill: "var(--muted)", text: sub[b] }, g);
      if (b in ROTOR_SLOT) {
        const clip = s("clipPath", { id: `clip-${b}` }, defs);
        s("rect", { x: x0, y: top, width: x1 - x0, height: n * sp }, clip);
        const wg = s("g", { "clip-path": `url(#clip-${b})` }, g);
        wires[b] = { pos, lines: Array.from({ length: n }, () => [s("line", { class: "wire" }, wg), s("line", { class: "wire" }, wg)]) };
      }
      if (b === "S") {
        for (let i = 0; i < n; i++) s("line", { x1: x1, y1: yOf(i), x2: x0, y2: yOf(e.S[i]), stroke: "var(--faint)", "stroke-width": 1.2 }, g);
      }
      if (b === "R") {
        for (let a = 0; a < n; a++) {
          const c = e.R[a];
          if (c < a) continue;
          const bend = x1 - 8 - Math.min(48, (c - a) * sp * 0.22);
          s("path", { d: `M${x1},${yOf(a)} C${bend},${yOf(a)} ${bend},${yOf(c)} ${x1},${yOf(c)}`, fill: "none", stroke: "var(--faint)", "stroke-width": 1.2 }, g);
        }
      }
    }
    // Contacts and letters on the keyboard side.
    for (let i = 0; i < n; i++) {
      s("line", { x1: blocks.S[1], y1: yOf(i), x2: 700, y2: yOf(i), stroke: "var(--line)" }, svg);
      s("text", { x: 712, y: yOf(i), "dominant-baseline": "central", "font-family": "var(--mono)", "font-size": n === 10 ? 15 : 11, fill: "var(--muted)", text: ALPHABET[i] }, svg);
    }
    pathF = s("path", { fill: "none", stroke: "var(--fwd)", "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    pathB = s("path", { fill: "none", stroke: "var(--back)", "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    const leg = h("div", { class: "legend" }, box);
    h("span", { html: '<i style="background:var(--fwd)"></i>in, through S, N, M, L to R' }, leg);
    h("span", { html: '<i style="background:var(--back)"></i>back out to the lamp' }, leg);

    // Keyboard, lamps, tape.
    const keys = h("div", { class: "keys" }, sim);
    const lamps = h("div", { class: "lamps" }, sim);
    ui.lamps = [];
    for (const row of layoutRows(n)) {
      const kr = h("div", { class: "krow" }, keys), lr = h("div", { class: "krow" }, lamps);
      for (const i of row) { h("button", { text: ALPHABET[i], onclick: () => press(i) }, kr); ui.lamps[i] = h("div", { class: "lamp", text: ALPHABET[i] }, lr); }
    }
    h("p", { class: "caption", style: "text-align:center", html: `Keys above, lamps below, in ${layoutName(n)} order${n === 26 ? " (the real Enigma used QWERTZ)" : ", a layout made up for this alphabet"}. The layout is only decoration: inside the machine the 26 contacts are wired in alphabetical order, as in the diagram.` }, root);
    const tp = h("div", { class: "panel ui" }, root);
    const r1 = h("div", { class: "row" }, tp);
    h("span", { text: "Typed", style: "width:4.5rem;color:var(--muted)" }, r1);
    ui.tin = h("span", { class: "tape" }, r1);
    const r2 = h("div", { class: "row" }, tp);
    h("span", { text: "Lit", style: "width:4.5rem;color:var(--muted)" }, r2);
    ui.tout = h("span", { class: "tape" }, r2);
    h("button", { text: "Reset", style: "margin-top:8px", onclick: () => { queue = queue.then(build); } }, tp);

    // Ground and ring settings, in 3D.
    const sp1 = h("div", { class: "panel" }, root);
    h("h3", { text: "Ground setting and ring setting" }, sp1);
    h("p", { html: `Each rotor is a drum with two layers. The <b>core</b> holds the wiring and has numbered contacts (small numbers, A = 0). The <b>ring</b> is a loose band with the letters (big) and a notch. Two things are set by hand before a message:` }, sp1);
    h("ul", { class: "steps", html: `<li><b>Ground setting</b> (<i>Grundstellung</i>, the window letter G): which letter of the ring is showing in the window. Turn a rotor with &#9650;&#9660;.</li><li><b>Ring setting</b> (<i>Ringstellung</i>, r): how far the ring is turned on the core. It changes which contact sits behind which letter.</li>` }, sp1);
    h("p", { html: `What the wiring really feels is the contact at the window, the <b>absolute setting</b> <b>x = G &minus; r</b>. That x is the number in the equation below. So two different (G, r) pairs with the same G &minus; r encrypt identically.` }, sp1);
    const dbox = h("div", {}, sp1);
    ui.drums = drumStack(dbox, { n, notches: e.notches });
    const rc = h("div", { class: "rotctl" }, sp1);
    ui.rc = {};
    for (const r of ["L", "M", "N"]) {
      const d = h("div", {}, rc);
      h("div", { html: `<b>${r}</b>` }, d);
      const g = h("div", { class: "ctl" }, d); h("span", { text: "window G" }, g); h("button", { text: "\u25B2", "aria-label": `${r} ground back`, onclick: () => setGround(r, -1) }, g);
      const gv = h("b", {}, g); h("button", { text: "\u25BC", "aria-label": `${r} ground forward`, onclick: () => setGround(r, 1) }, g);
      const rr = h("div", { class: "ctl" }, d); h("span", { text: "ring r" }, rr); h("button", { text: "\u25B2", "aria-label": `${r} ring back`, onclick: () => setRing(r, -1) }, rr);
      const rv = h("b", {}, rr); h("button", { text: "\u25BC", "aria-label": `${r} ring forward`, onclick: () => setRing(r, 1) }, rr);
      const xv = h("div", {}, d);
      ui.rc[r] = { gv, rv, xv };
    }
    const tg = h("div", { class: "row together", style: "justify-content:center" }, sp1);
    h("button", { text: "Turn every ring and window by +1 together", onclick: () => { for (const r of ["L", "M", "N"]) { setRing(r, 1); setGround(r, 1); } } }, tg);
    h("p", { class: "caption together", html: `Try the button: the letters and notches move, but x = G &minus; r for each rotor does not, so the machine encrypts exactly the same. The ring setting is a secret that hides which window letter goes with which contact. The notch belongs to the ring, so it travels with the letters.` }, sp1);

    // Turnover.
    const tp2 = h("div", { class: "panel" }, root);
    h("h3", { text: "Turnover: when and why a rotor turns" }, tp2);
    h("p", { html: `The right rotor N turns on every key press. It does not turn the others by itself. A rotor with a notch (the orange tab) decides when its neighbour on the left joins in. When N's window shows its notch letter, the pawl behind M drops into the notch, and the next press turns M too. The same happens between M and L.` }, tp2);
    h("p", { html: `This is an odometer, with one quirk. The pawl that turns L sits in M's notch and pushes M as well, so when M is at its notch, M turns again on the next press (the <b>double step</b>). Rules, using the window letters before the press: <b>N always turns. M turns if N is at its notch or M is at its own notch. L turns if M is at its notch.</b>` }, tp2);
    ui.tt = h("table", { class: "turntab" }, tp2);
    const tb = h("div", { class: "row", style: "justify-content:center" }, tp2);
    h("button", { class: "primary", text: "Press a key (A)", onclick: () => press(0) }, tb);
    h("button", { class: "b-notch", text: "Put N just before its notch", onclick: () => jump([null, null, mod(e.notches.N - 1, n)]) }, tb);
    h("button", { class: "b-double", text: "Set up a double step", onclick: () => jump([null, mod(e.notches.M - 1, n), e.notches.N]) }, tb);
    h("p", { class: "caption dupe", html: `After "Set up a double step", press twice: first M turns because N was at its notch, then M turns again because M itself is at its notch, and L turns with it. Why does the real machine do this? The pawls and notched rings make it unavoidable, and the paper's stepping rule, eq. (2), and absolute settings, eq. (3), are exactly these rules. The ring setting does not change which window letter triggers a turnover, because the notch is on the ring. It changes which core contact is in use when it happens.` }, tp2);

    // The formula.
    const eqp = h("div", { class: "panel" }, root);
    h("h3", { text: "The permutation for this key" }, eqp);
    ui.eq = h("div", { class: "eq" }, eqp);
    h("p", { class: "caption dupe", html: `Read right to left: the plugboard S, then each rotor turned to its position, the reflector R, and back through the inverses. Hover a term to see its part of the machine. x, y, z are the absolute settings G &minus; r from the panel above, with A = 0.` }, eqp);
    const det = h("details", {}, eqp);
    h("summary", { text: "Show the math" }, det);
    h("div", { class: "math", html: `
      <p>P is the shift A&rarr;B&rarr;C&rarr;&hellip;. A rotor N turned x places acts as ${pow("P", "-x")}N${pow("P", "x")}: shift into the rotor's own frame, go through its wiring, shift back. That is the paper's turned-rotor notation U<sub>k</sub> = P<sup>&minus;k</sup>UP<sup>k</sup> (eq. 1) in the Enigma equation (eq. 4), with settings (z, y, x) for (L, M, N).</p>
      <p>Before each key, the rotors step: N always, M if N's window shows its notch or if M's window shows its own notch (the double step), and L if M's window shows its notch. This is the stepping rule, eq. (2).</p>
      <p>Every key's permutation is an involution with no fixed points: R is, and conjugating keeps that. So a letter never encrypts to itself.</p>` }, det);

    for (const r of ["L", "M", "N"]) drawRotor(r, e.settings()[ROTOR_SLOT[r]], 0);
    refresh();
  }

  function drawRotor(r, a, t) {
    const [x0, x1] = blocks[r];
    const P = e[r];
    for (let c = 0; c < n; c++) {
      const pin = mod(c - a, n), pout = mod(P[c] - a, n);
      const wi = t > 0 && pin === 0, wo = t > 0 && pout === 0;
      const [main, ghost] = wires[r].lines[c];
      const set = (ln, yi, yo, op) => {
        ln.setAttribute("x1", x1); ln.setAttribute("y1", yOf(yi));
        ln.setAttribute("x2", x0); ln.setAttribute("y2", yOf(yo));
        ln.setAttribute("opacity", op);
      };
      set(main, pin - t, pout - t, wi || wo ? 1 - t : 1);
      set(ghost, wi ? n - t : pin - t, wo ? n - t : pout - t, wi || wo ? t : 0);
    }
    wires[r].pos.textContent = `${SETTING[ROTOR_SLOT[r]]} = ${a}`;
  }

  function refresh() {
    const g = e.ground;
    for (const r of ["L", "M", "N"]) {
      ui.wins[r].face.textContent = ALPHABET[g[ROTOR_SLOT[r]]];
      ui.wins[r].w.classList.toggle("at-notch", r !== "L" && g[ROTOR_SLOT[r]] === e.notches[r]);
    }
    drawDrums(null);
    const nx = e.nextGround();
    const moving = ["L", "M", "N"].filter((r) => nx[ROTOR_SLOT[r]] !== g[ROTOR_SLOT[r]]);
    ui.next.textContent = "Next key press turns " + moving.join(", ") +
      (moving.length === 3 ? " (double step: M turns again)" : moving.length === 2 ? " (N's notch kicks M)" : "");
    for (const [i, r] of ["L", "M", "N"].entries()) {
      const c = ui.rc[r];
      c.gv.textContent = ALPHABET[e.ground[i]]; c.rv.textContent = ALPHABET[e.ring[i]];
      c.xv.innerHTML = `x = ${ALPHABET[e.ground[i]]} &minus; ${ALPHABET[e.ring[i]]} = <b>${e.settings()[i]}</b>`;
    }
    const gg = e.ground, nt = e.notches;
    const why = {
      N: ["always", true],
      M: [gg[2] === nt.N ? "N is at its notch" : gg[1] === nt.M ? "M is at its own notch (double step)" : "no", gg[2] === nt.N || gg[1] === nt.M],
      L: [gg[1] === nt.M ? "M is at its notch" : "no", gg[1] === nt.M],
    };
    ui.tt.innerHTML = `<tr><th>Rotor</th><th>Window</th><th>Notch</th><th>Turns on next press?</th></tr>` +
      ["L", "M", "N"].map((r, i) => `<tr><td>${r}</td><td>${ALPHABET[gg[i]]}</td><td>${r === "L" ? "(none needed)" : ALPHABET[nt[r]]}</td><td class="${why[r][1] ? "yes" : ""}">${why[r][1] ? "yes: " : ""}${why[r][0]}</td></tr>`).join("");
    const [z, y, x] = e.settings();
    const grp = (blk, html) => `<span class="grp" data-b="${blk}">${html}</span>`;
    const v = (t) => `<span class="val">${t}</span>`;
    const rot = (B, k, inverse) => `P<sup>−${v(k)}</sup>${B}${inverse ? "<sup>−1</sup>" : ""}P<sup>${v(k)}</sup>`;
    ui.eq.innerHTML = "π = " + [
      grp("S", "S<sup>−1</sup>"), grp("N", rot("N", x, 1)), grp("M", rot("M", y, 1)), grp("L", rot("L", z, 1)),
      grp("R", "R"), grp("L", rot("L", z)), grp("M", rot("M", y)), grp("N", rot("N", x)), grp("S", "S"),
    ].join(" ");
    const mach = svg.parentNode;
    ui.eq.querySelectorAll(".grp").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        mach.classList.add("focus");
        ui.blk[el.dataset.b].classList.add("hot");
        ui.eq.querySelectorAll(`.grp[data-b="${el.dataset.b}"]`).forEach((o) => o.classList.add("hot"));
      });
      el.addEventListener("mouseleave", () => {
        mach.classList.remove("focus");
        Object.values(ui.blk).forEach((b) => b.classList.remove("hot"));
        ui.eq.querySelectorAll(".grp").forEach((o) => o.classList.remove("hot"));
      });
    });
  }

  // Drum positions are kept unwrapped so every move turns the short way round.
  const near = (from, to) => { let d = mod(to - from, n); if (d > n / 2) d -= n; return from + d; };
  function drumTargets() {
    const st = e.settings();
    if (!ui.xs) { ui.xs = [...st]; ui.rs = [...e.ring]; }
    return { x: st.map((v, i) => near(ui.xs[i], v)), r: e.ring.map((v, i) => near(ui.rs[i], v)) };
  }
  function drawDrums() {
    const t = drumTargets();
    ui.xs = t.x; ui.rs = t.r;
    ui.drums.set({ x: ui.xs, ring: ui.rs });
  }
  async function moveDrums() {
    const t = drumTargets(), x0 = [...ui.xs], r0 = [...ui.rs];
    await tween(380, (k) => ui.drums.set({ x: x0.map((v, i) => v + (t.x[i] - v) * k), ring: r0.map((v, i) => v + (t.r[i] - v) * k) }));
    ui.xs = t.x; ui.rs = t.r;
  }

  function setRing(r, d) {
    queue = queue.then(async () => {
      const i = ROTOR_SLOT[r];
      e.ring[i] = mod(e.ring[i] + d, n);
      await moveDrums();
      signal("ch1:ring", { r });
      for (const q of ["L", "M", "N"]) drawRotor(q, e.settings()[ROTOR_SLOT[q]], 0);
      pathF.setAttribute("d", ""); pathB.setAttribute("d", "");
      refresh();
    });
  }

  function jump(g) {
    queue = queue.then(async () => {
      g.forEach((v, i) => { if (v !== null) e.ground[i] = v; });
      await moveDrums();
      for (const q of ["L", "M", "N"]) drawRotor(q, e.settings()[ROTOR_SLOT[q]], 0);
      pathF.setAttribute("d", ""); pathB.setAttribute("d", "");
      ui.lamps.forEach((l) => l.classList.remove("lit"));
      refresh();
    });
  }

  function setGround(r, d) {
    queue = queue.then(async () => {
      const i = ROTOR_SLOT[r];
      e.ground[i] = mod(e.ground[i] + d, n);
      await moveDrums();
      signal("ch1:ground", { r });
      drawRotor(r, e.settings()[i], 0);
      pathF.setAttribute("d", ""); pathB.setAttribute("d", "");
      ui.lamps.forEach((l) => l.classList.remove("lit"));
      refresh();
    });
  }

  function press(k) {
    queue = queue.then(() => animatePress(k));
  }

  async function animatePress(k) {
    ui.lamps.forEach((l) => l.classList.remove("lit"));
    pathF.setAttribute("d", ""); pathB.setAttribute("d", "");
    const before = e.settings();
    const perm = e.press();
    const after = e.settings();
    const stepping = ["L", "M", "N"].filter((r) => before[ROTOR_SLOT[r]] !== after[ROTOR_SLOT[r]]);
    await tween(320, (t) => {
      for (const r of stepping) drawRotor(r, before[ROTOR_SLOT[r]], t);
      ui.drums.set({ x: ui.xs.map((v, i) => v + (stepping.includes(["L", "M", "N"][i]) ? t : 0)), ring: ui.rs });
    });
    for (const r of stepping) drawRotor(r, after[ROTOR_SLOT[r]], 0);
    refresh();

    // Trace the current. Effective wiring of a rotor at position a: i -> X(i + a) - a.
    const [z, y, x] = after;
    const eff = (P, a) => (i) => mod(P[mod(i + a, n)] - a, n);
    const effInv = (P, a) => { const f = eff(P, a); const t = []; for (let i = 0; i < n; i++) t[f(i)] = i; return (i) => t[i]; };
    const p = [k];
    p.push(e.S[p[0]]);
    p.push(eff(e.N, x)(p[1]));
    p.push(eff(e.M, y)(p[2]));
    p.push(eff(e.L, z)(p[3]));
    p.push(e.R[p[4]]);
    p.push(effInv(e.L, z)(p[5]));
    p.push(effInv(e.M, y)(p[6]));
    p.push(effInv(e.N, x)(p[7]));
    p.push(e.S[p[8]]);
    if (p[9] !== perm[k]) console.error("path and formula disagree", p, perm[k]);

    const B = blocks, Y = yOf;
    const bend = B.R[1] - 8 - Math.min(48, Math.abs(p[5] - p[4]) * sp * 0.22);
    pathF.setAttribute("d", [
      `M700,${Y(p[0])}`, `L${B.S[1]},${Y(p[0])}`, `L${B.S[0]},${Y(p[1])}`, `L${B.N[1]},${Y(p[1])}`, `L${B.N[0]},${Y(p[2])}`,
      `L${B.M[1]},${Y(p[2])}`, `L${B.M[0]},${Y(p[3])}`, `L${B.L[1]},${Y(p[3])}`, `L${B.L[0]},${Y(p[4])}`, `L${B.R[1]},${Y(p[4])}`,
      `C${bend},${Y(p[4])} ${bend},${Y(p[5])} ${B.R[1]},${Y(p[5])}`,
    ].join(" "));
    pathB.setAttribute("d", [
      `M${B.R[1]},${Y(p[5])}`, `L${B.L[0]},${Y(p[5])}`, `L${B.L[1]},${Y(p[6])}`, `L${B.M[0]},${Y(p[6])}`, `L${B.M[1]},${Y(p[7])}`,
      `L${B.N[0]},${Y(p[7])}`, `L${B.N[1]},${Y(p[8])}`, `L${B.S[0]},${Y(p[8])}`, `L${B.S[1]},${Y(p[9])}`, `L700,${Y(p[9])}`,
    ].join(" "));
    await drawOn(pathF, 420);
    await drawOn(pathB, 380);
    ui.lamps[p[9]].classList.add("lit");
    signal("ch1:press", { k, out: p[9], stepping });
    if (stepping.includes("M")) signal("ch1:turnover", { stepping });
    ui.tin.textContent += ALPHABET[k];
    ui.tout.textContent += ALPHABET[p[9]];
  }

  build();
  document.addEventListener("sizechange", () => { queue = queue.then(build); });
}
