"""Generate tests/fixtures/python_reference.json from the Python engine in the
joint repository (enigma-rotor-recovery/src), so the JS engine can be checked against it.

Usage: py -3.13 tools/make_fixture.py <path-to-enigma-rotor-recovery/src>

The Python engine uses 1-based letters (A = 1); the fixture stores 0-based values.
"""
import json, os, sys

src = os.path.abspath(sys.argv[1])
sys.path.insert(0, src)
from enigma import Enigma          # noqa: E402
from permutation import Permutation  # noqa: E402

L = Enigma.LETTERS
def as_str(p):
    return "".join(p(c) for c in L)

def plugboard(pairs):
    m = {c: c for c in L}
    for a, b in pairs:
        m[a], m[b] = b, a
    return Permutation(L, [m[c] for c in L])

rotors = {"I": Enigma.I, "II": Enigma.II, "III": Enigma.III}
notch = {"I": Enigma.NOTCH_I, "II": Enigma.NOTCH_II, "III": Enigma.NOTCH_III}
refl = {"A": Enigma.REFLECTOR_A, "B": Enigma.REFLECTOR_B, "C": Enigma.REFLECTOR_C}

cases = [
    # order (left, middle, right), reflector, ring (1-based), ground (1-based), plug pairs
    (("III", "II", "I"), "A", (1, 1, 1), (1, 1, 1), []),
    (("III", "II", "I"), "B", (3, 7, 12), (5, 2, 14), [("A", "Q"), ("E", "Z")]),
    (("I", "III", "II"), "C", (1, 1, 1), (8, 21, 3), [("B", "Y")]),        # right rotor near notch E=5
    (("II", "I", "III"), "B", (2, 2, 2), (10, 16, 20), [("C", "K"), ("M", "P")]),  # double step region
    (("III", "II", "I"), "A", (1, 1, 1), (4, 5, 16), []),                  # middle at notch E=5: double step
]

out = []
for (l, m, r), rf, ring, ground, pairs in cases:
    S = plugboard(pairs)
    e = Enigma(ring, ground, S, rotors[l], rotors[m], rotors[r], refl[rf],
               (notch[l], notch[m], notch[r]))
    perms, grounds = [], []
    for _ in range(6):
        perms.append(as_str(e.key_press()))
        grounds.append([(g - 1) % 26 for g in e.ground_settings])
    out.append({
        "order": [l, m, r], "reflector": rf,
        "ring": [(x - 1) % 26 for x in ring], "ground": [(x - 1) % 26 for x in ground],
        "plugs": ["".join(p) for p in pairs],
        "perms": perms, "groundsAfter": grounds,
    })

dst = os.path.join(os.path.dirname(__file__), "..", "tests", "fixtures", "python_reference.json")
with open(dst, "w") as f:
    json.dump(out, f, indent=1)
print(f"wrote {len(out)} cases to {os.path.normpath(dst)}")
