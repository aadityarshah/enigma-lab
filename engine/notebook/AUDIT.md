# Notebook audit (middle-rotor-fixed reconstruction)

Statuses: observation (given), candidate (hypothesis or set), derived (computed, not independently checked),
established (a validator ran and its conditions determine the value, under the assumptions in `ASSUMPTIONS`).
`Notebook.assurance(id)` reports the weakest status on an entry's dependency chain.

## Dependency graph
```
model, day:d, traffic:d -> Y:d -> pairing:d --+
                           lazy:d:j ----------+-> A:d -> kappa:sep -> rotor:N
                                                     \-> kappa:oct -> rotor:L
A, day, kappa -> holds:d -> notch:N, notch:M (double-step day), notch:L (October break)
A, day, notches, rotor:N -> chi -> Mstar
A, day, notches, rotor:L, rotor:N, Mstar -> p -> reflector
A, day, notches, p, Mstar, rotor:L -> delta
rotors, Mstar, p, delta, A, notches -> machines -> (+ test) -> machine
```

## Validators
| entry | established when | status |
|---|---|---|
| kappa | search not truncated; exactly one single n-cycle satisfies all X_(i+1) = kappa X_i kappa^-1 | implemented |
| rotor:N, rotor:L, Mstar | the n solutions of c kappa c^-1 = P are exactly the twists P^k of the representative | implemented |
| notch:N, notch:M, notch:L | the stepping model with the notch reproduces the kappa-test pattern of every day it can explain | implemented |
| chi | unique single n-cycle conjugating all turnover-day relations; not truncated | implemented |
| p | days have different z and exactly one p makes B(p) agree | implemented |
| reflector | proper involution (the class P^-t R P^t stays unresolved) | implemented |
| delta | days have equal z, different y; for every r one t agrees; t - r constant | implemented |
| machines | all n candidates reproduce every day's six involutions with recovered notches | implemented |
| machine (resolves r) | test order is not one already used; exactly one candidate reproduces the message | implemented |
| A (A1..A6) | never established: only necessary conditions (proper involutions, products match traffic) | gap |
| lazy key hypothesis | never established; consistency with the pairing only | gap |

## Engine gaps
1. No sufficient check of A from traffic alone (alignments stay ambiguous), so everything below A has assurance "derived".
2. `pairCycles` returns null if a cycle length occurs more than twice; no function enumerates admissible pairings.
3. `conjugators` truncates silently at its limit; the notebook treats a full list as "possibly truncated".
4. The pipeline recovers only nN; nM and nL are computed here from the kappa test but not by `recoverMiddleFixed`.
5. The third-order test message check lived inline in ch10; it is now `matchingCandidates` in `reconstruction.js`, not an engine function used by the site.
6. Not checkable from data: the day keys, quiet indicator days, theta changing at every step (observed for Enigma I, not a theorem), turnover at key 1.
7. A and the n-candidate step take A_j from the simulator; there is no end-to-end traffic-to-A function.
