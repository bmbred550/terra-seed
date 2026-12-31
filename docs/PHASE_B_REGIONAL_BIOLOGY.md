# Phase B refinement — regional biological survival (v0.4.2)

v0.7.2: new balance worlds retain fractional nutritional damage by cause instead of rounding each day upward. Original intake targets, stress caps, grace, recovery and damage coefficients remain unchanged. Older modes preserve their behavior. See [audit](V072_BALANCE_AUDIT.md).

Scope: refine survival/health (B, H-02/H-04) on top of the watershed ecology. Existing Phase A–I numbering is unchanged. Full disease transmission/adaptation (C/D), psychology (H), institutions (I), new reproduction mechanics and population aggregation are out of scope.

## Contract

A new opt-in watershed scenario uses daily nutritional stress alongside the existing need scores, daily consumed food/water ledger, and terminal biology state. The resource system alone owns stocks, actual consumption, and travel/labour. Biology consumes the detached daily intake/requirement ratios, not the resource stocks. The stress values are unitless equivalent-shortfall-day **game indices** (not body fluid/energy reserves and not a medical model). Fully met needs do not invent resources. Existing consecutive deficit counters remain diagnostics and legacy reproductive gates.

The state is four bounded stress indices (energy, water, protein, fat) under `human.biology.nutrition`. When adequate (at least 95% of modeled energy/water requirement or 100% of modeled protein/fat target), repay a fixed fraction of a stress-day. Otherwise accumulate the fractional shortfall. At sustained stress beyond a grace threshold, an insufficient day damages health; adequate days repay stress before health recovery. The larger protein/fat damage contributes once as malnutrition. Simultaneous causes are resolved once by biology, with the greatest daily damage as primary cause (ties water, energy, malnutrition). Death is terminal and uses the same event and exact population accounting. Health, disease, exertion and nutritional stress reduce capability separately; nutritional stress affects the next day's work and fixed-tick motion, not entitlement to camp rations. No instantaneous diagnosis or medical advice.

| Stress | Cap | Grace | Adequate-day repayment | Daily damage coefficient |
|---|---:|---:|---:|---:|
| Water | 4 | 1 | 1 | 24 |
| Energy | 14 | 3 | 0.5 | 8 |
| Protein | 28 | 7 | 0.5 | 3 |
| Fat | 28 | 7 | 0.5 | 3 |

Damage above grace is the coefficient times today's fractional shortfall, rounded up. Overall nutritional capacity factor is 1 minus 0.75 times the maximum of each stress/cap ratio (range 0.25–1 while living). This remains a provisional game balance, deliberately not calibrated to real humans. Normal existing health recovery (+1/day) occurs only when all requirements are adequate, all four stress indices are cleared, and no active illness exists. Current daily calorie and macro targets, fertility formula and care dependency approximation are unchanged.

## Life-event cadence refinement

The v0.3.3 minute-scale fixture deliberately used accelerated daily risk; with those parameters the default three-year population trial died out despite a sustainable underlying habitat. For the new mode only, express generic event probability over a 365-day game year and convert to daily probability by `1-(1-p)^(1/365)`. The provisional annual chance of a generic illness starts at 0.40, increases by up to 0.40 with ages 40–100, plus up to 0.15 from nutritional impairment; cap 0.95. The abstract ageing-death chance rises quadratically after 60, reaching 0.65 at age 110, capped at 0.85. Accident chance is 0.04/year; severity remains the existing validated 10–100 game-health damage draw. A generic illness still lasts three daily progression events but causes 8 health damage per event instead of 20. Ill people still cannot gather, have reduced movement, and cannot conceive. Recovery still depends on nutrition and adequate food/water. These chosen numbers are deliberately **illustrative game balance, not actuarial or clinical estimates**. No guaranteed survival, fixed age of death, active pathogen spread, treatment, injury subcomponent or implicit protection for founders. No daily hazard changes for legacy saves/scenarios.

Schema v9: a persisted boolean `regionalBiology` selects the new rule; it requires refined watershed ecology and every human (including newborns and retained dead) to have validated stress state. v8 and earlier migrate to false and preserve outcomes; no retroactive stress or inferred medical history. New core callers explicitly opt in; new browser scenario defaults enable it. Prior watershed scenario remains selectable. No new player action or runtime AI. Tests cover shortage accumulation, recovery, independent macro deficits, terminal/ledger invariants, capability, newborn initialization, migration, deterministic fixed-step/resume, and integrated sustainability/shortage controls.

## Measured results (2026-12-31)

`npm run check`: **104 passing tests** (92 pre-existing + 12 new). `npm run ecology:refined-trials`: all seven prior scenario controls rerun, with unchanged reported results; old behavior remains selectable and v8 saves retain their rules.

`npm run biology:trials` (deterministic Node v24.24.0; game-world measurements only):

| Trial | Simulated duration | Living at end | Births | Deaths | Calorie / protein / fat / water shortfall person-days |
|---|---:|---:|---:|---:|---|
| Supplied controls, seeds 1 / 2 / 20261230 (life events and births off) | 10 years each | 3 / 3 / 3 | 0 each | 0 each | 0 / 0 / 0 / 0 each |
| No rain, seed 1 | 3 years | 0 | 0 | 3 | 12 / 9 / 12 / 24 |
| No gathering, seed 1 | 30 days | 0 | 0 | 3 | 42 / 42 / 42 / 0 |
| Voluntary births, seed 20261230, life events off | 3 years | 5 | 2 | 0 | 0 / 0 / 0 / 0 |
| Legacy accelerated life events, seed 20261230 | 3 years | 0 | 0 | 3 | 12 / 11 / 11 / 0 |
| Annualized life events, seed 1 | 3 years | 3 | 1 | 1 | 0 / 0 / 0 / 0 |
| Annualized life events, seed 2 | 3 years | 5 | 2 | 0 | 0 / 0 / 0 / 0 |
| Annualized life events, seed 20261230 | 3 years | 5 | 2 | 0 | 0 / 0 / 0 / 0 |
| Annualized life events, seed 20261230, extended | 10 years | 0 | 4 | 7 | 300 / 84 / 83 / 0 |

All snapshots validate; the largest absolute balance residual among these trials is below 0.002 L water, 0.000009 kg biomass and 0.00000002 kg N. The extended trial reveals a genuine bottleneck of the current model, not a failed fixed-population control: founding adults support four children by model day 1880; as demand and care commitments exceed available gathering labor, shortfalls develop, with reduced capacity further worsening gathering. By day 2134 the clan has died out, although the basin has not run out of water. Current three-day reserve plan, per-parent care model and no differentiated childcare or mature subsistence technology are provisional. Next investigate voluntary childbearing preferences based on anticipated care/food security, more flexible care allocation, storage and appropriate knowledge-dependent production; do not force balance, silently add stock, or implement a population cap. A fixed-population sustainable habitat is not proof of a self-sustaining multi-generational society.

`npm run ecology:scale -- --biology`: synthetic one-day stationary actors, 100 / 1,000 / 10,000: 23 / 10 / 124 ms and 0.66 / 1.48 / 14.66 MB JSON respectively in one local Node sample. All are calorie-shortfall actors; this measures throughput, not sustainable support. No device/moving-agent/million-person benchmark. Chromium wrapper exists but its executable is absent; Playwright browser executable also unavailable. UI and real WebGL/IndexedDB not browser-verified. Syntax, headless geometry and existing storage tests pass.
