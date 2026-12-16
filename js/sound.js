// All sound is made here with WebAudio: no audio files. A small waltz in A minor, written for this
// page, plus typewriter clicks, a rubber stamp and Morse beeps.

// On unless the reader last switched it off. The choice is kept in the browser.
const SAVED = 'locked-box-sound';
let ctx, timer, bar = 0, on = true;
try { on = localStorage.getItem(SAVED) !== 'off'; } catch { /* storage is blocked */ }

const freq = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note number to Hz

function tone(f, start, length, volume, type = 'triangle') {
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = f;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

// Each bar: bass note, chord, three melody notes (0 = rest).
const WALTZ = [
  [45, [57, 60, 64], [76, 0, 72]], [45, [57, 60, 64], [69, 71, 72]],
  [50, [57, 62, 65], [74, 0, 77]], [45, [57, 60, 64], [76, 0, 0]],
  [52, [56, 59, 64], [71, 0, 68]], [45, [57, 60, 64], [69, 72, 76]],
  [52, [56, 59, 62], [74, 72, 71]], [45, [57, 60, 64], [69, 0, 0]],
];
const BEAT = 0.46;

function playBar() {
  const [bass, chord, tune] = WALTZ[bar++ % WALTZ.length];
  const t = ctx.currentTime + 0.05;
  tone(freq(bass), t, BEAT * 1.6, 0.05);
  for (const beat of [1, 2]) chord.forEach((n) => tone(freq(n), t + beat * BEAT, BEAT * 0.7, 0.011));
  tune.forEach((n, i) => {
    if (!n) return;
    tone(freq(n), t + i * BEAT, BEAT * 2, 0.035, 'sine');
    tone(freq(n + 12), t + i * BEAT, BEAT, 0.006, 'sine'); // music box shimmer
  });
}

function play() {
  if (timer) return;
  ctx ??= new AudioContext();
  ctx.resume();
  bar = 0;
  playBar();
  timer = setInterval(playBar, BEAT * 3 * 1000);
}

export function toggle() {
  on = !on;
  try { localStorage.setItem(SAVED, on ? 'on' : 'off'); } catch { /* keep it for this visit only */ }
  if (on) play();
  else {
    clearInterval(timer);
    timer = undefined;
  }
  return on;
}
export const isOn = () => on;

// Browsers allow no sound before the reader clicks or presses a key, so the music waits for that.
export function wake(button) {
  const first = (event) => {
    removeEventListener('click', first, true);
    removeEventListener('keydown', first, true);
    if (on && !button.contains(event.target)) play();
  };
  addEventListener('click', first, true);
  addEventListener('keydown', first, true);
}

function noise(length, volume, cutoff) {
  if (!on || !ctx) return;
  const n = Math.floor(ctx.sampleRate * length);
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
}

export const click = () => noise(0.04, 0.18, 3500);
export const stamp = () => noise(0.18, 0.5, 500);

export function morse(count = 14) {
  if (!on || !ctx) return;
  let t = ctx.currentTime + 0.05;
  for (let i = 0; i < count; i++) {
    const long = (i * 7) % 3 === 0;
    tone(620, t, long ? 0.2 : 0.08, 0.04, 'sine');
    t += long ? 0.26 : 0.13;
  }
}
