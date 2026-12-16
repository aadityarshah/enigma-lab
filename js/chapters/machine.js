// Chapter 1: what the machine does, and how two people used it.
import { h, p, drawing, go, person } from '../dom.js';
import { Machine, ABC, at } from '../core/enigma.js';
import * as sound from '../sound.js';

// The order of the keys on a real Enigma.
const ROWS = ['QWERTZUIO', 'ASDFGHJK', 'PYXCVBNML'];

// The day's settings, shared by everyone on the network. Invented for this page.
const DAY = { rotors: ['II', 'I', 'III'], ring: 'BDC', ground: 'FOG', plugs: ['AM', 'TE', 'BL', 'QS', 'ON', 'RF'] };
const enigma = (ground = DAY.ground) => new Machine({ ...DAY, ground });

const KEY = 'KAT';      // the three letters the sender picks
const WORDS = 'ANGRIFFXUMXNEUN'; // the machine has no space key, so X stands for a space
const SENT_KEY = enigma().type(KEY + KEY);
const SENT_TEXT = enigma(KEY).type(WORDS);
const AT_DAY = enigma().type(WORDS); // the same words with the wheels at the day's letters
export const EXAMPLE = { words: WORDS, key: KEY, atDay: AT_DAY, sentKey: SENT_KEY, sentText: SENT_TEXT, day: DAY };

const fives = (s) => s.match(/.{1,5}/g)?.join(' ') ?? '';

/* ---------- shared pieces ---------- */

// A lamp board above a keyboard. `press(letter)` returns the letter to light.
function keyboard(press) {
  const lamps = {};
  const board = (make) => h('div', { class: 'board' }, ...ROWS.map((row) => h('div', {}, ...[...row].map(make))));
  const lampBoard = board((c) => (lamps[c] = h('span', { class: 'lamp' }, c)));
  lampBoard.setAttribute('aria-hidden', 'true');
  const hit = (c) => {
    const lit = press(c);
    Object.values(lamps).forEach((l) => l.classList.remove('lit'));
    lamps[lit].classList.add('lit');
    sound.click();
  };
  const keys = board((c) => h('button', { type: 'button', class: 'key', onclick: () => hit(c) }, c));
  const el = h('div', { class: 'machine' }, lampBoard, keys);
  // The computer's own keyboard works too.
  function typed(e) {
    if (!el.isConnected) return removeEventListener('keydown', typed);
    const c = e.key.toUpperCase();
    if (lamps[c] && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('dialog[open]')) hit(c);
  }
  addEventListener('keydown', typed);
  return el;
}

// The machine as a picture: lamps, keys, three wheels and the cables in front.
const box = () => {
  const dots = (y, n, x0) => Array.from({ length: n }, (_, i) => `<circle class="paperbit" cx="${x0 + i * 22}" cy="${y}" r="8"/>`).join('');
  return `
    <rect class="paperbit" x="70" y="8" width="220" height="180" rx="10"/>
    ${[130, 180, 230].map((x) => `<rect class="paperbit" x="${x - 14}" y="20" width="28" height="34" rx="4"/><path class="line" d="M${x - 14} 30 h28 M${x - 14} 44 h28"/>`).join('')}
    ${dots(75, 9, 92)}${dots(96, 8, 103)}
    ${dots(128, 9, 92)}${dots(149, 8, 103)}
    <path class="line" d="M115 172 q25 34 60 2 M160 172 q40 30 90 0" style="stroke:var(--red)"/>
    <circle cx="115" cy="172" r="4"/><circle cx="175" cy="174" r="4"/><circle cx="160" cy="172" r="4"/><circle cx="250" cy="172" r="4"/>`;
};

/* ---------- scenes ---------- */

function what(next) {
  return [
    h('h2', {}, 'Meet Enigma'),
    drawing(360, 196, 'An Enigma machine: three wheels, a board of lamps, a keyboard and cables', box()),
    p('A German engineer, Arthur Scherbius, designed it to keep <b>business</b> messages secret, and sold it to anyone who paid.'),
    p('The German army liked it, added a board of cables in front, and kept its own version to itself.'),
    go('Press some keys →', next),
  ];
}

function press(next) {
  const machine = enigma();
  let typed = '', lit = '';
  const tape = h('div', { class: 'slip' }, h('small', {}, 'Press a key. Then press it again.'));
  const note = p('');
  const onward = go('Look inside →', next);
  onward.disabled = true;
  const keys = keyboard((c) => {
    const out = ABC[machine.press(ABC.indexOf(c)).out];
    typed += c;
    lit += out;
    tape.replaceChildren(
      h('div', {}, h('small', {}, 'You typed '), typed.slice(-15)),
      h('div', {}, h('small', {}, 'Lamps lit '), h('b', {}, lit.slice(-15))));
    if (/(.)\1\1/.test(typed)) {
      note.innerHTML = 'The same key, again and again, but the lamps <b>keep changing</b>. And a key never lights its own letter.';
      onward.disabled = false;
    } else if (typed.length >= 3) note.innerHTML = 'Now press <b>one</b> key three times in a row.';
    return out;
  });
  return [h('h2', {}, 'Press a key, a lamp lights'), keys, tape, note, onward];
}

// Where the current goes. From the right: cables, three wheels, and a mirror that sends it back.
const GUTTER = [338, 270, 204, 138, 72];
const PARTS = [[304, 'CABLES'], [237, 'WHEEL 3'], [171, 'WHEEL 2'], [105, 'WHEEL 1'], [34, 'MIRROR']];

function inside(next) {
  const machine = enigma();
  const fig = drawing(360, 262, 'The path of the current through the machine', `
    ${PARTS.map(([x, name], i) => `<rect class="paperbit" x="${x - 24}" y="34" width="48" height="222" rx="5"/>
      <text x="${x}" y="14" font-size="11">${name}</text>
      <text class="window" x="${x}" y="30" font-size="13" style="fill:var(--red)" data-part="${i}"></text>`).join('')}
    <text x="345" y="30" font-size="11">KEYS</text>
    <g id="wires"></g>
    <g id="path"></g>`);
  fig.classList.add('tall');
  const layer = fig.querySelector('#path');
  const wires = fig.querySelector('#wires');
  const height = (letter) => 46 + letter * 8;
  const faint = (d) => `<path d="${d}" style="fill:none;stroke:var(--ink);stroke-width:.7;opacity:.22"/>`;
  const through = (perm, centre, lift = 0) => perm.map((to, from) =>
    `M${centre + 24} ${height(from) + lift} L${centre - 24} ${height(to) + lift}`).join('');
  // A wheel's wires are drawn three times over, one above the other, so that turning has no gap.
  function wiring() {
    const [z, y, x] = machine.settings(), [L, M, N] = machine.rotors;
    const wheels = [[at(L.wiring, z), 105], [at(M.wiring, y), 171], [at(N.wiring, x), 237]];
    // The mirror has only one side: its wires loop back to where they came in.
    const loops = machine.reflector.map((to, from) => (to < from ? ''
      : `M58 ${height(from)} C20 ${height(from)} 20 ${height(to)} 58 ${height(to)}`)).join('');
    wires.innerHTML = faint(through(machine.plugs, 304) + loops) + wheels.map(([perm, centre], i) => `
      <clipPath id="wheel${i}"><rect x="${centre - 24}" y="40" width="48" height="212"/></clipPath>
      <g clip-path="url(#wheel${i})"><g class="drum">${faint([-208, 0, 208].map((lift) => through(perm, centre, lift)).join(''))}</g></g>`).join('');
  }
  // WHEEL 1 is the leftmost, so it comes first in the machine's own list.
  const letters = [3, 2, 1].map((part) => fig.querySelector(`.window[data-part="${part}"]`)).reverse();
  const windows = () => letters.forEach((t, i) => { t.textContent = ABC[machine.windows[i]]; });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const move = (el, frames, options) => { if (!still) el.animate(frames, { fill: 'backwards', ...options }); };
  // One click forward: the wires and the window letter roll up into place.
  function roll(wheel) {
    const click = { duration: 450, easing: 'cubic-bezier(.3,.7,.3,1.25)' };
    move(wires.querySelectorAll('.drum')[wheel], [{ transform: 'translateY(8px)' }, { transform: 'translateY(0)' }], click);
    move(letters[wheel], [{ transform: 'translateY(9px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], click);
  }
  const caption = p('Each part is a tangle of wires: a letter goes in one side and comes out as another. Press a key to follow one.');
  const onward = go('Who sets the wheels? →', next);
  onward.disabled = true;
  let count = 0;

  function send(c) {
    const before = [...machine.windows];
    const { path, out } = machine.press(ABC.indexOf(c));
    windows();
    wiring();
    machine.windows.forEach((letter, i) => { if (letter !== before[i]) roll(i); });
    // Ten letters: key, four on the way in, then the mirror and four on the way out.
    const there = path.slice(0, 5).map(height), back = path.slice(5).reverse().map(height);
    there.forEach((y, i) => {
      const gap = back[i] - y;
      if (Math.abs(gap) < 18) {
        const mid = (y + back[i]) / 2, side = gap >= 0 ? 1 : -1;
        there[i] = mid - 9 * side;
        back[i] = mid + 9 * side;
      }
    });
    const line = (ys, colour) => `<polyline class="line trace" pathLength="1" stroke-dasharray="1" style="stroke:${colour}" points="${ys.map((y, i) => `${GUTTER[i]},${y}`).join(' ')}"/>`;
    const node = (x, y, letter, colour) => `<g class="node"><circle cx="${x}" cy="${y}" r="8.5" style="fill:var(--card);stroke:${colour};stroke-width:2"/>
      <text x="${x}" y="${y + 4}" font-size="12">${ABC[letter]}</text></g>`;
    layer.innerHTML = line(there, 'var(--ink)') + line(back, 'var(--red)')
      + `<path class="line trace" pathLength="1" stroke-dasharray="1" d="M72 ${there[4]} C20 ${there[4]} 20 ${back[4]} 72 ${back[4]}" style="stroke:var(--red)"/>`
      + there.map((y, i) => node(GUTTER[i], y, path[i], 'var(--ink)')).join('')
      + back.map((y, i) => node(GUTTER[i], y, path[9 - i], 'var(--red)')).join('');
    // After the wheel has clicked, the current runs in, round the mirror, and out again.
    const [inward, outward, turnaround] = layer.querySelectorAll('.trace');
    [[inward, 250, 300], [turnaround, 550, 120], [outward, 670, 300]].forEach(([el, delay, duration], k) => {
      // The way out is listed from the keys end, so it is drawn backwards to start at the mirror.
      move(el, [{ strokeDashoffset: k === 2 ? -1 : 1 }, { strokeDashoffset: 0 }], { delay, duration });
    });
    layer.querySelectorAll('.node').forEach((el, i) => {
      move(el, [{ opacity: 0 }, { opacity: 1 }], { delay: i < 5 ? 250 + i * 70 : 670 + (9 - i) * 70, duration: 150 });
    });
    caption.innerHTML = `<b>${c}</b> goes in and lamp <b>${ABC[out]}</b> lights. Before every letter a wheel <b>clicks forward</b>, so the path changes.`;
    if (++count >= 3) onward.disabled = false;
    sound.click();
  }
  windows();
  wiring();
  const buttons = [...'ABC'].map((c) => h('button', { type: 'button', class: 'choice', onclick: () => send(c) }, `Press ${c}`));
  return [h('h2', {}, 'Follow the current'), fig, h('div', { class: 'row' }, ...buttons), caption, onward];
}

// The day key, carried out one line at a time.
const KEY_LINES = [
  ['Wheel order', DAY.rotors.join('  '), 'Three wheels go into the machine, in this order from left to right.'],
  ['Ring settings', [...DAY.ring].join(' '), 'Each wheel wears a ring of letters. It can be slid round the wiring inside and locked at this letter.'],
  ['Cables', DAY.plugs.join(' '), 'Join each pair of letters with a cable on the front.'],
  ['Start letters', [...DAY.ground].join(' '), 'Close the lid and turn each wheel until this letter shows in its window. Also called the <b>ground setting</b>.'],
];

function daykey(next) {
  let done = 0;
  const wheel = (x, i) => `<rect class="paperbit" x="${x - 34}" y="8" width="68" height="76" rx="6"/>
    <text x="${x}" y="28" font-size="14" class="order">?</text>
    <rect class="paperbit" x="${x - 14}" y="36" width="28" height="24" rx="3"/><text x="${x}" y="54" font-size="17" class="window"></text>
    <text x="${x}" y="77" font-size="12" class="ring"></text>`;
  const fig = drawing(360, 122, 'Three wheel slots and the cables in front', [90, 180, 270].map(wheel).join('') + '<g class="cables"></g>');
  const says = p('Every morning, each operator set up the machine from the same secret sheet. Today’s line is the <b>day key</b>. <b>Follow it, top to bottom.</b>');
  const onward = go('Set the wheels yourself →', next);
  onward.disabled = true;
  const act = [
    () => fig.querySelectorAll('.order').forEach((t, i) => { t.textContent = DAY.rotors[i]; }),
    () => fig.querySelectorAll('.ring').forEach((t, i) => { t.textContent = `ring ${DAY.ring[i]}`; }),
    () => { fig.querySelector('.cables').innerHTML = DAY.plugs.map((pair, i) => `<path class="line" style="stroke:var(--red)" d="M${28 + i * 58} 100 q10 20 20 0"/><text x="${28 + i * 58}" y="96" font-size="12">${pair[0]}</text><text x="${48 + i * 58}" y="96" font-size="12">${pair[1]}</text>`).join(''); },
    () => fig.querySelectorAll('.window').forEach((t, i) => { t.textContent = DAY.ground[i]; }),
  ];
  const rows = KEY_LINES.map(([name, value, why], i) => {
    const row = h('button', { type: 'button', class: 'choice key-line', onclick: () => {
      act[i]();
      done = i + 1;
      row.disabled = true;
      row.classList.add('done');
      says.innerHTML = why;
      sound.click();
      if (rows[done]) rows[done].disabled = false;
      else { onward.disabled = false; sound.stamp(); }
    } }, h('small', {}, name), h('span', {}, value));
    row.disabled = i > 0;
    return row;
  });
  fig.classList.add('day');
  return [h('h2', {}, 'The day key'), fig, h('div', { class: 'key-sheet' }, ...rows), says, onward];
}

function settings(next) {
  const start = [...'DQE']; // a couple of clicks away from today's letters
  const out = h('b', {});
  const note = p('Wheels, rings and cables are set. Now turn the wheels to today’s <b>start letters</b>.');
  const onward = go('Send a message →', next);
  onward.disabled = true;
  let solved = false;
  const dials = start.map((_, i) => {
    const letter = h('span', { class: 'window-letter' }, start[i]);
    const turn = (by) => {
      start[i] = ABC[(ABC.indexOf(start[i]) + by + 26) % 26];
      letter.textContent = start[i];
      sound.click();
    };
    return h('div', { class: 'dial' },
      h('button', { type: 'button', class: 'choice', 'aria-label': `Wheel ${i + 1} forward`, onclick: () => turn(1) }, '▲'),
      letter,
      h('button', { type: 'button', class: 'choice', 'aria-label': `Wheel ${i + 1} back`, onclick: () => turn(-1) }, '▼'));
  });
  const sheet = h('div', { class: 'slip compact' },
    h('small', {}, 'Today’s day key'),
    h('div', {}, `Wheels\u00a0${DAY.rotors.join('\u00a0')} · Rings\u00a0${[...DAY.ring].join('\u00a0')}`),
    h('div', {}, `Cables ${DAY.plugs.join(' ')}`),
    h('div', {}, h('b', {}, `Start letters ${[...DAY.ground].join(' ')}`)));
  // What comes in, the machine it goes through, and what comes out.
  const message = h('div', { class: 'slip compact' },
    h('small', {}, 'Scrambled message, caught by radio'),
    h('div', { class: 'big' }, fives(AT_DAY)),
    h('div', { class: 'through' }, '▼ typed into your Enigma ▼'),
    h('small', {}, 'The lamps spell'), out);
  out.classList.add('big');
  const read = () => {
    const text = enigma(start.join('')).type(AT_DAY);
    out.textContent = text;
  };
  const check = () => {
    read();
    if (start.join('') !== DAY.ground || solved) return;
    solved = true;
    sound.stamp();
    note.innerHTML = '<b>X</b> means a space: ANGRIFF UM NEUN, <b>“attack at nine”</b>. The <b>same settings</b> scramble and unscramble.';
    onward.disabled = false;
  };
  dials.forEach((d) => d.addEventListener('click', check));
  read();
  message.classList.add('caught');
  return [h('h2', {}, 'The secret is in the settings'), sheet, h('div', { class: 'row' }, ...dials), message, note, onward];
}

// The two operators and the radio between them.
const pair = () => `
  ${person(52, 26)}${person(308, 26)}
  <path class="line" d="M100 44 q80 -40 160 0" style="stroke-dasharray:6 7"/>
  <text x="52" y="104" font-size="13">SENDER</text><text x="308" y="104" font-size="13">RECEIVER</text>
  <text x="180" y="52" font-size="13">radio</text>`;

const SEND = [
  ['Both of us set our wheels to today’s start letters, <b>FOG</b>.', 'Wheels', 'F O G'],
  ['If every message of the day started from FOG, codebreakers would have far too much to compare. So I pick three letters of my own.', 'My own letters', 'K A T'],
  ['The radio crackles and letters get lost. To be safe, I type my three letters <b>twice</b>.', `I type ${KEY}${KEY}, the lamps show`, SENT_KEY],
  [`Now I turn my wheels to <b>${KEY}</b> and type “attack at nine” in German, with <b>X</b> for each space. The wheels start elsewhere than before, so the lamps differ.`, `I type ${WORDS}, the lamps show`, fives(SENT_TEXT)],
  ['I send it all by radio. Anyone can hear it. Only someone with today’s settings can read it.', 'On the air', `${SENT_KEY}  ${fives(SENT_TEXT)}`],
];

function send(next) {
  let step = 0;
  const says = h('p', {});
  const slip = h('div', { class: 'slip' });
  const onward = go('', () => {
    if (step === SEND.length - 1) return next();
    step++;
    sound.click();
    show();
  });
  function show() {
    const [text, label, letters] = SEND[step];
    says.innerHTML = `“${text}”`;
    slip.replaceChildren(h('small', {}, label), h('span', {}, letters));
    onward.textContent = step === SEND.length - 1 ? 'Now you receive it →' : 'Then? →';
  }
  show();
  return [h('h2', {}, 'How a message was sent'), drawing(360, 110, 'A sender and a receiver, linked by radio', pair()), says, slip, onward];
}

function receive(next) {
  const slip = h('div', { class: 'slip' });
  const says = p('');
  const choices = h('div', { class: 'row' });
  const show = (text, label, letters, buttons) => {
    says.innerHTML = text;
    slip.replaceChildren(h('small', {}, label), h('span', {}, letters));
    choices.replaceChildren(...buttons.map(([name, action]) => h('button', { type: 'button', class: 'go', onclick: action }, name)));
  };
  const click = (f) => () => { sound.click(); f(); };

  const start = () => show('You have the radio message and today’s settings. What first?', 'You caught',
    `${SENT_KEY}  ${fives(SENT_TEXT)}`, [['Set wheels to FOG', click(opened)]]);
  const opened = () => show('Your wheels are where the sender’s were. Type the first six letters.', 'Wheels at FOG',
    SENT_KEY, [[`Type ${SENT_KEY}`, click(key)]]);
  const key = () => show('The lamps spell the same three letters <b>twice</b>. Where should your wheels go now?', 'Lamps',
    enigma().type(SENT_KEY), [['FOG', click(wrong)], [KEY, click(done)], [SENT_KEY.slice(0, 3), click(wrong)]]);
  const wrong = () => {
    key();
    says.innerHTML = 'Not those. Look at what the <b>lamps</b> spelled: that is the sender’s own choice.';
  };
  const done = () => {
    sound.stamp();
    show('“Attack at nine”, with X for spaces. You read it! Look back at the first six letters: the same three, sent twice. The machine has weak spots too, but the biggest flaw is <b>this way of sending</b>, as we will see.',
      `Wheels at ${KEY}, you type ${fives(SENT_TEXT)}`, enigma(KEY).type(SENT_TEXT), []);
    choices.replaceChildren(go('Learn about shuffles →', next));
  };
  start();
  return [h('h2', {}, 'Your turn: receive it'), drawing(360, 110, 'A sender and a receiver, linked by radio', pair()), says, slip, choices];
}

export const machine = [what, press, inside, daykey, settings, send, receive];
