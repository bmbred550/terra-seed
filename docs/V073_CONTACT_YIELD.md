# v0.7.3 — bounded settlement contact and experimental food outlook

## Release decisions

- New normal, three-founder and fixed-control browser worlds use `regionalContact`. The **Balance (v0.7.2 rules)** scenario and loaded v23-and-earlier saves keep previous behavior.
- **Experimental food outlook · nine founders** adds `regionalYield` to the new contact rules. This is deliberately not the normal scenario: evidence exists, but the forecast remains an uncertain demand-limited estimate, not a demonstrated carrying capacity.
- Both flags require regional balance, are independent of each other and of advice, and migrate as false in schema v24. No population target, fertility rate, growth, nutritional demand, relationship safeguarding, or consent rule was retuned. No new leader or government system.

## Contact and movement

An adjacent paid look is unchanged in range. New voluntary social searches can make a two-valley same-day return trip, but only with a fresh (at most 730 days old) remembered intermediate valley. The destination may be unknown **before** a look; an extended relocation requires a recently observed, currently inhabited destination and revalidates the entire travelling household in its source valley. A round trip costs distance × the old round-trip time plus two hours of looking. Travel follows actual local meals and water (at least 95% of modeled requirements) and spare work/care/movement capacity. The day ledger and outlook count the additional hours. No food is harvested/consumed remotely. The visitor sees the headcount, but holds at most three actual conversations; scheduling rotates opportunities, and a known person sought can take priority. Third-valley locations or deaths are not pulled from hidden current global state. Existing economic/prospective and advice searches remain adjacent.

After an actual social visit, an eligible actor may choose to join a camp; this is not automatic partnering or reproduction. Parents and their dependent children are revalidated as a unit; health, illness, pregnancy, occupation and route are checked before moving stocks or positions. Extended departure charges two-valley one-way time on the arrival day and transfers stored food kilogram for kilogram. A traveller can share the intermediate route memory with the destination. The existing `longVisits` and `longMoves` counters count trips and relocated people respectively. Day-zero newly reached terrain also now keeps the correct null last-day value until the first day is simulated.

Limits: this is still an aggregate same-day walk, not detailed pathfinding, a separate en-route meal or water inventory, contact-specific disease transfer, a market, or a route disruption model. A social move bears the normal arrival-day subsistence and carried food accounting, not extra modeled metabolic cost. The existing camp news aggregate is not a simulation of each individual conversation about the route. Empty discovered valleys still have ecology advanced daily, and larger populations/territories need profiling.

## Experimental perceived renewable food

The old household equation uses current consumption as recurring supply and amortizes the whole known valley's wild standing stock in each clan projection. The experimental approach allocates observed stock and any estimated recurring yield once, by clan share of actual present energy demand; it does not change real rations. The separate work, lean season, illness, health, spacing and relationship gates remain.

- Each occupied camp records actual delivered food in kcal (wild and crop), per 365-day window. No imported food is counted as local production.
- At each boundary, compare the same known patches with paid observations no older than 90 days and observation dates 365 +/- 30 days apart. Require at least 50% of current known land area in the matched sample. Recorded harvest plus net observed change in protected, gatherable wild stock is a **net realized production estimate**, not a claim about counterfactual peak yield. Positive growth is counted only on compared patches. No unseen land is extrapolated.
- The smaller of two complete comparable annual estimates supplies the recurring amount per day. Standing edible stock remains a finite buffer spread across projected horizons. If full evidence is missing, use the old provisional consumption/trend heuristic, with the camp's standing stock and trend allocated across households; show that uncertainty in the inspector. Reported years include survey effort, never generated free food.
- The first passive-observation experiment yielded **zero** complete comparable windows among 33 occupied-camp windows in seed 2 (15 years), and zero evidence-ready adult snapshots across four 60-year seeds. We retained the coverage criterion and instead added a single optional paid seasonal survey per camp/day during the final 90 days of a window. A healthy-enough adult interested in children, in auto mode, with actual food/water and spare travel/labour capacity may revisit a known patch; survey time is 0.25 hours plus travel. Prior comparable dates receive priority. The normal contact mode bears no survey overhead. On an abandoned or reoccupied camp, reset the evidence rather than granting a stranger the old local knowledge.
- `scripts/yield-audit.mjs` reads true protected stock changes on the same matched patches outside the simulation. Seed 2, normal, 15 years: 23 of 26 occupied-camp completed windows passed the coverage threshold; median matched coverage 89.0%; 1,857 paid survey visits; median absolute relative error of observed versus true **net realized** production 2.05%, worst 21.8%, and 23/23 observed stock-change directions agreed. The oracle uses actual delivered harvest and matched actual stock change, not an estimate of ecological carrying capacity. No oracle quantity enters gameplay. This comparator does not diagnose unobserved patch depletion, nor prove resilience at high population. Sparse/noisy observations, crop fluctuations and demand-limited harvesting can still bias the outlook.

## Paired normal trials — nine founders, 60 years

Node 24.24.0, same seeds as [v0.7.2](V072_BALANCE_AUDIT.md). Monthly snapshots, yearly save/load, every valley's conservation residual checked with the same tolerances. Values are living / total births / grandchildren (both parents non-founders), not a calibrated demographic rate.

| Seed | v0.7.2 balance | v0.7.3 contact | Contact + surveyed outlook | Long visits / relocated people (contact) | Long visits / relocated people (outlook) |
|---|---:|---:|---:|---:|---:|
| 1 | 11 / 11 / 2 | 8 / 6 / 0 | 13 / 13 / 4 | 21 / 0 | 68 / 12 |
| 2 | 9 / 8 / 0 | 12 / 10 / 2 | 12 / 12 / 3 | 55 / 0 | 65 / 4 |
| 3 | 10 / 8 / 0 | 7 / 7 / 0 | 12 / 9 / 0 | 69 / 3 | 66 / 0 |
| 20261230 | 9 / 8 / 0 | 11 / 11 / 3 | 12 / 10 / 0 | 42 / 7 | 50 / 5 |
| Total across worlds | 39 / 35 / 2 | 38 / 34 / 5 | 49 / 44 / 7 | 187 / 10 | 249 / 21 |

None of the eight new runs went extinct, and all had zero calorie/protein/water shortfall person-days. Fat shortfall person-days across new contact worlds: 0, 0, 0, 1; across surveyed-outlook worlds: 0, 0, 0, 0 (previous balance: 15, 4, 12, 0).

| Checkpoint diagnostic (not consent or encounter counts) | v0.7.2 | Contact | Surveyed outlook |
|---|---:|---:|---:|
| Age-eligible non-kin/non-safeguarded next-generation pair snapshots living together | 796 / 8,945 (8.9%) | 780 / 7,717 (10.1%) | 1,208 / 9,169 (13.2%) |
| Local next-generation pair snapshots passing willingness/physical gates with both inclinations positive | 9 | 10 | 29 |
| Unready wanted-child snapshots citing expected land insufficiency | 6,220 / 10,142 | 7,251 / 10,962 | 7,400 / 12,056 |

The experimental forecast had two completed comparable years in 19,360 of 23,366 reproduction-age adult snapshots (82.9%) that had a classified evidence status; the remaining 4,006 were provisional. 54,727 paid survey visits across its four worlds. Contact and evidence change daily action choices, so later stochastic histories differ: more aggregate grandchildren do not establish causation or prove a stable fourth generation. In particular, seed 3 still has zero local suitable next-generation pair snapshots in both new modes, and seed 20261230 has no third-generation births in the experimental forecast run versus three with contact only. The land-outlook gate remains prominent. This is why the forecast stays experimental.

### Disturbance controls

Seed 2, 15 years, quarter-normal rain in years 10–11: previous balance 13 living/4 births, 15 fat shortfall person-days; contact 13/4, 24 fat days; experimental outlook 13/4, 2 fat days. All three had no calorie/protein/water shortages. No extinction; the experimental run logged 1,695 paid surveys and 742 out of 1,620 classified snapshots had two comparable years. This single drought trial does not establish general drought resilience.

Eleven shorter G2 sensitivity variants (contact mode): seed 2, 12 years for valleys, crowding and digging, 13 for drought. All passed annual reload and regional stock conservation; no extinction or calorie/protein/fat/water shortfall person-days. Final living: valleys on/off 14/12; crowding 14/14/14; digging 15/14; four drought/harvest-reserve variants 14 each. These are narrower G2 smoke tests, not a psychology/forecast factorial study.

## Reproduce, verify and continue

- `npm run demography:audit -- SEED 60 normal contact` / `yield` compare contact and final experimental survey with previous `refined` and `baseline` modes. Use `2 15 drought contact` and `yield` for the control.
- `node scripts/yield-audit.mjs 2 15` runs the diagnostic-only matched-stock oracle.
- `node scripts/sensitivity-trials.mjs GROUP 2 YEARS contact` for valleys, crowding, digging, drought. The runner also supports experimental `yield`; the full sensitivity matrix for that experimental mode remains to be run.
- `npm run check`: 277/277 tests passed. Eight new tests cover paid route evidence, denied trips, real occupied-camp travel, arrival cost via journey map, exact ledger transfers, safe cancellation, migration, paired observation math, valid/saved evidence, paid surveys, and silent-assistant equivalence. Historical golden replay remains unchanged except flags.
- Static UI syntax checked. Real WebGL browser, phone controls, and IndexedDB save/load not verified in the execution workspace; no large-world performance claim.
- Continue with broader 60–100-year and larger-population trials, age structure, later generations, and ecological coverage before enabling experimental forecasts universally or giving general conclusions on stable population. Investigate why eligible cohorts remain separated and why land security remains a limiting perception. Extend physical journey models before trade or sustained migration. Government should emerge from actual agreements, and is not built yet.
