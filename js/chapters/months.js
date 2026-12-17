// Chapter 7: two months with the middle wheel fixed (the paper's Section 6 example, random keys).
import { h, p, drawing, go } from '../dom.js';
import { ABC, ROTORS, REFLECTOR_A, mod, same } from '../core/enigma.js';
import {
  SEPT, OCT, RING_S, RING_O, TURN_DAYS, rightRotors, notchVotes, daysSatisfiable, middle, Bstar, candidate, daysReproduced, manualDecrypt, MANUAL,
} from '../core/month.js';
import * as sound from '../sound.js';

const unlock = (button) => { if (button.disabled) { button.disabled = false; sound.stamp(); } };
const locked = (label, next) => { const b = go(label, next); b.disabled = true; return b; };
const choice = (html, onclick) => h('button', { type: 'button', class: 'choice', onclick, html });

// Step through 26 values until one passes. After a few tries the page offers to finish.
function search({ start = 0, label, fits, show, onFound }) {
  let value = start, tries = 0, found = false;
  const name = h('span', { class: 'window-letter' });
  const turn = (by) => () => {
    value = mod(value + by);
    sound.click();
    paint();
    if (!found && ++tries === 5) row.after(rest);
  };
  const row = h('div', { class: 'row' }, choice('◀', turn(-1)), h('span', {}, label), name, choice('▶', turn(1)));
  const rest = choice('Try the rest for me', () => {
    while (!fits(value)) value = mod(value + 1);
    sound.click();
    paint();
  });
  function paint() {
    name.textContent = String(value + 1);
    show(value);
    if (!found && fits(value)) { found = true; rest.remove(); onFound(); }
  }
  paint();
  return row;
}

/* ---------- scenes ---------- */

// 1. What is on the desk, and what the last two chapters give.
function months(next) {
  const R = rightRotors();
  const winner = (days, ring, kappa) => {
    const votes = notchVotes(days, ring, kappa), best = votes.indexOf(Math.max(...votes));
    return { letter: ABC[best], count: votes[best] };
  };
  const found = [
    { month: 'September', wheel: 'III', ...winner(SEPT, RING_S, R.kappaN) },
    { month: 'October', wheel: 'I', ...winner(OCT, RING_O, R.kappaL) },
  ];
  const says = p('In 1932 Rejewski had the real keys for two months, from a German spy. The wheels are listed left, middle, right. <b>Tap each month.</b>');
  const onward = locked('Now wheel II →', next);
  const done = new Set();
  const cards = [['September', ['I', 'II', 'III']], ['October', ['III', 'II', 'I']]].map(([month, order], m) => {
    const note = h('small', {}, '');
    const card = h('button', { type: 'button', class: 'choice month' }, h('b', {}, month),
      h('span', { class: 'order' }, ...order.map((w, i) => h('span', { class: i === 2 ? 'hot' : '' }, w))), note);
    card.addEventListener('click', () => {
      const f = found[m];
      sound.click();
      card.classList.add('on');
      note.textContent = `notch at ${f.letter}`;
      done.add(m);
      says.innerHTML = `Wheel <b>${f.wheel}</b> was on the right, so chapters 6 and 7 give its wiring up to twist, and its notch (${f.count} days agree).`;
      if (done.size === 2) {
        says.innerHTML = 'Two wheels and two notches. <b>Wheel II</b> sat in the middle both months, and is still hidden. So is the mirror.';
        unlock(onward);
      }
    });
    return card;
  });
  return [h('h2', {}, 'Two months of traffic'),
    p('We do not have the real data from 1932. So let us work through <b>an example</b>, with keys we made up.'),
    h('div', { class: 'row months' }, ...cards), says, onward];
}

const math = (html, cls = '') => h('p', { class: `math ${cls}`, html });
const inverse = '<sup>−1</sup>';

// 2. The equation for wheel II: the same manipulation as for wheel III.
function equation(next) {
  let step = 0;
  const line = math('', 'equation');
  const says = p('Peel the cables and wheel III off one press, and call the rest <i>C</i>. It is wheel II, <i>M</i>, on both sides of an unknown <span class="theta">θ</span>, here just wheel I and the mirror.');
  const onward = locked('Solve it →', next);
  const LINES = [
    `<i>C</i> = <i>M</i>${inverse} (<i>P<sup>y</sup></i> <span class="theta">θ</span> <i>P</i><sup>−y</sup>) <i>M</i>`,
    `<i>D</i> = <i>M</i>${inverse} <i>P</i> (<i>P<sup>y</sup></i> <span class="theta">θ</span> <i>P</i><sup>−y</sup>) <i>P</i>${inverse} <i>M</i>`,
    `<i>D</i> = χ <i>C</i> χ${inverse}, &nbsp; χ = <i>M</i>${inverse} <i>P M</i>`,
  ];
  const TEXT = [
    'Now a turnover: wheel II moves one step. Call the rest <i>D</i>. The same bracket is now renamed by <i>P</i>.',
    `The first line says the bracket is <i>M C M</i>${inverse}. Put that into the second and <span class="theta">θ</span> <b>drops out</b>. You know <i>C</i> and <i>D</i>, so solve for χ. It holds the wheel.`,
  ];
  const button = choice('The middle wheel steps', () => {
    says.innerHTML = TEXT[step++];
    button.textContent = 'Remove θ';
    line.innerHTML = LINES.slice(0, step + 1).join('<br>');
    sound.click();
    if (step === 2) { button.remove(); unlock(onward); }
  });
  line.innerHTML = LINES[0];
  return [h('h2', {}, 'An equation for wheel II'), line, says, button, onward];
}

// 3. Wheel II from the days on which it stepped.
function second(next) {
  const says = p('Three turnover days give three such pairs, and one χ must fit all. But October sees wheel II shifted by an unknown <i>e</i> from September. <b>Find it.</b>');
  const onward = locked('Now the mirror →', next);
  const lamps = h('div', { class: 'lamps' }, ...TURN_DAYS.map((t) => h('span', {}, `${t.tag === 'Sep' ? 'Sept' : 'Oct'} ${t.k + 1}`)));
  const row = search({
    label: 'shift',
    fits: (e) => daysSatisfiable(e) === TURN_DAYS.length,
    show: (e) => {
      const n = daysSatisfiable(e);
      lamps.querySelectorAll('span').forEach((s, i) => s.classList.toggle('lit', i < n));
    },
    onFound: () => {
      sound.stamp();
      says.innerHTML = 'All three days agree on one wiring. That is <b>wheel II</b>, up to its own twist.';
      unlock(onward);
    },
  });
  return [h('h2', {}, 'The middle wheel'), math(`<i>D</i> = χ <i>C</i> χ${inverse}`, 'equation'), says, row, p('Turnover days that fit one wiring:', 'aside'), lamps, onward];
}

// 4. The twist of wheel II, from the mirror that never changes.
function mirror(next) {
  const DAYS = [0, 1, 2];
  const says = p('Now peel wheel II and wheel I off <i>C</i> as well. Only the mirror is left, still turned by one unknown twist. It never changes, so the right twist gives the <b>same <i>B</i>*</b> every day.');
  const onward = locked('The whole machine →', next);
  const table = h('div', { class: 'slip compact mirrors' });
  const all = (t) => DAYS.map((k) => Bstar(t, k));
  const agree = (list) => list.every((b) => same(b, list[0]));
  const row = search({
    label: 'twist',
    fits: (t) => agree(all(t)),
    show: (t) => {
      const list = all(t);
      table.classList.toggle('match', agree(list));
      table.replaceChildren(h('small', {}, `What A to J meet in the mirror`), h('div', {}, h('b', {}, ''), ABC.slice(0, 10)),
        ...list.map((b, k) => h('div', {}, h('b', {}, `Day ${k + 1}`), b.slice(0, 10).map((i) => ABC[i]).join(''))));
    },
    onFound: () => {
      sound.stamp();
      says.innerHTML = 'Three days, one mirror. The <b>twist of wheel II</b> is settled, and the mirror with it.';
      unlock(onward);
    },
  });
  return [h('h2', {}, 'One mirror for every day'), math(`<i>B</i>* = (<i>L<sub>z</sub> P</i><sup>−y</sup> <i>M</i>*) <i>C</i> (<i>L<sub>z</sub> P</i><sup>−y</sup> <i>M</i>*)${inverse}`, 'equation'), p('<i>M</i>* is wheel II with the twist you are trying.', 'aside'), says, row, table, onward];
}

// 5. Twenty-six machines fit both months; the manual's message picks one.
export const PLAIN = MANUAL.plain;
export const trueTwist = () => [...Array(26).keys()].find((r) => manualDecrypt(r) === PLAIN);

function machines(next) {
  const says = p('One twist is left, and it gives <b>26 machines</b>. Each one explains all sixty days. But you also have a sample message from the German manual.');
  const onward = locked('Open the real machine →', next);
  const score = h('p', { class: 'math' });
  const tape = h('div', { class: 'slip compact tape' });
  const row = search({
    start: 13,
    label: 'machine',
    fits: (r) => manualDecrypt(r) === PLAIN,
    show: (r) => {
      score.textContent = `${daysReproduced(candidate(r))} of 60 days ✓`;
      tape.replaceChildren(h('small', {}, 'The manual’s message reads'), h('div', {}, manualDecrypt(r).match(/.{1,5}/g).join(' ')));
    },
    onFound: () => {
      sound.stamp();
      says.innerHTML = '<b>FEINDLICHE INFANTERIEKOLONNE BEOBACHTET</b>: enemy infantry column observed. Only one machine reads it.';
      unlock(onward);
    },
  });
  return [h('h2', {}, 'Twenty-six machines'), says, row, score, tape, onward];
}

// 6. Compare with the real Enigma I.
export function compare() {
  const c = candidate(trueTwist());
  return [['Wheel I', c.L, ROTORS.I.wiring], ['Wheel II', c.M, ROTORS.II.wiring], ['Wheel III', c.N, ROTORS.III.wiring], ['Mirror', c.R, REFLECTOR_A]];
}

function reveal(next) {
  const says = p('Here is your machine. The real one is under the lid.');
  const rows = compare().map(([name, mine, real]) => ({
    real: same(mine, real),
    el: h('div', {}, h('b', {}, name), h('span', { class: 'wiring' }, mine.map((i) => ABC[i]).join('')), h('span', { class: 'tick' }, '')),
  }));
  const onward = locked('What did you solve? →', next);
  const button = choice('Lift the lid', () => {
    rows.forEach((r) => { r.el.lastChild.textContent = r.real ? '✓' : '✗'; });
    says.innerHTML = 'Every wire matches. You rebuilt a machine <b>you never saw</b>, from radio messages, day keys and one page of a manual.';
    button.remove();
    unlock(onward);
  });
  return [h('h2', {}, 'Is it right?'), says, h('div', { class: 'slip compact reveal' }, ...rows.map((r) => r.el)), button, onward];
}

// 7. The equations side by side.
function shapes(next) {
  const rows = [
    ['Wheel on the right', `<i>X</i><sub>2</sub> = κ <i>X</i><sub>1</sub> κ${inverse}`, 'two presses in a row'],
    ['Its notch', `<i>X</i><sub>3</sub> ≠ κ <i>X</i><sub>2</sub> κ${inverse}`, 'where the rule breaks'],
    ['Middle wheel', `<i>D</i> = χ <i>C</i> χ${inverse}`, 'before and after a turnover'],
    ['Mirror and twist', `<i>R</i> = <i>T C T</i>${inverse}`, '<i>T</i> is the wheels; <i>R</i> never changes'],
  ];
  return [h('h2', {}, 'One equation, again and again'),
    math(`<i>Y</i> = κ <i>X</i> κ${inverse}`, 'equation'),
    p('“<i>Y</i> is <i>X</i> renamed by κ.” Loops keep their sizes, so lining up loops of <i>X</i> and <i>Y</i> finds κ.'),
    h('div', { class: 'slip compact shapes' }, ...rows.map(([what, eq, when]) =>
      h('div', {}, h('b', {}, what), h('span', { class: 'math', html: eq }), h('small', { html: when })))),
    go('What happened next →', next)];
}

export const twoMonths = [months, equation, second, mirror, machines, reveal, shapes];
