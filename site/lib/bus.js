// A tiny event bus: widgets announce what the learner just did, lesson cards listen.
export const bus = new EventTarget();
export const signal = (name, detail = {}) => bus.dispatchEvent(new CustomEvent(name, { detail }));
