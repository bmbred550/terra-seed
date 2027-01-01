# v0.12.0 — experimental settlement economy (schema 29)

## Scope and decision

Above the H1–H10 tribal and v0.11 regional systems, `regionalSettlement:true` requires both `regionalGeography` and `regionalExchange`. The browser's existing **Five regions** scenario stays the default; **Woodland & river settlements** (100 or 45 founders) opts in. Schema 28 and all earlier saves migrate with the flag off. No old save is silently supplied with wood, fish, shelter or new learning. No calibrated population target, universal skill modifier, global market, warfare, formal government, or forced occupation is added.

## Physical substrates

- In each selected patch beyond the camp row, a deterministic 60-column canopy strip and 40-column open strip share the same 100 × 100-tile patch. The start of the woodland band varies by regional profile (500–900 m east); this is an illustrative mosaic, not a geological or botanical map. Actual woodland area excludes grass/open-plant growth and agricultural land; underlying soil stocks and land area remain conserved.
- Standing woody dry biomass begins at 4 kg/m² of canopy, with capacity 8 kg/m². Slow modeled growth uses the existing moisture, temperature, nutrient and water constraints; branch fall transfers integer grams to the actual deadwood deposit and woodland deadwood decay returns to litter. Initial finite driftwood is still separate. No free replenishment of a camp's inventory. Collected wood may come from the initial stock or renewed deposits; present reporting does not distinguish provenance.
- The current one-meter-wide freshwater channel remains unchanged in the camp row. Downstream width is 2–20 tile columns depending on climate/soil profile. Every water tile is subtracted from terrestrial patch area; reach storage and habitat derive from the same wetted area, with shared hydrology and nitrogen/dry-mass ledgers. Broad channels are a **freshwater-marsh proxy**, not tidal wetlands, saltwater, floodplain or sea. No swimming, boat, terrain elevation or 3D forest geometry is implemented.
- Stone remains finite; plant fibre is transferred from real grass. No resource creation from biome names.

## Subsistence and capital

A paid visit to the channel-side patch produces a dated rough fish impression. Only a known, recently observed reach may be fished, fish are removed in whole bodies, and edible mass enters a distinct food pool; offal returns to aquatic litter. Catch is constrained by time, room, live density reserve, age and intent. Small fish are modeled at 8 g dry body, 5 g edible. The base capture rate is 12 fish/hour with at most 4 extra from actual prior-day successful practice. Fish is a supplemental food, not a replacement for agriculture. Excursion planning compares absolute marginal nutrient benefit as well as return per paid time so a tiny catch cannot displace a much more useful ordinary meal. All figures are illustrative game parameters.

A fed, healthy, willing adult with learned cordage, spare paid hours and real raw materials can assemble a small shelter (3 kg wood, 0.4 kg fibre, 4 m², 4 hours) or drying rack (1 kg wood, 0.2 kg fibre, 2 m², 2 hours). They occupy home patch land, store conserved material and wear out into litter over modeled average service life. No built item from a recipe name or arbitrary date. Shelter has two places, assigned daily by vulnerability/ID; it only reduces part of outdoor temperature-based illness exposure for that finite subset. It does not remove ordinary illness, contact infection, daytime thermal adaptation, hunger or water needs. Structures are aggregate stocks, not placed meshes or owned households.

Drying uses an actual rack, suitable weather and 2 hours/kg dry material, at most 1 kg per rack/day. Fresh meat/fish is reclassified as dried meat/fish, not duplicated or given additional nutrition. The new pools spoil at slower modeled rates and can be eaten, stored, carried by migrating households and bartered through existing bilateral rules. This is not a real-world food safety procedure. Skill to bind is prerequisite; there is not yet independent experimental invention and teaching of shelter types or preservation methods.

Local observed surplus and cold trigger discretionary assembly or drying, after below-threshold food stores have vetoed discretionary craft. Recent (90-day inactive expiration, max 128 actors per camp) actual fishing, material collection, building and drying hours provide task-specific practice and worker selection; no assigned permanent jobs, occupations, salaries, caste, skill inheritance or guaranteed role emergence. Old role records disappear on camp abandonment. Workload and aging remain existing systems. Diagnostic aggregates are not gameplay instructions.

## Interregional contact

A three-valley round trip now becomes possible for a fed eligible adult only if both intermediate valleys have fresh actual local sighting evidence and the full walk and contact are paid. Migration remains limited to two valleys; no multi-day travel or cargo vehicle. New resource types enter the same bilateral quote and exact gram/organic/stone ledgers. For resource barter, the traveler additionally pays an illustrative handling/carrying charge of 0.15 hours per kg per valley of distance for both lots. Existing small lot sizes remain; the model does not imply viable bulk trade. Three-valley visits are counted explicitly. The user can inspect regional settlement diagnostics in the Camps panel.

## Validation

Run `npm run check` and `npm run settlement:trials -- 1 10 5 20 settlement`; for smaller populations and longer horizons use `npm run settlement:trials -- 2 60 3 15 settlement`. Mode `both` uses the same seed/configuration with settlement off. Each completed trial year checks ecological dry mass, water, nitrogen and stone, then exact save/reload. Inspect the stored trial JSON before drawing conclusions. Failure is evidence, not a cue to raise yields or birth rates to a desired headcount.

The first version used completely closed woodland patches and prioritized tiny efficient catches. It produced all five communities extinct by year 2 in seed 1 (100 founders); rejected. The subsequent mosaic and absolute-benefit comparison preserve open understory/meadow habitat and avoid tiny trips displacing substantial ones. The experimental scenario is not the default because larger-founder performance remains substantially worse than the v0.11 paired control. Fish harvesting, wood collection and shelter building occur autonomously. Rack use/drying and dried-food trade are validated via controlled local fixtures; no claim of autonomous adoption in the trials unless observed. Long-run economic viability is still open.

### Paired 10-year results, pre-final land/access guard hardening

| Seed / founding communities | Mode | Living | Births | Deaths | Food shortfall person-days | Resource deals | 3-valley visits |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 / 5 × 20 | prior 0.11 geography + exchange | 100 | 23 | 23 | 1348 | 3 | n/a |
| 1 / 5 × 20 | woodland/settlement | 46 | 9 | 63 | 2560 | 4 | 66 |
| 2 / 3 × 15 | existing rules (paired) | 62 | 19 | 2 | 0 | 1 | n/a |
| 2 / 3 × 15 | woodland/settlement (checkpoint) | 54 | 10 | 1 | 0 | 0 | 75 |

Seed 1's new mode recorded 3,477 whole fish caught (17.385 kg edible dry mass), 1,853.449 kg wood collected, 217 shelters assembled and 24 shelter structures remaining at year ten; no drying racks/food drying were observed. Of the 63 deaths, 60 were starvation. These are measured trial results, not guaranteed yields or a carrying-capacity estimate.

### Two-year attribution checks (diagnostic copies only)

| Seed 1, 100 founders | Living at year 2 | Deaths | Food-shortfall person-days |
|---|---:|---:|---:|
| Full experimental mode | 39 | 61 | 2560 |
| Exclude only actual woodland area (keep new river/fishing/other rules) | 78 | 22 | 557 |
| Suppress only autonomous discretionary settlement construction/drying work | 39 | 61 | 2527 |

These are single-seed ablations with changed trajectories, not a general causal estimate. The apparent land-access effect is expected to be especially severe here because the current canopy is entirely excluded from plant food production. Realistically forest habitat can offer food of a different kind (seasonal nuts, fruits, edible roots, fungi, game); the next step should model those actual stocks, effort, skills and seasonality, not assign a generic food bonus or reduce trees to achieve a predetermined population. Do not claim the built shelter system caused starvation on this evidence.

All 319 headless tests passed (eight new settlement tests). After the above trials began, land-allocation guards were tightened for capture/cultivation and residents actively on a movement target were excluded from shelter eligibility. These edge-case guards were separately regression-tested; the logged trials are from the immediately preceding version of the rules. HTTP smoke test served index and both JS modules (200). Full visual browser verification was unavailable because the installed Chromium launcher points to a missing executable.

### Completed 60-year trial

The earlier rejected full-canopy configuration completed 60 years in seed 2 with 45 founders and ended at 20 living (45 deaths, 20 births, 453 food-shortfall person-days). The revised mosaic's **completed** 60-year run with the same starting seed/group configuration ended at 14 living (24 births, 55 deaths), peaked at 65 living, and recorded 793 food-shortfall person-days, 37 resource deals and 759 three-valley trips. This confirms the revised option does not yet achieve multigenerational viability. The result does not match a prescribed headcount; it follows actual survival decisions and physical shortages. All 60 annual ledger balances and exact save/reload checks passed.

Actual cumulative new-mode activity: 6545 whole fish (32.725 edible dry kg), 9940.330 kg wood collected, 1214 shelter structures constructed (7 standing at year 60), 0 drying racks constructed, 0.000 kg dried food. Neither run naturally established drying racks, so preservation and dried-food trade remain controlled-fixture evidence. This trial preceded final edge-case land/access guards as noted above.

Precise next investigation: seasonal forest-specific food stocks and knowledge, reserve/production yields by region, birth and mortality across repeated seeds and the ability to afford preservation before lean seasons; evaluate without pushing populations to a chosen number. The 200-year trial and many-seed sensitivity audit remain open. [Raw comparisons](trials/settlement-v0.12.0.json) · [Full 60-year annual data](trials/settlement-45founders-60yr-v0.12.0.json).
