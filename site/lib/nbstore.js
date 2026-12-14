// The browser side of the notebook: which Notebook is live, saving it to localStorage, and telling the page.
import { Notebook, CATALOGUE, REAL_CATALOGUE, createNotebook, createRealNotebook } from "../../engine/index.js";
import { hiddenKey } from "./machines.js";
import { demoInputs, record, STAGE_ORDER } from "./nbstages.js";

const KEY = (k) => `notebook-v1:${k}`;
const live = {};

function load(k, catalogue, fresh) {
  try { const raw = localStorage.getItem(KEY(k)); if (raw) return Notebook.fromJSON(JSON.parse(raw), catalogue); } catch { /* damaged or old: start again */ }
  return fresh();
}
export function persist(k) { try { localStorage.setItem(KEY(k), JSON.stringify(live[k].nb.toJSON())); } catch { /* storage full or blocked: the notebook still works this visit */ } }
const changed = (k) => { persist(k); document.dispatchEvent(new CustomEvent("notebook:change", { detail: { key: k } })); };

// The hidden machine of the current alphabet size ("ten" or "twentySix").
export function demo() {
  const k = hiddenKey();
  if (!live[k]) { const inp = demoInputs(k); live[k] = { key: k, nb: load(k, CATALOGUE, () => createNotebook(inp.n)), inp, notes: [] }; }
  return live[k];
}
export function real() {
  if (!live.srip) live.srip = { key: "srip", nb: load("srip", REAL_CATALOGUE, createRealNotebook), notes: [] };
  return live.srip;
}
export function touch(store) { changed(store.key); }

// A chapter of the solution was finished: ask the engine to record and check what it produced.
export function recordChapter(id) {
  if (!STAGE_ORDER.includes(id)) return;
  const s = demo();
  s.notes = record(s.nb, s.inp, id);
  changed(s.key);
}
export function reset(store) {
  const fresh = store.key === "srip" ? createRealNotebook() : createNotebook(store.inp.n);
  store.nb = fresh; store.notes = []; changed(store.key);
}
export function importJson(store, text) {
  const cat = store.key === "srip" ? REAL_CATALOGUE : CATALOGUE;
  store.nb = Notebook.fromJSON(JSON.parse(text), cat); store.notes = []; changed(store.key);
}
