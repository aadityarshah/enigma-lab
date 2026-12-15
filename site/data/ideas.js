// For each chapter: the idea in plain words, and the caveats worth knowing. HTML strings.
export const IDEAS = {
  ch2: {
    idea: `The key is typed twice, so the 1st and 4th cipher letters come from the same letter: c<sub>4</sub> = A<sub>4</sub>A<sub>1</sub>(c<sub>1</sub>). That rule ignores the key, so every message adds an arrow to one picture.`,
    flow: ["same key twice", "c₁ and c₄", "c₄ = A₄A₁(c₁)", "same rule all day"],
    nuances: `<ul><li>We only see <em>products</em> of involutions (A<sub>4</sub>A<sub>1</sub>, A<sub>5</sub>A<sub>2</sub>, A<sub>6</sub>A<sub>3</sub>), not the involutions themselves. Chapter 3 pulls them apart.</li><li>All messages of the day must start from the same ground setting. That was the procedure this attack was built for, and it is what the site assumes.</li><li>A product is only visible once enough messages have arrived. The site uses 30 messages at 10 letters and 90 at 26 letters.</li><li>The days used here are chosen so that the middle rotor does not turn during the six indicator keys. Chapter 6 deals with turnover.</li></ul>`,
  },
  ch3: {
    idea: `A product of two involutions has cycles in <b>equal-length pairs</b>. Line two paired cycles up like a ladder and the rungs are the involution. Lazy keys fix the alignment.`,
    flow: ["cycles of A₄A₁", "pair up", "line up = rungs", "A₁, A₄"],
    nuances: `<ul><li>If a cycle length occurs more than twice, we do not know which cycles pair up. This page only handles days where each length occurs exactly twice. Real days can need more work.</li><li>The alignment guess is not unique until some pair is pinned down. That is why the guess panel asks for letters, checks them and refuses guesses that contradict the product.</li><li>Notation: the note this picture comes from composes left to right. This site composes right to left. The pairing statement is the same, only the arrows reverse.</li></ul>`,
  },
  ch4: {
    idea: `Between presses only N moved, by one place. After peeling S and the shifts, neighbouring keys differ by &kappa; = N<sup>&minus;1</sup>PN. Hunt for it.`,
    flow: ["peel S, shifts", "neighbours differ by κ", "hunt κ", "N up to twist"],
    nuances: `<ul><li>&kappa; is found exactly, but N is found only up to a twist: P<sup>k</sup>N has the same &kappa; as N, because P<sup>k</sup> commutes with P. That is a rotation of which contact is called "A". No traffic can tell the two apart.</li><li>The hunt can return several candidates for &kappa;. The report's extra check keeps the one that is a single n-cycle, as N<sup>&minus;1</sup>PN must be.</li><li>The peel uses the day's plugboard and settings, which the spy documents provide, as in the historical setting.</li></ul>`,
  },
  ch5: {
    idea: `Same method, new order: L is on the right now, so one quiet October day gives L up to a twist.`,
    flow: ["order N, M, L", "L steps each key", "same steps", "L up to twist"],
    nuances: `<ul><li>The two months have different rotor orders (N, M, L in October versus L, M, N in September), which is what lets each rotor take a turn on the right.</li><li>M is still in the middle and still does not move on quiet days, so it hides inside &theta;.</li></ul>`,
  },
  ch6: {
    idea: `&kappa; works only while M stands still. The first &#10007; is the press where M turned, and N's window then shows its notch.`,
    flow: ["κ test on a day", "first ✗", "M turned", "notch = window"],
    nuances: `<ul><li>The notch is on the ring, so what we learn is a window letter. It does not depend on the ring setting, only on which letter was in the window at that press.</li><li>The test assumes every step of M changes &theta;. For Enigma I's rotors that is true at every position.</li><li>The cycle-shape shortcut (Remark 5.4) can miss a turnover or cannot decide which key it was. The &kappa; test is exact because it uses the actual wiring.</li></ul>`,
  },
  ch7: {
    idea: `A turnover moves M by exactly one place, so we get M's own &kappa;: &chi; = M*<sup>&minus;1</sup>PM*. Combine turnover days and hunt.`,
    flow: ["M moves once", "χ = M*⁻¹PM*", "hunt χ", "M* up to twist"],
    nuances: `<ul><li>M* = MP<sup>r</sup> is the middle rotor seen through N's twist r, which we do not know yet. It is not M itself.</li><li>Three days give two relations, which is usually enough. The single-cycle check keeps the true &chi;.</li><li>The days used here have no double step and no turnover at the first key.</li></ul>`,
  },
  ch8: {
    idea: `Peel N, M, L off a day: the reflector is left. It is the same every day, but only if p is right.`,
    flow: ["peel N, M, L", "leftover = reflector", "same each day?", "only the right p"],
    nuances: `<ul><li>The leftover is the reflector turned by L's twist t, not R itself. That is settled in the next chapter.</li><li>N's twist r cancels from the test, so this step does not need it.</li><li>The two days must have different left positions z. That difference is what exposes a wrong p. This is the situation of Method 5.8 in the paper, following Vázquez and Jiménez-Seral.</li></ul>`,
  },
  ch9: {
    idea: `Two days with the same z must agree, which fixes t for each r. t &minus; r stays constant. One free parameter r remains.`,
    flow: ["pick r", "two days, same z", "only right t agrees", "t − r = δ"],
    nuances: `<ul><li>This is Method 5.6 in the case d = 0. Two days in the same month with the same z are enough.</li><li>Different r gives a different R, but every one is a legitimate machine for the traffic seen so far.</li><li>That t &minus; r is constant is stated in the paper. The page shows it numerically for this machine.</li></ul>`,
  },
  ch10: {
    idea: `One twist r is invisible to both months: it is a symmetry of the data. A third rotor order breaks it.`,
    flow: ["26 machines fit", "all pass every day", "third order", "one matches"],
    nuances: `<ul><li>Three rotor orders are enough to remove the twist ambiguity (Marks 2015). Two are not.</li><li>The real 1930 test message was used by Rejewski to fix turnover and twist, and later shown to work as a crib by itself (Wright 2016). The one here is generated for the hidden machine.</li><li>The recovered rotors equal the hidden ones as permutations of the alphabet, with the real notches known from chapter 6.</li></ul>`,
  },
};
