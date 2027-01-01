# Regional society — revised six-step integration track

## Rule of the game

A physical world must allow survival, not guarantee it. Humans retain their
own needs, knowledge and decisions without a player; a tribe can survive
without formal government in favorable conditions. Neither player nor AI gets
an arbitrary survival multiplier. Poor priorities should cause shortages,
lost opportunities, social consequences and possible collapse through the
same rules. Mere persistence is not yet a defined victory.

## Experimental implementation (v0.13.0 / schema 30)

1. **Ecology:** independent `regionalForestFood` flag (requires settlement).
   Woodland patches start with a finite understorey producer (0.005 dry kg/m²,
   illustrative cap 0.018), finite edible root/seed stocks and water- and
   nutrient-limited seasonal growth. Digging transfers a proportional share
   of damaged open/forest producer biomass into detritus. All new standing
   biomass is included in dry-mass and nitrogen ledgers. Forest nuts/seeds
   and roots share existing patch food categories and nutritional assumptions;
   this is not a species-level food web or calibrated ecology. Other habitat,
   stream, animal and land-allocation systems remain existing rules.
2. **Collective resources:** accepted reserve policy raises a consenting
   worker's discretionary reserve horizon by two days. Immediate policy
   reduces it by one day (minimum one day); urgent meals use the same
   existing algorithm regardless of policy. A preservation policy prioritizes
   willing qualified rack/drying workers and can prompt an earlier rack if
   local perishable surplus is present. Paid time, travel, materials, skills,
   land, rack capacity, weather, storage, real harvest and meal distribution
   continue through existing validated writers. No communal tax, tenure,
   formal rationing, independent storage construction instruction or land
   stewardship policy is added yet.
3. **Authority:** earned informal local influence requires two existing
   supporting adults according to the existing trust/respect rule. A council
   uses at most six known local adults, charged quarter-hour working time
   plus their actual camp round trip. Health, work capacity, age, care,
   movement, food/water, withdrawal and intent constrain participation.
   Individual deterministic willingness draws depend on relationship support;
   majority consent including the leader is required. No appointment,
   obedience or permanent office. Agreement applies only to those who agree.
   Its expiry is 30 days. One council per camp per 30 days bounds computation.
4. **Player:** mode `player` and `governance.propose` action; only Tribe 1
   in its actual camp can receive the player's proposals. Request is not an
   action order; it expires after 30 days if no meeting is possible.
   The UI displays local request, accepted agreement or last vote, not a
   guaranteed outcome. Existing individual advice still behaves as before.
5. **Rivals:** autonomous local leaders propose through the very same meeting
   and paid work rules. Adaptive heuristic observes local perishable surplus
   and otherwise prefers reserves; short-sighted mode prefers immediately
   available food over extra reserves. Not a strategic AI yet, no globally
   informed diplomacy or forced labor. Co-resident groups compete for the
   bounded council opportunity; richer group-level decision arbitration,
   succession and belief-specific policy deliberation are later work.
6. **Evidence:** `scripts/society-trials.mjs` compares observer (no councils),
   adaptive AI, short-sighted AI and scripted player proposals plus rival AI,
   controlling seed, geography and founder population. The script audits
   dry matter, water, nitrogen, stone, yearly exact serialization and tracks
   food/water shortfall and actual agreements. Discretionary trips and
   preservation actions under a plan are exposure counts, not causal proofs
   that the same actions would not have happened otherwise.

The scenario is explicitly opt-in. Old v29 saves migrate to both new features
off. The earlier Five regions and settlement scenarios retain their settings.
The parameters are modeling hypotheses, not anthropological measurements.
A survival victory must not be calibrated by inserting free food or automatic
punishment for inactivity. It needs explicit scenario objectives, emergent
ecological pressures, measures of resilience and tradeoffs sufficient to
differentiate effective decisions.

## Validation

Run `npm run check` and the matched trial commands:

```sh
npm run society:trials -- 2 60 3 9 observer
npm run society:trials -- 2 60 3 9 adaptive
npm run society:trials -- 2 60 3 9 short-sighted
npm run society:trials -- 2 60 3 9 player
# Pressure check; repeat for each mode
npm run society:trials -- 2 10 5 20 observer
```

No claims of human playtesting or historical calibration. The first two-year
27-founder pilot found all four scenarios retained 27 people with identical
zero food shortfall, while forming councils in the active modes; low
population stress was insufficient to establish a strategic advantage.

### 100-founder pressure comparison (seed 2, ten years)

| Mode | Alive | Food shortfall person-days | Fat shortfall | Protein shortfall | Council agreements | Paid council hours | Discretionary trips under policy |
|---|---:|---:|---:|---:|---:|---:|---:|
| Observer (no councils) | 41 | 2924 | 1437 | 978 | 0 | 0 | 0 |
| Adaptive AI | 44 | 2844 | 1653 | 1079 | 332 | 631.25 | 16467 |
| Short-sighted AI | 41 | 2868 | 1570 | 1071 | 178 | 454.25 | 5928 |
| Scripted player / adaptive rivals | 45 | 2733 | 1561 | 986 | 236 | 547.5 | 12598 |

All four runs passed annual physical ledger checks and exact serialization
round trips. All incurred severe losses from food insecurity. No racks/drying
emerged; there was no water shortfall. The scripted player run had 191 fewer
food-shortfall person-days (~6.5%) and four more living people than observer,
but worse fat and protein shortfall. Adaptive beat short-sighted on this
single seed's final population and food energy shortfall, not on all measures.
The effect is modest and does not yet establish causality across seeds or
prove governance is necessary for winning.
[Annual diagnostics](trials/society-100founders-10yr-v0.13.0.json).
