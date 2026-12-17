// Chapter 5: the right wheel (the paper's Proposition 3.1), on the same day as the earlier chapters.
import { h, p, drawing, go } from '../dom.js';
import { ABC, ROTORS, mul, inv, Pk, mod, cycles, cycleText, plugboard, Machine } from '../core/enigma.js';
import { EXAMPLE } from './machine.js';
import { PRODUCTS, guess, nothing } from './doubled.js';
import * as sound from '../sound.js';

const day = EXAMPLE.day;

// A1 ... A6 as found in the last chapter: three lazy keys give A1-A3, the products give the rest.
const found = ['AAA', 'TTT', 'XXX'].reduce(
  (known, key) => guess(known, new Machine(day).type(key + key), key).known, nothing());
export const A = [...found, ...found.map((a, j) => mul(PRODUCTS[j], a))];

// Peeling: take the cables S and the right wheel's steps x off each A.
const S = plugboard(day.plugs);
const setting = new Machine(day).settings()[2];
export const X = A.map((a, i) => {
  const x = mod(setting + i + 1);
  return mul(Pk(x), S, a, inv(S), Pk(-x));
});
// Products of neighbours have long loops, so fewer renamings fit them.
export const U = [mul(X[1], X[0]), mul(X[2], X[1]), mul(X[3], X[2])];

// Guess what kappa does to A, and let both clues (U1 to U2, U2 to U3) fill in the rest.
export function spread(first) {
  const map = Array(26).fill(-1), used = Array(26).fill(false), queue = [0];
  map[0] = first;
  used[first] = true;
  for (let k = 0; k < queue.length; k++) {
    const t = queue[k];
    for (const [a, b] of [[U[0], U[1]], [U[1], U[2]]]) {
      const from = a[t], to = b[map[t]];
      if (map[from] === to) continue;
      if (map[from] >= 0 || used[to]) return { map, clash: { from, to } };
      map[from] = to;
      used[to] = true;
      queue.push(from);
    }
  }
  return { map, clash: null };
}
export const KAPPA = [...Array(26).keys()].map(spread).filter((r) => !r.clash).map((r) => r.map);

// kappa = N^-1 P N, so N numbers the letters of kappa's one loop in order, starting anywhere.
export const LOOP = cycles(KAPPA[0])[0];
export function candidate(c) {
  const N = Array(26);
  LOOP.forEach((letter, j) => { N[letter] = mod(j + c); });
  return N;
}

const math = (html, cls = '') => h('p', { class: `math ${cls}`, html });
const unlock = (button) => { if (button.disabled) { button.disabled = false; sound.stamp(); } };
const locked = (label, next) => { const b = go(label, next); b.disabled = true; return b; };
const choice = (html, onclick) => h('button', { type: 'button', class: 'choice', onclick, html });
const inverse = '<sup>−1</sup>';
const swaps = (perm) => cycles(perm).map((c) => `<span>${c.map((i) => ABC[i]).join('')}</span>`).join('');

/* ---------- scenes ---------- */

// 1. Strip away everything already known. The line before stays in view, so each step can be checked.
const two = (lines, step) => lines.slice(Math.max(0, step - 1), step + 1)
  .map((l, i, shown) => `<span class="${i < shown.length - 1 ? 'before' : ''}">${l}</span>`).join('');

function peel(next) {
  let step = 0;
  const line = math('', 'equation steps');
  const says = p('You know all of <i>A</i><sub>1</sub>, the machine at the first press. Much of what it is made of is on the day key. <b>Peel that off.</b>');
  const onward = locked('Compare two presses →', next);
  const known = (html) => `<span class="known-part">${html}</span>`;
  const theta = '<span class="theta">θ</span>';
  const turned = '<i>N<sub>x</sub></i>';
  const N = '<i>N</i>', up = '<i>P<sup>x</sup></i>', down = '<i>P</i><sup>−x</sup>';
  const inside = `${N}${inverse} (${up} ${theta} ${down}) ${N}`;
  const LINES = [
    `<i>A</i><sub>1</sub> = ${known(`<i>S</i>${inverse}`)} ${turned}${inverse} ${theta} ${turned} ${known('<i>S</i>')}`,
    `<i>S A</i><sub>1</sub> <i>S</i>${inverse} = ${turned}${inverse} ${theta} ${turned}`,
    `<i>S A</i><sub>1</sub> <i>S</i>${inverse} = ${known(down)} ${N}${inverse} ${up} ${theta} ${down} ${N} ${known(up)}`,
    `${up} (<i>S A</i><sub>1</sub> <i>S</i>${inverse}) ${down} = ${inside}`,
    `<i>X</i><sub>1</sub> = ${inside}`,
  ];
  const STEPS = [
    ['Peel off the cables', 'The cables <i>S</i> are on the day key. Undo them on both sides.'],
    ['Write out the turned wheel', `A turned wheel is shift, wire, shift back: ${turned} = ${down} ${N} ${up}. Write that in, both times.`],
    ['Peel off the shifts', 'The day key also gives <i>x</i> = <i>g</i> − <i>r</i>. So the two outer shifts are known: undo them on both sides.'],
    ['Name the left side', 'Everything on the left is known, so you can work it out. Call it <b><i>X</i><sub>1</sub></b>.'],
  ];
  const button = choice(STEPS[0][0], () => {
    says.innerHTML = STEPS[step++][1];
    sound.click();
    paint();
    if (step === STEPS.length) { button.remove(); unlock(onward); }
    else button.textContent = STEPS[step][0];
  });
  const paint = () => { line.innerHTML = two(LINES, step); };
  paint();
  return [h('h2', {}, 'Peel off what you know'), line,
    p('<span class="theta">θ</span> is everything left of the right wheel: <i>M</i>, <i>L</i> and the mirror. No turnover happened in these six presses, so they stood still.'),
    button, says, onward];
}

// 2. One press later, only the right wheel has moved.
function neighbours(next) {
  let step = 0;
  const line = math('', 'equation steps');
  const says = p('Now the second press. Only one thing has changed: the right wheel stands one step further.');
  const list = h('div', { class: 'slip compact' });
  const onward = locked('Find κ →', next);
  const show = () => list.replaceChildren(...X.slice(0, step >= 3 ? 3 : 2).map((x, i) =>
    h('div', { class: 'swaps', html: `<b><i>X</i><sub>${i + 1}</sub></b> ${swaps(x)}` })));
  const N = '<i>N</i>', P = '<i>P</i>';
  const bracket = '(<i>P<sup>x</sup></i> <span class="theta">θ</span> <i>P</i><sup>−x</sup>)';
  const LINES = [
    `<i>X</i><sub>1</sub> = ${N}${inverse} ${bracket} ${N}`,
    `<i>X</i><sub>2</sub> = ${N}${inverse} ${P} ${bracket} ${P}${inverse} ${N}`,
    `<i>X</i><sub>2</sub> = (${N}${inverse} ${P} ${N}) <i>X</i><sub>1</sub> (${N}${inverse} ${P}${inverse} ${N})`,
    `<i>X</i><sub>2</sub> = κ <i>X</i><sub>1</sub> κ${inverse}, &nbsp; κ = ${N}${inverse} <i>P N</i>`,
  ];
  const STEPS = [
    ['Press once more', 'The bracket is the same as before, with one more <i>P</i> on each side.'],
    ['Look for <i>X</i><sub>1</sub>', `Slip <i>N N</i>${inverse} (which does nothing) in on both sides of the bracket. The middle is now exactly <i>X</i><sub>1</sub>.`],
    ['Name the rest', 'Call the outer part <b>κ</b>. The unknown θ has <b>dropped out</b>, and the same κ takes <i>X</i><sub>2</sub> to <i>X</i><sub>3</sub>.'],
  ];
  const button = choice(STEPS[0][0], () => {
    says.innerHTML = STEPS[step++][1];
    sound.click();
    paint();
    if (step === STEPS.length) { button.remove(); unlock(onward); }
    else button.innerHTML = STEPS[step][0];
  });
  function paint() {
    line.innerHTML = two(LINES, step);
    show();
  }
  paint();
  return [h('h2', {}, 'One press later'), line, says, list, button, onward];
}

// 3. The renaming puzzle from chapter 2, at full size.
function findKappa(next) {
  let first = 0, tries = 0, done = false;
  const letter = h('span', { class: 'window-letter' });
  const grid = h('div', { class: 'renaming' });
  const says = p('As in the shuffle chapter, two clues: κ renames <i>U</i><sub>1</sub> into <i>U</i><sub>2</sub>, and <i>U</i><sub>2</sub> into <i>U</i><sub>3</sub>. <b>Guess what A becomes</b>; the clues force the rest.');
  const onward = locked('From κ to the wheel →', next);
  const clues = h('div', { class: 'clues', html: U.map((u, i) =>
    `<div><b><i>U</i><sub>${i + 1}</sub></b> ${cycleText(u)}</div>`).join('') });
  function paint(result) {
    letter.textContent = ABC[first];
    const map = result?.map ?? Array(26).fill(-1);
    grid.innerHTML = map.map((v, i) => `<span class="${v >= 0 ? 'set' : ''}">${ABC[i]}<b>${v >= 0 ? ABC[v] : '·'}</b></span>`).join('');
  }
  function test() {
    const result = spread(first);
    paint(result);
    sound.click();
    const filled = result.map.filter((v) => v >= 0).length;
    if (!result.clash) {
      done = true;
      sound.stamp();
      says.innerHTML = 'All 26 fit, with no clash. <b>This is κ</b>, and no other guess survives.';
      row.remove();
      unlock(onward);
      return;
    }
    says.innerHTML = `A → ${ABC[first]} fails after ${filled} letters: ${ABC[result.clash.from]} would have to become ${ABC[result.clash.to]}, which cannot be. Try another.`;
    if (++tries === 3) row.append(rest);
  }
  const turn = (by) => { first = mod(first + by); sound.click(); paint(); };
  const rest = choice('Try the rest for me', () => {
    while (spread(first).clash) first = mod(first + 1);
    test();
  });
  const row = h('div', { class: 'row' }, choice('▼', () => turn(-1)), h('span', {}, 'A →'), letter, choice('▲', () => turn(1)), choice('Test it', test));
  paint();
  return [h('h2', {}, 'Find the renaming'),
    math('<i>U</i><sub>1</sub> = <i>X</i><sub>2</sub><i>X</i><sub>1</sub>, and so on: products have longer loops, so fewer guesses fit'), clues, says, row, grid, onward];
}

// 4. N numbers the letters round kappa's loop. Where to start is the twist.
function twist(next) {
  let c = 0;
  const seen = new Set([0]);
  const round = (i) => `rotate(${(i * 360) / 26} 180 160)`;
  const ring = (letters, y, cls) => letters.map((l, i) => `<text class="${cls}" x="180" y="${y}" font-size="16" transform="${round(i)}">${l}</text>`).join('');
  const fig = drawing(360, 320, 'The loop of kappa inside the alphabet', `
    <circle class="paperbit" cx="180" cy="160" r="150"/><circle class="paperbit" cx="180" cy="160" r="122"/>
    ${ring([...ABC], 29, '')}<g class="core">${ring(LOOP.map((i) => ABC[i]), 56, 'inner')}</g>
    <text x="180" y="150" font-size="13">inside: κ’s loop</text><text x="180" y="170" font-size="13">outside: what N gives</text>`);
  fig.classList.add('wheel', 'twist');
  const out = h('div', { class: 'slip compact' });
  const says = p('<i>N</i> turns κ’s loop into the alphabet, in order. <b>But starting where?</b>');
  const after = h('div', {});
  function paint() {
    const N = candidate(c);
    fig.querySelector('.core').style.rotate = `${(c * 360) / 26}deg`;
    out.replaceChildren(h('small', {}, `Possible wheel ${mod(c) + 1} of 26`),
      h('div', { class: 'wiring', html: `${ABC}<br><b>${N.map((v) => ABC[v]).join('')}</b>` }));
  }
  const turn = (by) => () => {
    c += by;
    seen.add(mod(c));
    sound.click();
    paint();
    if (seen.size >= 4 && !after.firstChild) {
      sound.stamp();
      after.append(
        p(`All 26 give the <b>same κ</b>: these messages cannot tell them apart. That is the <b>twist</b>. (The real wheel III is number ${mod(ROTORS.III.wiring[LOOP[0]]) + 1}.)`),
        go('Find the notches →', next));
    }
  };
  paint();
  return [h('h2', {}, 'Twenty-six wheels'), says,
    h('div', { class: 'duo' }, fig, h('div', { class: 'controls' }, h('div', { class: 'row' }, choice('◀ Turn', turn(-1)), choice('Turn ▶', turn(1))), out)), after];
}

export const wheel = [peel, neighbours, findKappa, twist];
