// Enigma I historical wirings (26 letters), as 0-based arrays.
import { fromString, ALPHABET } from "./perm.js";

export const ROTORS = {
  I: fromString("EKMFLGDQVZNTOWYHXUSPAIBRCJ"),
  II: fromString("AJDKSIRUXBLHWTMCQGZNPYFVOE"),
  III: fromString("BDFHJLCPRTXVZNYEIWGAKMUSQO"),
  IV: fromString("ESOVPZJAYQUIRHXLNFTGKDCMWB"),
  V: fromString("VZBRGITYUPSDNHLXAWMJQOFECK"),
};

// Ground position (window letter) at which each rotor kicks its left neighbour.
export const NOTCHES = {
  I: ALPHABET.indexOf("Q"),
  II: ALPHABET.indexOf("E"),
  III: ALPHABET.indexOf("V"),
  IV: ALPHABET.indexOf("J"),
  V: ALPHABET.indexOf("Z"),
};

export const REFLECTORS = {
  A: fromString("EJMZALYXVBWFCRQUONTSPIKHGD"),
  B: fromString("YRUHQSLDPXNGOKMIEBFZCWVJAT"),
  C: fromString("FVPJIAOYEDRZXWGCTKUQSBNMHL"),
};
