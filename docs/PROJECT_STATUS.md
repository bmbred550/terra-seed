# Current status

## v0.15.0 — review, balance and speed

[Findings, rules, trials and limits](REBALANCE.md): schema 32 adds the opt-in `regionalRebalance` above paid contact and uses it in the new default world. It corrects first-year starvation beside full valleys, the speed of starvation, weakness from lack of fat, dissolving tribes, councils that ignored trust, the land outlook of small camps and trade that never happened. Older worlds and saves keep their rules and results.

## v0.14.0 — strategic governance

[Strategic governance](STRATEGIC_GOVERNANCE.md): schema 31, opt-in seasonal planning, sharing, outreach and relocation by consent, with a community objective.

## v0.13.0 — experimental regional society

[Regional society](REGIONAL_SOCIETY.md): schema 30 adds an independent woodland producer and bounded voluntary local council mode. Existing scenarios and saves retain their defaults. Player proposals use the same real labour, local evidence and consent as rival autonomous proposals. This is a coordination experiment, not yet a balanced win condition or full political economy. See the validation notes and open gates in the design.

## v0.12.0 — experimental settlement economy

[Settlement ecology and economy](SETTLEMENT_ECOLOGY.md): schema 29 adds an opt-in physical woodland mosaic, broader freshwater reaches, renewable deadwood, paid fish harvesting, material/labor-backed shelters and drying racks, bounded recent occupational practice and longer paid contacts. The Five regions browser default and historical saves keep previous rules. The 100-founder new mode is not yet viable enough to be the default; preserve failed controls. Next priority is diagnosis of food insecurity, storage adoption and calibrated habitat, not arbitrary yield/birth adjustment or warfare.

## v0.11.0 — regional geography and exchanges

[Regional geography and exchange](REGIONAL_GEOGRAPHY_EXCHANGE.md): schema 28 adds independent opt-in physical climate/soil diversity and actual local raw/food barter, dated paid quotes and bounded preparation work above tribes. Browser new-world default uses both. Older worlds remain unchanged. Next priorities: diagnose dry-region/food insecurity and transport/market constraints with multi-seed trials, expand physical subsistence and environmental opportunities before governance.

## v0.10.0 — Tribal evolution track H1–H10

[Contract and tests](TRIBAL_EVOLUTION.md): schema 27 opts in to five independent actual founding valleys, stable affiliations distinct from clans/residence, paid observation/contact, directionally recorded real encounters, material lessons and exchange, informal local influence, voluntary splitting/integration and exact life-cycle accounting. Browser observer and local tribal advice added. Previous worlds preserve G9 rules. Next priorities: longer and broader regional trials, ecological/geographical diversity and calibrated food/land/yield constraints; then player-facing information boundaries and additional social/physical domains. Do not treat the prototype as a tested planetary simulation.

## v0.9.0 — G9 composition-driven invention

Schema 26, explicit `regionalInvention` above material technology. Two existing work problems, three evidence-driven principles, property-constrained head/handle/joint combinations, paid prototypes, real field-use history, bounded demand-sensitive adoption and existing transmission/retention. Older saves stay on their original rules. See [G9 contract and acceptance evidence](PHASE_G9_INVENTION.md). Fire, shelter, pottery, fishing and renewable woodland remain future work.

## v0.8.0 — G3–G8 material technology and tracing

Schema 25, explicit `regionalTechnology` in new normal worlds. Finite materials, paid and fallible discoveries, physical tools with quality and wear, composite recipes, instruction/loss, bounded specialization and contact exchange, annual and event-level technology history. Older saves keep earlier rules. See [G3–G8 contract and trial evidence](PHASE_G3_G8_TECHNOLOGY.md).

## v0.7.3 — paid regional contact and experimental outlook

Schema v24. New normal worlds permit bounded same-day visits across a remembered intermediate valley, after subsistence, with real work/travel time and revalidated household departure. Independent experimental `regionalYield` mode estimates recurring delivered harvest and comparable observed net changes; paid seasonal surveys improve observational coverage. Historical saves preserve their rules. Institutional leadership remains deferred. See [v0.7.3 audit, trials and limits](V073_CONTACT_YIELD.md).

## v0.7.2 — balance foundation audit

Schema v23, explicit `regionalBalance` mode (new normal browser worlds), preserving old saved-world rules. Fractional nutrition damage is carried without daily upward rounding, conception meal checks use the existing numerical tolerance, and a migrating household pays one-way arrival-day travel time. 269 Node tests pass, and paired trials diagnose land expectations and separation of eligible adults. No rate changes or guaranteed growth. See [v0.7.2 evidence and limitations](V072_BALANCE_AUDIT.md).

## v0.7.1 — maintenance release

Schema v22. Confirmed advice, reconciliation, teaching and departure bugs fixed; caregiving exclusions survive tie eviction; camp-wide advice looks only at known ties. All 263 Node tests pass, including earlier deterministic replay checks. No balance rates changed. See [consolidation evidence and open limits](V071_CONSOLIDATION.md). Earlier entries below are historical.

Version 0.3.0: founding terrain is one 1 m² regular hex, with 1 m soil below and 1 m sky above. Stable axial tile IDs, reciprocal neighbors, polygon-based picking, traversable shared edges, swept perimeter constraints, a geographic inspector, seeded flat grassland soil profiles and additive expansion. The UI can expand 1 → 4 → 9 tiles and inspect neighboring tiles.

The survival mechanism remains: three independent spherical human markers with hunger, thirst, energy, local observations, deterministic autonomous choices and manual survival intents, plus finite shared starting resources. Tile observations now include detached geography metadata. No runtime LLM or external dependencies. V1/v2 saves migrate as square topology without losing positions, IDs, quantities or dimensions.

Test gate: 33 passing Node regression tests. Geometry, movement, topology, conservation, competition, local observation, seeking, deterministic generation, persistence and migration are covered. Browser runtime rendering is not verified in the selected workspace (Chromium executable unavailable); headless geometry checks are not a substitute. Geography profiles and need scores are illustrative. No variable elevation, simulated rivers, calibrated ecology, surveyed mineral deposits, technology, adaptation or combat yet. Read GEOGRAPHY.md for shared tile contracts and future extension order.

## Design update — 2026-12-30

Permanent human simulation requirements and proposed modular integration are now documented in [HUMAN_SIMULATION.md](HUMAN_SIMULATION.md) and [SIMULATION_MODULES.md](SIMULATION_MODULES.md). This update does not modify runtime code, tests, geometry, resources, save schema or release version; the earlier test result is historical and was not rerun as part of this design-only update. No mortality, reproduction, disease, adaptation, agriculture, skill/technology or belief engine has been implemented by this update.

## v0.3.1 — Phase A decision engine

Implemented motivation, goals, contingent strategies, an extensible action registry, separate ability and willingness scoring, validated execution, and a selected-human inspector. Five existing primitives only: eat, drink, rest, move, observe. Production adapter is an unexecuted extension interface; migration uses movement; crime is a future social classification. No advanced beliefs, skill/technology, death, disease, reproduction, farming or conflict. Schema v3 and hex prototype unchanged. **41 Node tests pass**; a differential comparison with v0.3 matched 600 minute boundaries across 40 scenarios. Browser smoke test attempted, but Chromium executable absent; UI not browser-verified. See [PHASE_A_DECISIONS.md](PHASE_A_DECISIONS.md).

## v0.3.2 — Phase B biological survival

Health, critical deprivation counters, recovery, graded movement ability, terminal death and trusted outside hazard interface implemented. Schema v4 migration preserves old state; deceased records remain but are not active or rendered. Inspector and hour step expose outcomes. 52 Node tests pass; actual WebGL verification unavailable (Chromium executable absent). No real-world calibration or new sustainable supplies. Psychology, satisfaction, intimacy, consent/reproduction distinction and politics documented as future design only. See [PHASE_B_BIOLOGY.md](PHASE_B_BIOLOGY.md) and [PSYCHOLOGY_RELATIONSHIPS.md](PSYCHOLOGY_RELATIONSHIPS.md).

## v0.3.3 — Riverbank and life events

New browser worlds start with one grass and one riverbank hex; bounded fresh-water recharge, bank access and source ledger; seeded daily generic illness, ageing mortality and accident hazard. Schema v5 preserves legacy saves (old scenarios remain unchanged). 60 tests pass; actual browser unavailable. See [RIVER_LIFE_EVENTS.md](RIVER_LIFE_EVENTS.md) and [POPULATION_SCALE.md](POPULATION_SCALE.md).

## Population architecture design refinement

[POPULATION_DYNAMICS.md](POPULATION_DYNAMICS.md) records the owner's selective genealogy retention direction and proposed population feedback, voluntary fertility, migration and archival rules. This is documentation only; v0.3.3 runtime, v5 schema and existing saves are unchanged. Existing 60-test result is historical and not rerun for this design-only commit.

## v0.3.4 — Ecology territory E0

New browser worlds use createEcologyTestWorld(): 1,024 detailed metre-square hexes inside a 1,000,000 m² reserved regional footprint (100 accounting patches). The reserved coordinates have deterministic geography queries but no simulated resources or movement. The previous two-tile scenario and default one-tile fixture remain available in core. Schema v6 adds territory metadata; v5 migrates without expansion or changed stocks. Overview surface mesh for >100 detailed tiles, selected-object focus and bounded exact local tile observation introduced. [ECOLOGY_ARCHITECTURE.md](ECOLOGY_ARCHITECTURE.md) documents conditional sizing and E1–E10 architecture, with E1–E10 design-only. Food still finite; no reproduction or new renewable food.

Validation: 66 passing Node tests (60 prior + 6 territory/regression tests). One local Node run: 1,024 cells, ~454 KB JSON, 23,004 overview mesh vertices, ~54 ms mesh construction, ~40 ms one simulated hour (three humans, no renderer). Not a device benchmark or proof of scale. Chromium launcher found but browser executable missing; actual WebGL/browser input and mobile view are not verified. Headless mesh tests passed.

## v0.4.0 regional ecology and population trials

E1–E10 narrow runtime slices, 100 simulated patches, finite food/water/nutrients, seasonal producers, terrestrial and tiny aquatic cohorts, voluntary birth, selective archive, explicit farm/herding experiment. Schema v7 preserves previous saves; 79 automated tests pass. Three ten-year fixed-population controls meet modeled calorie/macro/water targets. Drought fails naturally; two births in three-year population trial; crop and domestic herd output in farm trial. See [ECOLOGY_IMPLEMENTATION.md](ECOLOGY_IMPLEMENTATION.md) for precise measured results, remaining technical/calibration limits and browser blocker.

## v0.4.1 — watershed refinement
Schema v8, optional refined core scenario / browser default. Connected catchment and habitat, heterogeneous soil water, weather variability, proportional scarce rations, paid observation revisits, transient collision broad phase, atomic chunked IndexedDB persistence. **92 automated tests pass**; 3 ten-year controls and a 30-year control have zero modeled calorie/macro/water shortfall person-days. No-rain three-year trial loses fish and founders; three-year reproduction trial yields two births. Final test results and scenario limitations in [ECOLOGY_REFINEMENT.md](ECOLOGY_REFINEMENT.md). Chromium not available in workspace: headless mesh and storage test double verified, real WebGL/IndexedDB/mobile runtime not verified.

## v0.4.2 — Phase B regional biology

New browser scenario and explicit core opt-in use four accumulated nutritional stress indices, combined daily damage with a single terminal transition, gradual recovery and nutrient-sensitive labor/motion. Existing accelerated life-event parameters stay in legacy modes; the new mode uses provisional annual probabilities converted to daily risk. Schema v9 preserves v8 and earlier save outcomes. **104 automated tests pass**; old refined trial suite remains unchanged. Three 10-year fixed-population controls and three 3-year birth/life-event controls passed the modeled nutrition targets; the 10-year growing-population test collapsed through food/worker pressure, a documented next-stage bottleneck rather than a hidden cap. See [PHASE_B_REGIONAL_BIOLOGY.md](PHASE_B_REGIONAL_BIOLOGY.md) for data, rates, tests and remaining gaps. Actual WebGL browser unavailable.

## v0.4.3 — Phase C geography-specific adaptation

New default watershed scenario adds independent seasonal acclimatization and paid, soil-specific land familiarity. Bounded learning and gradual decay; no gain from crossing hexes, no global ability score, instant immunity, inherited experience or knowledge unlocks. Material costs and labor remain authoritative. Schema v10 preserves prior saves/behavior, and Phase B remains selectable. **115 tests pass**; old B and refined-ecology trial JSON outputs exactly match the previous outputs. All three new 10-year fixed-population controls have no modeled nutrient/water shortfalls; three-year birth/life-event trials remain viable, while the longer growing-population trial still collapses through labor/food pressure. See [PHASE_C_ADAPTATION.md](PHASE_C_ADAPTATION.md) for actual slow progress and performance. Actual browser runtime unavailable.

## v0.4.4 — Phase D disease and exposure

Schema v11 opts into a separate daily disease scheduler and constant-size typed case ledger. Seasonal illness is noncommunicable; contact illness requires a source, progresses through incubation/symptoms and can confer temporary, condition-specific protection. Severity, work, movement, prospective fertility and mortality connect to actual biology; adaptation rates are unchanged. Existing C and older worlds keep their previous behavior. **124 tests pass**; all 12 new trials complete, previous three trial suites match exactly, and the synthetic 10,000-person simulation benchmark completes. The extended growing population still fails through starvation, not disease. No clinical calibration or live Chromium/WebGL test. See [PHASE_D_DISEASE.md](PHASE_D_DISEASE.md).

## v0.4.5 — Phase E agriculture and care

Schema v12 adds opt-in seasonal hand cultivation, physically paid woven dry storage, protected/emergency planting seed, separate natural/accessible/cultivated area and pooled paid care, plus current-meal-first gathering and seasonal grain rationing. Ordinary new worlds contain no automatic method grant. **133 tests pass** and 13 trials complete. Previous four trial suites match exactly. Two of three 10-year growing farm trials survive, including seed 20261230 from three to ten with zero modeled shortfalls (819.1 kg crop harvest); one fails. The 30-year extension starves by the year-11 checkpoint; drought and larger-adult outcomes expose other limits. No multi-generation viability claim, no actual browser available. See [PHASE_E_AGRICULTURE.md](PHASE_E_AGRICULTURE.md).

## v0.4.6 — Phase G1 method discovery and instruction

Schema v13, explicit G1 atop E, no initial capability grants in the new default. Paid real plant study, a bounded seed-consuming crop experiment and real fiber-bin prototype establish individual method knowledge; eligible local paid lessons spread it. Practical proficiency is separate and slow; newborns inherit neither. Qualified learners can take over production after inventor death. **144 tests pass**, 11 G1 trials complete; two of three ten-year growing clans discover methods and reach ten people without modeled shortfalls. Extended trial still collapses by year 11, so generational viability remains open. See [PHASE_G1_KNOWLEDGE.md](PHASE_G1_KNOWLEDGE.md).

## v0.4.7 — ecology sustainability refinement

Schema v14 and opt-in E refinement atop G1: mixed paid gathering, routine seed retention and finite root regrowth, balanced physical meal selection, completed-harvest-driven farm planning and multiple paid knowledgeable workers. **152 tests pass**; 12 controlled sustainability trials: all three growing 10y cases reach ten with zero modeled shortfalls; 30y fixed seed 20261230 retains three founders, no shortfalls, 4,313.5 dry kg crop. Growing extensions still fail by years 12–14. No new tools, faster adaptation, fertility change or multigeneration claim. See [ECOLOGY_SUSTAINABILITY_REFINEMENT.md](ECOLOGY_SUSTAINABILITY_REFINEMENT.md); real browser unavailable.

## v0.4.8 — Phase F household demography

Schema v15 opts into individual food expectations, voluntary birth spacing, shared childcare, age-dependent work and household cover for illness and shortage. Nine 30-year growing seeds have no starvation deaths, where v0.4.7 rules starved by year 14 in all three paired seeds. No trial produced a third generation, so multigenerational sustainability remains open. **164 tests pass**; earlier trial results unchanged. First recorded Chromium check: 60 fps with software WebGL in the default world; no real GPU, phone hardware or large population measured. See [PHASE_F_DEMOGRAPHY.md](PHASE_F_DEMOGRAPHY.md).

## v0.4.9 — Phase G2 skills and knowledge

Schema v16 opts into five methods with prerequisites and real experiments, wearing storage goods, personal interest, better lessons and a shared knowledge panel. Nine-founder 60-year trials reach grandchildren in all three seeds with no starvation; Phase F had none. Saves of worlds older than about 44 years now load. **182 tests pass**; earlier trial results checked unchanged. Checked in Chromium at desktop and phone width with software WebGL. See [PHASE_G2_LEARNING.md](PHASE_G2_LEARNING.md) for limits.

## v0.4.10 — Phase G2 refinement

Schema v17 requires genuine completed experiments, replaces exact measurements with paid uncertain looks, separates knowledge, skill, belief and goods, counts specialists' work in household decisions, and makes G2 results independent of the Node version. **198 tests pass**; earlier modes and household trials are identical to `main`. Nine founders, 60 years, 13 seeds: median 13 living, grandchildren in 6, against a median of 6 and none under Phase F. Severe droughts, colder or drier climates and extreme harvest habits end the group in most or all seeds. One simulated day costs 30 ms, 205 ms and 1.6 s for 100, 1,000 and 10,000 people in Node. Checked in Chromium with software WebGL at desktop and phone width. See [PHASE_G2_LEARNING.md](PHASE_G2_LEARNING.md).

## v0.4.11 — nine founders and gender

New browser worlds start with nine unrelated adults (four women, five men), the same group as the 60-year trials: grandchildren in 6 of 13 seeds, median 13 living. This makes a third generation possible, not certain. Gender is shown for every person whose reproductive role is recorded, and has no effect beyond reproduction. The simulation rules are unchanged. **202 tests pass**. Checked in Chromium at desktop and phone width.

## v0.4.12 — crisis hunting, checked plant growth and several camps

Schema v18. Starving people may hunt the animals usually left to breed, and plan by what one meal can hold. Wild plant growth is set from field studies: opening a crowded stand adds about a third instead of doubling growth, and digging roots costs plants, so the gain v0.4.10 credited to tending is gone. Groups can settle neighbouring valleys. **217 tests pass**; older modes give the same results. Nine founders, 60 years, 13 seeds: median 13 living with grandchildren in 10 seeds, against 5 and 2 when nobody may leave the first valley. In severe droughts five of six groups survive with several valleys and none with one. Checked in Chromium at desktop and phone width. See [CAMPS.md](CAMPS.md) and [PLANT_REGROWTH.md](PLANT_REGROWTH.md).

## v0.5.0 — Phase H, first part: feelings, contentment and relationships

Schema v19, new mode `regionalPsychology`. Emotions that fade, contentment against personal expectations and one-sided ties that grow from shared work, talk, care and lessons now affect work order, care, teaching, moving and mutual consent. **231 tests pass**; older modes give the same results. Nine founders, 60 years, 13 seeds: median 11 living with grandchildren in 5 seeds, against 13 and 10 under the v0.4.12 rules. See [PHASE_H_MINDS.md](PHASE_H_MINDS.md).

## v0.6.0 — Phase H, second part: making up, reputation and shared beliefs

Schema v20, new mode `regionalCulture`. Quarrels stay open until both agree to end them, people hear about each other through talk that can be wrong, and views on work, food, newcomers and place grow from experience and talk. **243 tests pass**; older modes give the same results. Nine founders, 60 years, 13 seeds: median 10 living with grandchildren in 5 seeds, against 11 and 5 in v0.5.0. The page was reworked for phones and checked in Chromium's phone emulation. See [PHASE_H_CULTURE.md](PHASE_H_CULTURE.md).

## v0.7.0 — Phase I, first part: the player as an assistant

Schema v21, new mode `regionalAdvice`. The player suggests, up to three times in 30 days; each adult decides from trust, respect for authority, beliefs, feelings and what people they respect answered. Orders and changing the land by hand are gone in this mode. **257 tests pass**; older modes give the same results, and a silent assistant changes nothing. In 16 worlds of 60 years, repeating the same advice every month mostly ended with fewer people than saying nothing. See [PHASE_I_ADVICE.md](PHASE_I_ADVICE.md).

## 2027-01-01 — v0.14.0 strategic governance P1–P6

Experimental schema 31 enables the six approved priorities in the **Strategic
governance · 45 founders** scenario without changing the existing default or
granting resources, skill or obedience. The new optional strategy state
tracks the actual selected community and a multi-year objective rather
than total world headcount. See [the implementation and test evidence](STRATEGIC_GOVERNANCE.md).
Governance is still informal; full player identity, formal treaties, and
long-run balance are not complete.

## 2027-01-02 — v0.16.0 Q2 environmental resilience (experimental first slice)

Schema 33, explicit opt-in Water resilience scenario. Local drought variability,
bounded water observations, paid downstream collection and water-aware voluntary
migration. 349 tests pass; paired three-year drought trials for two seeds
recorded fewer water deficits and dehydration deaths, with more movement.
[Contract, evidence and remaining Q2–Q7 gates](ENVIRONMENTAL_RESILIENCE.md).
No long-horizon or browser claim.

## 2027-01-02 — v0.17.0 Q3 regional economy (first experimental slice)

Schema 34 adds opt-in actual food aid at paid meetings, with three-day
donor nutrition reserve, meaningful receiver need, cargo labor and refusal.
Separate aid ledger and camp UI; not barter. [Evidence and limits](REGIONAL_AID.md).

## 2027-01-02 — v0.18.0 Q3–Q7 cooperation and agency (experimental slice)

Schema 35, opt-in Cooperation & diplomacy. Adds aid-seeking based on remembered
contact, revocable informal council support, qualified intertribal food gifts,
paid carrying-basket prototypes and a player Seek food assistance proposal.
Controlled fixtures pass; paired three-year stress trials produced requests
but no gifts or baskets, and food shortfall increased. See
[contract and trial evidence](COOPERATION_AND_AGENCY.md); not a default or a
claim of completed Q3–Q7.

## 2027-01-02 — v0.19.0 Q3–Q7 early tribal foundations (experimental)

Schema 36 adds opt-in negotiated barter, accountable informal mandates,
bilateral exchange compacts, physical water vessels and selectable welfare-based
three-year objectives. Older saves/default stay off. 367 tests pass. Controlled mechanisms and
paired 25-year natural and five-year dry/player trials are documented in
[the implementation contract and evidence](TRIBAL_FOUNDATIONS.md).
Spontaneous compacts and vessels were absent at the matched checkpoint;
severe drought still caused extinction. Not a final balance or default gate.

## 2027-01-02 — v0.20.0 review of v0.16.0–v0.19.0

Schema 37 adds opt-in `regionalNeighbours`, now the default world. People remember those
they met in other camps, so alliances can form. Children are walked to water, dry stream
beds can be dug, and families who just moved count the food around them. A day with
450 people takes about half as long, with identical results. 374 tests pass. Four 60-year
worlds end with about as many people as v0.19.0, and four dry years in a row still
end every world tested. [Rules, evidence and limits](NEIGHBOURS.md).
