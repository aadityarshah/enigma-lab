// Keyboard layouts. Inside the machine the contacts run in alphabetical order; the layout is only for looks.
// 26 letters: QWERTY. (The real Enigma used QWERTZ.) 10 letters: our own, BADGE over FICHJ.
const ROWS = {
  26: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"],
  10: ["BADGE", "FICHJ"],
};
export const layoutRows = (n) => ROWS[n].map((r) => [...r].map((c) => c.charCodeAt(0) - 65));
export const layoutName = (n) => (n === 26 ? "QWERTY" : "BADGE / FICHJ");
