// Chapter 3: the real machine in the paper's symbols, and the Enigma equation.
import { h, p, drawing, tappable, go } from '../dom.js';
import { ABC, W, ROTORS, Machine, mul, inv, at, cycles, step } from '../core/enigma.js';
import { EXAMPLE } from './machine.js';
import { WHEEL } from './shuffles.js';
import * as sound from '../sound.js';

const math = (html, cls = '') => h('p', { class: `math ${cls}`, html });
const unlock = (button) => { if (button.disabled) { button.disabled = false; sound.stamp(); } };
const locked = (label, next) => { const b = go(label, next); b.disabled = true; return b; };
const choice = (html, onclick, label) => h('button', { type: 'button', class: 'choice', onclick, html, ...(label && { 'aria-label': label }) });

// In the order the current meets them on the way in.
const PARTS = [
  { key: 'S', x: 300, name: 'cables', says: '<b>S</b>: the plugboard. Its cables swap some letters in pairs.' },
  { key: 'N', x: 235, name: 'right wheel', says: '<b>N</b>: the right wheel. It moves at every key press.' },
  { key: 'M', x: 170, name: 'middle wheel', says: '<b>M</b>: the middle wheel. It moves now and then.' },
  { key: 'L', x: 105, name: 'left wheel', says: '<b>L</b>: the left wheel. It hardly ever moves.' },
  { key: 'R', x: 40, name: 'mirror', says: '<b>R</b>: the reflector, our mirror. It swaps all 26 letters in 13 pairs.' },
];

const strip = () => drawing(360, 138, 'The parts of the machine, from the reflector to the plugboard',
  `<path class="line" style="opacity:.3" d="M40 62H346"/>`
  + PARTS.map((part) => `<g class="part" data-key="${part.key}"><rect class="paperbit" x="${part.x - 27}" y="22" width="54" height="80" rx="6"/>
    <text class="symbol" x="${part.x}" y="71" font-size="26">?</text>${part.name.split(' ').map((word, i) => `<text x="${part.x}" y="${118 + i * 14}" font-size="12">${word}</text>`).join('')}</g>`).join('')
  + '<text x="345" y="14" font-size="11">KEYS</text>');

// The Enigma equation, one shuffle per part. x, y, z say how far the wheels have turned.
export function equationPermutation(machine) {
  const [z, y, x] = machine.settings(), [L, M, N] = machine.rotors, S = machine.plugs;
  const Nx = at(N.wiring, x), My = at(M.wiring, y), Lz = at(L.wiring, z);
  return mul(inv(S), inv(Nx), inv(My), inv(Lz), machine.reflector, Lz, My, Nx, S);
}
export const startMachine = () => new Machine(EXAMPLE.day);

const swaps = (perm) => cycles(perm).map((c) => `<span>${c.map((i) => ABC[i]).join('')}</span>`).join('');
const inverse = '<sup>−1</sup>';
const turned = (letter, sub, back) => `<i>${letter}</i><sub>${sub}</sub>${back ? inverse : ''}`;
const full = () => `<i>S</i>${inverse} ${turned('N', 'x', true)} ${turned('M', 'y', true)} ${turned('L', 'z', true)} <i>R</i> ${turned('L', 'z')} ${turned('M', 'y')} ${turned('N', 'x')} <i>S</i>`;

/* ---------- scenes ---------- */

// 1. Give every part its letter.
function names(next) {
  const fig = strip();
  const says = p('Mathematicians give each part a one-letter name. Each part is a shuffle of 26 letters. <b>Tap all five.</b>');
  const onward = locked('Now write the journey →', next);
  const seen = new Set();
  fig.querySelectorAll('.part').forEach((g) => {
    const part = PARTS.find((q) => q.key === g.dataset.key);
    tappable(g, () => {
      g.querySelector('.symbol').textContent = part.key;
      says.innerHTML = part.says;
      seen.add(part.key);
      sound.click();
      if (seen.size === PARTS.length) unlock(onward);
    });
  });
  return [h('h2', {}, 'Name the parts'), fig, says, onward];
}

// 2. Build the equation in the order the current travels.
function journey(next) {
  const way = ['S', 'N', 'M', 'L', 'R', 'L', 'M', 'N', 'S'];
  let step = 0;
  const fig = strip();
  fig.querySelectorAll('.part').forEach((g) => { g.querySelector('.symbol').textContent = g.dataset.key; });
  const line = math('&nbsp;', 'equation');
  const says = p('');
  const choices = h('div', { class: 'row' });
  const onward = locked('How far has a wheel turned? →', next);
  const label = (k) => `<i>${way[k]}</i>${k > 4 ? inverse : ''}`;
  function paint() {
    line.innerHTML = way.slice(0, step).map((_, k) => label(k)).reverse().join(' ') || '&nbsp;';
    fig.querySelectorAll('.part').forEach((g) => g.classList.toggle('on', step > 0 && g.dataset.key === way[step - 1]));
    if (step === way.length) {
      says.innerHTML = 'That is one key press from end to end. Read it <b>from right to left</b>.';
      choices.replaceChildren();
      return unlock(onward);
    }
    const back = step > 4;
    says.innerHTML = step === 0 ? 'You press a key. <b>Which part does the current meet first?</b>'
      : step === 5 ? 'It bounced. Going back through a part <b>undoes</b> it, written <sup>−1</sup>. What is next?'
      : 'And next? It goes on the <b>left</b>.';
    choices.replaceChildren(...['R', 'L', 'M', 'N', 'S'].map((key) =>
      choice(`<i>${key}</i>${back ? inverse : ''}`, () => {
        if (key !== way[step]) { says.innerHTML = 'Not that one. Follow the line in the drawing, one part at a time.'; return; }
        step++;
        sound.click();
        paint();
      }, key)));
  }
  paint();
  return [h('h2', {}, 'Write the journey'), fig, line, says, choices, onward];
}

// 3. The two letters on the day key that say how far a wheel has turned.
function ringAndGround(next) {
  let g = 0, r = 0;
  const used = new Set();
  const round = (radius, i) => [180 + radius * Math.sin((i / 26) * 2 * Math.PI), 110 - radius * Math.cos((i / 26) * 2 * Math.PI)];
  const letters = [...ABC].map((c, i) => `<text x="180" y="33" font-size="12" transform="rotate(${(i * 360) / 26} 180 110)">${c}</text>`).join('');
  const wires = [[0, 9], [3, 17], [6, 12], [14, 22], [19, 2]].map(([a, b]) => `<path class="line" style="opacity:.55" d="M${round(56, a)} Q180 110 ${round(56, b)}"/>`).join('');
  const fig = drawing(360, 212, 'A wheel: a ring of letters around the wiring, with a window at the top',
    `<circle class="paperbit" cx="180" cy="110" r="92"/><g class="ring">${letters}</g>
    <circle class="paperbit" cx="180" cy="110" r="62"/><g class="core">${wires}<circle cx="180" cy="54" r="5" style="fill:var(--red)"/></g>
    <rect x="169" y="18" width="22" height="22" rx="3" style="fill:none;stroke:var(--red);stroke-width:2.5"/>
    <text x="180" y="9" font-size="11">window</text>`);
  fig.classList.add('wheel');
  const out = h('div', { class: 'slip compact' });
  const says = p('A wheel is a <b>ring of letters</b> around the <b>wiring</b>. The red dot marks the wiring. <b>Try both buttons.</b>');
  const onward = locked('Why is that a renaming? →', next);
  function paint() {
    const x = (((g - r) % 26) + 26) % 26;
    fig.querySelector('.ring').style.rotate = `${(-g * 360) / 26}deg`;
    fig.querySelector('.core').style.rotate = `${(-(g - r) * 360) / 26}deg`;
    out.replaceChildren(
      h('div', { html: `window <i>g</i> = <b>${ABC[g % 26]}</b> (${g % 26}) &nbsp; ring <i>r</i> = <b>${ABC[r % 26]}</b> (${r % 26})` }),
      h('div', { class: 'big', html: `<i>x</i> = <i>g</i> − <i>r</i> = ${x}` }));
  }
  const act = (kind, message) => () => {
    g++;
    if (kind === 'ring') r++;
    used.add(kind);
    sound.click();
    paint();
    says.innerHTML = used.size < 2 ? message
      : `${message} So the day key needs <b>both</b>: the current only feels <i>x</i> = <i>g</i> − <i>r</i>.`;
    if (used.size === 2) unlock(onward);
  };
  const buttons = h('div', { class: 'row' },
    choice('Turn the wheel', act('wheel', 'Letters and wiring moved <b>together</b>, so <i>x</i> changed.')),
    choice('Slide the ring', act('ring', 'Only the letters moved. New letter in the window, <b>same wiring position</b>.')));
  paint();
  return [h('h2', {}, 'Ring and ground'), fig, buttons, out, says, onward];
}

// 4. Why a turned wheel is shift, wire, shift back: the wiring turns, the contacts around it do not.
const SIX = 'ABCDEF';
// Current enters at fixed contact a of a wheel turned x steps.
export function turnedPath(a, x) {
  const entry = (a + x) % 6;       // the point of the wheel now touching a
  const exit = WHEEL[entry];       // the wire, which never changes
  return { entry, exit, out: (((exit - x) % 6) + 6) % 6 };
}

function turnedWheel(next) {
  let turns = 0, step = 0, done = false;
  const spot = (radius, i) => [180 + radius * Math.sin((i / 6) * 2 * Math.PI), 110 - radius * Math.cos((i / 6) * 2 * Math.PI)];
  const contact = (i) => { const [x, y] = spot(94, i); return `<circle class="paperbit contact" cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y + 5}" font-size="14">${SIX[i]}</text>`; };
  const pin = (i) => { const [x, y] = spot(52, i); return `<circle class="pin" cx="${x}" cy="${y}" r="9"/><text class="pin-name" x="${x}" y="${y + 4}" font-size="11">${SIX[i]}</text>`; };
  const wire = (i) => `<path class="line wire" d="M${spot(43, i)} Q180 110 ${spot(43, WHEEL[i])}"/>`;
  const fig = drawing(360, 220, 'A wheel turning inside six fixed contacts', `
    <circle class="paperbit" cx="180" cy="110" r="68"/>
    <g class="core">${[0, 1, 2, 3, 4, 5].map(wire).join('')}${[0, 1, 2, 3, 4, 5].map(pin).join('')}</g>
    <g class="bridges"></g>${[0, 1, 2, 3, 4, 5].map(contact).join('')}
    <text x="42" y="30" font-size="12">outer: fixed</text><text x="318" y="30" font-size="12">inner: turns</text>`);
  fig.classList.add('wheel');
  const line = math('&nbsp;', 'equation');
  const says = p('The outer letters are bolted to the machine. Only the wheel inside turns, and its wires go with it. <b>Turn it, then follow A.</b>');
  const onward = locked('When do the others move? →', next);
  const follow = choice('', () => {
    step = step % 3 + 1;
    sound.click();
    if (step === 3) { done = true; unlock(onward); }
    paint();
  });
  const turn = choice('Turn the wheel', () => { turns++; step = done ? 3 : 0; sound.click(); paint(); });
  function paint() {
    const x = turns % 6;
    const { entry, exit, out } = turnedPath(0, x);
    fig.querySelector('.core').style.rotate = `${-turns * 60}deg`;
    // The wheel's letters turn the other way, so they stay upright.
    fig.querySelectorAll('.pin-name').forEach((t) => { t.style.rotate = `${turns * 60}deg`; });
    fig.querySelectorAll('.wire').forEach((w, i) => w.classList.toggle('hot', step >= 2 && i === entry));
    fig.querySelectorAll('.contact').forEach((c, i) => c.classList.toggle('on', (step >= 1 && i === 0) || (step === 3 && i === out)));
    const bridge = (i) => `<path class="line hot" d="M${spot(81, i)} L${spot(61, i)}"/>`;
    fig.querySelector('.bridges').innerHTML = (step >= 1 ? bridge(0) : '') + (step === 3 ? bridge(out) : '');
    // The formula grows from the right, the way it is read.
    line.innerHTML = [`<i>P</i><sup>−x</sup>`, `<i>N</i>`, `<i>P</i><sup>x</sup>`].slice(3 - step).join(' ')
      + (step === 3 ? ' = <i>N<sub>x</sub></i>' : '') || '&nbsp;';
    follow.textContent = ['1. Shift in', '2. Follow the wire', '3. Shift back', 'Watch again'][step];
    follow.disabled = x === 0 && !done;
    const steps = `turned <i>x</i> = ${x}`;
    if (step === 1) says.innerHTML = `<b>Shift in</b> (${steps}): fixed A now touches the wheel’s point <b>${SIX[entry]}</b>, ${x} along.`;
    else if (step === 2) says.innerHTML = `<b>Same wire</b> as ever: inside the wheel, ${SIX[entry]} leads to <b>${SIX[exit]}</b>.`;
    else if (step === 3) says.innerHTML = `<b>Shift back</b>: the wheel’s ${SIX[exit]} now sits at fixed <b>${SIX[out]}</b>, ${x} earlier. Same wiring, <b>new names</b>. Turn again and see.`;
  }
  paint();
  return [h('h2', {}, 'Why turning renames'), fig, h('div', { class: 'row' }, turn, follow), line, says, onward];
}

// 5. What a notch is: a cut in the rim that lets a lever through.
function notch(next) {
  const V = ROTORS.III.notch;
  let letter = V - 3, turns = 0, pushed = 0;
  const step26 = 360 / 26;
  const letters = [...ABC].map((c, i) => `<text x="110" y="48" font-size="11" transform="rotate(${i * step26} 110 112)">${c}</text>`).join('');
  // The cut is a quarter turn from the window, where the lever rests.
  const cut = `<path class="cut" d="M177 101 L162 112 L177 123 Z" transform="rotate(${V * step26} 110 112)"/>`;
  const teeth = Array.from({ length: 12 }, (_, i) => `<path class="line" d="M300 84 v-10" transform="rotate(${i * 30} 300 112)"/>`).join('');
  const fig = drawing(360, 205, 'The right wheel with a cut in its rim, a lever, and the middle wheel',
    `<g class="spin right"><circle class="paperbit" cx="110" cy="112" r="78"/>${cut}${letters}</g>
    <rect x="99" y="35" width="22" height="20" rx="3" style="fill:none;stroke:var(--red);stroke-width:2.5"/>
    <text x="110" y="20" font-size="11">right wheel</text><text x="300" y="50" font-size="11">middle wheel</text>
    <g class="spin middle"><circle class="paperbit" cx="300" cy="112" r="28"/>${teeth}<circle cx="300" cy="94" r="4" style="fill:var(--red)"/></g>
    <path class="line lever" d="M260 112 H191"/><text x="230" y="102" font-size="11">lever</text>`);
  fig.classList.add('notch');
  const says = p('A <b>notch</b> is a small cut in the rim of a wheel. A lever rubs on the rim, trying to push the next wheel. <b>Press keys and watch it.</b>');
  const onward = locked('Watch all three wheels →', next);
  function paint() {
    fig.querySelector('.right').style.rotate = `${-(V - 3 + turns) * step26}deg`;
    fig.querySelector('.middle').style.rotate = `${pushed * 30}deg`;
    fig.querySelector('.lever').setAttribute('d', letter === V ? 'M249 112 H176' : 'M260 112 H191');
  }
  const button = choice('Press a key', () => {
    const push = letter === V;
    letter = (letter + 1) % 26;
    turns++;
    if (push) pushed++;
    sound.click();
    paint();
    if (push) {
      sound.stamp();
      says.innerHTML = 'The lever was in the notch, so it <b>pushed the middle wheel</b> one step. That is the turnover.';
      unlock(onward);
    } else if (letter === V) says.innerHTML = `The window shows <b>${ABC[V]}</b> and the lever has <b>dropped into the notch</b>. Press once more.`;
    else says.innerHTML = 'The rim holds the lever off. Only the right wheel turns.';
  });
  paint();
  return [h('h2', {}, 'What is a notch?'), fig, button, says, onward];
}

// 6. Turnover: the notches, and the double step. Windows are read left to right: wheels II, I, III.
export const TURNOVER = {
  start: W('FPT'),
  press: (windows) => step(windows, ROTORS.I.notch, ROTORS.III.notch),
};

function turnover(next) {
  let windows = TURNOVER.start, presses = 0;
  const wheel = (x, name, note) => `<rect class="paperbit" x="${x - 30}" y="26" width="60" height="90" rx="6"/>
    <text x="${x}" y="16" font-size="12">${name}</text>
    <g class="roll"><text class="above" x="${x}" y="48" font-size="14"></text><text class="now" x="${x}" y="80" font-size="28"></text><text class="below" x="${x}" y="108" font-size="14"></text></g>
    <rect x="${x - 24}" y="56" width="48" height="32" rx="3" style="fill:none;stroke:var(--red);stroke-width:2"/>
    <text x="${x}" y="132" font-size="11">${note}</text>`;
  const fig = drawing(360, 138, 'The letters in the three windows',
    wheel(80, 'left', 'wheel II') + wheel(180, 'middle', `notch at ${ABC[ROTORS.I.notch]}`) + wheel(280, 'right', `notch at ${ABC[ROTORS.III.notch]}`));
  const says = p('Each wheel has its notch at its own letter. Keep pressing and watch the three windows.');
  const onward = locked('Put it all in the equation →', next);
  const rolls = [...fig.querySelectorAll('.roll')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function paint() {
    rolls.forEach((g, i) => {
      for (const [cls, by] of [['above', -1], ['now', 0], ['below', 1]]) g.querySelector(`.${cls}`).textContent = ABC[(windows[i] + by + 26) % 26];
    });
  }
  const button = choice('Press a key', () => {
    const before = windows;
    windows = TURNOVER.press(windows);
    presses++;
    sound.click();
    paint();
    const moved = windows.map((w, i) => w !== before[i]);
    if (!still) rolls.forEach((g, i) => { if (moved[i]) g.animate([{ transform: 'translateY(14px)' }, { transform: 'translateY(0)' }], { duration: 300 }); });
    if (moved[0]) {
      says.innerHTML = 'The middle wheel stood on its own notch, so it moved <b>again</b> and took the left wheel with it: the <b>double step</b>.';
      unlock(onward);
    } else if (moved[1]) says.innerHTML = 'The right wheel left its notch and dragged the middle one along: a <b>turnover</b>. The notch is on the letter ring, so it goes by the <b>window letter <i>g</i></b>, not by <i>x</i>.';
    else says.innerHTML = presses < 3 ? 'Only the right wheel moves.' : 'Only the right wheel moves. A turnover comes once in every 26 presses.';
  });
  paint();
  return [h('h2', {}, 'Turnover'), fig, button, says, onward];
}

// 7. With turning wheels the shuffle changes at every press.
function moving(next) {
  const machine = startMachine();
  let presses = 0;
  const list = h('div', { class: 'swaps' });
  const where = h('small', {});
  const onward = locked('Look at those pairs →', next);
  const says = p('A turned wheel <i>N</i> is written <i>N<sub>x</sub></i>, with <i>x</i> = <i>g<sub>N</sub></i> − <i>r<sub>N</sub></i>. Likewise <i>y</i> for <i>M</i> and <i>z</i> for <i>L</i>.');
  function paint() {
    const [z, y, x] = machine.settings();
    where.innerHTML = `<i class="sym">x</i> = ${x} &nbsp; <i class="sym">y</i> = ${y} &nbsp; <i class="sym">z</i> = ${z}`;
    list.innerHTML = swaps(equationPermutation(machine));
  }
  const button = choice('Press a key', () => {
    machine.press(0);
    sound.click();
    paint();
    if (++presses >= 3) unlock(onward);
  });
  paint();
  return [h('h2', {}, 'The Enigma equation'), math(`<i>π</i> = ${full()}`, 'equation'), says,
    h('div', { class: 'slip compact' }, where, h('span', {}, 'π, the whole machine right now:'), list), button, onward];
}

// 8. Why the machine swaps in pairs and never lights the key pressed.
function never(next) {
  const machine = startMachine();
  let tries = 0, guess = null;
  const says = p('<i>π</i> is the reflector with new names: <i>π</i> = <i>T</i><sup>−1</sup> <i>R T</i>, where <i>T</i> = <i>L<sub>z</sub> M<sub>y</sub> N<sub>x</sub> S</i> is the way in.');
  const ask = p('<b>Can pressing A ever light lamp A?</b>');
  const out = h('div', { class: 'slip compact' }, h('small', {}, 'Make your guess, then test it'));
  const choices = h('div', { class: 'row' });
  const onward = locked('What would a spy know? →', next);
  function press() {
    const { out: lamp } = machine.press(0);
    sound.click();
    out.replaceChildren(h('small', {}, `Press ${++tries}`), h('span', {}, `A → ${ABC[lamp]}`));
    if (tries === 3) {
      ask.innerHTML = `${guess ? 'Not ever' : 'Right, never'}. <i>R</i> swaps every letter with <i>another</i>, and renaming keeps that shape. So <i>π</i> is always <b>13 swaps</b>: no letter stays put.`;
      choices.replaceChildren();
      unlock(onward);
    }
  }
  const answer = (yes) => () => {
    guess = yes;
    ask.innerHTML = 'Test it. The wheels turn each time.';
    choices.replaceChildren(choice('Press A', press));
    sound.click();
  };
  choices.append(choice('Yes, sometimes', answer(true)), choice('No, never', answer(false)));
  return [h('h2', {}, 'A letter is never itself'), says, ask, choices, out, onward];
}

// 9. What is known in Warsaw, and what has to be found.
function unknowns(next) {
  const CARDS = [
    ['S', false, 'The plugboard is on the settings sheets that spies passed on.'],
    ['x y z', false, '<i>g</i> and <i>r</i> are on the same sheets, so <i>x</i>, <i>y</i>, <i>z</i> are known.'],
    ['N', true, 'Unknown: the wiring inside the right wheel.'],
    ['M', true, 'Unknown: the wiring inside the middle wheel.'],
    ['L', true, 'Unknown: the wiring inside the left wheel.'],
    ['R', true, 'Unknown: the wiring of the reflector.'],
  ];
  const says = p('It is 1932. Spies have passed on the settings sheets for two months. <b>Tap each symbol: known or unknown?</b>');
  const after = h('div', {});
  const seen = new Set();
  const cards = CARDS.map(([name, unknown, why], k) => {
    const card = choice(`<i>${name}</i>`, () => {
      card.classList.add(unknown ? 'unknown' : 'known');
      card.innerHTML = `<i>${name}</i><small>${unknown ? '?' : '✓'}</small>`;
      says.innerHTML = why;
      seen.add(k);
      sound.click();
      if (seen.size === CARDS.length && !after.firstChild) {
        sound.stamp();
        after.append(p('Four unknown shuffles. The way in: every message sent by radio began with a <b>key typed twice</b>.'),
          go('Listen to the radio →', next));
      }
    }, name);
    return card;
  });
  return [h('h2', {}, 'What is missing?'), math(`<i>π</i> = ${full()}`, 'equation'), says, h('div', { class: 'row' }, ...cards), after];
}

export const named = [names, journey, ringAndGround, turnedWheel, notch, turnover, moving, never, unknowns];
