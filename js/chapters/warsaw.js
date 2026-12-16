// Chapter 0: why a Polish office cared about a German machine.
import { h, p, drawing, tappable, go, person } from '../dom.js';
import { Machine } from '../core/enigma.js';
import * as sound from '../sound.js';

const locked = `
  <rect class="paperbit" x="90" y="52" width="180" height="78" rx="8"/>
  <path class="line" d="M140 52 v-12 q0 -10 10 -10 h60 q10 0 10 10 v12"/>
  <rect class="paperbit" x="164" y="72" width="32" height="30" rx="4"/>
  <path class="line" d="M170 72 v-7 a10 10 0 0 1 20 0 v7"/>
  <circle cx="180" cy="84" r="4"/><path class="line" d="M180 86 v8"/>`;

/* ---------- scenes ---------- */

function title(next) {
  const begin = () => {
    sound.stamp();
    next();
  };
  return [
    h('p', { class: 'stamp thud' }, 'Top secret'),
    h('h1', {}, 'The Locked Box'),
    p('Between two world wars, a young mathematician in Warsaw opened a machine he had never seen inside.'),
    drawing(360, 150, 'A locked case', locked),
    go('Open the file →', begin),
  ];
}

// Three torn scraps: Germany, Poland, Russia. Poland disappears and returns with the year.
function map(next) {
  const scrap = (cls, d, x, y, name) => `<g class="${cls}"><path class="paperbit" d="${d}"/><text x="${x}" y="${y}" font-size="14">${name}</text></g>`;
  const fig = drawing(360, 170, 'A sketch of Poland between its two large neighbours',
    scrap('west', 'M6 28 l112 -10 l-9 46 l11 40 l-10 52 l-104 -8 z', 58, 93, 'GERMANY') +
    scrap('east', 'M354 24 l-112 -6 l9 44 l-11 42 l10 52 l104 -6 z', 302, 93, '') +
    scrap('middle', 'M126 26 l108 -6 l-9 44 l11 40 l-10 54 l-100 -4 l10 -52 l-11 -36 z', 180, 93, 'POLAND'));
  const svg = fig.querySelector('svg');
  const east = svg.querySelector('.east text'), middle = svg.querySelector('.middle'), west = svg.querySelector('.west path');
  const eastPath = svg.querySelector('.east path'), westText = svg.querySelector('.west text');
  middle.style.transition = 'opacity .7s';

  const story = p('');
  const onward = go('Next →', next);
  onward.disabled = true;

  const YEARS = {
    1772: ['RUSSIA', 'Poland is a large country in the middle of Europe. Its neighbours want pieces of it. Step forward in time.'],
    1795: ['RUSSIA', 'Gone. The neighbours have split it between themselves, and for <b>123 years</b> there is no Poland on the map.'],
    1932: ['SOVIET UNION', 'Back on the map since the First World War ended in 1918, but for only <b>14 years</b> so far. Many Germans want the western lands back.'],
  };
  const buttons = Object.keys(YEARS).map((year) => h('button', { type: 'button', class: 'choice', onclick: () => pick(year) }, year));

  function pick(year) {
    const [name, text] = YEARS[year];
    east.textContent = name;
    middle.style.opacity = year === '1795' ? 0 : 1;
    // When Poland is gone, the neighbours meet in the middle.
    const gone = year === '1795';
    west.setAttribute('d', gone ? 'M6 28 l172 -10 l-9 46 l11 40 l-10 52 l-164 -8 z' : 'M6 28 l112 -10 l-9 46 l11 40 l-10 52 l-104 -8 z');
    eastPath.setAttribute('d', gone ? 'M354 24 l-176 -6 l-9 46 l11 40 l-10 54 l184 -8 z' : 'M354 24 l-112 -6 l9 44 l-11 42 l10 52 l104 -6 z');
    westText.textContent = gone ? 'PRUSSIA, AUSTRIA' : 'GERMANY';
    westText.setAttribute('x', gone ? 90 : 58);
    story.innerHTML = text;
    buttons.forEach((b) => b.setAttribute('aria-pressed', b.textContent === year));
    if (year === '1932') onward.disabled = false;
    sound.click();
  }
  pick('1772');

  return [
    h('h2', {}, 'A country that had vanished once'),
    fig,
    h('div', { class: 'row' }, ...buttons),
    story,
    onward,
  ];
}

// X stands for a space; the Z at the end only fills the last group of five.
const ORDERS = 'TRUPPENXMARSCHIERENXAMXMONTAGZ';
const fives = (s) => s.match(/.{1,5}/g).join(' ');
// A stand-in for the older pencil-and-paper codes: write in six columns, read them out of order.
const READ_OUT = [3, 0, 5, 1, 4, 2];
const places = READ_OUT.flatMap((c) => [...ORDERS].map((_, i) => i).filter((i) => i % 6 === c)); // where each sent letter came from
const byHand = places.map((i) => ORDERS[i]).join('');
const undone = [...byHand].reduce((out, letter, k) => { out[places[k]] = letter; return out; }, []).join('');
const MACHINE_KEY = { ground: 'WAR', plugs: ['AM', 'TE', 'BL', 'QS', 'ON', 'RF'] };
export const RADIO = { plain: ORDERS, byHand, undone, cipher: new Machine(MACHINE_KEY).type(ORDERS), key: MACHINE_KEY };

function radio(next) {
  const fig = drawing(360, 120, 'A radio mast sending waves to a receiver', `
    <path class="line" d="M50 108 L70 20 L90 108 M57 78 h26 M63 50 h14"/>
    <path class="line" d="M92 22 q16 16 0 32 M106 12 q28 26 0 52 M48 22 q-16 16 0 32 M34 12 q-28 26 0 52"/>
    <rect class="paperbit" x="214" y="52" width="120" height="56" rx="8"/>
    <circle class="line" cx="244" cy="80" r="16"/><path class="line" d="M244 80 l9 -10"/>
    <path class="line" d="M274 70 h44 M274 80 h44 M274 90 h44 M320 52 l20 -40"/>`);
  fig.classList.add('short');
  const slip = h('div', { class: 'slip' }, h('small', {}, 'Nothing yet. Pick a year and listen.'));
  const after = p('');
  const onward = go('Next →', next);
  onward.disabled = true;

  let timers = [];
  function type(el, text) {
    let i = 0;
    const timer = setInterval(() => {
      el.textContent = text.slice(0, ++i);
      if (i >= text.length || !el.isConnected) clearInterval(timer);
    }, 35);
    timers.push(timer);
  }
  function listen(year) {
    timers.forEach(clearTimeout); // also stops intervals
    timers = [];
    const early = year === '1927';
    const caught = h('span', {});
    slip.replaceChildren(h('small', {}, 'Caught in Warsaw'), caught);
    type(caught, fives(early ? RADIO.byHand : RADIO.cipher));
    after.innerHTML = early
      ? 'A <b>cipher</b> is a secret rule for scrambling letters. Poles could usually crack these.'
      : 'The same message, scrambled by a machine. It is just as easy to catch, but now <b>nobody can read it</b>.';
    if (early) {
      timers.push(setTimeout(() => {
        const read = h('b', {});
        slip.append(h('small', {}, 'Decoded, X = space: “Troops march on Monday”'), read);
        type(read, RADIO.undone.replaceAll('X', 'X\u200b')); // may wrap after a space
        sound.click();
      }, 1700));
    }
    sound.morse();
    buttons.forEach((b) => b.setAttribute('aria-pressed', b.textContent === `Listen, ${year}`));
    if (!early) onward.disabled = false;
  }
  const buttons = ['1927', '1928'].map((y) => h('button', { type: 'button', class: 'choice', 'aria-pressed': 'false', onclick: () => listen(y) }, `Listen, ${y}`));

  return [
    h('h2', {}, 'Anyone with a radio could listen'),
    p('German army messages went by radio, so Poland could catch them from the air. But the letters were scrambled first.'),
    fig,
    h('div', { class: 'row' }, ...buttons),
    slip,
    after,
    onward,
  ];
}

// 1914 to 1945, about ten units a year.
const timeline = `
  <path class="line" d="M20 50 H340"/>
  <rect class="paperbit" x="20" y="40" width="41" height="20"/>
  <rect class="paperbit" x="278" y="40" width="62" height="20"/>
  <circle cx="206" cy="50" r="8" style="fill:var(--red)"/>
  <g font-size="12">
    <text x="44" y="14">FIRST</text><text x="44" y="29">WORLD WAR</text>
    <text x="308" y="14">SECOND</text><text x="308" y="29">WORLD WAR</text>
    <text x="206" y="29" style="fill:var(--red)">WE ARE HERE</text>
    <text x="40" y="78">1914–18</text><text x="206" y="78">1932</text><text x="308" y="78">1939–45</text>
  </g>`;

function stakes(next) {
  const fig = drawing(360, 86, 'Timeline: 1932 lies between the First and Second World Wars', timeline);
  fig.classList.add('short');
  return [
    h('h2', {}, 'Why this was frightening'),
    fig,
    p('Europe has just been through a terrible war. Seven years from now, Germany will invade Poland and start <b>another</b>.'),
    p('If Poland can read German messages, it can see danger coming. If not, the first sign may be soldiers at the border.'),
    p('The machine that scrambled the messages was called'),
    h('p', { class: 'stamp thud' }, 'Enigma'),
    p('Greek for “riddle”. Poland’s codebreaking office needed someone to solve it.'),
    go('Who tried? →', next),
  ];
}

const TEAM = [
  ['Marian Rejewski', 'REJEWSKI', 'Aged 27 in late 1932. He is given the machine problem, and works on it alone at first. This story is mostly about what he did.'],
  ['Jerzy Różycki', 'RÓŻYCKI', 'The youngest of the three. Later he finds a way to tell which wheel sits on the right on a given day.'],
  ['Henryk Zygalski', 'ZYGALSKI', 'Later he invents sheets full of punched holes that help find the machine’s daily settings.'],
];

function team(next) {
  const fig = drawing(360, 130, 'Three mathematicians', TEAM.map(([name, short], i) => {
    const x = 60 + i * 120;
    return `<g aria-label="${name}">${person(x, 34)}<rect class="paperbit" x="${x - 52}" y="100" width="104" height="24" rx="3"/><text x="${x}" y="117" font-size="14">${short}</text></g>`;
  }).join(''));
  const slip = h('div', { class: 'slip' }, h('small', {}, 'Tap a person'));
  fig.querySelectorAll('svg > g').forEach((g, i) => tappable(g, () => {
    slip.replaceChildren(h('small', {}, TEAM[i][0]), h('span', {}, TEAM[i][2]));
    sound.click();
  }));
  return [
    h('h2', {}, 'The codebreakers call in mathematicians'),
    p('Codebreakers were usually people good with languages. In 1929 the office tried something new: a secret course for <b>mathematics students</b>.'),
    fig,
    slip,
    go('Next →', next),
  ];
}

const DESK = [
  { short: 'MESSAGES', x: 8, y: 10, text: 'Scrambled messages, picked out of the air every day.' },
  { short: 'MANUAL', x: 126, y: 10, text: 'The German instructions for using the machine. A German spy sold them to the French, who passed them to the Poles.' },
  { short: 'KEY LISTS', x: 244, y: 10, text: 'From the same spy: the daily settings for two months, September and October 1932.' },
  { short: 'SHOP ENIGMA', x: 67, y: 92, text: 'A commercial Enigma, sold to businesses. It looks much like the army one, but its insides are wired differently.' },
  { short: 'THE WIRING', x: 185, y: 92, missing: true, text: 'How the army machine is wired inside. Nobody has seen it. No spy brought it. It has to be <b>worked out</b>.' },
];

function desk(next) {
  const fig = drawing(360, 170, 'The things on Rejewski’s desk', DESK.map((d) => `
    <g aria-label="${d.short}">
      <rect class="paperbit" x="${d.x}" y="${d.y}" width="108" height="66" rx="4" ${d.missing ? 'stroke-dasharray="6 5"' : ''}/>
      <text x="${d.x + 54}" y="${d.y + 38}" font-size="${d.short.length > 9 ? 13 : 15}">${d.short}</text>
      ${d.missing ? `<text x="${d.x + 54}" y="${d.y + 56}" font-size="12" style="fill:var(--red)">MISSING</text>` : ''}
    </g>`).join(''));
  const slip = h('div', { class: 'slip' }, h('small', {}, 'Tap each thing on the desk'));
  const seen = new Set();
  fig.querySelectorAll('svg > g').forEach((g, i) => tappable(g, () => {
    seen.add(i);
    slip.replaceChildren(h('small', {}, DESK[i].short), h('span', { html: DESK[i].text }));
    g.querySelector('.paperbit').style.fill = '#ecdfbd';
    if (DESK[i].missing) sound.stamp(); else sound.click();
    if (seen.size === DESK.length) end.hidden = false;
  }));
  const end = h('div', { class: 'scene' },
    p('To find a hidden wiring, you first need to know what a wiring <i>does</i>.'),
    go('Meet the machine →', next));
  end.hidden = true;
  return [h('h2', {}, 'December 1932: what is on the desk'), fig, slip, end];
}

export const warsaw = [title, map, radio, stakes, team, desk];
