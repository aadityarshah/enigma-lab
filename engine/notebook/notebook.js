// The mathematical notebook: what the reconstruction knows, how it knows it, and how far to trust it.
//
// This file is generic bookkeeping. It knows nothing about Enigma; the reconstruction's quantities, their
// operations and their validators are in reconstruction.js. Pure JavaScript: no DOM, no storage, no clock.
//
// Status of an entry:
//   observation  data taken as given (day keys, intercepted traffic, a test message)
//   candidate    a hypothesis or a set of possibilities; nothing has pinned it down
//   derived      produced by an operation from its dependencies, not independently checked
//   established  a validator ran and succeeded, and the validator's conditions determine the value
//                (under the model assumptions listed in the catalogue)
//
// Rules enforced here:
//   * Nothing but validate() can make an entry established. add() and replace() cannot.
//   * Every entry keeps its dependencies and the operation that produced it.
//   * replace(), recompute() and remove() mark every transitive dependent stale. A stale entry keeps its
//     last status, but is never reported as current; recompute() it (top down) to refresh it.
//   * An unresolved equivalence class is an entry of kind "class" whose resolution is null until resolve()
//     is called with an established entry as evidence.

export const STATUSES = ["observation", "candidate", "derived", "established"];
export const KINDS = ["perm", "perms", "set", "class", "int", "ints", "struct"];
const RANK = { candidate: 1, derived: 2, established: 3 };   // observations are data, not ranked

// Values are plain JSON data (numbers, booleans, null, arrays, objects), so a JSON round trip is a deep copy.
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export class Notebook {
  // catalogue: { name: { quantity, meaning, stage, kind, status0, id(params), deps(params), compute(nb, params), check?(nb, entry) } }
  constructor(catalogue = {}) {
    this.catalogue = catalogue;
    this.entries = new Map();
    this.seq = 0;                  // counts validations, so their order is recorded without a clock
  }

  // ---- reading ---------------------------------------------------------------------------------
  has(id) { return this.entries.has(id); }
  raw(id) {                        // the live entry, for operations and checkers inside the engine
    const e = this.entries.get(id);
    if (!e) throw new Error(`no notebook entry "${id}"`);
    return e;
  }
  get(id) { return clone(this.raw(id)); }
  value(id) { return clone(this.raw(id).value); }
  list({ status, stage, stale } = {}) {
    return [...this.entries.values()].filter((e) =>
      (status === undefined || e.status === status) &&
      (stage === undefined || e.stage === stage) &&
      (stale === undefined || (e.stale !== null) === stale)).map(clone);
  }
  // Established and still current: the only entries that count as proven.
  isCurrentlyEstablished(id) { const e = this.raw(id); return e.status === "established" && e.stale === null; }

  // ---- creating --------------------------------------------------------------------------------
  add({ id, quantity, meaning = "", stage = 0, kind, value, status, deps = [], op = null }) {
    if (this.entries.has(id)) throw new Error(`entry "${id}" already exists`);
    if (!STATUSES.includes(status)) throw new Error(`unknown status "${status}"`);
    if (status === "established") throw new Error("an entry cannot be created established: validate() promotes it");
    if (!KINDS.includes(kind)) throw new Error(`unknown kind "${kind}"`);
    for (const d of deps) if (!this.entries.has(d)) throw new Error(`"${id}" depends on missing entry "${d}"`);
    if (kind === "class" && !(value && value.rep !== undefined)) throw new Error("a class needs a representative: { rep }");
    const e = {
      id, quantity: quantity ?? id, meaning, stage, kind, value: clone(value), status, status0: status,
      deps: [...deps], op: clone(op), validation: null, version: 1, stale: null,
      depVersions: Object.fromEntries(deps.map((d) => [d, this.entries.get(d).version])),
      resolution: null,
    };
    this.entries.set(id, e);
    return clone(e);
  }

  // Run a catalogue step: find its dependencies, compute its value, record it with its provenance.
  compute(name, params = {}, { status } = {}) {
    const q = this._q(name);
    const id = q.id(params);
    const deps = q.deps(params, this);
    for (const d of deps) {
      const de = this.raw(d);
      if (de.stale) throw new Error(`cannot compute "${id}": dependency "${d}" is stale`);
    }
    const value = q.compute(this, params);
    return this.add({ id, quantity: q.quantity(params), meaning: q.meaning, stage: q.stage, kind: q.kind, value,
      status: status ?? q.status0, deps, op: { q: name, params } });
  }

  // ---- changing --------------------------------------------------------------------------------
  // Give an entry a new value. It loses any validation, falls back to its creation status, and everything
  // downstream becomes stale.
  replace(id, value) { this._apply(id, value); return this.get(id); }

  // Re-run an entry's own operation on the current values of its dependencies.
  recompute(id) {
    const e = this.raw(id);
    if (!e.op) throw new Error(`"${id}" was not produced by an operation; use replace()`);
    for (const d of e.deps) if (this.raw(d).stale) throw new Error(`cannot recompute "${id}": dependency "${d}" is stale; recompute it first`);
    const q = this._q(e.op.q);
    this._apply(id, q.compute(this, e.op.params));
    e.depVersions = Object.fromEntries(e.deps.map((d) => [d, this.raw(d).version]));
    return this.get(id);
  }

  remove(id) {
    this.raw(id);
    this._markStale(id, id);
    this.entries.delete(id);
  }

  _apply(id, value) {
    const e = this.raw(id);
    e.value = clone(value);
    e.version += 1;
    e.status = e.status0;
    e.validation = null;
    e.resolution = null;
    e.stale = null;
    this._markStale(id, id);
  }

  _markStale(id, because) {
    for (const d of this.dependents(id, { transitive: true })) {
      const e = this.raw(d);
      if (e.stale === null) e.stale = { because };
    }
  }

  // ---- validating ------------------------------------------------------------------------------
  // Run the quantity's checker. Succeeds and determines the value: established. Anything else leaves the
  // status alone, except that a failed re-validation demotes an established entry.
  validate(id) {
    const e = this.raw(id);
    let result;
    if (e.stale) {
      result = { ok: false, determines: false, checker: null, reason: `stale (because "${e.stale.because}" changed)` };
    } else {
      const q = e.op && this.catalogue[e.op.q];
      if (!q || !q.check) result = { ok: false, determines: false, checker: null, reason: "no validation is defined for this quantity" };
      else result = { checker: e.op.q, ...q.check(this, e) };
    }
    const { resolved, ...record } = result;
    e.validation = { ...record, at: ++this.seq };
    if (result.ok && result.determines) {
      e.status = "established";
      if (resolved !== undefined && JSON.stringify(resolved) !== JSON.stringify(e.value)) { e.value = clone(resolved); e.version += 1; this._markStale(id, id); }   // re-validating changes nothing downstream
    } else if (e.status === "established") {
      e.status = e.status0;
    }
    return clone(e.validation);
  }

  // Resolve an unresolved equivalence class. The evidence must be an established, current entry: a click
  // is not evidence.
  resolve(classId, value, byId) {
    const c = this.raw(classId);
    if (c.kind !== "class") throw new Error(`"${classId}" is not a class`);
    if (!this.isCurrentlyEstablished(byId)) throw new Error(`"${byId}" is not an established, current entry: it cannot resolve "${classId}"`);
    c.resolution = { value: clone(value), by: byId, byVersion: this.raw(byId).version };
    return this.get(classId);
  }
  // The resolution of a class, or null if it is unresolved or its evidence is no longer current.
  resolution(classId) {
    const c = this.raw(classId);
    if (!c.resolution) return null;
    const by = this.entries.get(c.resolution.by);
    if (!by || !this.isCurrentlyEstablished(by.id) || by.version !== c.resolution.byVersion) return null;
    return clone(c.resolution);
  }

  // ---- provenance ------------------------------------------------------------------------------
  dependencies(id, { transitive = false } = {}) {
    const out = [], seen = new Set();
    const walk = (x) => { for (const d of this.raw(x).deps) { if (!seen.has(d)) { seen.add(d); out.push(d); if (transitive) walk(d); } } };
    walk(id);
    return out;
  }
  dependents(id, { transitive = false } = {}) {
    const out = [], seen = new Set();
    const walk = (x) => {
      for (const e of this.entries.values()) if (e.deps.includes(x) && !seen.has(e.id)) { seen.add(e.id); out.push(e.id); if (transitive) walk(e.id); }
    };
    walk(id);
    return out;
  }
  // The entry and everything it rests on, roots first, each with how it was produced.
  provenance(id) {
    const ids = [...this.dependencies(id, { transitive: true }), id];
    const order = [], done = new Set();
    const visit = (x) => { if (done.has(x)) return; done.add(x); this.raw(x).deps.forEach(visit); order.push(x); };
    ids.forEach(visit);
    return order.map((x) => { const e = this.raw(x); return { id: x, status: e.status, stale: e.stale, op: e.op && e.op.q, deps: [...e.deps],
      validation: e.validation && { ok: e.validation.ok, determines: e.validation.determines, checker: e.validation.checker } }; });
  }
  // How far an entry can be trusted: the weakest status on its dependency chain (observations are data and
  // do not count), and any stale ancestor. An established entry resting on a derived one is derived at best.
  assurance(id) {
    const chain = [...this.dependencies(id, { transitive: true }), id].map((x) => this.raw(x));
    const ranked = chain.filter((e) => e.status !== "observation");
    const weakest = ranked.length ? ranked.reduce((a, b) => (RANK[a.status] <= RANK[b.status] ? a : b)) : null;
    return {
      status: weakest ? weakest.status : "observation",
      weakest: weakest ? weakest.id : null,
      stale: chain.filter((e) => e.stale).map((e) => e.id),
    };
  }

  // ---- serialization ---------------------------------------------------------------------------
  toJSON() { return { schema: 1, seq: this.seq, entries: [...this.entries.values()].map(clone) }; }
  static fromJSON(json, catalogue = {}) {
    if (!json || json.schema !== 1) throw new Error("unsupported notebook schema");
    const nb = new Notebook(catalogue);
    nb.seq = json.seq ?? 0;
    for (const e of json.entries) {
      if (!STATUSES.includes(e.status) || !KINDS.includes(e.kind)) throw new Error(`bad entry "${e.id}"`);
      if (e.status === "established" && !(e.validation && e.validation.ok && e.validation.determines)) {
        throw new Error(`entry "${e.id}" claims to be established without a successful validation`);
      }
      nb.entries.set(e.id, clone(e));
    }
    for (const e of nb.entries.values()) for (const d of e.deps) if (!nb.entries.has(d)) throw new Error(`"${e.id}" depends on missing entry "${d}"`);
    return nb;
  }

  _q(name) {
    const q = this.catalogue[name];
    if (!q) throw new Error(`unknown step "${name}"`);
    return q;
  }
}
