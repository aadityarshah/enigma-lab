// Chapter 4: the doubled key. A1 ... A6 are the machine at presses 1 ... 6 (the paper's indicator
// permutations). The intercepts are made here with the site's own machine, for the day of chapter 1.
import { h, p, drawing, tappable, go } from '../dom.js';
import { ABC, W, Machine, mul, inv, cycles, cycleText, rng } from '../core/enigma.js';
import { EXAMPLE } from './machine.js';
import * as sound from '../sound.js';

const send = (key) => new Machine(EXAMPLE.day).type(key + key);

// Most operators pick three letters at random. A few are lazy, and lazy more than once.
export const LAZY = [...Array(4).fill('AAA'), ...Array(3).fill('TTT'), ...Array(3).fill('XXX')];
function traffic() {
  const random = rng(1932), keys = new Set();
  while (keys.size < 110) {
    const key = [0, 1, 2].map(() => ABC[Math.floor(random() * 26)]).join('');
    if (new Set(key).size > 1) keys.add(key);
  }
  const all = [...keys];
  LAZY.forEach((key, i) => all.splice(7 + i * 11, 0, key));
  return all.map(send);
}
export const TRAFFIC = traffic();

// P[j] takes the (j+1)th letter of every indicator to its (j+4)th: it is A(j+4) A(j+1).
export const PRODUCTS = [0, 1, 2].map((j) => {
  const P = Array(26).fill(-1);
  for (const c of TRAFFIC) P[ABC.indexOf(c[j])] = ABC.indexOf(c[j + 3]);
  return P;
});

const counts = TRAFFIC.reduce((m, c) => m.set(c, (m.get(c) ?? 0) + 1), new Map());
export const REPEATS = [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);

const loopOf = (perm, x) => cycles(perm).find((c) => c.includes(x));

// Guess that indicator `cipher` hides `key`. known[j] is what has been found of A(j+1).
// Returns the new knowledge, or the reason why the guess cannot be right.
export function guess(known, cipher, key) {
  const next = known.map((a) => a.slice());
  for (let j = 0; j < 3; j++) {
    const P = PRODUCTS[j], back = inv(P), A = next[j];
    let x = ABC.indexOf(cipher[j]), y = ABC.indexOf(key[j]);
    const mine = loopOf(P, x), theirs = loopOf(P, y);
    const where = `Letter ${j + 1}: ${ABC[x]} and ${ABC[y]}`;
    if (mine.includes(y)) return { why: `${where} are in the same loop. Partners sit in twin loops.` };
    if (mine.length !== theirs.length) return { why: `${where} are in loops of ${mine.length} and ${theirs.length}. Twins are the same size.` };
    // One partner fixes the whole twin pair: forwards in one loop, backwards in the other.
    for (let step = 0; step < mine.length; step++, x = P[x], y = back[y]) {
      if ((A[x] >= 0 && A[x] !== y) || (A[y] >= 0 && A[y] !== x)) return { why: `${where} clash with a partner you already have.` };
      A[x] = y;
      A[y] = x;
    }
  }
  // Two single-letter loops left over can only be each other's partners.
  PRODUCTS.forEach((P, j) => {
    const left = cycles(P).filter((c) => next[j][c[0]] < 0);
    if (left.length === 2 && left[0].length === 1 && left[1].length === 1) {
      next[j][left[0][0]] = left[1][0];
      next[j][left[1][0]] = left[0][0];
    }
  });
  return { known: next };
}
export const nothing = () => [0, 1, 2].map(() => Array(26).fill(-1));

// What an indicator says, as far as the partners are known. A(j+4) is P after A(j+1).
export function read(known, cipher) {
  return [...cipher].map((c, i) => {
    const j = i % 3, a = known[j][ABC.indexOf(c)];
    if (a < 0) return '?';
    return ABC[i < 3 ? a : PRODUCTS[j][a]];
  }).join('');
}

const A = (i) => `<i>A</i><sub>${i}</sub>`;
const math = (html, cls = '') => h('p', { class: `math ${cls}`, html });
const unlock = (button) => { if (button.disabled) { button.disabled = false; sound.stamp(); } };
const locked = (label, next) => { const b = go(label, next); b.disabled = true; return b; };
const choice = (html, onclick) => h('button', { type: 'button', class: 'choice', onclick, html });
const spaced = (c) => `${c.slice(0, 3)} ${c.slice(3)}`;

// Two indicators that start alike, among others that do not.
const SAMPLE = (() => {
  const first = TRAFFIC[0];
  const twin = TRAFFIC.find((c, i) => i > 0 && c !== first && c[0] === first[0]);
  const others = TRAFFIC.filter((c) => c[0] !== first[0]).filter((c, i, l) => l.findIndex((d) => d[0] === c[0]) === i).slice(0, 7);
  return [others[0], first, others[1], others[2], others[3], others[4], twin, others[5], others[6]];
})();
const EXAMPLE_PAIR = TRAFFIC[0];

/* ---------- scenes ---------- */

// 1. Spot the pattern.
function intercepts(next) {
  let picked = null;
  const says = p('A morning’s radio traffic. These are the first six letters of each message. <b>Tap two that start with the same letter.</b>');
  const onward = locked('Why does that happen? →', next);
  const cards = SAMPLE.map((c) => {
    const card = choice(spaced(c), () => {
      sound.click();
      if (!picked || picked === card) { picked = card; card.classList.add('on'); return; }
      const other = SAMPLE[cards.indexOf(picked)];
      if (other[0] !== c[0]) {
        picked.classList.remove('on');
        picked = card;
        card.classList.add('on');
        return;
      }
      card.classList.add('on');
      for (const [el, text] of [[picked, other], [card, c]]) {
        el.innerHTML = `<b>${text[0]}</b>${text.slice(1, 3)} <b>${text[3]}</b>${text.slice(4)}`;
      }
      says.innerHTML = `Both start with <b>${c[0]}</b>, and both have <b>${c[3]}</b> in fourth place. Look at any pair like this: it never fails.`;
      unlock(onward);
    });
    return card;
  });
  return [h('h2', {}, 'Listen to the radio'), says, h('div', { class: 'intercepts' }, ...cards),
    h('p', { class: 'aside' }, 'Made for this page with the same day key you used earlier.'), onward];
}

// 2. Why the 1st and 4th letters are tied.
function linked(next) {
  const [c1, c4] = [EXAMPLE_PAIR[0], EXAMPLE_PAIR[3]];
  let step = 0;
  const node = (x, text, cls) => `<g class="${cls}"><circle class="paperbit" cx="${x}" cy="60" r="24"/><text x="${x}" y="67" font-size="20">${text}</text></g>`;
  const arrow = (x1, x2, name, cls) => `<g class="${cls}"><path class="line" d="M${x1} 60H${x2}"/><text x="${(x1 + x2) / 2}" y="46" font-size="16">${name}</text></g>`;
  const fig = drawing(360, 120, 'The first letter leads back to the unknown key letter and on to the fourth',
    node(50, c1, 's0') + arrow(76, 154, 'A₁', 's1') + node(180, '?', 's1') + arrow(206, 284, 'A₄', 's2') + node(310, c4, 's2')
    + '<text x="50" y="108" font-size="11">1st heard</text><text x="180" y="108" font-size="11">key letter</text><text x="310" y="108" font-size="11">4th heard</text>');
  const says = p(`Call the whole machine at the 1st press ${A(1)}, at the 2nd ${A(2)}, and so on. The operator’s key letter is a secret, <b>?</b>.`);
  const line = math('&nbsp;', 'equation');
  const onward = locked('Collect the arrows →', next);
  const TEXT = [
    `${A(1)} turned the secret letter into ${c1}. Every ${A(1)} swaps pairs, so it also takes <b>${c1} back to the secret</b>.`,
    `The operator typed the same letter again, fourth. So ${A(4)} takes the secret on to <b>${c4}</b>.`,
    `The secret drops out: ${A(4)}${A(1)} takes <b>${c1} to ${c4}</b>, for every message of the day.`,
  ];
  const button = choice('Next step', () => {
    says.innerHTML = TEXT[step++];
    sound.click();
    paint();
    if (step === TEXT.length) { button.remove(); unlock(onward); }
  });
  function paint() {
    for (const k of [1, 2]) fig.querySelectorAll(`.s${k}`).forEach((g) => { g.style.opacity = step >= k ? 1 : 0.15; });
    line.innerHTML = step >= 3 ? `${A(4)}${A(1)} (${c1}) = ${c4}` : '&nbsp;';
  }
  paint();
  return [h('h2', {}, 'The secret drops out'), fig, says, line, button, onward];
}

// The arrows found so far, as closed loops and open chains.
export function chains(map) {
  const out = [], seen = new Set();
  const heads = map.map((_, i) => i).filter((i) => map[i] >= 0 && !map.includes(i));
  for (const head of heads) {
    const path = [head];
    for (let x = map[head]; x >= 0; x = map[x]) path.push(x);
    path.forEach((x) => seen.add(x));
    out.push({ closed: false, path });
  }
  map.forEach((to, i) => {
    if (to < 0 || seen.has(i)) return;
    const path = [];
    for (let x = i; !seen.has(x); x = map[x]) { seen.add(x); path.push(x); }
    out.push({ closed: true, path });
  });
  return out;
}

// 3. One arrow per message, until the loops close.
function collect(next) {
  const P = Array(26).fill(-1);
  let n = 0;
  const heard = h('p', { class: 'math' });
  const view = h('div', { class: 'chains' });
  const onward = locked('Why twice? →', next);
  const says = p(`Every message gives one arrow of ${A(4)}${A(1)}: from its 1st letter to its 4th. Arrows join into chains, and chains close into loops.`);
  const total = () => P.filter((v) => v >= 0).length;
  function paint() {
    view.innerHTML = chains(P).map((c) => `<span class="${c.closed ? 'closed' : ''}">${c.closed ? '(' : ''}${c.path.map((i) => ABC[i]).join('')}${c.closed ? ')' : ''}</span>`).join('');
    heard.innerHTML = n ? `${n} messages read · ${total()} of 26 arrows` : 'No messages read yet';
  }
  function hear() {
    const c = TRAFFIC[n++];
    P[ABC.indexOf(c[0])] = ABC.indexOf(c[3]);
  }
  function finish() {
    paint();
    if (total() < 26) return;
    row.remove();
    says.innerHTML = 'All 26 arrows. The loops of the three products, for this day:';
    view.innerHTML = PRODUCTS.map((Pj, j) => `<div><b>${A(j + 4)}${A(j + 1)}</b> ${cycleText(Pj)}<small>sizes ${cycles(Pj).map((c) => c.length).sort((a, b) => b - a).join(', ')}</small></div>`).join('');
    view.classList.add('done');
    heard.innerHTML = 'Every size appears <b>twice</b>. Always. Why?';
    unlock(onward);
  }
  const more = choice('Read one message', () => { hear(); sound.click(); finish(); });
  const all = choice('Read the rest', () => { while (total() < 26) hear(); sound.click(); finish(); });
  const row = h('div', { class: 'row' }, more, all);
  paint();
  return [h('h2', {}, 'Collect the arrows'), says, view, heard, row, onward];
}

// 4. The mirror rule, on six letters.
export const SMALL = (() => {
  const P = W('BCAEFD');                     // (ABC)(DEF)
  const a1 = W('DFEACB');                    // (AD)(BF)(CE)
  return { P, a1, a4: mul(P, a1) };
})();

function mirror(next) {
  const { a1 } = SMALL;
  const at = [[95, 30], [150, 120], [40, 120], [265, 30], [320, 120], [210, 120]]; // A B C, D E F
  const arrows = [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]].map(([a, b]) => {
    const [x1, y1] = at[a], [x2, y2] = at[b], d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    return `<path class="line" marker-end="url(#tip2)" d="M${x1 + ux * 17} ${y1 + uy * 17}L${x2 - ux * 19} ${y2 - uy * 19}"/>`;
  }).join('');
  const fig = drawing(360, 150, 'Two loops of three letters',
    `<defs><marker id="tip2" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--ink)"/></marker></defs>
    ${arrows}<g class="partners"></g>` + at.map(([x, y], i) => `<g class="dot"><circle class="paperbit" cx="${x}" cy="${y}" r="15"/><text x="${x}" y="${y + 5}" font-size="15">${ABC[i]}</text></g>`).join(''));
  const found = new Set();
  const says = p(`A six-letter ${A(4)}${A(1)} with two loops of three. ${A(1)} swaps each letter of one loop with a partner in the other. <b>Tap A, then B, then C.</b>`);
  const onward = locked('Now crack the real day →', next);
  const dots = [...fig.querySelectorAll('.dot')];
  dots.forEach((d, i) => tappable(d, () => {
    const left = i < 3 ? i : a1[i];
    found.add(left);
    sound.click();
    fig.querySelector('.partners').innerHTML = [...found].map((x) => `<path class="line" style="stroke:var(--red);stroke-dasharray:5 5" d="M${at[x]}L${at[a1[x]]}"/>`).join('');
    dots.forEach((e, k) => e.classList.toggle('on', k === left || k === a1[left]));
    if (found.size === 3) {
      says.innerHTML = 'Follow the arrows: A, B, C. Their partners D, F, E run <b>against</b> the arrows. So <b>one partner fixes all of them</b>.';
      unlock(onward);
    }
  }));
  return [h('h2', {}, 'Twin loops'), fig, says,
    math(`Because ${A(1)} ${A(4)}${A(1)} ${A(1)} = (${A(4)}${A(1)})<sup>−1</sup>: renaming by ${A(1)} turns every arrow round.`), onward];
}

// 5. Guess the lazy keys, and the twin loops fall into single swaps.
function crack(next) {
  let known = nothing();
  let picked = REPEATS[0][0];
  const GUESSES = ['AAA', 'EEE', 'TTT', 'XXX', 'ABC', 'QWE'];
  const says = p('Operators are human. Some indicators turn up <b>again and again</b>: perhaps a lazy key. Pick one and guess it.');
  const list = h('div', { class: 'row' });
  const picks = h('div', { class: 'row' });
  const score = h('p', { class: 'math' });
  const onward = locked('Read a message key →', next);
  const found = (known) => known.map((a) => a.filter((v) => v >= 0).length);
  function paint() {
    list.replaceChildren(...REPEATS.map(([c, n]) => {
      const card = choice(`${spaced(c)}<small>heard ${n}×</small><span>${spaced(read(known, c))}</span>`, () => { picked = c; sound.click(); paint(); });
      card.classList.add('repeat');
      card.classList.toggle('on', c === picked);
      return card;
    }));
    picks.replaceChildren(h('span', {}, 'It was'), ...GUESSES.map((key) => choice(key, () => attempt(key))));
    const [a, b, c] = found(known);
    score.innerHTML = `Partners found: ${A(1)} ${a}/26 · ${A(2)} ${b}/26 · ${A(3)} ${c}/26`;
    if (a + b + c === 78) {
      says.innerHTML = '<b>All of them.</b> Every repeated indicator now reads as one letter six times. The guesses fit each other.';
      unlock(onward);
    }
  }
  function attempt(key) {
    const result = guess(known, picked, key);
    sound.click();
    if (result.why) { says.innerHTML = result.why; return; }
    if (found(result.known).join() === found(known).join()) { says.innerHTML = 'That tells you nothing new. Try another indicator.'; return; }
    known = result.known;
    says.innerHTML = `It fits. So ${A(1)} swaps ${picked[0]} with ${key[0]}, and the mirror rule fills in the rest of those twin loops. <b>Look at the other repeats.</b>`;
    paint();
  }
  paint();
  return [h('h2', {}, 'Guess the lazy keys'), says, list, picks, score, onward];
}

// 6. The reward: the message key from chapter 1, read without the day key.
function payoff(next) {
  const known = [['AAA'], ['TTT'], ['XXX']].reduce((state, [key]) => guess(state, send(key), key).known, nothing());
  const cipher = EXAMPLE.sentKey;
  const out = h('div', { class: 'slip' }, h('small', {}, 'Caught by radio'), h('span', { class: 'big' }, spaced(cipher)));
  const after = h('div', {});
  const button = choice('Use your partners', () => {
    out.append(h('small', {}, 'The key, typed twice'), h('b', { class: 'big' }, spaced(read(known, cipher))));
    button.remove();
    sound.stamp();
    after.append(
      p(`It is <b>${EXAMPLE.key} ${EXAMPLE.key}</b>: your <b>message key</b>, where the wheels stood for the message itself. You got it without the day key, not even its ground setting <b>${EXAMPLE.day.ground}</b>.`),
      p(`To read the message you would turn the wheels to ${EXAMPLE.key} and type it in. But you have no machine yet: the wiring inside is still unknown.`),
      go('Find the first wheel →', next));
  });
  return [h('h2', {}, 'Read a key you were never given'), p('This indicator was on the air too.'), out, button, after];
}

export const doubled = [intercepts, linked, collect, mirror, crack, payoff];
