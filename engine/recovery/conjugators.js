// All c with c * a * c^-1 = b for every pair [a, b] given.
// Equivalently c(a(i)) = b(c(i)) for all i: fixing c on one letter forces it on that letter's orbit,
// so a backtracking search with propagation is fast even for n = 26.
import { cycleType } from "../perm.js";

export function conjugators(pairs, { limit = Infinity } = {}) {
  const n = pairs[0][0].length;
  const c = new Array(n).fill(-1);
  const used = new Array(n).fill(false);
  const out = [];

  // Assign c[i] = v and propagate; returns the list of assigned letters, or null on conflict.
  function assign(i, v) {
    const stack = [[i, v]];
    const done = [];
    while (stack.length) {
      const [x, y] = stack.pop();
      if (c[x] !== -1) {
        if (c[x] !== y) return undo(done);
        continue;
      }
      if (used[y]) return undo(done);
      c[x] = y; used[y] = true; done.push(x);
      for (const [a, b] of pairs) {
        stack.push([a[x], b[y]]);       // c(a(x)) = b(c(x))
      }
    }
    return done;
  }
  function undo(done) {
    for (const x of done) { used[c[x]] = false; c[x] = -1; }
    return null;
  }

  (function search() {
    if (out.length >= limit) return;
    const i = c.indexOf(-1);
    if (i === -1) { out.push([...c]); return; }
    for (let v = 0; v < n; v++) {
      if (used[v]) continue;
      const done = assign(i, v);
      if (!done) continue;
      search();
      undo(done);
      if (out.length >= limit) return;
    }
  })();
  return out;
}

// Number of c with c a c^-1 = b when a, b have the same cycle type: the size of a's centralizer,
// prod over lengths l of l^(m_l) * m_l!, where m_l is the number of l-cycles.
export function centralizerSize(a) {
  const m = new Map();
  for (const l of cycleType(a)) m.set(l, (m.get(l) || 0) + 1);
  let s = 1n;
  for (const [l, k] of m) {
    s *= BigInt(l) ** BigInt(k);
    for (let j = 2n; j <= BigInt(k); j++) s *= j;
  }
  return s;
}
