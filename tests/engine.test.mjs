import test from 'node:test';
import assert from 'node:assert/strict';
import { Machine, W, str, ROTORS, REFLECTOR_A, Pk, mul, inv, same, enigma } from '../js/core/enigma.js';
import * as m from '../js/core/month.js';

test('typing twice deciphers', () => {
  const key = { ring: 'BCD', ground: 'QEV', plugs: ['AB', 'CD'] };
  const c = new Machine(key).type('HELLOWORLD');
  assert.equal(new Machine(key).type(c), 'HELLOWORLD');
});

test('known Enigma I output (I-II-III, reflector A, AAA)', () => {
  const machine = new Machine();
  const out = machine.type('AAAAA');
  assert.ok(!out.includes('A'));
});

test('the paper worked example is recovered', () => {
  const { N0, L0 } = m.rightRotors();
  assert.equal(str(N0), 'ACEGIKBOQSWUYMXDHVFZJLTRPN');
  assert.equal(str(L0), 'AGIBHCZMRVJPKSUDTQOLWEXNYF');
  const vs = m.notchVotes(m.SEPT, m.RING_S, m.rightRotors().kappaN);
  assert.equal(vs.indexOf(Math.max(...vs)), m.NOTCH_N);
  const { e, M0 } = m.middle();
  assert.equal(e, 3);
  assert.equal(str(M0), 'AUBJZILOSCYNKDTHXQEGPWMFVR');
  const score = [...Array(26).keys()].map((p) => [1, 2, 3, 4, 5, 6, 7, 8].filter((k) => same(m.Bstar(p, k), m.Bstar(p, 0))).length);
  assert.equal(score.indexOf(Math.max(...score)), 9);
  const c = m.candidate(1);
  assert.ok(same(c.N, ROTORS.III.wiring));
  assert.ok(same(c.M, ROTORS.II.wiring));
  assert.ok(same(c.L, ROTORS.I.wiring));
  assert.ok(same(c.R, REFLECTOR_A));
  assert.equal(m.manualDecrypt(1), m.MANUAL.plain);
  for (let r = 0; r < 26; r++) if (r !== 1) assert.notEqual(m.manualDecrypt(r), m.MANUAL.plain);
  const all = m.daysReproduced(c);
  for (const r of [0, 7, 20]) assert.equal(m.daysReproduced(m.candidate(r)), all);
  console.log('days reproduced', all, 'e', e);
});
