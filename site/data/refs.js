// Sources, with what each is useful for. Entries come from the paper's own bibliography and our source notes.
// "read" says whether we read it closely; anything else is cited for what its title/abstract states.
export const REFS = {
  report: { ours: true, cite: "A. Shah and J. Weinbaum, Determining Rotor Wirings, 2026.", url: "https://aadityarshah.github.io/enigma/determining-rotor-wirings.pdf", note: "Our paper: eqs. (1)–(4), Prop 3.1, 5.2, 5.7, 5.9, 5.12, 5.15 used throughout." },
  proof: { ours: true, cite: "A. R. Shah and A. M. Agarwal, Rejewski's Theorem and the Theory of Permutations, note, 9 July 2026.", url: "https://aadityarshah.github.io/srip-2026/rejewski_theorem_proof.pdf", note: "Our note on the pairing theorem: Lemma 2 is the necklace picture in chapter 3. It composes left to right; this site composes right to left, which only reverses the cycle directions." },
  srip: { ours: true, cite: "A. R. Shah, Modelling and Cracking the Enigma (SRIP 2026), Jupyter notebook and daywise messages, github.com/aadityarshah/srip-2026.", url: "https://github.com/aadityarshah/srip-2026", note: "The notebook behind the Real data tab of the notebook panel: 24 days of Enigma I messages, and its recovered involutions for 26 and 14 May 1941." },
  rej81: { cite: "M. Rejewski, How Polish mathematicians broke the Enigma cipher, IEEE Annals of the History of Computing 3(3):213–234, 1981.", url: "https://doi.org/10.1109/MAHC.1981.10033", note: "A participant's account of the machine, the doubled indicator and the permutation method." },
  rej11: { cite: "M. Rejewski, An application of the theory of permutations in breaking the Enigma cipher, Applicationes Mathematicae 16(4), 2011.", url: "https://doi.org/10.4064/am-16-4-543-559", note: "Rejewski's own mathematical account of the attack on the indicators." },
  vjs: { cite: "M. Vázquez and P. Jiménez-Seral, Recovering the military Enigma using permutations: filling in the details of Rejewski's solution, Cryptologia 42(2):106–134, 2018.", url: "https://doi.org/10.1080/01611194.2016.1257522", note: "The detailed modern reconstruction; our Prop 5.15 follows it. We read it in full." },
  law04: { cite: "J. Lawrence, The versatility of Rejewski's method: solving for the wiring of the second rotor, Cryptologia 28(2):149–152, 2004.", url: "https://doi.org/10.1080/0161-110491892836", note: "Recovers the middle rotor from pairs of days with the same left-rotor position, with no change of rotor order. We read it in full." },
  law05: { cite: "J. Lawrence, A study of Rejewski's equations, Cryptologia 29(3):233–247, 2005.", note: "Solving the six indicator equations when the plugboard is unknown. We read it in full." },
  marks: { cite: "P. Marks, Enigma wiring data: interpreting Allied conventions from World War II, Cryptologia 39(1):25–65, 2015.", url: "https://doi.org/10.1080/01611194.2014.915263", note: "Twists and equivalent wheel tables; why three rotor orders are enough. We read the relevant sections." },
  wright: { cite: "J. Wright, Rejewski's test message as a crib, Cryptologia 40(1), 2016.", url: "https://doi.org/10.1080/01611194.2015.1028685", note: "How the 1930 test message resolves turnover and twist. We read it." },
  weierud: { cite: "F. Weierud, The Enigma test message from 1930, CryptoCellar, 2008.", url: "https://cryptocellar.org/enigma/e-message-1930.html", note: "The real test message used in chapter 10's idea." },
  museum: { cite: "Crypto Museum, Enigma wiring.", url: "https://www.cryptomuseum.com/crypto/enigma/wiring.htm", note: "Wirings and notches of the real rotors and reflectors (Enigma I data used for the 26-letter machine)." },
  judson: { cite: "T. W. Judson, Abstract Algebra: Theory and Applications, 2011.", url: "https://books.google.co.in/books?id=yHx1tQAACAAJ", note: "Permutations, cycles and conjugation from scratch." },
  weinbaum: { cite: "J. Weinbaum, Action This Day: the mathematics and machinations that bested the German Enigma, Master's thesis, Dartmouth College, 2025.", url: "https://digitalcommons.dartmouth.edu/masters_theses/247", note: "Right rotor recovery and Bombe background; we read only part of it." },
};

// Per chapter: refs in order of usefulness, with a one-line pointer for this chapter.
export const CHAPTER_REFS = {
  ch1: [["report", "Eqs. (1)–(4): stepping and the permutation formula."], ["museum", "Real wirings and notches (the data behind the 26-letter machine)."], ["rej81", "The machine as its breaker described it."]],
  ch2: [["rej11", "The doubled indicator and the products AD, BE, CF."], ["rej81", "The same story in his own words."], ["vjs", "The attack with all details filled in."]],
  ch3: [["proof", "Lemma 2: the necklace behind the pairing theorem."], ["rej11", "Rejewski's own account of the method (we cite it; we have not checked it line by line)."], ["judson", "Cycles and conjugation, if the vocabulary is new."], ["law05", "What happens when the plugboard is unknown."]],
  ch4: [["report", "Prop 3.1: the right rotor from neighbouring keys."], ["srip", "The same recovery in Python, on real-scale data (26 May 1941)."], ["vjs", "The same recovery, with its own derivation."], ["marks", "Why a twist cannot be read from traffic."]],
  ch5: [["report", "Prop 3.1 again, with the rotor order changed."], ["vjs", "The detailed reconstruction, including its use of different rotor orders."]],
  ch6: [["report", "Prop 5.7 and Remark 5.8: notches from the κ test."], ["vjs", "The detailed reconstruction this site follows in spirit."]],
  ch7: [["report", "Prop 5.12: the middle rotor from turnover days."], ["law04", "A related route to the middle rotor from days with the same left position."]],
  ch8: [["report", "Def 5.14, Prop 5.15: fixing p."], ["vjs", "Where our Prop 5.15 comes from."], ["marks", "Twists and equivalent wirings."]],
  ch9: [["report", "Prop 5.9: October gives L's twist and the reflector."], ["law04", "Same-day-position pairs of days."], ["marks", "Equivalent wheel tables."]],
  ch10: [["report", "Prop 5.2: the 26 candidates."], ["marks", "Three rotor orders are enough."], ["wright", "The test message as a crib."], ["weierud", "The 1930 test message."], ["weinbaum", "More on the right rotor and Bombe."]],
};
