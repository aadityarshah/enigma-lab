// The messages shown on the pages must be what the simulation really does with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Machine } from '../js/core/enigma.js';
import { RADIO } from '../js/chapters/warsaw.js';
import { EXAMPLE } from '../js/chapters/machine.js';
import { PUZZLE, WHEEL } from '../js/chapters/shuffles.js';
import { TRAFFIC, PRODUCTS, REPEATS, SMALL, LAZY, guess, nothing, read, chains } from '../js/chapters/doubled.js';
import { inv, mul } from '../js/core/enigma.js';
import { DAYS, BROKEN, checks } from '../js/chapters/notches.js';
import * as months from '../js/chapters/months.js';
import { daysSatisfiable, Bstar, candidate as monthCandidate, daysReproduced, TURN_DAYS, manualDecrypt, middle, turnPair } from '../js/core/month.js';
import * as first from '../js/chapters/wheel.js';
import { ROTORS, Pk, mod } from '../js/core/enigma.js';
import { equationPermutation, startMachine, turnedPath, TURNOVER } from '../js/chapters/named.js';
import { cycles, at } from '../js/core/enigma.js';
import { conj, conjSolutions } from '../js/core/enigma.js';

test('radio messages: whole groups of five, and both codes can be undone', () => {
  for (const text of [RADIO.plain, RADIO.byHand, RADIO.cipher]) assert.equal(text.length % 5, 0);
  assert.equal(RADIO.undone, RADIO.plain);
  assert.notEqual(RADIO.byHand, RADIO.plain);
  assert.equal(new Machine(RADIO.key).type(RADIO.cipher), RADIO.plain);
});

test('sender and receiver: the doubled key and the message decipher', () => {
  const { words, key, atDay, sentKey, sentText, day } = EXAMPLE;
  assert.equal(words.length % 5, 0);
  assert.equal(new Machine(day).type(atDay), words);
  assert.equal(new Machine(day).type(sentKey), key + key);
  assert.equal(new Machine({ ...day, ground: key }).type(sentText), words);
});

test('shuffle puzzle: the first clue leaves six renamings, the second leaves the hidden one', () => {
  const { hidden, a1, b1, a2, b2 } = PUZZLE;
  assert.equal(conjSolutions([[a1, b1]]).length, 6);
  assert.deepEqual(conjSolutions([[a1, b1], [a2, b2]]), [hidden]);
  assert.deepEqual(conj(hidden, a1), b1);
});

test('the equation shown is the machine: same lamps, always 13 swaps', () => {
  const machine = startMachine();
  for (let press = 0; press < 60; press++) {
    machine.press(0);
    const pi = equationPermutation(machine);
    for (let c = 0; c < 26; c++) assert.equal(pi[c], machine.trace(c).out);
    assert.deepEqual(cycles(pi).map((c) => c.length), Array(13).fill(2));
  }
});

test('the turned-wheel drawing follows P^-x N P^x', () => {
  for (let x = 0; x < 6; x++) for (let a = 0; a < 6; a++) assert.equal(turnedPath(a, x).out, at(WHEEL, x)[a]);
});

const send = (key) => new Machine(EXAMPLE.day).type(key + key);
const solved = () => ['AAA', 'TTT', 'XXX'].reduce((state, key) => guess(state, send(key), key).known, nothing());

test('doubled key: the traffic closes all three products and only lazy keys repeat', () => {
  for (const P of PRODUCTS) assert.equal(new Set(P.filter((v) => v >= 0)).size, 26);
  assert.deepEqual(REPEATS.map(([c]) => c).sort(), [...new Set(LAZY)].map(send).sort());
  assert.equal(chains(PRODUCTS[0]).filter((c) => c.closed).length, 2);
});

test('doubled key: three lazy keys give every partner and read every indicator', () => {
  const known = solved();
  for (const a of known) assert.ok(a.every((v) => v >= 0));
  for (const c of TRAFFIC) {
    const plain = read(known, c);
    assert.equal(plain.slice(0, 3), plain.slice(3));
    assert.equal(send(plain.slice(0, 3)), c);
  }
  assert.equal(read(known, EXAMPLE.sentKey), EXAMPLE.key + EXAMPLE.key);
});

test('twin loops on six letters: A1 and A4 swap in pairs and turn the arrows round', () => {
  const { P, a1, a4 } = SMALL;
  for (const a of [a1, a4]) a.forEach((v, i) => { assert.notEqual(v, i); assert.equal(a[v], i); });
  assert.deepEqual(mul(a4, a1), P);
  assert.deepEqual(mul(a1, P, a1), inv(P));
});

test('doubled key: from scratch, only the true key fits each repeated indicator', () => {
  for (const [cipher] of REPEATS) {
    const fits = ['AAA', 'EEE', 'TTT', 'XXX', 'ABC', 'QWE'].filter((key) => !guess(nothing(), cipher, key).why);
    assert.deepEqual(fits.map(send), [cipher]);
  }
});

test('first wheel: A1-A6 are the machine, and exactly one kappa = N^-1 P N fits', () => {
  const machine = new Machine(EXAMPLE.day);
  for (const a of first.A) {
    machine.press(0);
    for (let c = 0; c < 26; c++) assert.equal(a[c], machine.trace(c).out);
  }
  const N = ROTORS.III.wiring;
  assert.deepEqual(first.KAPPA, [mul(inv(N), Pk(1), N)]);
  for (let i = 0; i < 5; i++) assert.deepEqual(mul(first.KAPPA[0], first.X[i], inv(first.KAPPA[0])), first.X[i + 1]);
  const all = Array.from({ length: 26 }, (_, c) => first.candidate(c));
  for (const candidate of all) assert.deepEqual(mul(inv(candidate), Pk(1), candidate), first.KAPPA[0]);
  assert.deepEqual(all[mod(N[first.LOOP[0]])], N);
});

test('turnover page: a turnover on the third press, the double step on the fourth', () => {
  let windows = TURNOVER.start;
  const seen = [0, 1, 2, 3].map(() => (windows = TURNOVER.press(windows)).map((w) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[w]).join(''));
  assert.deepEqual(seen, ['FPU', 'FPV', 'FQW', 'GRX']);
});

test('first wheel: the middle and left wheels stand still for those six presses', () => {
  const machine = new Machine(EXAMPLE.day), start = machine.windows.slice(0, 2);
  for (let i = 0; i < 6; i++) { machine.press(0); assert.deepEqual(machine.windows.slice(0, 2), start); }
});

test('notches: two quiet days, and one where the rule breaks once, at the notch letter', () => {
  DAYS.forEach((day, d) => assert.deepEqual(checks(day), d === BROKEN ? [true, false, true, true, true] : Array(5).fill(true)));
  const machine = new Machine(DAYS[BROKEN]);
  machine.press(0); machine.press(0);
  assert.equal(machine.windows[2], ROTORS.III.notch);
  const middle = machine.windows[1];
  machine.press(0);
  assert.notEqual(machine.windows[1], middle);
});

test('two months: one shift, one mirror, 26 machines on all 60 days, one reads the manual', () => {
  const all = [...Array(26).keys()];
  assert.equal(all.filter((e) => daysSatisfiable(e) === TURN_DAYS.length).length, 1);
  assert.equal(all.filter((t) => [1, 2].every((k) => String(Bstar(t, k)) === String(Bstar(t, 0)))).length, 1);
  for (const r of all) assert.equal(daysReproduced(monthCandidate(r)), 60);
  assert.equal(all.filter((r) => manualDecrypt(r) === months.PLAIN).length, 1);
  for (const [name, mine, real] of months.compare()) assert.deepEqual(mine, real, name);
});

test('two months: D = chi C chi^-1 on each turnover day, October shifted by e', () => {
  const { e, chi } = middle();
  for (const t of TURN_DAYS) {
    let [c, d] = turnPair(t);
    if (t.tag === 'Oct') [c, d] = [c, d].map((x) => mul(Pk(e), x, inv(Pk(e))));
    assert.deepEqual(mul(chi, c, inv(chi)), d);
  }
});
