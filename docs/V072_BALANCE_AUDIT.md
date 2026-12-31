# v0.7.2 — demographic and ecological balance foundation

Owner direction: consolidate population and ecology before extending Phase I into collective decision-making. Base: v0.7.1, main 8703bcd. This release corrects measurable accounting problems, then identifies the remaining demographic bottlenecks. It is not a fertility or food-yield tuning pass.

## Rule contract

New normal browser starts (including small and fixed-population controls) activate `regionalBalance`. This flag requires regional learning but not player advice. Schema v23 saves record it explicitly. v22 and older saves migrate with `regionalBalance:false`, so their behavior does not silently change. The browser's **Assistant (v0.7.1 rules)** scenario starts a fresh nine-founder historical control. No existing thresholds, growth rates, fertility rates, consent rules, safeguarding exclusions or ecological stock coefficients were lowered or increased to reach a population.

| Issue | Narrow correction | Deliberate limit |
|---|---|---|
| Daily nutrition damage rounded every fraction up to one whole health point | Carry damage in integer millionths of a health point per cause (water, energy, combined protein/fat). Convert to integer health damage at whole-point crossings; clear fractional residue when its stress fully resolves. Retain the original stress caps, thresholds, grace, recovery and coefficients. | Game parameters only, not real medical calibration. At sustained severe shortage people still lose health and can die. Protein and fat injury are not added twice. |
| Fertility's meal equality used exact floating-point comparison despite the ration diagnostic's 1e-10 tolerance | Use the same numerical tolerance in the new mode. Actual nutrient targets and independent willingness remain required. | No exemption for a true shortfall, or automatic encounter or birth. |
| Relocation validated capacity but did not charge journey time | On successful arrival, pass the nominal one-way hours for every party member to subsistence's daily reset before water, care, gathering or any other paid task. Adults must already meet the departure readiness check. Children are part of the same trip; time is occupied even if they are carried. | The journey is still a same-day aggregate, not a pathfinder or multi-day expedition. No additional travel-specific food/water requirement, interruption or separately modelled carrying effort yet. |

The state remains deterministic; journey charges are transient inside one daily boundary, not a second saved ledger. Founders and newborns receive independent zeroed remainders. No new state in historical worlds. No additional production or population is granted.

## Reproducible audit

`npm run demography:audit -- SEED 60 normal baseline` and `npm run demography:audit -- SEED 60 normal refined` run the actual nine-founder rules with a silent assistant, observed at 30-day intervals (35 in the final period), serialized/reloaded each year. The audit is an offline observer only; its small-world pair scan is not in the runtime scheduler. Observations are checkpoint counts, not unique individuals, actual attempted encounters, or a causal estimate. "Grandchildren" follows the existing third-generation trial definition: births whose two parents were not founders. All births were observed in these particular runs; the script also reports the total ledger and observed count to expose potential undercount in other seeds. Stock conservation is checked in every valley; population and schema invariants are checked at annual reload.

### Four paired 60-year runs (Node 24.24.0)

| Seed | Living, v0.7.1 | Living, v0.7.2 | Births before → after | Grandchildren before → after | Fat shortfall person-days before → after |
|---|---:|---:|---:|---:|---:|
| 1 | 14 | 11 | 12 → 11 | 3 → 2 | 2 → 15 |
| 2 | 7 | 9 | 6 → 8 | 0 → 0 | 22 → 4 |
| 3 | 13 | 10 | 10 → 8 | 1 → 0 | 0 → 12 |
| 20261230 | 12 | 9 | 9 → 8 | 0 → 0 | 0 → 0 |

All eight runs complete, no extinction, and zero calorie, protein or water shortfall person-days. No starvation, dehydration or malnutrition deaths. Deaths were ageing, accident and disease. Median final population falls from 12.5 to 9.5, and third-generation births from 4 to 2 across these four seeds. This is not an improvement in demographic viability; a smaller outcome is not justification for weakening physical accounting. Changes in activity can change later stochastic paths. These four seeds are a diagnostic sample, not a calibrated demographic rate.

### What actually blocks a next generation

In the baseline, after pooling all four runs:
- 7,803 of 11,947 monthly person-snapshots where a reproduction-age adult who wanted children had an unready household outlook cite **expected land insufficiency** (65.3%). Further reasons: 2,601 spacing, 1,403 expected lifespan, 120 lean season, 17 insufficient work hands and 3 illness coverage. This tests perceived security, not whether the land truly has sufficient renewable yield.
- Among next-generation opposite-reproductive-role pair-snapshots of suitable ages, not close kin or safeguarded, only **608/6,446** (9.4%) were in the same valley. In seeds 2 and 20261230 there were zero such local pair-snapshots despite 1,049 and 3,498 qualifying pair-snapshots across the world respectively. At year 60, these two worlds had no neighbouring occupied camps. The audit counts opportunity, not willingness or actual consent.
- Of those baseline local candidates, only 23 pair-snapshots passed the subsequent willingness/physical gates and had positive inclination in both directions. Positive inclination is not consent. Existing safeguards are maintained, and families are never separated to create opportunities.
- Refined runs still show the barriers: 6,220 land-insufficiency snapshots (of 10,142 unready snapshots), 796/8,945 next-generation non-kin/non-safeguarded pair-snapshots in the same valley, and nine local pair-snapshots passing the subsequent gates with both inclinations positive.

This establishes the next diagnostic priority: not universal scarcity in the sampled normal worlds, but perceived long-term land/care security and limited contact between dispersed cohorts. Food may still become limiting at larger headcounts or under different weather. Neither this audit nor the short supply controls demonstrate sustainable growth over generations.

### Disturbance controls

Paired seed 2, 15-year simulation with quarter-normal rain in years 10–11: baseline 12 living, 3 births, 1 fat shortfall person-day; refined 13 living, 4 births, 15 fat shortfall person-days. Both have no deaths or calorie/protein/water shortfalls. No causal claim about resilience from one pair. Reproduce with the same audit command using `2 15 drought baseline` and `2 15 drought refined`.

Eleven shorter G2 sensitivity variants under the new balance flag, seed 2, with 12 years for valleys/crowding/digging and 13 for drought: all complete, no extinction, zero calorie/protein/water shortfalls. Final living: valleys on/off 14/12; crowding 14/14/14; digging loss 0/.7 15/14 (one disease death in the first); four drought variants 14 each (7 fat shortfall person-days in quarter-rain cases). These are disturbance smoke tests, not generational trials. Run `node scripts/sensitivity-trials.mjs GROUP 2 YEARS refined`.

## Validation gates

- `npm run check`: **269/269** tests pass; six new tests cover fractional severity, severe shortage, persistence, old save migration, numerical meal comparison, actual arrival-day journey and silent-advice equivalence. Historical replay golden hash still matches after removing only the new false-mode metadata.
- In the controlled 60-day game-unit fixture starting above macro grace, a 10% fat deficit costs 18 health points in the new model versus 60 in the old model; stress remains identical. Severe shortage remains lethal. This is an internal math check, not a human diet recommendation.
- Node 24.24.0. The previous workspace browser launcher was missing its executable; real browser/phone/GPU and browser IndexedDB smoke tests not newly verified. Core persistence is tested.

## Next scoped work (in order)

1. **Contact between settlements:** investigate how adults can discover inhabited camps beyond the immediate neighbour using paid searches and travel across known intermediate land. No omniscient directory, teleporting, population target, forced match, or direct reproduction command. Use exact route/time/food/water accounting, interruption/cancellation and no cross-camp shared stocks. Measure opportunities/contact, not desired birth counts.
2. **Perceived recurring food yield:** distinguish what people observe growing back, actual harvest, seasonal reserve and recent land depletion. The current family projection uses present consumption, a noisy land trend and standing stock amortised over years — not an observation-based estimate of repeatable production. Introduce evidence-funded estimates only with explicit uncertainty, compare against actual renewable yield in a diagnostics-only oracle, and do not relax willingness on the basis of unobserved abundance. Recheck voluntary care and labour constraints.
3. **Gate before leadership:** repeat paired 60–100-year normal and drought runs across more seeds, compare third and later generations, extinction, age structure, shortfalls, resource ledgers, and save/replay. Retain failed runs. Only expand collective governance once the foundations are explainable, not because a particular headcount is achieved.
