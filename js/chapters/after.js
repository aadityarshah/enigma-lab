// Chapter 8: what happened next.
import { h, p, go } from '../dom.js';
import * as sound from '../sound.js';

const EVENTS = [
  ['1933', 'Polish workshops build copies of the German machine. For years, Warsaw reads German messages and Germany does not know.'],
  ['1938', 'The Germans change how message keys are sent, then add two more wheels. Six wheel orders become sixty: more than Poland can search.'],
  ['1939', 'In July, near Warsaw, the Poles show British and French codebreakers everything, and give each side a copy of the machine. Five weeks later, Germany invades.'],
  ['1940', 'At Bletchley Park in England, Alan Turing and Gordon Welchman’s machine, the Bombe, hunts for keys. It works even after the Germans stop sending the key twice.'],
];

function later(next) {
  const story = p('Tap each year.');
  const onward = go('One last look →', next);
  onward.disabled = true;
  const seen = new Set();
  const buttons = EVENTS.map(([year, text], i) => h('button', { type: 'button', class: 'choice' }, year));
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    sound.click();
    buttons.forEach((b) => b.classList.toggle('on', b === button));
    story.textContent = EVENTS[i][1];
    seen.add(i);
    if (seen.size === EVENTS.length && onward.disabled) { onward.disabled = false; sound.stamp(); }
  }));
  return [h('h2', {}, 'After 1932'), h('div', { class: 'row years' }, ...buttons), story, onward];
}

function end() {
  return [h('h2', {}, 'The locked box, opened'),
    h('ul', { class: 'slip compact recap', html: '<li><span>Scrambling is a <b>shuffle</b>.</span></li><li><span>Renaming keeps the <b>loop shape</b>.</span></li><li><span>Sending the key <b>twice</b> gave the shuffles away.</span></li><li><span>One step of a wheel is a renaming, so it shows the <b>wiring</b>.</span></li>' }),
    h('div', { class: 'stamp thud sealed' }, 'Solved · Warsaw 1932'),
    p('The mathematics was done by Marian Rejewski, at 27, with Jerzy Różycki and Henryk Zygalski beside him.'),
    p('<b>Enigma’s story does not end here.</b> It ran on until 1945, and it started with what you just did.')];
}

export const after = [later, end];
