// Explore: a free workspace for two permutations A and B. Edit them, then see AB, BA, the inverse of A and
// B^-1 A B, with cycles and the facts the reconstruction chapters use (pairing of cycles, conjugation).
import { ALPHABET, cycles, mul, inv, equal, identity, cycleType, cycleString, isInvolution, isFixedPointFree, fromString, shift } from "../../engine/index.js";
import { h, clear } from "../lib/svg.js";
import { size } from "../lib/machines.js";
import { chordCircle } from "../lib/chords.js";
import { cycleRings } from "../lib/cycles.js";
import { rng, randPerm, randInvolution } from "../lib/permtools.js";

// Data from the worked example of the paper (26 letters). A1, A2: indicator permutations of day 1.
// N0: the right rotor up to a twist, so N0^-1 P N0 is the kappa of the paper.
const PAPER = {
  sep: { A: "ITYUKQSOAPERVXHJFLGBDMZNCW", B: "KSZTGWEXOQARPVIMJLBDYNFHUC" },
  oct: { A: "YOREDXLJZHMGKWBVUCTSQPNFAI", B: "FKELCATWYZBDSQPONXMGVUHRIJ" },
  kappa: { B: "ACEGIKBOQSWUYMXDHVFZJLTRPN" },
  sigma: { B: "GPSQUVBYXWORTZMCEKDAFNLJIH" },   // the kappa of the paper: N0^-1 P N0
};

// A permutation sigma with sigma A sigma^-1 = B, or null when A and B have different cycle lengths.
// Cycles of equal length are matched up and each letter goes to the letter in the same place. With a random
// source the matching and the turn of every cycle are chosen at random, otherwise the first match is used.
// count: how many sigma there are, the product over lengths l of (m_l)! * l^(m_l).
export function findSigma(A, B, rand = null) {
  if (cycleType(A).join() !== cycleType(B).join()) return null;
  const group = (p) => { const g = new Map(); cycles(p).forEach((c) => { if (!g.has(c.length)) g.set(c.length, []); g.get(c.length).push(c); }); return g; };
  const ga = group(A), gb = group(B), sigma = new Array(A.length);
  let count = 1n;
  for (const [len, as] of ga) {
    const bs = gb.get(len).slice();
    if (rand) for (let i = bs.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bs[i], bs[j]] = [bs[j], bs[i]]; }
    as.forEach((a, k) => {
      const turn = rand ? Math.floor(rand() * len) : 0;
      a.forEach((x, i) => { sigma[x] = bs[k][(i + turn) % len]; });
    });
    for (let i = 2n; i <= BigInt(as.length); i++) count *= i;
    count *= BigInt(len) ** BigInt(as.length);
  }
  return { sigma, count: count.toLocaleString("en-US") };
}

const fmt = (p) => p.map((i) => ALPHABET[i]).join("");
const lengths = (p) => cycleType(p).join(", ");
const sup = "⁻¹";

function parse(text, n) {
  const t = text.toUpperCase().replace(/[^A-Z]/g, "");
  if (t.length !== n) return { ok: false, msg: `Type ${n} letters: where each of ${ALPHABET[0]}–${ALPHABET[n - 1]} goes (${t.length} so far).` };
  const p = fromString(t);
  if (p.some((v) => v < 0 || v >= n)) return { ok: false, msg: `Use only the letters ${ALPHABET[0]} to ${ALPHABET[n - 1]}.` };
  const seen = new Set(); const dup = new Set();
  p.forEach((v) => { if (seen.has(v)) dup.add(ALPHABET[v]); seen.add(v); });
  if (dup.size) return { ok: false, msg: `Each letter may be used once. Repeated: ${[...dup].join(", ")}.` };
  return { ok: true, perm: p };
}

export function mountExplore(root) {
  const r = rng(2026);
  let A, B, which = "AB", pending = null;   // pending: a preset to apply once the alphabet has switched

  // Sets A, B and the chosen result for a starting point.
  function load(v, n) {
    which = "AB";
    if (v === "perms") { A = randPerm(r, n); B = randPerm(r, n); }
    else if (v === "kappa") { A = shift(n, 1); B = fromString(PAPER.kappa.B); which = "conj"; }
    else if (v === "sigma") { A = shift(n, 1); B = fromString(PAPER.sigma.B); which = "sigma"; }
    else if (v in PAPER) { A = fromString(PAPER[v].A); B = fromString(PAPER[v].B); }
    else { A = randInvolution(r, n); B = randInvolution(r, n); }
  }

  function build() {
    clear(root);
    const n = size.n;
    const start = pending && n === 26 ? pending : "pairs";
    pending = null;
    load(start, n);

    const top = h("div", { class: "xp-top" }, root);
    h("label", { for: "xp-start", text: "Start from" }, top);
    const sel = h("select", { id: "xp-start" }, top);
    const opts = [
      ["pairs", "Two random pairings"],
      ["perms", "Two random permutations"],
      ["sep", "Paper example: September, day 1 (A₁, A₂)"],
      ["oct", "Paper example: October, day 1 (A₁, A₂)"],
      ["kappa", `Paper example: κ of the right rotor, N₀${sup}PN₀`],
      ["sigma", `Paper example: find σ with σPσ${sup} = κ`],
    ];
    opts.forEach(([v, t]) => h("option", { value: v, text: t, selected: v === start }, sel));
    h("p", { class: "xp-note", text: "The paper examples are from its worked example, which uses 26 letters. Choosing one switches to 26 letters." }, top);

    const pair = h("div", { class: "xp-pair" }, root);
    const res = h("div", { class: "xp-res" }, root);
    const eds = { A: editor(pair, "A"), B: editor(pair, "B") };

    sel.addEventListener("change", () => {
      const v = sel.value;
      if (v in PAPER && size.n !== 26) { pending = v; document.querySelector('.switch button[data-n="26"]').click(); return; }
      load(v, size.n);
      eds.A.set(A); eds.B.set(B); result();
    });

    function editor(parent, name) {
      const box = h("section", { class: "panel xp-ed" }, parent);
      const head = h("div", { class: "xp-head" }, box);
      h("h3", { html: `<i>${name}</i>` }, head);
      const input = h("input", { type: "text", class: "xp-in", spellcheck: "false", autocomplete: "off", "aria-label": `Images of the letters under ${name}`, maxlength: 60 }, head);
      const bar = h("div", { class: "xp-btns" }, box);
      const msg = h("p", { class: "xp-msg", "aria-live": "polite" }, box);
      const fig = h("div", { class: "xp-fig" }, box);
      const facts = h("p", { class: "xp-facts" }, box);
      const get = () => (name === "A" ? A : B);
      const put = (p) => { if (name === "A") A = p; else B = p; };
      const set = (p) => { put(p); input.value = fmt(p); draw(); };
      const draw = () => {
        const p = get();
        msg.textContent = ""; msg.classList.remove("bad");
        clear(fig); fig.appendChild(chordCircle(p, { size: 260 }));
        const inv_ = isInvolution(p), fpf = isFixedPointFree(p);
        facts.innerHTML = `<b>Cycles</b> ${cycleString(p)}<br><b>Lengths</b> ${lengths(p)}<br>${inv_ ? (fpf ? "A pairing: swaps letters in pairs, and none stays." : "An involution: swaps letters in pairs, some stay.") : "Not an involution."}`;
      };
      h("button", { text: "Random", onclick: () => { set(randPerm(r, size.n)); result(); } }, bar);
      h("button", { text: "Random pairing", onclick: () => { set(randInvolution(r, size.n)); result(); } }, bar);
      h("button", { text: "Identity", onclick: () => { set(identity(size.n)); result(); } }, bar);
      input.addEventListener("input", () => {
        const q = parse(input.value, size.n);
        if (!q.ok) { msg.textContent = q.msg; msg.classList.add("bad"); return; }
        put(q.perm); draw(); result();
      });
      set(get());
      return { set };
    }

    let shuffleSigma = false;   // true for one drawing after "Another σ"
    function result() {
      clear(res);
      const sig = findSigma(A, B, shuffleSigma ? r : null);
      shuffleSigma = false;
      const R = {
        AB: { name: "AB", how: "Apply B first, then A.", p: mul(A, B) },
        BA: { name: "BA", how: "Apply A first, then B.", p: mul(B, A) },
        invA: { name: `A${sup}`, how: "Undo A.", p: inv(A) },
        conj: { name: `B${sup}AB`, how: "A seen through B: apply B, then A, then undo B.", p: mul(inv(B), A, B) },
        sigma: { name: "σ", how: `Find σ with σAσ${sup} = B: a renaming of letters that turns A into B.`, p: sig && sig.sigma },
      };
      const seg = h("div", { class: "xp-seg", role: "tablist" }, res);
      Object.entries(R).forEach(([k, v]) => h("button", { class: k === which ? "on" : "", text: v.name, role: "tab", "aria-selected": k === which, onclick: () => { which = k; result(); } }, seg));
      const cur = R[which], p = cur.p;
      const body = h("div", { class: "panel xp-out" }, res);
      h("p", { class: "xp-how", text: cur.how }, body);
      if (which === "sigma" && !sig) {
        h("p", { class: "xp-str", text: "No σ exists." }, body);
        h("p", { html: `A has cycle lengths ${lengths(A)} and B has ${lengths(B)}. Conjugating never changes the cycle lengths, so only permutations with the same lengths can be turned into each other. Make B's lengths match A's and a σ appears.` }, body);
        return;
      }
      h("p", { class: "xp-str", html: `<span>${cur.name}</span> ${fmt(p)}` }, body);
      const note = h("ul", { class: "xp-list" }, body);
      const li = (t) => h("li", { html: t }, note);
      if (which === "sigma") {
        li(`<b>Check</b> σAσ${sup} = B: ${equal(mul(p, A, inv(p)), B) ? "yes" : "no"}.`);
        li(`<b>How</b> Line each cycle of A up with a cycle of B of the same length. Then send each letter of A's cycle to the letter of B's cycle in the same place.`);
        li(`<b>How many</b> ${sig.count} different σ do this: any matching of equal-length cycles, and any turn of each one.`);
        h("button", { text: "Another σ", onclick: () => { shuffleSigma = true; result(); } }, body);
      }
      li(`<b>Cycles</b> ${cycleString(p)}`);
      li(`<b>Lengths</b> ${lengths(p)}`);
      if (which === "AB" || which === "BA") {
        const same = equal(R.AB.p, R.BA.p);
        const diff = R.AB.p.filter((v, i) => v !== R.BA.p[i]).length;
        li(same ? "AB and BA are the same here." : `AB and BA are different: they disagree on ${diff} letters. Order matters.`);
        const properA = isInvolution(A) && isFixedPointFree(A), properB = isInvolution(B) && isFixedPointFree(B);
        if (properA && properB) {
          const counts = new Map(); cycleType(p).forEach((l) => counts.set(l, (counts.get(l) || 0) + 1));
          const even = [...counts.values()].every((c) => c % 2 === 0);
          li(`A and B are both pairings, so the cycles of ${cur.name} come in equal-length pairs: ${[...counts].map(([l, c]) => `${c} of length ${l}`).join(", ")}. ${even ? "They do." : "They do not."}`);
        }
      }
      if (which === "conj") li(equal(cycleType(p), cycleType(A)) ? `Same cycle lengths as A (${lengths(A)}). Renaming letters never changes the shape.` : "The cycle lengths differ from A, which should not happen.");
      if (which === "invA") li(`A followed by A${sup} gives the identity: ${equal(mul(A, p), identity(size.n)) ? "yes" : "no"}.`);
      h("div", { class: "xp-rings" }, body).appendChild(cycleRings(p, { width: 680 }).svg);
    }

    result();
  }

  build();
  document.addEventListener("sizechange", build);
}
