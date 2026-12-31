# v0.7.1 — consolidation after Phase I, first slice

Scope: maintenance of the v0.7.0 release (main 890f908); not a new simulation phase or a balance pass. Existing historical modes remain selectable. Schema v22.

| Confirmed problem | Correction |
|---|---|
| Reconciliation could crash if a newly changed tie was immediately evicted | Clear a quarrel only on a surviving tie. |
| Overnight changes could invalidate a planned departure | Revalidate adults' eligibility, physical capacity for the nominal one-way trip and complete current household in the source valley before food transfer or relocation. |
| Advice could schedule a lesson the executor rejected for disinterest | Share willingness predicate between scheduler and executor, narrowly allowing accepted advice to overcome disinterest. Qualifications, time, doubts, consent and prerequisites still apply. |
| Dispatch could silently accept an unknown camp when only the first camp existed | Validate safe integer valley ID and existence before the one-camp shortcut. |
| An expired advice plan could be passed on | Ignore elapsed plans before transmission; no added answer or stale plan. |
| Emotional memory eviction could erase a childhood/caregiving exclusion | Sparse `mind.raisedWith` retains existing safeguarding facts while both people live. Compaction removes nonliving references. v21 migration recovers only flags still stored in ties — already-forgotten history cannot be recovered. No permanent genealogy. |
| Camp-wide advice scanned every previous answer for each adult | Index answers by ID; inspect actual directed ties (maximum 20), in original answer order to preserve floating-point sums and deterministic choices. |

No fertility, nutrient, disease, adaptation, ecology, or persuasion parameter was retuned. An assistant who says nothing remains behaviorally equivalent to the same current rules without advice.

## Regression and performance

- `npm run check` on Node 24.24.0: **263/263 tests**, six new targeted regression cases; existing deterministic replay/golden checks pass.
- `npm run advice:scale` uses a synthetic camp of cloned adults with up to 20 directed ties per adult. Baseline v0.7.0 and v0.7.1 same seed and workload; all answer digests (including reasons) match. Timings are one run on the same host, not a live settlement, full-day or phone benchmark.

| Adults | Before (ms) | After (ms) | Answer digest |
|---:|---:|---:|---|
| 100 | 3.7 | 3.5 | b697f4c07a740415 |
| 1,000 | 101.6 | 15.5 | 187433153d9ada77 |
| 5,000 | 1014.5 | 101.1 | fa6a1b0a2bb1b0d4 |
| 10,000 | 3477.6 | 262.4 | e4b4827179f3f5bd |

- Two 60-year advice trials (seed 2): silent assistant finishes with 7 living, 6 births, 8 deaths and 3 camps; repeated store advice finishes with 8 living, 8 births, 9 deaths and 2 camps. Neither produces grandchildren; neither goes extinct. Final living and grandchildren counts match the same v0.7.0 trial runs; not evidence of a population-rate improvement. Reproduce with `node scripts/advice-trials.mjs silent 2 60` and `node scripts/advice-trials.mjs store 2 60`.
- Sensitivity smoke trials (seed 2, 12 years each for valleys/crowding/digging, 13 years for drought): all 11 variants completed without extinction. Final living: valleys 14/12 with/without neighbouring valleys; crowding 13/15/14; digging 15/14; four drought variants 14 each. This is one seed, short of a generational or calibration claim. Reproduce with `node scripts/sensitivity-trials.mjs GROUP 2 YEARS`.
- Browser smoke test attempted; installed Chromium launcher could not find its executable. Browser rendering, touch layout and real browser save/load are not newly verified. The existing persistence tests pass.

## Open boundaries

Actual walking time, travel food/water and interruption across the daily relocation boundary remain separate modelling work. The new readiness check does not charge journey hours or simulate a path. The sparse safeguarding map grows with actual relevant interactions, not with all possible pairs; benchmark larger, longer-lived communities before claiming memory capacity. The ownership/leadership direction stays emergent: don't implement a mandatory leader or government choice. Multi-seed ecological and demographic calibration, larger viable populations, and real device performance remain open. No new live deployment has been configured.
