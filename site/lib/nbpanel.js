// The notebook panel: what has been established, what is only a candidate, and why.
// It shows a Notebook (engine/notebook) and never decides anything itself: a status is whatever the engine's
// validator said. Two notebooks: the site's hidden machine, filled in as chapters are finished, and the real
// days of the SRIP-2026 notebook, run step by step by the reader.
import { h, clear } from "./svg.js";
import { cycleString, cycleType, ALPHABET, indicatorsOf, realDay, permFromCycles, matchesHistorical } from "../../engine/index.js";
import { demo, real, touch, reset, importJson, recordChapter } from "./nbstore.js";
import { STAGE_ORDER } from "./nbstages.js";
import { size } from "./machines.js";
import { SRIP } from "../data/srip.js";

const STAGE_NAME = { 0: "Given", 2: "Traffic", 3: "Involutions", 4: "Right rotor", 6: "Notches", 7: "Middle rotor", 8: "Twist p, reflector", 9: "Twist of L", 10: "The machine" };
const STATUS_TIP = {
  observation: "Given: data taken as it comes (day keys, intercepts).",
  candidate: "A hypothesis or a set of possibilities. Nothing has pinned it down.",
  derived: "Computed from what it depends on, but not independently checked.",
  established: "A validator ran and its conditions determine this value.",
};
const L = (i) => ALPHABET[i];
const cyc = (p) => cycleString(p);

// ---- one line about an entry ------------------------------------------------------------------
function summary(nb, e) {
  const v = e.value, q = e.op && e.op.q;
  const cls = () => { const r = nb.resolution(e.id); return `${cycleType(v.rep).join("+")} · twist${v.param && v.param !== "twist" ? " " + v.param : ""} ${r ? `= ${r.value}` : "unresolved"}`; };
  switch (q) {
    case "model": return `${v.n} letters`;
    case "day": return v.month ? `${v.month === "sep" ? "September" : "October"} · ground ${v.ground.map(L).join("")}` : `${v.order.join(" ")} · ground ${v.ground.map(L).join("")}`;
    case "traffic": return `${v.indicators.length} messages`;
    case "products": return v.Y.map((y) => `${y.filter((x) => x >= 0).length}/${y.length}`).join("  ") + " letters seen";
    case "pairing": return `${v.pairs.map((p) => p.length).join(", ")} cycle pairs`;
    case "lazy": return `key ${v.letter === undefined ? "?" : L(v.letter)}${v.letter === undefined ? "" : L(v.letter) + L(v.letter)}`;
    case "A": return `${e.value.length} involutions`;
    case "kappa": case "chi": return v.kappa || v.chi ? "determined" : `${v.candidates.length} single-cycle candidate${v.candidates.length === 1 ? "" : "s"}${v.truncated ? " (search truncated)" : ""}`;
    case "rotor": case "Mstar": case "reflector": return cls();
    case "holds": return v.holds.map((x) => (x ? "·" : "×")).join(" ");
    case "notch": return `notch ${L(v.notch)}`;
    case "p": return v.p === null ? `${v.candidates.length} candidates` : `p = ${v.p}`;
    case "delta": return v.delta === null ? "not determined" : `δ = ${v.delta}`;
    case "machines": return `${v.candidates.length} machines, one per r`;
    case "test": return `${v.plain.length} letters, order ${v.order.join("")}`;
    case "machine": return v.machine ? `r = ${v.machine.r}` : `${v.matches.length} match${v.matches.length === 1 ? "" : "es"}`;
    default: return "";
  }
}

// ---- the detail of an entry --------------------------------------------------------------------
function valueLines(e) {
  const v = e.value, q = e.op && e.op.q, out = [];
  if (q === "A") v.forEach((a, i) => out.push([`A${i + 1}`, cyc(a)]));
  else if (q === "kappa" && v.kappa) out.push(["κ", cyc(v.kappa)]);
  else if (q === "chi" && v.chi) out.push(["χ", cyc(v.chi)]);
  else if (e.kind === "class") out.push(["representative", cyc(v.rep)]);
  else if (q === "machines") v.candidates.slice(0, 4).forEach((c) => out.push([`r = ${c.r}`, `t = ${c.t}`]));
  return out;
}
function opText(e) {
  if (!e.op) return "entered directly";
  const p = e.op.params || {}, keep = Object.entries(p).filter(([, x]) => ["string", "number"].includes(typeof x) || (Array.isArray(x) && x.every((y) => typeof y === "string")));
  return `${e.op.q}(${keep.map(([k, x]) => `${k}: ${Array.isArray(x) ? "[" + x.join(", ") + "]" : x}`).join(", ")})`;
}

export function mountNotebook() {
  const btn = h("button", { class: "nbbtn", id: "nbbtn", "aria-haspopup": "dialog", "aria-expanded": "false", html: `<span>Notebook</span><b class="nbcount">0</b>` }, document.body);
  const panel = h("aside", { class: "nbpanel", id: "nbpanel", role: "dialog", "aria-label": "Notebook", hidden: "" }, document.body);
  const scrim = h("div", { class: "nbscrim", id: "nbscrim", hidden: "" }, document.body);
  let tab = "demo", open = false;
  const expanded = new Set(), logs = { demo: "", real: "" };
  let realDate = "26/05/41", days = null;

  const store = () => (tab === "demo" ? demo() : real());
  const set = (o) => { open = o; panel.hidden = scrim.hidden = !o; btn.setAttribute("aria-expanded", String(o)); document.body.classList.toggle("nb-open", o); if (o) { render(); panel.focus(); } };
  btn.addEventListener("click", () => set(!open));
  scrim.addEventListener("click", () => set(false));
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && open) { set(false); btn.focus(); } });
  document.addEventListener("notebook:change", () => { paintCount(); if (open) render(); });
  document.addEventListener("lesson:finished", (ev) => recordChapter(ev.detail.id));
  document.addEventListener("sizechange", () => { paintCount(); if (open) render(); });
  panel.tabIndex = -1;

  function paintCount() {
    const nb = demo().nb, c = nb.list({ status: "established", stale: false }).length;
    btn.querySelector(".nbcount").textContent = String(c);
    btn.classList.toggle("has", c > 0);
  }

  function render() {
    clear(panel);
    const s = store(), nb = s.nb;
    const head = h("header", { class: "nbhead" }, panel);
    h("h2", { text: "Notebook" }, head);
    h("button", { class: "nbclose", "aria-label": "Close the notebook", html: "&times;", onclick: () => { set(false); btn.focus(); } }, head);
    const tabs = h("div", { class: "nbtabs", role: "tablist" }, panel);
    [["demo", `This machine (${size.n} letters)`], ["real", "Real data"]].forEach(([k, t]) => h("button", { role: "tab", "aria-selected": String(tab === k), class: tab === k ? "on" : "", text: t, onclick: () => { tab = k; render(); } }, tabs));
    h("p", { class: "nbnote", html: tab === "demo"
      ? "What the engine has checked as you finish chapters of <b>Act IV</b>. A chapter's results appear here once its validator has run, not when you click."
      : `Real days from the <a href="${SRIP.repo}" target="_blank" rel="noopener">SRIP-2026</a> notebook. Run the steps yourself; each one asks the engine.` }, panel);
    h("details", { class: "nblegend", html: `<summary>The four statuses</summary>${Object.entries(STATUS_TIP).map(([k, t]) => `<p><span class="chip ${k}">${k}</span>${t}</p>`).join("")}<p>Established entries rest on derived ones when the involutions A<sub>i</sub> are among their dependencies: the traffic alone never proves them, so the <em>weakest link</em> is shown.</p>` }, panel);
    if (tab === "real") realControls(panel, s);
    const body = h("div", { class: "nbbody" }, panel);
    if (tab === "demo" && s.notes.length) h("p", { class: "nberr", text: `Could not record ${s.notes[0].stage}: ${s.notes[0].message}` }, body);
    const entries = nb.list().filter((e) => !(e.op && e.op.q === "model"));
    if (!entries.length) h("p", { class: "nbempty", text: tab === "demo" ? "Nothing recorded yet. Finish a chapter of the solution, starting with Doubled indicators." : "Nothing yet. Pick a day and run the first step." }, body);
    const byStage = new Map();
    entries.forEach((e) => { if (!byStage.has(e.stage)) byStage.set(e.stage, []); byStage.get(e.stage).push(e); });
    [...byStage.keys()].sort((a, b) => a - b).forEach((st) => {
      const sec = h("section", { class: "nbstage" }, body);
      h("h3", { text: STAGE_NAME[st] || `Stage ${st}` }, sec);
      const list = byStage.get(st);
      let into = sec;
      if (st === 0 && list.length > 3) { into = h("details", { class: "nbfold" }, sec); h("summary", { text: `${list.length} day keys` }, into); }
      list.forEach((e) => into.appendChild(row(nb, e, s)));
    });
    const foot = h("footer", { class: "nbfoot" }, panel);
    h("button", { text: "Export", onclick: () => { const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(nb.toJSON(), null, 1)], { type: "application/json" })), download: `enigma-lab-notebook-${s.key}.json` }); a.click(); } }, foot);
    const file = h("input", { type: "file", accept: "application/json", hidden: "" }, foot);
    h("button", { text: "Import", onclick: () => file.click() }, foot);
    file.addEventListener("change", async () => { try { importJson(s, await file.files[0].text()); } catch (err) { logs[tab] = "Could not import: " + err.message; render(); } });
    h("button", { class: "danger", text: "Clear", onclick: () => { if (confirm("Clear this notebook? Finished chapters will not record again until you finish them again.")) reset(s); } }, foot);
    h("a", { class: "nblink", href: SRIP.notebook, target: "_blank", rel: "noopener", text: "The Jupyter notebook ↗" }, foot);
  }

  function row(nb, e, s) {
    const isOpen = expanded.has(e.id);
    const r = h("div", { class: "nbrow" + (isOpen ? " open" : "") + (e.stale ? " stale" : ""), id: "nb-" + e.id.replace(/[^\w]/g, "_") });
    const top = h("button", { class: "nbtop", "aria-expanded": String(isOpen), onclick: () => { isOpen ? expanded.delete(e.id) : expanded.add(e.id); render(); } }, r);
    h("span", { class: `chip ${e.status}`, title: STATUS_TIP[e.status], text: e.status }, top);
    h("b", { class: "nbq", text: e.quantity }, top);
    h("span", { class: "nbs", text: e.stale ? "stale: an input changed" : summary(nb, e) }, top);
    if (!isOpen) return r;
    const d = h("div", { class: "nbdetail" }, r);
    h("p", { class: "nbmeaning", text: e.meaning }, d);
    const vl = valueLines(e);
    if (vl.length) { const t = h("dl", { class: "nbvals" }, d); vl.forEach(([k, v]) => { h("dt", { text: k }, t); h("dd", { text: v }, t); }); }
    if (e.kind === "class") {
      const res = nb.resolution(e.id);
      h("p", { class: "nbclass", html: res ? `Twist resolved to <b>${res.value}</b> by <code>${res.by}</code>.` : "Equivalence class: every twist of this representative fits the data. It stays unresolved until an established entry resolves it." }, d);
      if (s.key === "srip" && e.op && e.op.q === "rotor") { const m = matchesHistorical(e.value.rep, e.op.params.name); if (m) h("p", { class: "nbref", html: `<b>Reference check</b> (outside the proof): ${m.match ? `the historical wiring of rotor ${e.op.params.name} is in this class, at twist ${m.twist}.` : "the historical wiring is not in this class."}` }, d); }
    }
    if (e.validation) {
      const v = e.validation;
      h("p", { class: "nbval", html: `<span class="chip ${v.ok && v.determines ? "established" : v.ok ? "derived" : "bad"}">${v.ok ? (v.determines ? "ok, determines" : "ok, not determined") : "failed"}</span> ${v.reason}` }, d);
    } else if (e.status !== "observation") h("p", { class: "nbval", text: "Not validated yet." }, d);
    const a = nb.assurance(e.id);
    if (e.deps.length) {
      h("p", { class: "nbassure", html: `Weakest link: ${a.weakest ? `<code>${a.weakest}</code> (${nb.raw(a.weakest).status})` : "none (observations only)"}${a.stale.length ? `; stale: ${a.stale.join(", ")}` : ""}` }, d);
      const deps = h("p", { class: "nbdeps" }, d); deps.append("Depends on ");
      const dl = e.deps.filter((x) => x !== "model"); dl.slice(0, 8).forEach((x) => h("button", { class: "nbdep", text: x, onclick: () => { expanded.add(x); render(); document.getElementById("nb-" + x.replace(/[^\w]/g, "_"))?.scrollIntoView({ block: "center" }); } }, deps));
      if (dl.length > 8) deps.append(` and ${dl.length - 8} more`);
    }
    h("p", { class: "nbop", html: `Produced by <code>${opText(e)}</code>` }, d);
    const acts = h("div", { class: "nbacts" }, d);
    if (e.op && e.op.q !== "model" && e.status !== "observation") h("button", { text: "Check again", onclick: () => { nb.validate(e.id); touch(s); } }, acts);
    if (e.stale && e.op) h("button", { text: "Recompute", onclick: () => { try { nb.recompute(e.id); } catch (err) { logs[tab] = err.message; } touch(s); } }, acts);
    return r;
  }

  // ---- real days: the reader runs the steps -----------------------------------------------------
  async function loadDays() { if (!days) days = await (await fetch("site/data/srip_days.json")).json(); return days; }
  function realControls(parent, s) {
    const box = h("div", { class: "nbreal" }, parent), nb = s.nb;
    const sel = h("select", { "aria-label": "Day" }, box);
    const ids = days ? Object.keys(days) : [realDate];
    ids.forEach((d) => h("option", { value: d, text: days ? `${d} · ${days[d].settings.rotors.join(" ")} · ${days[d].messages.length} msgs${SRIP.involutions[d] ? " · solved in the notebook" : ""}` : d }, sel));
    sel.value = realDate;
    if (!days) loadDays().then(() => { if (open && tab === "real") render(); }).catch((err) => { logs.real = "Could not load the days: " + err.message; render(); });
    sel.addEventListener("change", () => { realDate = sel.value; render(); });
    if (!days) { h("p", { class: "nbmsg", text: logs.real || "Loading the days…" }, box); return; }
    const date = realDate, has = (id) => nb.has(id), sol = SRIP.involutions[date];
    const steps = [
      ["Take the day key", () => nb.compute("day", { name: date, record: days[date] }), `day:${date}`],
      ["Collect the day's traffic", () => nb.compute("traffic", { day: date, indicators: indicatorsOf(days[date]) }), `traffic:${date}`],
      ["Read the three products", () => nb.compute("products", { day: date }), `Y:${date}`],
      ["Pair the cycles", () => nb.compute("pairing", { day: date }), `pairing:${date}`],
      ["Take the notebook's involutions", () => nb.compute("A", { day: date, via: "supplied", As: sol.A.map((c) => permFromCycles(c)), source: `srip-2026 notebook, cell ${sol.cell}` }), `A:${date}`, !sol && "This day has no recovered involutions in the notebook."],
      ["Check κ", () => { nb.compute("kappa", { day: date }); const v = nb.validate(`kappa:${date}`); return v; }, `kappa:${date}`],
      ["Recover the right rotor", () => { const name = realDay(days[date]).order[2]; nb.compute("rotor", { name, day: date }); return nb.validate(`rotor:${name}`); }, `rotor:${realDay(days[date]).order[2]}`],
    ];
    const list = h("ol", { class: "nbsteps" }, box);
    steps.forEach(([label, run, id, blocked], i) => {
      const done = days && has(id), prevOk = i === 0 || steps.slice(0, i).every(([, , pid], j) => has(pid) || j === 3);
      const li = h("li", { class: done ? "done" : "" }, list);
      const stepBtn = h("button", { text: label, title: blocked || "", onclick: () => {
        try { const v = run(); logs.real = v && v.reason ? `${label}: ${v.ok && v.determines ? "established. " : ""}${v.reason}` : ""; } catch (err) { logs.real = `${label}: ${err.message}`; }
        touch(s);
      } }, li);
      stepBtn.disabled = !days || done || !prevOk || !!blocked;
      if (blocked && i === 4) h("small", { text: blocked }, li);
    });
    if (logs.real) h("p", { class: "nbmsg", text: logs.real }, box);
    if (date === "14/05/41") h("p", { class: "nbwarn", text: "A turnover happens inside this day's indicator, so the quiet-day condition fails: κ is refused. The notebook handles this day with a different method." }, box);
    h("p", { class: "nbwarn", html: "The 17 days with order I III II and the 6 with III II I have different middle rotors (III, then II), so the middle-rotor-fixed chain of Act IV does not apply to them. Traffic here is simulated from the dataset's message keys, as in the notebook." }, box);
  }
  paintCount();
  return { open: () => set(true), close: () => set(false) };
}
