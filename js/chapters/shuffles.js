// Chapter 2: permutations, with only six letters. Notation as in the paper: products act right to left.
import { h, p, drawing, tappable, go } from '../dom.js';
import { ABC, W, mul, inv, at, conj, cycles, cycleText, conjSolutions, same } from '../core/enigma.js';
import * as sound from '../sound.js';

const SIX = 'ABCDEF';
const IDS = [0, 1, 2, 3, 4, 5];
const col = (i) => 30 + i * 60;

const LOOPY = W('CDEBAF');  // A C E, B D, F
const FIRST = W('BCAEDF');
const SECOND = W('ADCFEB');
export const WHEEL = W('CEDAFB');  // loops of three, two and one

// The puzzle: one hidden renaming turns both A's into the matching B's.
const HIDDEN = W('DFBCAE');
const A1 = W('BCAEDF'), A2 = W('DEFABC');
export const PUZZLE = { hidden: HIDDEN, a1: A1, b1: conj(HIDDEN, A1), a2: A2, b2: conj(HIDDEN, A2) };

const sizes = (perm) => cycles(perm).map((c) => c.length).sort((x, y) => y - x).join(', ');
const unlock = (button) => { if (button.disabled) { button.disabled = false; sound.stamp(); } };
const locked = (label, next) => { const b = go(label, next); b.disabled = true; return b; };
const math = (html) => h('p', { class: 'math', html });

/* ---------- drawings ---------- */

const dot = (x, y, name, cls = '') => `<g class="dot ${cls}"><circle class="paperbit" cx="${x}" cy="${y}" r="15"/><text x="${x}" y="${y + 5}" font-size="15">${name}</text></g>`;
const strand = (i, j, y1, y2, cls = '') => `<path class="line strand ${cls}" d="M${col(i)} ${y1 + 15} C${col(i)} ${(y1 + y2) / 2} ${col(j)} ${(y1 + y2) / 2} ${col(j)} ${y2 - 15}"/>`;
const row = (y, cls) => IDS.map((i) => dot(col(i), y, SIX[i], cls)).join('');

// The loops of a shuffle, side by side. `names` renames the letters without moving anything.
function loops(perm, names = SIX) {
  const parts = cycles(perm);
  const radius = (n) => (n === 1 ? 0 : n === 2 ? 30 : n === 3 ? 36 : 52);
  const widths = parts.map((c) => Math.max(2 * radius(c.length) + 36, 48));
  let left = (360 - widths.reduce((s, w) => s + w, 0)) / 2;
  return parts.map((c, k) => {
    const cx = left + widths[k] / 2, r = radius(c.length);
    left += widths[k];
    const where = c.map((_, i) => {
      const turn = (i / c.length) * 2 * Math.PI - Math.PI / 2;
      return c.length === 2 ? [cx, 75 + (i ? r : -r)] : [cx + r * Math.cos(turn), 75 + r * Math.sin(turn)];
    });
    const arrows = where.map(([x1, y1], i) => {
      if (c.length === 1) return `<path class="line" marker-end="url(#tip)" d="M${x1 - 8} ${y1 - 14} C${x1 - 26} ${y1 - 48} ${x1 + 26} ${y1 - 48} ${x1 + 9} ${y1 - 17}"/>`;
      const [x2, y2] = where[(i + 1) % c.length];
      const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
      const bend = c.length === 2 ? 20 : 9;
      const mx = (x1 + x2) / 2 + uy * bend, my = (y1 + y2) / 2 - ux * bend;
      return `<path class="line" marker-end="url(#tip)" d="M${x1 + ux * 15 + uy * 5} ${y1 + uy * 15 - ux * 5} Q${mx} ${my} ${x2 - ux * 18 + uy * 5} ${y2 - uy * 18 - ux * 5}"/>`;
    }).join('');
    return arrows + where.map(([x, y], i) => dot(x, y, names[c[i]])).join('');
  }).join('');
}
const tip = '<defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--ink)"/></marker></defs>';
const loopFigure = (label, perm, names) => drawing(360, 150, label, tip + `<g class="loops">${loops(perm, names)}</g>`);
const redraw = (fig, perm, names) => { fig.querySelector('.loops').innerHTML = loops(perm, names); };

/* ---------- scenes ---------- */

// 1. Make a shuffle of your own.
function make(next) {
  const to = Array(6).fill(-1);
  let from = null;
  const fig = drawing(360, 170, 'Two rows of six letters to join', `<g id="lines"></g>${row(28, 'top')}${row(142, 'bottom')}`);
  const top = [...fig.querySelectorAll('.top')], bottom = [...fig.querySelectorAll('.bottom')];
  const says = p('Tap a letter on top, then the letter you want it to <b>become</b> below.');
  const onward = locked('Where do they go? →', next);
  const paint = () => {
    fig.querySelector('#lines').innerHTML = to.map((j, i) => (j < 0 ? '' : strand(i, j, 28, 142))).join('');
    top.forEach((d, i) => d.classList.toggle('on', i === from));
    bottom.forEach((d, j) => d.classList.toggle('used', to.includes(j)));
  };
  top.forEach((d, i) => tappable(d, () => { from = i; to[i] = -1; sound.click(); paint(); }));
  bottom.forEach((d, j) => tappable(d, () => {
    if (from === null) { says.innerHTML = 'First tap a letter on the <b>top</b> row.'; return; }
    if (to.includes(j)) { says.innerHTML = `${SIX[j]} is already taken. <b>No two letters</b> may become the same one, or nobody could undo it.`; return; }
    to[from] = j;
    from = null;
    sound.click();
    paint();
    if (to.every((v) => v >= 0)) {
      says.innerHTML = 'That is a shuffle. Mathematicians call it a <b>permutation</b>. Every Enigma wheel is one, with 26 letters.';
      unlock(onward);
    } else says.innerHTML = 'Good. Now another.';
  }));
  return [h('h2', {}, 'Make your own shuffle'), p('Small numbers first: just six letters.'), fig, says, onward];
}

// 2. Follow a letter until it comes home.
function follow(next) {
  const fig = drawing(360, 170, 'A shuffle from the top row to the bottom row',
    IDS.map((i) => strand(i, LOOPY[i], 28, 142)).join('') + row(28, 'top') + row(142, 'bottom'));
  const top = [...fig.querySelectorAll('.top')], strands = [...fig.querySelectorAll('.strand')];
  const seen = new Set();
  const found = h('div', { class: 'slip' }, h('small', {}, 'Tap a top letter'));
  const after = h('div', {});
  const onward = locked('Two shuffles in a row →', next);
  const written = [];
  top.forEach((d, i) => tappable(d, () => {
    if (seen.has(i)) return;
    const loop = cycles(LOOPY).find((c) => c.includes(i));
    const walk = [...loop.slice(loop.indexOf(i)), ...loop.slice(0, loop.indexOf(i))];
    loop.forEach((j) => seen.add(j));
    written.push(walk.map((j) => SIX[j]).join(''));
    walk.forEach((j, step) => setTimeout(() => {
      strands[j].classList.add('hot');
      top[j].classList.add('used');
      sound.click();
    }, step * 350));
    found.replaceChildren(
      h('small', {}, 'Loops found'),
      h('span', {}, written.map((w) => `(${w})`).join(' ')),
      h('small', {}, `${[...walk, walk[0]].map((j) => SIX[j]).join(' → ')}`));
    if (seen.size === 6) {
      after.replaceChildren(loopFigure('The same shuffle drawn as three loops', LOOPY),
        p('The same shuffle, redrawn. <b>Every shuffle falls apart into loops.</b>'));
      unlock(onward);
    }
  }));
  return [h('h2', {}, 'Follow a letter home'), p('Where does A go? And where does <i>that</i> letter go? Keep going until you are back.'), h('div', { class: 'duo' }, fig, after), found, onward];
}

// 3. One shuffle after another, and why order matters.
function chain(next) {
  let flipped = false, start = null;
  const tried = new Set();
  const fig = drawing(360, 208, 'Two shuffles, one under the other', '');
  const svg = fig.querySelector('svg');
  fig.classList.add('chain');
  const out = h('div', { class: 'slip compact' }, h('small', {}, 'Tap a letter on top and follow it down'));
  const note = p('');
  const onward = locked('Can it be undone? →', next);
  function paint() {
    const [one, two] = flipped ? [SECOND, FIRST] : [FIRST, SECOND];
    const [n1, n2] = flipped ? ['σ', 'τ'] : ['τ', 'σ'];
    const mid = start === null ? -1 : one[start];
    svg.innerHTML = IDS.map((i) => strand(i, one[i], 18, 104, i === start ? 'hot' : '')).join('')
      + IDS.map((i) => strand(i, two[i], 104, 190, i === mid ? 'hot' : '')).join('')
      + row(18, 'top') + row(104) + row(190)
      + `<text x="8" y="66" font-size="15">${n1}</text><text x="8" y="152" font-size="15">${n2}</text>`;
    svg.querySelectorAll('.top').forEach((d, i) => tappable(d, () => {
      start = i;
      tried.add(flipped);
      sound.click();
      paint();
      if (tried.size === 2) {
        note.innerHTML = 'Same two shuffles, other order, a different result. <b>Order matters.</b>';
        unlock(onward);
      }
    }));
    const both = mul(two, one);
    out.replaceChildren(
      h('small', { html: `First <i class="sym">${n1}</i>, then <i class="sym">${n2}</i>. Together:` }),
      h('span', {}, cycleText(both)),
      h('small', {}, start === null ? 'Tap a letter on top' : `${SIX[start]} → ${SIX[mid]} → ${SIX[both[start]]}`));
  }
  const swap = h('button', { type: 'button', class: 'choice', onclick: () => { flipped = !flipped; sound.click(); paint(); } }, 'Swap the order');
  paint();
  return [h('h2', {}, 'One after another'), fig, h('div', { class: 'side' }, swap, out), note,
    math('We write <i>στ</i> for “first τ, then σ”: read it from right to left.'), onward];
}

// 4. Shuffles that undo themselves.
function pairs(next) {
  let perm = [...IDS], first = null;
  const fig = drawing(360, 176, 'A shuffle and the same shuffle again', '');
  const svg = fig.querySelector('svg');
  const says = p('Tap two letters to <b>swap them with each other</b>. Make it so that no letter stays put.');
  const onward = locked('Now turn a wheel →', next);
  function paint() {
    svg.innerHTML = IDS.map((i) => strand(i, perm[i], 22, 90) + strand(i, perm[i], 90, 158)).join('')
      + row(22, 'top') + row(90) + row(158)
      + [61, 129].map((y) => `<text x="8" y="${y}" font-size="15">σ</text>`).join('');
    svg.querySelectorAll('.top').forEach((d, i) => {
      d.classList.toggle('on', i === first);
      tappable(d, () => pick(i));
    });
  }
  function pick(i) {
    sound.click();
    if (first === null) { first = i; return paint(); }
    if (first !== i) {
      // Both letters leave their old partners.
      for (const x of [first, i]) { perm[perm[x]] = perm[x]; perm[x] = x; }
      perm[first] = i;
      perm[i] = first;
    }
    first = null;
    paint();
    if (perm.every((v, k) => v !== k)) {
      says.innerHTML = 'Do it twice and <b>every letter is home</b>. No letter stays put. Each press of an Enigma key is a shuffle of exactly this kind, and so is its mirror.';
      unlock(onward);
    } else says.innerHTML = 'Do it twice: every letter comes back. But some letter still stays put.';
  }
  paint();
  return [h('h2', {}, 'Shuffles that undo themselves'), fig, says,
    math('Undoing <i>σ</i> is written <i>σ</i><sup>−1</sup>. Here <i>σ</i><sup>−1</sup> = <i>σ</i>: an <b>involution</b>.'), onward];
}

// 5. A wheel that has turned.
function turned(next) {
  let k = 0, clicks = 0;
  const fig = drawing(360, 190, 'Shift, go through the wheel, shift back', '');
  const svg = fig.querySelector('svg');
  svg.setAttribute('viewBox', '-14 0 374 190');
  const shape = loopFigure('Loops of the turned wheel', WHEEL);
  const out = h('div', { class: 'slip compact' });
  const note = p('Turn the wheel and watch the loops.');
  const onward = locked('Why do the sizes stay? →', next);
  const P = (n) => IDS.map((i) => (i + n + 6) % 6);
  function paint() {
    const layers = [[P(k), 17, 69], [WHEEL, 69, 121], [P(-k), 121, 173]];
    let c = 0;
    svg.innerHTML = layers.map(([perm, y1, y2]) => {
      const s = IDS.map((i) => strand(i, perm[i], y1, y2, i === c ? 'hot' : '')).join('');
      c = perm[c];
      return s;
    }).join('') + [17, 69, 121, 173].map((y) => row(y)).join('')
      + ['P<tspan dy="-5" font-size="12">k</tspan>', 'U', 'P<tspan dy="-5" font-size="12">−k</tspan>']
        .map((name, n) => `<text x="0" y="${48 + n * 52}" font-size="17">${name}</text>`).join('');
    const whole = at(WHEEL, k);
    redraw(shape, whole);
    out.replaceChildren(h('small', {}, `Turned ${k} step${k === 1 ? '' : 's'}`), h('span', {}, cycleText(whole)), h('small', {}, `Loop sizes: ${sizes(whole)}`));
  }
  const turn = h('button', { type: 'button', class: 'choice', onclick: () => {
    k = (k + 1) % 6;
    sound.click();
    paint();
    if (++clicks >= 3) {
      note.innerHTML = 'The letters in the loops keep changing. The <b>loop sizes never do</b>.';
      unlock(onward);
    }
  } }, 'Turn one step');
  paint();
  fig.classList.add('layers');
  return [h('h2', {}, 'A wheel that has turned'),
    p('A turned wheel is the same wiring, shifted: shift, go through, shift back.'),
    h('div', { class: 'duo' }, fig, shape), h('div', { class: 'side' }, turn, out), note,
    math('<i>U<sub>k</sub></i> = <i>P</i><sup>−k</sup> <i>U P<sup>k</sup></i> &nbsp; (<i>U</i>: the wheel, <i>P</i>: next letter)'), onward];
}

// 6. Renaming the letters.
function rename(next) {
  const disguise = W('EDFACB');
  let worn = false;
  const fig = loopFigure('Loops whose letters can be renamed', LOOPY);
  const out = h('div', { class: 'slip compact' });
  const note = p('Give every letter a new name. Predict first: what happens to the loops?');
  const onward = locked('Can you find the renaming? →', next);
  function paint() {
    const b = worn ? conj(disguise, LOOPY) : LOOPY;
    redraw(fig, LOOPY, worn ? disguise.map((i) => SIX[i]) : SIX);
    out.replaceChildren(h('small', { html: `Shuffle <i class="sym">${worn ? 'b' : 'a'}</i>` }), h('span', {}, cycleText(b)));
    button.textContent = worn ? 'Take the new names off' : 'Rename the letters';
  }
  const button = h('button', { type: 'button', class: 'choice', onclick: () => {
    worn = !worn;
    sound.click();
    paint();
    note.innerHTML = 'Nothing moved. Only the <b>names</b> changed, so the loops keep their shape. <i>a</i> and <i>b</i> are called <b>conjugates</b>.';
    unlock(onward);
  } }, '');
  paint();
  fig.classList.add('names');
  return [h('h2', {}, 'Same shape, new names'), fig,
    p(`The new names, <i>σ</i>: ${IDS.map((i) => `${SIX[i]}→${SIX[disguise[i]]}`).join(' &nbsp;')}`), h('div', { class: 'side' }, button, out), note,
    math('<i>b</i> = <i>σ a σ</i><sup>−1</sup> &nbsp; undo the new names, do <i>a</i>, put them back on'), onward];
}

// 7. Find the renaming from the two pictures, then pin it down with a second clue.
function crack(next) {
  const { a1, b1, a2, b2 } = PUZZLE;
  const answers = conjSolutions([[a1, b1]]);
  const guess = Array(6).fill(-1);
  const pictures = (a, b) => h('div', { class: 'duo' },
    h('div', {}, h('p', { class: 'kicker', html: `Before: <i class="sym">a</i>` }), loopFigure('Loops before renaming', a)),
    h('div', {}, h('p', { class: 'kicker', html: `After: <i class="sym">b</i>` }), loopFigure('Loops after renaming', b)));
  const clue = h('div', {}, pictures(a1, b1));
  const says = p('');
  const choices = h('div', { class: 'row' });
  const slip = h('div', { class: 'slip compact' });
  const show = () => slip.replaceChildren(h('small', { html: 'Your renaming <i class="sym">σ</i>' }),
    h('span', {}, IDS.map((i) => `${SIX[i]}→${guess[i] < 0 ? '?' : SIX[guess[i]]}`).join('  ')));
  const button = (label, action, cls = 'choice') => h('button', { type: 'button', class: cls, onclick: action }, label);
  function ask() {
    const x = guess.indexOf(-1);
    show();
    if (x < 0) return solved();
    says.innerHTML = `What was <b>${SIX[x]}</b> renamed to?`;
    choices.replaceChildren(...IDS.filter((v) => !guess.includes(v)).map((v) => button(SIX[v], () => take(x, v))));
  }
  function take(x, v) {
    const size = (perm, i) => cycles(perm).find((c) => c.includes(i)).length;
    sound.click();
    if (size(a1, x) !== size(b1, v)) {
      says.innerHTML = `Not ${SIX[v]}: ${SIX[x]} sits in a loop of <b>${size(a1, x)}</b>, ${SIX[v]} in a loop of <b>${size(b1, v)}</b>.`;
      return;
    }
    // Once one letter of a loop is named, the arrows name the rest.
    for (let i = x, j = v; guess[i] < 0; i = a1[i], j = b1[j]) guess[i] = j;
    ask();
  }
  function solved() {
    says.innerHTML = `It fits. But so do others: <b>${answers.length} renamings</b> turn one picture into the other.`;
    choices.replaceChildren(button('Use a second clue', second, 'go'));
  }
  function second() {
    sound.click();
    const left = answers.filter((s) => same(conj(s, a2), b2));
    clue.replaceChildren(pictures(a2, b2));
    slip.replaceChildren(h('small', {}, `The same renaming did this too. Of the ${answers.length}:`),
      h('div', { class: 'answers' }, ...answers.map((s) => h('span', { class: left.includes(s) ? 'kept' : 'struck' }, s.map((i) => SIX[i]).join('')))));
    says.innerHTML = '<b>Only one survives.</b> Two shuffles, before and after, gave away the hidden renaming. This is how Rejewski found a wheel.';
    sound.stamp();
    choices.replaceChildren(go('Name the real machine →', next));
  }
  ask();
  return [h('h2', {}, 'Crack a renaming'), clue, says, choices, slip];
}

export const shuffles = [make, follow, chain, pairs, turned, rename, crack];
