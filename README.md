# Enigma Lab

The interactive part: how Enigma rotor wirings are recovered from traffic. (More of the investigation will join it here.)

An interactive explanation of how Enigma rotor and reflector wirings can be recovered from
doubled message indicators. The paper treats every case of rotor order between two months. The
reconstruction chapters work through one of them, the middle rotor kept in the middle position.

It accompanies the paper *Determining Rotor Wirings* (Aaditya Shah and Jonah Weinbaum, 2026).
Rejewski is credited for the attack on doubled indicators and the overall setup; the wiring-recovery
steps follow the paper's reconstruction.

## Layout

| Folder | What it holds |
|---|---|
| `engine/` | Standalone JavaScript module, no dependencies: permutations, the Enigma model for any alphabet size, and (to come) each recovery step. The site imports it, and simulations elsewhere can reuse it. |
| `index.html`, `site/` | The interactive chapters: `index.html` at the root, code and styles in `site/`. Plain HTML/CSS/JS, no build step. |
| `tests/` | `node --test` checks, including agreement with the Python engine of `enigma-rotor-recovery`. |
| `tools/` | `make_fixture.py` regenerates the Python reference fixture; `find_days.js` picks and checks the hidden machines in `site/data/machines.js`. |

## Status

All ten chapters are built, one page each, at 10 and 26 letters:
1 the machine; 2 doubled indicators; 3 pairing theorem, mirror rule, lazy keys; 4 Prop 3.1 (September, N);
5 Prop 3.1 (October, L); 6 notches (Prop 5.7, Remark 5.8); 7 middle rotor from turnovers (Prop 5.12);
8 the twist p (Def 5.14, Prop 5.15); 9 L's twist and the reflector (Prop 5.9 in October); 10 the candidates and
the test message (Prop 5.2). `engine/recovery/pipeline.js` runs the whole recovery and is tested on Enigma I.

Every chapter opens as a guided journey (`site/lib/lesson.js`, `site/lessons/`): short cards with predict-then-reveal
questions and tasks that unlock Continue, built from the chapter's own panels. The original page of each chapter
is kept under the "Playground" tab. `tools/browser_drive.js` clicks through a journey for testing.

## Conventions

Same as the paper: products compose right to left; `P` is the shift `i -> i+1`; rotors `L, M, N`,
reflector `R`, plugboard `S`; settings `(z, y, x)` are absolute (`ground - ring`); stepping uses
ground settings. Letters are 0-based in code (`A = 0`); the Python engine is 1-based.

## Run

```
npm test
npx serve .        # or any static server, then open the root
```

ES modules do not load from `file://`, so open the site through a local server.

## Publishing

GitHub Pages from the repository root (branch `main`, folder `/`); the site is served at the bare URL.
