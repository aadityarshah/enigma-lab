// Chapter 6: the notches. With kappa known, the rule X(i+1) = kappa X(i) kappa^-1 breaks exactly
// where the middle wheel stepped. The days' settings are invented; A1 ... A6 come from the machine.
import { h, p, go } from '../dom.js';
import { ABC, Machine, mul, inv, Pk, same, plugboard } from '../core/enigma.js';
import { EXAMPLE } from './machine.js';
import { KAPPA } from './wheel.js';
import * as sound from '../sound.js';

export const DAYS = ['BLA', 'HUD', 'KET'].map((ground) => ({ ...EXAMPLE.day, ground }));
export const BROKEN = 2; // the day with a turnover, in DAYS

// The peeled X1 ... X6 of one day, as in the last chapter.
export function peeled(day) {
  const machine = new Machine(day), S = plugboard(day.plugs);
  return Array.from({ length: 6 }, () => {
    machine.press(0);
    const A = Array.from({ length: 26 }, (_, c) => machine.trace(c).out), x = machine.settings()[2];
    return mul(Pk(x), S, A, inv(S), Pk(-x));
  });
}
// For presses 1-2, ..., 5-6: does kappa still carry one to the next?
export function checks(day) {
  const X = peeled(day), k = KAPPA[0];
  return [0, 1, 2, 3, 4].map((i) => same(mul(k, X[i], inv(k)), X[i + 1]));
}

const math = (html, cls = '') => h('p', { class: `math ${cls}`, html });
const unlock = (button) => { if (button.disabled) { button.disabled = false; sound.stamp(); } };
const locked = (label, next) => { const b = go(label, next); b.disabled = true; return b; };
const choice = (html, onclick) => h('button', { type: 'button', class: 'choice', onclick, html });

// 1. A day on which the rule breaks.
function breaks(next) {
  const says = p('You never saw inside the wheels, so where is the notch? While the middle wheel stands still, κ carries each press to the next. <b>Test three days.</b>');
  const list = h('div', { class: 'slip compact checks' }, h('small', {}, 'Pick a day'));
  const onward = locked('Which letter was that? →', next);
  const cards = DAYS.map((day, d) => choice(`Day ${d + 1}`, () => {
    sound.click();
    cards.forEach((c, k) => c.classList.toggle('on', k === d));
    const ok = checks(day);
    list.replaceChildren(h('small', {}, `Day ${d + 1}`), ...ok.map((good, i) => h('div', {
      class: good ? '' : 'bad',
      html: `<i>X</i><sub>${i + 2}</sub> ${good ? '=' : '≠'} κ <i>X</i><sub>${i + 1}</sub> κ<sup>−1</sup> ${good ? '✓' : '✗'}`,
    })));
    if (ok.every(Boolean)) says.innerHTML = 'All five hold: the middle wheel never moved between these presses. Try another day.';
    else {
      const at = ok.indexOf(false) + 2;
      says.innerHTML = `It breaks <b>once</b>, between presses ${at - 1} and ${at}. So the middle wheel moved at <b>press ${at}</b>. After that the rule holds again.`;
      unlock(onward);
    }
  }));
  return [h('h2', {}, 'Where the rule breaks'), says, h('div', { class: 'days' }, ...cards), list, onward];
}

// 2. The day key turns the press number into a window letter.
function which(next) {
  const day = DAYS[BROKEN], press = checks(day).indexOf(false) + 2;
  const start = ABC.indexOf(day.ground[2]);
  const before = (i) => ABC[(start + i - 1) % 26]; // in the right window just before press i
  const says = p(`That day’s key has the right wheel starting at <b>${before(1)}</b>. Each press moves it one letter. <b>What did its window show just before press ${press}?</b>`);
  const onward = locked('Now the two months →', next);
  const strip = h('div', { class: 'slip compact' },
    h('small', {}, 'Before press'),
    h('div', { class: 'presses' }, ...[1, 2, 3, 4].map((i) => h('span', {}, h('small', {}, String(i)), i === 1 ? before(1) : '?'))));
  const row = h('div', { class: 'row' }, ...[0, 1, 2, 3, 4].map((k) => {
    const letter = ABC[(start + k) % 26];
    return choice(letter, () => {
      sound.click();
      if (letter !== before(press)) { says.innerHTML = `Not ${letter}. Start at ${before(1)} and move one letter for each press <i>before</i> press ${press}.`; return; }
      strip.querySelectorAll('.presses span').forEach((s, i) => { s.lastChild.textContent = before(i + 1); s.classList.toggle('hot', i + 1 === press); });
      says.innerHTML = `The lever was in the notch when the window showed <b>${letter}</b>. So the right wheel, III, has its <b>notch at ${letter}</b>, found from radio messages.`;
      row.remove();
      unlock(onward);
    });
  }));
  return [h('h2', {}, 'Read off the notch'), strip, says, row, onward];
}

// 3. What this gives, and what it needs.
function summary(next) {
  return [h('h2', {}, 'One notch per wheel'),
    p('Every wheel sits on the right on some days. On a day like day 3, it gives up its notch.'),
    h('div', { class: 'slip compact', html: '<small>Known so far</small><div>One wheel, up to its twist</div><div>Its notch</div><small>Still hidden</small><div>The other wheels, the twists, the mirror <i>R</i></div>' }),
    p('A day works if the turnover falls on presses 2 to 6: about one day in five. A month has plenty.'),
    go('Two months of messages →', next)];
}

export const notches = [breaks, which, summary];
