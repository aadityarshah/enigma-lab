// Tiny helpers for building scenes.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v);
  }
  el.append(...children);
  return el;
}

export const p = (html, cls) => h('p', cls ? { class: cls, html } : { html });

// An SVG drawing from markup. `label` describes it for screen readers.
export function drawing(width, height, label, inner) {
  return h('figure', { html: `<svg viewBox="0 0 ${width} ${height}" role="group" aria-label="${label}">${inner}</svg>` });
}

// Make a part of a drawing behave like a button.
export function tappable(el, action) {
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.classList.add('tap');
  el.addEventListener('click', action);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); action(); }
  });
}

// The big button that moves the story on.
export const go = (label, next) => h('button', { type: 'button', class: 'go', onclick: next }, label);

// A little ink figure. (x, y) is the middle of the head.
export const person = (x, y) => `
  <path class="paperbit" d="M${x - 20} ${y + 58} q2 -40 20 -40 q18 0 20 40 z"/>
  <circle class="paperbit" cx="${x}" cy="${y}" r="17"/>
  <circle cx="${x - 6}" cy="${y - 2}" r="2"/><circle cx="${x + 6}" cy="${y - 2}" r="2"/>
  <path class="line" d="M${x - 5} ${y + 7} q5 4 10 0"/>`;
