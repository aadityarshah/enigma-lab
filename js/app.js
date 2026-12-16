// The scene player: one scene on the sheet at a time. Chapters are in the menu, dots count the scenes.
import { h } from './dom.js';
import * as sound from './sound.js';
import { warsaw } from './chapters/warsaw.js';
import { machine } from './chapters/machine.js';
import { shuffles } from './chapters/shuffles.js';
import { named } from './chapters/named.js';
import { doubled } from './chapters/doubled.js';
import { wheel } from './chapters/wheel.js';
import { notches } from './chapters/notches.js';
import { twoMonths } from './chapters/months.js';
import { after as later } from './chapters/after.js';

// A chapter is a list of scenes. A scene is a function (go) => [elements].
const CHAPTERS = [
  { title: 'Warsaw, 1932', scenes: warsaw },
  { title: 'The machine', scenes: machine },
  { title: 'Shuffles', scenes: shuffles },
  { title: 'The machine, named', scenes: named },
  { title: 'The doubled key', scenes: doubled },
  { title: 'The first wheel', scenes: wheel },
  { title: 'Notches', scenes: notches },
  { title: 'Two months', scenes: twoMonths },
  { title: 'After', scenes: later },
];

const sheet = document.getElementById('sheet');
const list = document.getElementById('chapters');
const progress = document.getElementById('progress');
const contents = document.getElementById('contents');
const where = document.getElementById('where');
const back = document.getElementById('back');
const forward = document.getElementById('forward');
const soundButton = document.getElementById('sound');
let chapter = 0, scene = 0;

// How far the reader has got, kept in the browser. Every page before it is finished.
const SAVED = 'locked-box-progress';
let far = [0, 0];
try {
  const [c, s] = JSON.parse(localStorage.getItem(SAVED));
  if (CHAPTERS[c]?.scenes?.[s]) far = [c, s];
} catch { /* nothing saved yet, or storage is blocked */ }
const reached = (c, s) => c < far[0] || (c === far[0] && s <= far[1]);
const finished = (c, s) => reached(c, s) && !(c === far[0] && s === far[1]);
function remember(c, s) {
  far = [c, s];
  try { localStorage.setItem(SAVED, JSON.stringify(far)); } catch { /* keep it for this visit only */ }
}

// The page after this one, if it has been written.
function after() {
  if (scene + 1 < CHAPTERS[chapter].scenes.length) return [chapter, scene + 1];
  return CHAPTERS[chapter + 1]?.scenes ? [chapter + 1, 0] : null;
}

// The address is #chapter.scene, so reloading keeps the reader's place.
// An address further than the reader has got leads back to where they are.
function read() {
  let [c, s] = location.hash.slice(1).split('.').map(Number);
  if (!CHAPTERS[c]?.scenes) c = 0;
  if (!CHAPTERS[c].scenes[s]) s = 0;
  if (!reached(c, s)) {
    [c, s] = far;
    history.replaceState(null, '', `#${c}.${s}`);
  }
  [chapter, scene] = [c, s];
}

function show() {
  read();
  const wrap = h('div', { class: 'scene' }, ...CHAPTERS[chapter].scenes[scene](next));
  sheet.replaceChildren(wrap);
  sheet.scrollTop = 0;
  back.disabled = chapter === 0 && scene === 0;
  forward.hidden = !(finished(chapter, scene) && after());
  [...list.children].forEach((item, i) => {
    const locked = !CHAPTERS[i].scenes || !reached(i, 0);
    item.firstChild.disabled = locked;
    item.firstChild.querySelector('small')?.remove();
    if (locked) item.firstChild.append(h('small', {}, CHAPTERS[i].scenes ? 'locked' : 'soon'));
  });
  where.textContent = `${chapter + 1}. ${CHAPTERS[chapter].title}`;
  [...list.children].forEach((item, i) => item.firstChild.setAttribute('aria-current', i === chapter ? 'page' : 'false'));
  progress.replaceChildren(...CHAPTERS[chapter].scenes.map((_, i) => h('button', {
    type: 'button',
    class: i < scene ? 'done' : '',
    'aria-label': `Page ${i + 1} of ${CHAPTERS[chapter].scenes.length}`,
    'aria-current': i === scene ? 'step' : 'false',
    onclick: () => { location.hash = `${chapter}.${i}`; },
  })));
  [...progress.children].forEach((dot, i) => { dot.disabled = !reached(chapter, i); });
}

function next() {
  sound.click();
  const to = after();
  if (!to) return;
  if (!reached(...to)) remember(...to);
  location.hash = to.join('.');
}

function previous() {
  if (scene > 0) location.hash = `${chapter}.${scene - 1}`;
  else if (chapter > 0) location.hash = `${chapter - 1}.${CHAPTERS[chapter - 1].scenes.length - 1}`;
}

CHAPTERS.forEach((c, i) => {
  const entry = h('button', { type: 'button', onclick: () => { contents.close(); location.hash = `${i}.0`; } }, c.title);
  list.append(h('li', {}, entry));
});

document.getElementById('menu').addEventListener('click', () => contents.showModal());
document.getElementById('close').addEventListener('click', () => contents.close());
// A click on the darkened page outside the menu closes it.
contents.addEventListener('click', (e) => { if (e.target === contents) contents.close(); });

back.addEventListener('click', previous);
forward.addEventListener('click', next);
document.getElementById('forget').addEventListener('click', () => {
  remember(0, 0);
  contents.close();
  if (location.hash === '#0.0') show();
  else location.hash = '0.0';
});
function showSound(on) {
  soundButton.textContent = on ? '♪ sound on' : '♪ sound off';
  soundButton.setAttribute('aria-pressed', on);
}
showSound(sound.isOn());
sound.wake(soundButton);
soundButton.addEventListener('click', () => showSound(sound.toggle()));
addEventListener('hashchange', show);
show();
