# Enigma interactive: plan

## Sources
- Brief (follow it): `Enigma Interactive Plan.pdf`
- Technical source and notation: `enigma-rotor-recovery\documentation\paper\enigma-rotor-wirings.pdf`
- Splitting products into involutions: `Modelling_and_Cracking_the_ENIGMA.ipynb` (sections 4.1x, cells 44-71)
- Very minimal inspiration for the machine model only: `hc9-simulator.html`
- Style of explaining: https://ncase.me/trust/ (one centred scene, little text, one button, chapter dots, sound toggle)

- Allowed data (Aaditya, 16 Dec 2026): GitHub `aadityarshah/srip-2026`, `notebook/messages_daywise.json` (274 KB; also `notebook/rejewski_enigma_notebook.ipynb`). For chapter 4. Check how the messages were made before calling them anything.

## Rules
- Reader knows nothing about Enigma or permutations. Understanding over computation. Engage, do not spoon-feed.
- Click-through scenes, no long scroll. Chapters are in the menu; the bottom dots show progress inside a chapter.
- A first-time reader cannot skip. Finished pages can be revisited and skipped (saved in the browser).
- Use the screen: sizes are in rem and the root size grows with the window.
- Open with a brief historic setting: why breaking Enigma mattered to Poland.
- Historic look. Liked: paper, typewriter, red stamps, dim Warsaw office, light and playful. Unsure about: dark room, lamp light.
- Little characters only where useful. Music welcome.
- Label machine parts with the paper's symbols; show an equation only after its symbols are understood.
- Original drawings. Ask before using historical photos or data, or for any image hard to draw well.
- Must work on laptop and tablet; on phones nothing misaligned, SVG labels included.

## Progress (16 Dec 2026)
- Built: page shell, chapter menu, progress dots, saved progress, sound; chapters 0 (`warsaw.js`), 1 (`machine.js`), 2 (`shuffles.js`), 3 (`named.js`) approved; 4 (`doubled.js`); 5 (`wheel.js`); 6 (`notches.js`); 7 (`months.js`); 8 (`after.js`) awaiting review. Next: tablet pass, then publishing.
- srip-2026 messages: real-looking texts with random keys, no lazy ones, so chapter 4 uses intercepts made by this site's machine.

## Code already here (uncommitted)
- `js/core/enigma.js`, `js/core/month.js`: machine and recovery tests. `npm test` passes (3 tests).
- `js/data/month.js`: data of the paper's Section 6 example, made by `tools/make_data.py`. Its keys are random, not historical, and the site must say so.
- The old site's deleted files are intentional.

## Chapters
0. **Warsaw, 1932.** Why it mattered: Poland independent again for only 14 years, German radio traffic suddenly unreadable, a 27-year-old mathematician and a locked box.
1. **The machine.** Press a key, a lamp lights; the same key gives a new letter. Open the lid and follow the current. Two operators: day key, message key typed twice, reset, message. The reader deciphers one.
2. **Shuffles** (only 6 letters). Permutation, one after another, undoing, loops, pair swaps, swaps with no fixed letter, turning a wheel (P, U_k), conjugacy as relabelling: the names change, the loop shape does not.
3. **The real machine, named.** S, N, M, L, R, P on the drawing; the reader assembles the Enigma equation part by part.
4. **The doubled key.** Indicators give the products A4A1, A5A2, A6A3; loops come in twins; split them into single swaps by trying partners and guessing lazy keys.
5. **The first rotor.** (Maybe, if it helps explain the twist: a "don't shift back" comparison, where a one-sided shift changes the loop sizes.) Peel off the plugboard; neighbouring presses are relabellings of each other; find kappa = N^-1 P N; 26 answers remain. That leftover is the twist.
6. **Notches.** The relation breaks exactly where the middle wheel steps.
7. **Two months (middle rotor fixed).** Assumptions; middle rotor from turnover days; twists; reflector; 26 machines no data can tell apart; the manual's message picks one. Compare with the real wirings.
8. **After.** Replicas, the 1939 handover to the British and French, Bletchley.

## Build order (show each to Aaditya before the next)
1. Page shell (look, scene navigation, sound) and chapter 0.
2. Chapter 1.
3. Chapter 2.
4. Chapter 3.
5. Chapter 4.
6. Chapters 5 and 6.
7. Chapters 7 and 8.
8. Phone and tablet pass, then publishing.
