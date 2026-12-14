import { test } from "node:test";
import assert from "node:assert/strict";
import { Notebook, CATALOGUE, createNotebook, equal } from "../engine/index.js";
import { demoInputs, record, STAGE_ORDER } from "../site/lib/nbstages.js";

for (const key of ["ten", "twentySix"]) {
  test(`${key}: finishing the chapters records the whole chain, established by the engine's validators`, () => {
    const inp = demoInputs(key), nb = createNotebook(inp.n);
    assert.ok(inp.days.octTurn, "an October day with a break was found");
    const seen = [];
    for (const id of STAGE_ORDER) {
      const notes = record(nb, inp, id);
      assert.deepEqual(notes, [], `${id}: ${notes.map((x) => x.message)}`);
      seen.push(nb.list().length);
    }
    assert.ok(seen.every((c, i) => i === 0 || c >= seen[i - 1]));
    for (const id of ["kappa:sep", "kappa:oct", "rotor:N", "rotor:L", "notch:N", "notch:M", "notch:L", "chi", "Mstar", "p", "reflector", "delta", "machines", "machine"]) {
      assert.equal(nb.isCurrentlyEstablished(id), true, id);
    }
    assert.equal(nb.get("A:sep0").status, "derived");
    assert.equal(nb.value("machines").candidates.length, inp.n);
    // the true machine is the one the test message picks, and it is the resolved twist
    const m = nb.value("machine").machine;
    assert.ok(equal(m.N, inp.phys.N) && equal(m.M, inp.phys.M) && equal(m.L, inp.phys.L) && equal(m.R, inp.phys.R));
    assert.equal(nb.resolution("rotor:N").value, m.r);
    assert.deepEqual(Notebook.fromJSON(JSON.parse(JSON.stringify(nb.toJSON())), CATALOGUE).toJSON(), nb.toJSON());
    // recording again changes nothing
    const shape = () => JSON.stringify(nb.list().map((e) => [e.id, e.status, e.version, e.stale, JSON.stringify(e.value)]));
    const before = shape();
    record(nb, inp, "ch10");
    assert.equal(shape(), before);
  });
}

test("a stage that cannot run is reported and later stages are skipped", () => {
  const inp = demoInputs("ten"), nb = createNotebook(inp.n);
  inp.days.sep0 = { ...inp.days.sep0, S: inp.days.sep0.S.slice(0, 4) };   // a damaged day key
  const notes = record(nb, inp, "ch4");
  assert.equal(notes.length, 1);
  assert.equal(notes[0].stage, "ch2");
  assert.equal(nb.has("kappa:sep"), false);
});
