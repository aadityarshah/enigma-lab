// Small helpers for writing the report's notation in HTML.
const minus = (v) => String(v).replace(/^-/, "−");
export const pow = (base, e) => `${base}<sup>${minus(e)}</sup>`;
export const sym = (t) => `<span class="m">${t}</span>`;
