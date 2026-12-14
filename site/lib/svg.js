export const NS = "http://www.w3.org/2000/svg";

export function s(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") e.textContent = v;
    else e.setAttribute(k, v);
  }
  if (parent) parent.appendChild(e);
  return e;
}

export function h(tag, attrs = {}, parent) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") e.textContent = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v === false || v == null) continue;          // a false boolean attribute is absent, not "false"
    else e.setAttribute(k, v === true ? "" : v);
  }
  if (parent) parent.appendChild(e);
  return e;
}

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// Calls fn(t) for t from 0 to 1 over ms milliseconds; resolves when done.
export function tween(ms, fn) {
  if (reducedMotion() || ms <= 0) { fn(1); return Promise.resolve(); }
  return new Promise((resolve) => {
    const t0 = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      fn(ease(t));
      if (t < 1) requestAnimationFrame(frame); else resolve();
    };
    requestAnimationFrame(frame);
  });
}

// Draw a path on: animate its stroke from nothing to full length.
export function drawOn(path, ms) {
  const len = path.getTotalLength();
  path.style.strokeDasharray = `${len}`;
  path.style.strokeDashoffset = `${len}`;
  return tween(ms, (t) => { path.style.strokeDashoffset = `${len * (1 - t)}`; })
    .then(() => { path.style.strokeDasharray = ""; path.style.strokeDashoffset = ""; });
}

export const clear = (e) => { while (e.firstChild) e.removeChild(e.firstChild); return e; };
