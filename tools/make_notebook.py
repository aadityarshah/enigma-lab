"""Write notebooks/enigma-recovery.ipynb: the whole rotor recovery as a real Jupyter notebook in plain Python.

Usage (from the repository root):
    uv run --with nbformat python tools/make_notebook.py
Then run it and make the HTML preview that the site shows:
    uv run --with nbconvert --with ipykernel --with nbformat python -m jupyter nbconvert --to notebook --execute --inplace notebooks/enigma-recovery.ipynb
    uv run --with nbconvert --with ipykernel --with nbformat python -m jupyter nbconvert --to html --template lab notebooks/enigma-recovery.ipynb --output enigma-recovery.html
"""
import nbformat
from nbformat.v4 import new_code_cell as code, new_markdown_cell as md, new_notebook

COLAB = "https://colab.research.google.com/github/aadityarshah/enigma-lab/blob/main/notebooks/enigma-recovery.ipynb"
cells = []
M = lambda s: cells.append(md(s.strip("\n")))
C = lambda s: cells.append(code(s.strip("\n")))

# ------------------------------------------------------------------------------------------------ intro
M(f"""
[![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)]({COLAB})

# Recovering the Enigma rotor wirings

This notebook runs the whole recovery of the paper *Determining the Rotor and Reflector Wirings of the Enigma I from Day Keys and Indicator Permutations* (A. Shah and J. Weinbaum), on a month of simulated data. It is the middle rotor fixed case of the paper's Section 6: September has the rotor order $(L,M,N)$ and October has $(N,M,L)$.

**How to use it.** Run the cells from the top with `Shift+Enter`. Everything is plain Python 3 with no packages to install. Change a number, break a step, or try a different `seed`, since the notebook is meant to be played with.

There are three parts.

1. **From traffic to involutions.** One day of intercepted indicators gives the six involutions $A_1,\\dots,A_6$.
2. **From involutions to rotors.** Two months of days give $N$, $L$ and $M$ up to twists, the notches, and the twists $p$ and $t$.
3. **The machine.** One machine for each twist $r$ of $N$, which two months cannot tell apart, and the manual's message that picks one.

Permutations are Python lists, and `mul(a, b)` means "do `b`, then `a`", as in the paper.
""")

# ------------------------------------------------------------------------------------------------ setup
M("""
## 0. Tools

A permutation of the 26 letters is a list `p` where `p[i]` is the image of letter `i` (`A` is 0).
`P(k)` is $P^k$, the shift $i \\mapsto i+k$ of the paper.
""")
C('''
import random
from itertools import combinations, permutations
from collections import Counter

ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
n = 26

def perm(word):        return [ABC.index(c) for c in word]
def word(p):           return "".join(ABC[i] for i in p)
def identity():        return list(range(n))
def P(k=1):            return [(i + k) % n for i in range(n)]        # the shift, P^k

def mul(*ps):
    """mul(a, b, c)(i) = a(b(c(i))): the right-most permutation acts first."""
    out = identity()
    for p in reversed(ps):
        out = [p[x] for x in out]
    return out

def inv(p):
    q = [0] * n
    for i, v in enumerate(p):
        q[v] = i
    return q

def conj(c, p):        return mul(c, p, inv(c))                       # c p c^-1

def cycles(p):
    seen, out = set(), []
    for i in range(n):
        if i not in seen:
            c, x = [], i
            while x not in seen:
                seen.add(x); c.append(x); x = p[x]
            out.append(c)
    return out

def cycle_type(p):     return sorted((len(c) for c in cycles(p)), reverse=True)
def cycle_str(p):      return "".join("(" + word(c) + ")" for c in cycles(p) if len(c) > 1) or "()"
''')

M("""
**Solving $c\\,a\\,c^{-1} = b$.** Almost every step of the recovery asks for the permutations $c$ with $c\\,a_j\\,c^{-1} = b_j$ for a few pairs $(a_j, b_j)$ (the paper's Proposition 2.25). Once $c(x)$ is chosen for one letter, the equation $c(a(x)) = b(c(x))$ forces $c$ on everything in that letter's orbit. So a search that chooses one letter at a time and follows the consequences is fast.
""")
C('''
def conjugators(pairs, limit=100000):
    """All c with c a c^-1 = b for every pair (a, b) in pairs."""
    c, used, found = [-1] * n, [False] * n, []

    def undo(done):
        for x in done:
            used[c[x]] = False
            c[x] = -1

    def assign(i, v):
        stack, done = [(i, v)], []
        while stack:
            x, y = stack.pop()
            if c[x] != -1:
                if c[x] != y:
                    undo(done); return None
                continue
            if used[y]:
                undo(done); return None
            c[x] = y; used[y] = True; done.append(x)
            for a, b in pairs:
                stack.append((a[x], b[y]))          # c(a(x)) = b(c(x))
        return done

    def search():
        if len(found) >= limit:
            return
        if -1 not in c:
            found.append(list(c)); return
        i = c.index(-1)
        for v in range(n):
            if not used[v]:
                done = assign(i, v)
                if done is not None:
                    search()
                    undo(done)

    search()
    return found

def rotor_from_kappa(kappa, k=0):
    """The rotor R with R^-1 P R = kappa (kappa one 26-cycle), twisted by P^k. With k = 0 it fixes A."""
    R, a = [0] * n, 0
    for j in range(n):
        R[a] = (j + k) % n
        a = kappa[a]
    return R

# a quick test: the 26-cycles conjugate to P are exactly the twists of one rotor
demo = perm("EKMFLGDQVZNTOWYHXUSPAIBRCJ")
kappa_demo = mul(inv(demo), P(), demo)
print("kappa =", cycle_str(kappa_demo))
print("rotor recovered up to twist:", word(rotor_from_kappa(kappa_demo)), "  P^j * it contains the real one:",
      any(mul(P(j), rotor_from_kappa(kappa_demo)) == demo for j in range(n)))
''')

# ------------------------------------------------------------------------------------------------ machine
M("""
## The machine

Enigma I wirings, and the machine of the paper's Section 2.2. For a key press with absolute settings $(z,y,x)$ the machine acts by

$$\\pi = S^{-1}\\, N_x^{-1} M_y^{-1} L_z^{-1}\\, R\\, L_z M_y N_x\\, S, \\qquad U_k := P^{-k} U P^{k},$$

and before each press the right rotor steps, the middle rotor steps if the right rotor is on its notch, or the middle rotor is on its own notch (the double step), and the left rotor steps if the middle rotor is on its notch. The absolute setting of a rotor is its ground setting minus its ring setting.
""")
C('''
ROTORS = {"I":   perm("EKMFLGDQVZNTOWYHXUSPAIBRCJ"),
          "II":  perm("AJDKSIRUXBLHWTMCQGZNPYFVOE"),
          "III": perm("BDFHJLCPRTXVZNYEIWGAKMUSQO")}
NOTCH = {"I": ABC.index("Q"), "II": ABC.index("E"), "III": ABC.index("V")}   # window letter at which the next rotor steps
REFLECTOR_A = perm("EJMZALYXVBWFCRQUONTSPIKHGD")

class Enigma:
    """left, middle, right are wirings. Ring and ground are lists [left, middle, right]."""
    def __init__(self, left, middle, right, reflector, S, notch_middle, notch_right, ring, ground):
        self.left, self.middle, self.right, self.R, self.S = left, middle, right, reflector, S
        self.notch_middle, self.notch_right = notch_middle, notch_right
        self.ring, self.ground = list(ring), list(ground)

    def settings(self):
        return [(g - r) % n for g, r in zip(self.ground, self.ring)]          # absolute settings (z, y, x)

    def perm(self):
        z, y, x = self.settings()
        K = mul(P(-z), self.left, P(z), P(-y), self.middle, P(y), P(-x), self.right, P(x), self.S)
        return mul(inv(K), self.R, K)                                         # K^-1 R K

    def press(self):
        gL, gM, gN = self.ground
        step_left   = gM == self.notch_middle
        step_middle = gN == self.notch_right or gM == self.notch_middle
        self.ground = [(gL + step_left) % n, (gM + step_middle) % n, (gN + 1) % n]
        return self.perm()

    def encrypt(self, text):
        return "".join(ABC[self.press()[ABC.index(c)]] for c in text)

    def indicator_perms(self):
        """A_1..A_6 for this day, without changing the machine."""
        copy = Enigma(self.left, self.middle, self.right, self.R, self.S, self.notch_middle, self.notch_right, self.ring, self.ground)
        return [copy.press() for _ in range(6)]

# Every key press is an involution with no fixed letter, so a letter never encrypts to itself.
e = Enigma(ROTORS["I"], ROTORS["II"], ROTORS["III"], REFLECTOR_A, identity(), NOTCH["II"], NOTCH["III"], [0, 0, 0], [0, 0, 0])
print(e.encrypt("AAAAA"), "   (never an A)")
''')

# ------------------------------------------------------------------------------------------------ the world
M("""
## The simulated world

This is the data of two months, as the codebreaker was given it. September has the rotor order I, II, III from left to right, so $(L,M,N) = (\\text{I},\\text{II},\\text{III})$. October has III, II, I, so the right rotor changes from III to I. A month has one ring setting for each rotor, and each day has its own plugboard $S$ (six cables) and ground setting.

**Only the cell below knows the machine.** The method never reads `TRUE`. It gets, for every day, the plugboard, the ring and ground settings and the six involutions $A_1,\\dots,A_6$.
""")
C('''
seed = 3                          # change it for another pair of months. Not every seed shows a double step (see the notches)
rng = random.Random(seed)

TRUE = {"L": ROTORS["I"], "M": ROTORS["II"], "N": ROTORS["III"], "R": REFLECTOR_A}     # the secret
ORDER = {"sep": ("L", "M", "N"), "oct": ("N", "M", "L")}                                # left, middle, right of each month
NOTCH_OF = {"L": NOTCH["I"], "M": NOTCH["II"], "N": NOTCH["III"]}
RING = {"sep": [rng.randrange(n) for _ in range(3)], "oct": [rng.randrange(n) for _ in range(3)]}

def random_plugboard():
    letters = rng.sample(range(n), 12)
    S = identity()
    for a, b in zip(letters[0::2], letters[1::2]):
        S[a], S[b] = b, a
    return S

def machine(month, S, ring, ground):
    a, b, c = ORDER[month]
    return Enigma(TRUE[a], TRUE[b], TRUE[c], TRUE["R"], S, NOTCH_OF[b], NOTCH_OF[c], ring, ground)

def make_day(month):
    S, ground = random_plugboard(), [rng.randrange(n) for _ in range(3)]
    return {"month": month, "S": S, "ring": RING[month], "ground": ground,
            "A": machine(month, S, RING[month], ground).indicator_perms()}

days = {"sep": [make_day("sep") for _ in range(30)], "oct": [make_day("oct") for _ in range(30)]}

d = days["sep"][0]
print("September, day 1")
print("  ground setting :", word(d["ground"]))
print("  ring setting   :", word(d["ring"]))
print("  plugboard S    :", cycle_str(d["S"]))
print("  A1             :", word(d["A"][0]))
''')

# ------------------------------------------------------------------------------------------------ part 1
M("""
# Part 1. From the intercepted indicators to the involutions

Every message begins with a key of three letters, typed twice and enciphered at six presses. So the six enciphered letters $c_1\\dots c_6$ of a message satisfy $c_1 = A_1(k_1)$ and $c_4 = A_4(k_1)$, and the product $A_4A_1$ sends $c_1$ to $c_4$. We never see $A_1$ or $A_4$ alone, only this product, and only for the key letters that occurred. The same holds for $A_5A_2$ and $A_6A_3$.

We play the codebreaker for September, day 1, with 60 messages.
""")
C('''
def collect_messages(day, count=60):
    keys = [[rng.randrange(n) for _ in range(3)] for _ in range(count)]
    indicators = [[day["A"][i][k[i % 3]] for i in range(6)] for k in keys]       # six enciphered letters per message
    return keys, indicators

keys, indicators = collect_messages(days["sep"][0])
print("first messages:", [word(m) for m in indicators[:5]])

def product_from_traffic(indicators, first):
    """Y[x] = y when some message had x as letter `first` and y as letter `first + 3`. None where unseen."""
    Y = [None] * n
    for m in indicators:
        Y[m[first]] = m[first + 3]
    return Y

traffic = [product_from_traffic(indicators, f) for f in range(3)]        # A4A1, A5A2, A6A3, with gaps
print("A4A1 seen for", sum(y is not None for y in traffic[0]), "of 26 letters")
''')

M("""
**Chains.** Where the traffic shows $x \\mapsto y$ and $y \\mapsto z$ we get a chain $x \\to y \\to z$. A letter that never occurred is a chain of length 1. The complete cycles of $A_4A_1$ are already known.
""")
C('''
def chains_of(Y):
    has_in = {y for y in Y if y is not None}
    seen, chains, full = set(), [], []
    for x in range(n):
        if x in has_in:
            continue
        c, y = [], x
        while y is not None and y not in seen:
            seen.add(y); c.append(y); y = Y[y]
        chains.append(c)
    for x in range(n):
        if x not in seen:
            c, y = [], x
            while y not in seen:
                seen.add(y); c.append(y); y = Y[y]
            full.append(c)
    return chains, full

for f in range(3):
    chains, full = chains_of(traffic[f])
    print(f"A{f+4}A{f+1}:", len(full), "complete cycles,", sum(len(c) > 1 for c in chains), "chains,",
          sum(len(c) == 1 for c in chains), "letters never seen")
''')

M("""
**Closing the chains with the pairing theorem.** The cycles of a product of two proper involutions come in pairs of equal length. We join the chains end to end in every possible order, and keep the ways that give lengths occurring an even number of times. Those are the *candidates* for the product.
""")
C('''
def completions(Y, max_chains=9):
    chains, full = chains_of(Y)
    k = len(chains)
    if k > max_chains:
        return []                                       # too many chains to try every way: collect more messages
    found = set()
    def go(i, nxt, used):
        if i == k:
            lengths = [len(c) for c in full]
            seen = set()
            for s in range(k):                          # read off the cycles of this joining
                if s in seen: continue
                total, j = 0, s
                while j not in seen:
                    seen.add(j); total += len(chains[j]); j = nxt[j]
                lengths.append(total)
            if all(v % 2 == 0 for v in Counter(lengths).values()):     # lengths pair up
                Z = list(Y)
                for a in range(k):
                    Z[chains[a][-1]] = chains[nxt[a]][0]
                found.add(tuple(Z))
            return
        for j in range(k):
            if j not in used:
                nxt[i] = j
                go(i + 1, nxt, used | {j})
    go(0, {}, frozenset())
    return [list(Z) for Z in sorted(found)]

candidates = [completions(Y) for Y in traffic]
for f in range(3):
    print(f"A{f+4}A{f+1}: {len(candidates[f])} candidate products, e.g. cycle type",
          cycle_type(candidates[f][0]) if candidates[f] else None)
''')

M("""
**The mirror rule.** Take a candidate product $Y = A_4A_1$. Match each cycle with a cycle of the same length and lay one on the other backwards, at any of the $l$ alignments for cycles of length $l$. Every way of doing this gives a pair of involutions $(A_1, A_4)$ with $A_4A_1 = Y$, and these are all the pairs. That is the whole search space for one position. Its size is $\\prod_l (2m_l-1)!!\\,l^{m_l}$ for $2m_l$ cycles of length $l$.
""")
C('''
def matchings(items):
    if not items:
        yield []; return
    a, rest = items[0], items[1:]
    for i, b in enumerate(rest):
        for m in matchings(rest[:i] + rest[i + 1:]):
            yield [(a, b)] + m

def involution_candidates(Y):
    """Every A1 (a proper involution) such that Y = A4 A1 for some proper involution A4. Then A4 = Y A1."""
    groups = {}
    for c in cycles(Y):
        groups.setdefault(len(c), []).append(c)
    if any(len(g) % 2 for g in groups.values()):
        return
    lengths = sorted(groups, reverse=True)
    def by_length(li, A):
        if li == len(lengths):
            yield list(A); return
        for m in matchings(groups[lengths[li]]):
            yield from by_pair(li, m, 0, A)
    def by_pair(li, m, pi, A):
        if pi == len(m):
            yield from by_length(li + 1, A); return
        C, D = m[pi]
        l = len(C)
        for s in range(l):                            # l alignments
            for i, c in enumerate(C):
                d = D[(s - i) % l]
                A[c], A[d] = d, c                     # lay C on D backwards
            yield from by_pair(li, m, pi + 1, A)
    yield from by_length(0, [-1] * n)

def count_candidates(Y):
    total = 1
    for l, k in Counter(len(c) for c in cycles(Y)).items():
        if k % 2: return 0
        m = k // 2
        for i in range(2 * m - 1, 1, -2): total *= i
        total *= l ** m
    return total

for f in range(3):
    print(f"A{f+1}, A{f+4}:", sum(count_candidates(Y) for Y in candidates[f]), "pairs in the search space")
''')

M("""
**Known keys choose the pair.** Suppose we are told the plaintext key of a few messages. A message with key letter $k$ gives $A_1(k) = c_1$ and $A_4(k) = c_4$ at positions 1 and 4, so any pair that disagrees is out. Each position is filtered on its own. Raise `told` until one pair is left at each position. With 10 keys one position is still ambiguous, and it takes many more keys to settle it. Try `told = 60`, which is every message.
""")
C('''
told = 10                         # how many message keys we are told. Try 0, 3, 10, 60

def survivors(cands, facts):
    """Pairs (A1, A4) that agree with facts [(k, c1, c4)]."""
    keep = []
    for Y in cands:
        for A1 in involution_candidates(Y):
            A4 = mul(Y, A1)
            if all(A1[k] == c1 and A4[k] == c4 for k, c1, c4 in facts):
                keep.append((A1, A4))
    return keep

recovered = []
for f in range(3):
    facts = [(keys[m][f], indicators[m][f], indicators[m][f + 3]) for m in range(told)]
    keep = survivors(candidates[f], facts)
    ok = any(A1 == days["sep"][0]["A"][f] and A4 == days["sep"][0]["A"][f + 3] for A1, A4 in keep)
    print(f"A{f+1}, A{f+4}: {len(keep)} left" + (", the true pair is among them" if ok else ", the true pair is NOT among them"))
    recovered.append(keep)

if all(len(k) == 1 for k in recovered):
    print()
    for f, keep in enumerate(recovered):
        print(f"A{f+1} =", cycle_str(keep[0][0]))
        print(f"A{f+4} =", cycle_str(keep[0][1]))
''')

M("""
That is one day. Doing it for every day of two months is the same work again and again, so **from now on we take $A_1,\\dots,A_6$ of each day as given**, as the field `"A"` of `days`. Part 2 uses only what each day offers: its plugboard `S`, its `ring` and `ground` settings, and its six involutions `A`.
""")

# ------------------------------------------------------------------------------------------------ part 2
M("""
# Part 2. From the involutions to the rotors

**Peeling.** Take a day with ground setting $g = (g_L, g_M, g_N)$ and ring setting $r$. At press $i$ the right rotor has absolute setting $x_i = g_N + i - r_N$. If the middle and left rotors do not step, the peeled permutations

$$X_i := P^{x_i}\\, S A_i S^{-1}\\, P^{-x_i} = N^{-1} P^{x_i}\\,\\theta\\,P^{-x_i} N$$

satisfy $X_{i+1} = \\kappa X_i \\kappa^{-1}$ with $\\kappa = N^{-1}PN$, where $\\theta$ is the part of the machine left of the right rotor and does not change from press to press. This is Rejewski's relation, and it is an instance of the conjugacy relation $c\\,a\\,c^{-1} = b$.
""")
C('''
def peel(day):
    """X_1..X_6 of a day, from its plugboard, its right ground and ring setting, and A_1..A_6."""
    x0 = (day["ground"][2] - day["ring"][2]) % n
    return [mul(P(x0 + i), day["S"], day["A"][i - 1], inv(day["S"]), P(-(x0 + i))) for i in range(1, 7)]

def kappa_candidates(day):
    """The 26-cycles kappa with X_(i+1) = kappa X_i kappa^-1, for all i. Empty on a day with a turnover."""
    X = peel(day)
    Y = [mul(X[i + 1], X[i]) for i in range(5)]               # X_(i+1) X_i
    pairs = [(Y[i], Y[i + 1]) for i in range(4)]              # Y_(i+1) = kappa Y_i kappa^-1
    return [k for k in conjugators(pairs) if len(cycles(k)) == 1]

def rotor_up_to_twist(month_days):
    """Try days until one gives a unique kappa. Returns (kappa, N0, index of the day)."""
    for i, day in enumerate(month_days):
        ks = kappa_candidates(day)
        if len(ks) == 1:
            return ks[0], rotor_from_kappa(ks[0]), i
    raise RuntimeError("no day without a turnover")

kappa_N, N0, i = rotor_up_to_twist(days["sep"])
print("September day", i + 1, "has a unique kappa")
print("kappa_N =", cycle_str(kappa_N))
print("N0      =", word(N0), "   and N is one of P^j N0")
''')

M("""
**The right rotor of October.** In October the order is $(N,M,L)$, so $L$ is the right rotor, and the same procedure gives $L$ up to a twist.
""")
C('''
kappa_L, L0, i = rotor_up_to_twist(days["oct"])
print("kappa_L =", cycle_str(kappa_L))
print("L0      =", word(L0), "   and L is one of P^j L0")
''')

M("""
## Notches (Proposition 5.3)

On a day where the middle rotor steps between presses $j$ and $j+1$, $\\theta$ changes and the relation $X_{j+1} = \\kappa X_j \\kappa^{-1}$ fails. The right rotor moves at every press, so it was on its notch just before the press: $n_N = g_N + j$. If the relation fails at two consecutive places $j, j+1$ there was a double step, and then $n_M = g_M + 1$. A day that starts with the right rotor on its notch breaks this, so we take the majority over the days.
""")
C('''
def kappa_test(day, kappa):
    X = peel(day)
    return [X[i + 1] == conj(kappa, X[i]) for i in range(5)]      # does X_(i+2) = kappa X_(i+1) kappa^-1 ?

def failures(day, kappa):
    return [i + 1 for i, ok in enumerate(kappa_test(day, kappa)) if not ok]      # j: it fails between press j and j+1

def vote_notches(month_days, kappa):
    right, middle = Counter(), Counter()
    for d in month_days:
        f = failures(d, kappa)
        if f:
            right[(d["ground"][2] + f[0]) % n] += 1                # n_N = g_N + j
            if len(f) > 1 and f[1] == f[0] + 1:
                middle[(d["ground"][1] + 1) % n] += 1              # a double step: n_M = g_M + 1
    return right, middle

right_sep, middle_sep = vote_notches(days["sep"], kappa_N)
right_oct, middle_oct = vote_notches(days["oct"], kappa_L)
print("September, notch of the right rotor N:", {ABC[k]: v for k, v in right_sep.items()})
print("October,   notch of the right rotor L:", {ABC[k]: v for k, v in right_oct.items()})
print("notch of the middle rotor M, from double steps:", {ABC[k]: v for k, v in (middle_sep + middle_oct).items()})

notch_N = right_sep.most_common(1)[0][0]
notch_L = right_oct.most_common(1)[0][0]
notch_M = (middle_sep + middle_oct).most_common(1)[0][0] if (middle_sep + middle_oct) else None
print("notches found:  N =", ABC[notch_N], " L =", ABC[notch_L], " M =", ABC[notch_M] if notch_M is not None else "not seen")
''')

M("""
With the notches known we can follow the stepping of every day and so know the absolute settings $(z,y,x)$ at every press.
""")
C('''
def settings_at(day, press, notch_right, notch_middle):
    """Absolute settings (z, y, x) used at key press number `press` (1 to 6), following the stepping rule."""
    gL, gM, gN = day["ground"]
    for _ in range(press):
        step_left   = gM == notch_middle
        step_middle = gN == notch_right or gM == notch_middle
        gL, gM, gN = (gL + step_left) % n, (gM + step_middle) % n, (gN + 1) % n
    return [(g - r) % n for g, r in zip((gL, gM, gN), day["ring"])]

NOTCH_FOR = {"sep": (notch_N, notch_M), "oct": (notch_L, notch_M)}

def settings(day, press):
    right, middle = NOTCH_FOR[day["month"]]
    return settings_at(day, press, right, -1 if middle is None else middle)

print("September day 1, absolute settings (z, y, x) at press 1:", settings(days["sep"][0], 1))
''')

M("""
## The middle rotor from turnovers (Proposition 5.5)

Take a September day where the middle rotor steps between two presses, with no double step. Peel $S$, the shifts and $N_0$ from $A_j$ and $A_{j+1}$, the presses just before and after the turnover:

$$C_{\\text{before}} = (M^*)^{-1}\\,P^{y}\\,(L_z^{-1}RL_z)\\,P^{-y}\\,M^*, \\qquad C_{\\text{after}} = \\chi\\, C_{\\text{before}}\\,\\chi^{-1}, \\qquad \\chi = (M^*)^{-1} P M^*, \\quad M^* = M P^r .$$

The middle rotor moved one place and nothing else changed, so the same $\\chi$ works on **every** such day, although $\\theta = L_z^{-1}RL_z$ is different each day. With three turnover days the relations determine $\\chi$, and $\\chi$ is one cycle, so $M^* = P^p M^*_0$ up to a twist $p$. The twist $r$ of $N$ is not needed.
""")
C('''
def hats(day, j, N0):
    """C before and C after a turnover, peeled with N0 (the twist r of N stays inside M*)."""
    z, y, x = settings(day, j)
    S = day["S"]
    def peeled(A, xx):
        return mul(P(y - x), N0, P(xx), S, A, inv(S), P(-xx), inv(N0), P(x - y))
    return peeled(day["A"][j - 1], x), peeled(day["A"][j], x + 1)

turnover_days = [(d, failures(d, kappa_N)[0]) for d in days["sep"] if len(failures(d, kappa_N)) == 1]
print(len(turnover_days), "September days have one turnover, no double step")

for trio in combinations(turnover_days, 3):
    hp = [hats(d, j, N0) for d, j in trio]
    pairs = [(mul(hp[k + 1][0], hp[k][0]), mul(hp[k + 1][1], hp[k][1])) for k in range(2)]
    sols = [c for c in conjugators(pairs) if len(cycles(c)) == 1]
    if len(sols) == 1:
        chi = sols[0]
        break                                        # a trio with a bad day (g_M = n_M) has no solution, so we move on

Ms0 = rotor_from_kappa(chi)
print("chi =", cycle_str(chi))
print("M*_0 =", word(Ms0), "   and M* = M P^r is one of P^p M*_0")
''')

M("""
## The twist $p$ of the middle rotor (Method 5.8)

With $N_0$, $L_0$ and $M^*_0$ known, peel everything off the first press of a day. For a candidate $p$ put

$$B^*(p) := (L_0)_z\\,P^{-y}\\,\\big(P^{p} M^*_0\\big)\\,C_1\\,\\big(P^{p} M^*_0\\big)^{-1} P^{y}\\,(L_0)_z^{-1},$$

where $C_1$ is the peeled permutation of the first press. At the right $p$ this equals $P^{-t}RP^{t}$ on every day, with $t$ the twist of $L$, so two days agree. At a wrong $p$ they do not. We only compare days with different left settings $z$.
""")
C('''
def B_star(p, day):
    z, y, x = settings(day, 1)
    K0 = mul(P(-z), L0, P(z - y + p), Ms0, P(y - x), N0, P(x), day["S"])
    return mul(K0, day["A"][0], inv(K0))

sep_days = days["sep"]
z_of = [settings(d, 1)[0] for d in sep_days]
pairs_of_days = [(i, j) for i, j in combinations(range(len(sep_days)), 2) if z_of[i] != z_of[j]]

score = []
for p in range(n):
    B = [B_star(p, d) for d in sep_days]
    score.append(sum(B[i] == B[j] for i, j in pairs_of_days))

p = max(range(n), key=lambda q: score[q])
print("agreeing pairs of days, for p = 0..25:")
print(score)
print("p =", p, f"  ({score[p]} of {len(pairs_of_days)} pairs agree, against at most {sorted(score)[-2]} for any other p)")
''')

# ------------------------------------------------------------------------------------------------ part 3
M("""
# Part 3. The machine

Two twists are still open: $r$ for $N$, which no amount of data from these two months fixes, and $t$ for $L$. But $M = M^* P^{-r}$ and $N = P^r N_0$ are now known for each $r$.

**Twist $t$ in October (Method 5.6).** In October the order is $(N,M,L)$, so $L$ is the right rotor and $M$ the middle rotor. For each $r$ and each candidate $t$, compare

$$B(t) = P^{z}\\,Q\\,A_1\\,Q^{-1}P^{-z}, \\qquad Q = M_y\\,P^{-x}P^{t}L_0P^{x}S ,$$

on pairs of October days with equal left setting $z$ and different middle settings. At the right $t$ the two agree. Then peeling all the rotors off one September day gives the reflector $R$. So each $r$ gives one complete machine.
""")
C('''
def B_right(t, M, day):
    z, y, x = settings(day, 1)
    Q = mul(P(-y), M, P(y), P(-x), P(t), L0, P(x), day["S"])
    return mul(P(z), Q, day["A"][0], inv(Q), P(-z))

def reflector_from(left, middle, right, day):
    """A = K^-1 R K for one press, so R = K A K^-1."""
    z, y, x = settings(day, 1)
    K = mul(P(-z), left, P(z), P(-y), middle, P(y), P(-x), right, P(x), day["S"])
    return mul(K, day["A"][0], inv(K))

oct_days = days["oct"]
st = [settings(d, 1) for d in oct_days]
equal_z = [(i, j) for i, j in combinations(range(len(oct_days)), 2) if st[i][0] == st[j][0] and st[i][1] != st[j][1]]
print(len(equal_z), "pairs of October days with equal z and different y")

machines = []
for r in range(n):
    N = mul(P(r), N0)
    M = mul(P(p), Ms0, P(-r))                                  # M = M* P^-r
    scores = []
    for t in range(n):
        B = {i: B_right(t, M, oct_days[i]) for pair in equal_z for i in pair}
        scores.append(sum(B[i] == B[j] for i, j in equal_z))
    t = max(range(n), key=lambda q: scores[q])
    L = mul(P(t), L0)
    R = reflector_from(L, M, N, days["sep"][0])
    machines.append({"r": r, "t": t, "N": N, "M": M, "L": L, "R": R})

print("t - r =", sorted({(m["t"] - m["r"]) % n for m in machines}), "(mod 26) for every r: one number, as the paper's Table 1 says")
print("r = 0:  N =", word(machines[0]["N"]), "  M =", word(machines[0]["M"]))
''')

M("""
## All 26 machines fit the data

The paper's Theorem 5.1(b) says that turning $N$ by $r$ is undone by turning $M$, $L$ and $R$ to match, in both rotor orders at once. So each of the 26 machines should reproduce the six involutions of every day of both months.
""")
C('''
def machine_of(cand, month, day):
    left, middle, right = (cand[k] for k in ORDER[month])
    right_notch, middle_notch = NOTCH_FOR[month]
    return Enigma(left, middle, right, cand["R"], day["S"], -1 if middle_notch is None else middle_notch,
                  right_notch, day["ring"], day["ground"])

def reproduces(cand):
    return all(machine_of(cand, m, d).indicator_perms() == d["A"] for m in days for d in days[m])

fits = [reproduces(c) for c in machines]
print(sum(fits), "of", n, "machines reproduce all", sum(len(v) for v in days.values()), "days")
''')

M("""
## The manual's message picks one (Method 5.9)

The 1930 operating manual printed an example in a third rotor order, II, I, III. We use a synthetic message of the same form (the real keys are not available in this form). Enciphering its plaintext on each of the 26 machines, in that order, only the true $r$ gives the ciphertext.
""")
C('''
# the manual's message, enciphered once by the real machine (the only other use of TRUE)
manual_S = identity()
for a, b in ["BL", "CW", "GV", "NR", "QU", "TZ"]:
    manual_S[ABC.index(a)], manual_S[ABC.index(b)] = ABC.index(b), ABC.index(a)
manual = {"order": ("M", "L", "N"), "ring": perm("FLN"), "ground": perm("TWR"), "S": manual_S,
          "plain": "FEINDLICHEINFANTERIEKOLONNEBEOBACHTET"}
true_machine = Enigma(TRUE["M"], TRUE["L"], TRUE["N"], TRUE["R"], manual_S, NOTCH_OF["L"], NOTCH_OF["N"], manual["ring"], manual["ground"])
manual["cipher"] = true_machine.encrypt(manual["plain"])
print("plaintext :", manual["plain"])
print("ciphertext:", manual["cipher"])
''')
C('''
def type_on(cand):
    a, b, c = manual["order"]
    # the manual's middle rotor is the rotor we call L, so its notch is the one found in October
    e = Enigma(cand[a], cand[b], cand[c], cand["R"], manual["S"], notch_L, notch_N, manual["ring"], manual["ground"])
    return e.encrypt(manual["plain"])

winners = [m for m in machines if type_on(m) == manual["cipher"]]
print("machines that give the ciphertext:", [m["r"] for m in winners])
for m in machines[:3] + winners:
    out = type_on(m)
    print(f"  r = {m['r']:2d}   ", out, "  matches" if out == manual["cipher"] else "")
''')

M("""
## The result

We now know every rotor and the reflector. The hidden machine can be opened to check.
""")
C('''
best = winners[0]
print("twist of N: r =", best["r"], "   twist of L: t =", best["t"])
print()
for name, rotor in [("N (rotor III)", "N"), ("M (rotor II)", "M"), ("L (rotor I)", "L"), ("R (reflector A)", "R")]:
    print(f"{name:16s}", word(best[rotor]), " equal to the real wiring:", best[rotor] == TRUE[rotor])
print()
print("notches found from the data: N =", ABC[notch_N], ", L =", ABC[notch_L], ", M =", ABC[notch_M] if notch_M is not None else "not needed")
''')

M("""
## Things to try

- Change `seed` in the simulation cell and run everything again. How often do the days leave a step ambiguous?
- In Part 1, set `told = 0` and look at how many pairs are left at each position. How many known keys does a day need?
- In the Part 2 turnover cell, replace the three September days by days that include a bad one (a day with $g_M = n_M$ at the start) and watch the relation fail.
- Check Theorem 5.1(a) for one month: change $N \\mapsto P^aN$, $M \\mapsto P^bMP^{-a}$, $L \\mapsto P^{-c}LP^{-b}$, $R \\mapsto P^{-c}RP^{c}$ in the machine of one month and confirm the six involutions do not change.
- Do the left rotor fixed case: October order $(L,N,M)$. Which steps change?
""")

nb = new_notebook(cells=cells, metadata={
    "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
    "language_info": {"name": "python"},
})
import os
os.makedirs("notebooks", exist_ok=True)
nbformat.write(nb, "notebooks/enigma-recovery.ipynb")
print("wrote notebooks/enigma-recovery.ipynb with", len(cells), "cells")
