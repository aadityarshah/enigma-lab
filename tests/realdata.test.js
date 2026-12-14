import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { equal, mul, shift } from "../engine/index.js";
import { realDay, indicatorsOf, permFromCycles, trueInvolutions, createRealNotebook, matchesHistorical } from "../engine/notebook/realdata.js";
import { SRIP } from "../site/data/srip.js";
import { ROTORS } from "../engine/index.js";

const days = JSON.parse(fs.readFileSync(new URL("../site/data/srip_days.json", import.meta.url), "utf8"));
const printed = JSON.parse(fs.readFileSync(new URL("./fixtures/srip_indicators.json", import.meta.url), "utf8")).days;
const letters = (ind) => ind.map((x) => String.fromCharCode(65 + x)).join("");

test("the engine reproduces the indicators printed by the SRIP notebook, on four days and two rotor orders", () => {
  for (const [date, expected] of Object.entries(printed)) {
    const got = indicatorsOf(days[date]).map(letters);
    assert.equal(got.length, expected.length, date);
    assert.deepEqual(got, expected, date);
  }
});

test("the notebook's recovered involutions equal the engine's true A1..A6 on both days", () => {
  for (const date of Object.keys(SRIP.involutions)) {
    const truth = trueInvolutions(days[date]);
    SRIP.involutions[date].A.forEach((c, i) => assert.ok(equal(permFromCycles(c), truth[i]), `${date} A${i + 1}`));
  }
});

function run(date) {
  const nb = createRealNotebook(), rec = days[date];
  nb.compute("day", { name: date, record: rec });
  nb.compute("traffic", { day: date, indicators: indicatorsOf(rec) });
  nb.compute("products", { day: date });
  nb.compute("A", { day: date, via: "supplied", As: SRIP.involutions[date].A.map((c) => permFromCycles(c)), source: `srip-2026 notebook cell ${SRIP.involutions[date].cell}` });
  nb.compute("kappa", { day: date });
  return nb;
}

test("26 May 1941: kappa is established from the notebook's involutions, and the right rotor (I) is recovered up to twist", () => {
  const nb = run("26/05/41");
  assert.equal(nb.validate("A:26/05/41").determines, false);                       // involutions are never proved by traffic alone
  const v = nb.validate("kappa:26/05/41");
  assert.ok(v.ok && v.determines, v.reason);
  nb.compute("rotor", { name: "I", day: "26/05/41" });
  const r = nb.validate("rotor:I");
  assert.ok(r.ok && r.determines, r.reason);
  assert.equal(nb.resolution("rotor:I"), null);                                     // the twist is not known
  const h = matchesHistorical(nb.value("rotor:I").rep, "I");                        // outside the proof: a reference check
  assert.equal(h.match, true);
  assert.equal(nb.assurance("rotor:I").status, "derived");
});

test("14 May 1941: a turnover inside the indicator makes kappa fail instead of being accepted", () => {
  const nb = run("14/05/41");
  assert.equal(nb.get("kappa:14/05/41").status, "candidate");
  const v = nb.validate("kappa:14/05/41");
  assert.equal(v.ok, false);
  assert.match(v.reason, /no single n-cycle/);
  assert.equal(nb.get("kappa:14/05/41").status, "candidate");
  assert.throws(() => nb.compute("rotor", { name: "II", day: "14/05/41" }), /not resolved/);
});

test("the dataset has two rotor orders with different middle rotors, so the middle-rotor-fixed chain does not apply", () => {
  const orders = new Set(Object.values(days).map((d) => d.settings.rotors.join(",")));
  assert.deepEqual([...orders].sort(), ["I,II,III", "I,III,II", "III,II,I"]);   // 05/05 is a one-off third order
  const count = (o) => Object.values(days).filter((d) => d.settings.rotors.join(",") === o).length;
  assert.deepEqual([count("I,III,II"), count("III,II,I")], [17, 6]);               // the two orders with data: middle rotor III, then II
  assert.equal(realDay(days["26/05/41"]).order[2], "I");
  void ROTORS; void mul; void shift;
});
