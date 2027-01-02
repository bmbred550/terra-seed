# Terra Seed

**Version 0.20.0 — neighbours, dry streams and speed.** See [what changed and why](docs/NEIGHBOURS.md). New worlds start with three peoples of 15 by default; every earlier world type is still available.

An original, offline-first alternative-civilization sandbox. The long-term goal is a world in which clans develop different histories through bounded actions, local knowledge, resources and interacting systems. No fixed technological ages, no runtime LLM and no paid API. This milestone tests an illustrative regional subsistence and demographic loop; it is not a calibrated Stone Age settlement.

## Run the prototype

Requirements: Node.js 20+ and a modern WebGL 2 browser. No npm installation, API key, account or external asset downloads required.

```sh
npm start
# Open http://127.0.0.1:4173
npm test
```

The initial world is paused. Drag the 3D view to orbit; scroll or use +/− to zoom. Select one of the spherical human markers and move it using the X/Z controls or click **Move on terrain**, then click an empty location on the grass. Run time, step one fixed tick, or use **Step day** / **Step week** to advance the new regional ecology, subsistence and demographic systems. Legacy fixture survival decisions still resolve each minute. Select a human to inspect needs, local observations and activity, or choose a manual survival intent. Select a hex tile to inspect geography, soil, supplies and adjacent tiles. Use **Expand grid** to add one axial row and column; **Focus** centers the selected human/tile and **Reset view** shows the detailed grid. Water or trim the selected tile. Save and load use atomic chunked IndexedDB snapshots, with the previous localStorage save readable as a fallback. A new world clears only the working state; the saved state is retained.

## Current scope

- New browser worlds start with 1,024 detailed hexes (32 × 32) within a 1 km² founding basin of 100 simulated ecological patches. Outside the detail window, travel and harvesting are regional time-budgeted excursions rather than full 3D motion. Each regular hex has exactly 1 m² surface, with Y = -1 to +1 metre. Soil volume = 1 m³; sky volume = 1 m³. The hex preserves area, not the previous square outline (bounding width ≈ 1.075 m, length ≈ 1.241 m). The sky is a wireframe extent, not a solid lid or a physical atmosphere simulation.
- Stable axial q/r tile coordinates with up to six neighbors, geographic profiles, soil/drainage/biome inspection, exact tile picking and continuous movement through shared seams. Expansion preserves existing tile data.
- Three spherical, individual human **markers**, each with its own immutable ID, clan membership, position, radius and movement state. These are symbolic placeholders, not actual human sizes or fully simulated people.
- Actual 3D WebGL geometry, deterministic procedural grass, layered soil, camera controls, click selection and state-driven presentation.
- Render-independent deterministic fixed-step simulation. Validated movement, boundary and continuous path collision checks, soil water/grass state and versioned saves.
- Hunger, thirst and energy (unitless 0–100 gameplay scores), local observation within 0.75 m, modular autonomous need-led decisions, an ability/willingness inspector and constrained manual intents. Food (0.30 kg) and drinking water (0.45 L) are finite shared test supplies on the founding plot; consuming them removes exactly the amount used. Soil water and grass are not consumable.
- Constrained actions, no runtime AI service. Ecological formulas are simple placeholders; grass clipping leaves the modeled biomass system and excess water drains into an unmodeled sink. No claims of physical or biological accuracy.

## Repository map

| Path | Purpose |
|---|---|
| `src/core/world.mjs` | Authoritative world state, commands, movement, ecology, expansion, save codec |
| `src/core/territory.mjs` | Regional footprint, deterministic reserved geography, patch partition and conditional food-budget query |
| `src/core/grid.mjs` | Hex/square topology, positions, neighbors, picking and perimeter constraints |
| `src/core/geography.mjs` | Seeded geography profiles and validation |
| `src/core/biology.mjs` | Health, critical deprivation, recovery, terminal death and trusted external hazard resolution |
| `src/core/survival.mjs` | Need meters, local observation, validated finite supply transfer and decision coordination |
| `src/core/decision/` | Motivation, strategies, extensible action registry, independent ability/willingness evaluation |
| `src/core/clock.mjs` | Fixed step wall-clock adapter |
| `src/core/storage.mjs` | Local persistence adapter |
| `src/view/renderer.mjs` | WebGL presentation, orbit camera, picking and procedural mesh generation |
| `src/main.mjs` | Input and UI orchestration; no simulation rule definitions |
| `test/` | Headless contracts and regression tests |
| `docs/ARCHITECTURE.md` | Cross-system invariants, units and extension seams |
| `docs/GEOGRAPHY.md` | Tile schema and future ecology, technology, adaptability and terrain-combat contracts |
| `docs/HUMAN_SIMULATION.md` | Owner-approved human simulation requirements and proposed biological, decision, adaptation and agriculture mechanics |
| `docs/SIMULATION_MODULES.md` | Proposed modular ownership, lifecycle, deterministic scheduling and acceptance gates |
| `docs/PHASE_A_DECISIONS.md` | Implemented decision engine, production/movement extension contracts and limits |
| `docs/ROADMAP.md` | Scoped next milestones and gates |
| `AGENTS.md` | Mandatory engineering guidance for future development |

## Development checks

`npm run check` checks JavaScript syntax and runs the dependency-free Node tests. Changes to time, state, actions, units, collision or persistence must add a regression test. The browser needs WebGL 2. No live deployment is configured.

The tiny world is a technical test fixture, not a realistic habitat. Survival scores and thresholds are illustrative, not calibrated human physiology. The markers start with different needs to exercise eating, drinking and resting in the first minute. The prototype exposes unmet needs but now models illustrative health, external hazard damage and death. V1/v2 saves load with their original square footprint, IDs, resources and positions; the original one-hex core fixture remains available. Geography profiles are test data; terrain is flat, surveys are unassessed and future geography-driven systems are not yet implemented. Expand the model only after agreeing a domain and its acceptance tests. Keep all future human representations independent of their simulation identity.

Select a human to inspect the most recent decision or a labeled preview before execution. See [Phase A decision documentation](docs/PHASE_A_DECISIONS.md).

Phase B: see [PHASE_B_BIOLOGY.md](docs/PHASE_B_BIOLOGY.md). Use Step 1 hr to inspect prolonged survival. Psychology and relationships: [PHASE_H_MINDS.md](docs/PHASE_H_MINDS.md).

New browser worlds in v0.3.3 start with one grass hex plus one riverbank hex, test ages and seeded daily life events. Existing saves stay unchanged. See [river/life events](docs/RIVER_LIFE_EVENTS.md) and [population scaling](docs/POPULATION_SCALE.md).

## Ecology territory (E0)
New worlds preserve the three founders, one river access tile, 1 m² hex resolution and 1 m vertical depth/height. 1,024 m² are detailed; 998,976 m² are reserved for later regional simulation. The 1 km² extent is an illustrative conditional food-budget target, not an already sustainable habitat. Existing saves remain unchanged except schema migration. No renewable food has been added. See [ECOLOGY_ARCHITECTURE.md](docs/ECOLOGY_ARCHITECTURE.md) for sizing, patch ownership, physical/ecological cycles, food accounting and E1–E10 gates. Next: E1 regional resource accounting; reproduction remains disabled.

## Regional ecology v0.4.0
The browser default now runs the E1–E10 narrow prototype described in [ECOLOGY_IMPLEMENTATION.md](docs/ECOLOGY_IMPLEMENTATION.md). Select a scenario before **New world**: regional ecology + population, sustainability control, agriculture trial, or E0 local fixture. Version 7 saves preserve v1–v6 legacy scenarios without retroactively assigning ecology or demographics. Use `npm run ecology:trials` and `npm run ecology:scale` for repeatable test measurements. Earlier scope notes describe the historical local fixture. Do not infer field calibration, complete ecology, visual verification or million-person scale from these trials.

## Watershed refinement v0.4.1
New browser worlds now run the refined scenario; schema v8 preserves old regional mechanics and saves. Use **Legacy regional (v0.4.0 rules)** to start the older scenario. The same 1 km² basin now includes a connected ten-reach stream, finite groundwater, variable weather, soil-specific plant-available water, aquatic cohorts, observed-site revisits and proportional camp rationing. Select stream tiles to inspect depth, flow, habitat and fish. Fish are habitat only, not a new harvest method. See [ECOLOGY_REFINEMENT.md](docs/ECOLOGY_REFINEMENT.md) for assumptions, tests, limitations and results. Run `npm run ecology:refined-trials` and `npm run ecology:scale -- --refined` for the new trials.


## Phase B regional survival v0.4.2

The earlier Phase B browser scenario is still selectable; core callers opt in with `createLivingWorld({refined:true,regionalBiology:true})`. Select a human to see accumulated energy, water, protein and fat stress, the nutrition capacity factor, health and the existing daily consumption. Partial shortages persist and recovery takes adequately supplied time. Existing old scenarios and v8 saves retain the prior rules. Generic life-event risk is now expressed as provisional annual game probabilities in the new mode only. Run `npm run biology:trials` and `npm run ecology:scale -- --biology`. See [Phase B regional biology](docs/PHASE_B_REGIONAL_BIOLOGY.md) for numerical assumptions, actual controls and unresolved long-term care/food feedback. No clinical calibration or verified million-person scale.


## Phase C geography-specific adaptation v0.4.3

Select **Phase C (v0.4.3 rules)** to reproduce that milestone. Core opt-in: `createLivingWorld({refined:true,regionalBiology:true,regionalAdaptation:true})`. Select a human to inspect separate seasonal acclimatization, four soil-profile familiarities and relevant land-work efficiency. These grow slowly through actual elapsed simulated time or paid local practice and fade without exposure. Newborns begin at zero; no new technique or resources are granted. Existing Phase B and older saves retain their behavior. Run `npm run adaptation:trials` and `npm run ecology:scale -- --adaptation`. See [Phase C adaptation](docs/PHASE_C_ADAPTATION.md) for pace parameters, real simulated results and limitations.


## Phase D disease and individual conditions v0.4.4

Select **Phase D (v0.4.4 rules)** for the prior scenario. Select **Contact illness trial** to introduce one fictional incubating case; ordinary worlds have no fabricated contact infections. The human inspector shows condition, stage, severity, remaining days and condition-specific temporary protection. Thermal/land adaptation retains its previous slow pace. Use `npm run disease:trials` and `npm run ecology:scale -- --disease`. Schema v11 preserves previous saves and their rules. See [Phase D disease](docs/PHASE_D_DISEASE.md) for precise rules, results and limitations. No real pathogen, medical calibration or treatment mechanics.


## Phase E seasonal agriculture and care v0.4.5

Select **Phase E (v0.4.5 rules)** for the earlier no-grant subsistence control. Select **Growing agricultural clan (method grant)** for the explicit farm + birth + life-event trial, or **Agriculture trial (method grant)** to isolate agriculture. Inspect a human's care and sowable area; inspect the home patch for natural arable land, actual planting, seed reserve, bins and cumulative harvest. Grain is grown and stored through finite seasonal transactions, and earlier adaptation pace is unchanged. Run `npm run agriculture:trials` and `npm run ecology:scale -- --agriculture`. See [Phase E](docs/PHASE_E_AGRICULTURE.md)—two ten-year farm seeds survive, but the extended trial collapses. No claim of multi-generation viability or actual browser validation.


## Phase G1 knowledge and skill v0.4.6 (historical)

The historical **Phase G1 (v0.4.6 rules)** scenario remains selectable without starting method grants. Inspect learning progress, method provenance and distinct proficiency on the human, and field/bin state at the home patch. Cultivation requires genuine planted/observed/harvested evidence; woven storage requires real material construction; transfer requires paid co-present teaching. Phase E and historical method-grant farm cases remain selectable. Run `npm run knowledge:trials` and `npm run ecology:scale -- --knowledge`. [G1 contract and observed results](docs/PHASE_G1_KNOWLEDGE.md). No general beliefs, full tool economy or multigenerational viability claim.

## Phase G9 composition-driven invention (historical)

New normal worlds compose designs from stone/wood heads, handle lengths and fibre joints, when individuals have practiced relevant material principles, actually worked on a problem, and can pay the physical prototype and its parts. Real productive field use is recorded separately from manufacture knowledge. No automatic unlock or stock target for every theoretical combination. Inspect **Technology history** or a person's practiced capabilities. The earlier **Material technology (v0.8.0 rules)** scenario remains selectable; older saves preserve their own rules. Start `npm run technology:trials -- 2 60 invention normal 9`; see [G9 contract and evidence](docs/PHASE_G9_INVENTION.md). Fire, shelter, pottery, fishing and woodland ecology are future scope.

## Phase G3–G8 material technology (historical mode)

New normal worlds now have finite usable stone, deadwood and plant fibre, initially no manufactured goods. People may discover, fail, manufacture, wear and repair five physical craft designs, combine existing parts, learn from others or observe a tool on an actual paid visit. A camp can exchange surplus goods where both sides have something needed. Technology does not unlock on dates. Select a camp to inspect **Technology history**: ever-recorded versus living holders, physical items, practice, first milestones, annual records and event filters. Older saves retain their rules; **Regional contact (v0.7.3 rules)** remains selectable. Run `npm run technology:trials -- 2 60 tech normal 9` and read [G3–G8 contract and evidence](docs/PHASE_G3_G8_TECHNOLOGY.md). No full technology tree, historical calibration, universal market or governmental system.

## You as the assistant v0.7.3 (historical)

In normal worlds you no longer give orders. Under **Your advice** you can suggest something to one person or a whole camp, three times in 30 days. Each adult decides, and the page says why. Trust in you grows or falls with how life goes afterwards. See [Phase I, first part](docs/PHASE_I_ADVICE.md). The v0.7.1 maintenance release fixes edge cases in advice, lessons, reconciliation and departures, preserves known caregiving exclusions independently of emotional memory, and reduces camp-wide advice dispatch cost. See [consolidation notes](docs/V071_CONSOLIDATION.md). v0.7.2 adds proportional nutrition damage and actual arrival-day travel time in new normal worlds; previous saves retain their rules and **Assistant (v0.7.1 rules)** remains selectable. See [demographic and ecological audit](docs/V072_BALANCE_AUDIT.md). In v0.7.3 normal newly created worlds support paid two-valley contact and relocation. The experimental food outlook is a separate selectable nine-founder scenario; it requires comparable seasonal observations and keeps uncertainty explicit. Existing saves and **Balance (v0.7.2 rules)** retain their behavior. See [contact and yield audit](docs/V073_CONTACT_YIELD.md).

## Making up, reputation and shared beliefs v0.6.0

People can end a quarrel if both want to, hear about each other through talk that can be wrong, and hold views on work, food, newcomers and place. **Shared beliefs** shows what most adults in a camp agree on. See [Phase H, second part](docs/PHASE_H_CULTURE.md). The page now also works better on phones, and Run can go at a day or a week per second.

## Feelings and relationships v0.5.0

People feel joy, anger, fear and sadness, compare their life with what they expect, and form their own view of each person they know. This changes who works, helps, teaches, moves or has a child with whom, but never what anyone is able to do. Select a person to see **Feelings and relationships**. See [Phase H, first part](docs/PHASE_H_MINDS.md). Nine founders, 60 years, 13 seeds: median 11 living with grandchildren in 5 seeds, against 13 and 10 under the v0.4.12 rules. Choose **Several camps (v0.4.12 rules)** for the earlier behaviour.

## Several camps v0.4.12

Groups who expect too little from their valley can look next door, settle there and carry food along. Each valley has its own land, stream, stores and field; pick a camp in the **Camps** panel once a second one exists. Starving people may hunt the animals usually left to breed. Wild plant growth now follows [field studies](docs/PLANT_REGROWTH.md), which removes most of the benefit earlier versions gave to tending. Nine founders, 60 years, 13 seeds: median 13 living with grandchildren in 10 seeds, against 5 and 2 when nobody may leave the first valley. In severe droughts five of six groups survive with several valleys and none with one. See [camps](docs/CAMPS.md); run `npm run valley:scale` for cost.

## Founders and gender v0.4.11

A normal new world starts with nine unrelated adults, four women and five men aged 19 to 50. Choose **Small test world · three founders** for the earlier start, whose children all share one mother and so cannot have children together. People are shown as women, men, girls and boys with their age, parents and children; women have warm marker colors and men cool ones. Gender decides who can carry or father a child and nothing else: not strength, skill, knowledge or teaching. Trials with this group are in [Phase G2](docs/PHASE_G2_LEARNING.md).

## Skills and knowledge v0.4.10

Five learnable methods with real experiments, wearing storage goods, personal interest, lessons and a shared knowledge panel. Since schema v17 people learn only from paid, uncertain looks of their own, experiments can end unclear or mislead, and G2 worlds give the same results on every Node version tested. The v0.4.10 60-year results relied on plant growth that v0.4.12 corrected. See [Phase G2](docs/PHASE_G2_LEARNING.md); run `npm run learning:trials`, `npm run sensitivity:trials` and `npm run learning:scale`.

## Household demography v0.4.8

Schema v15 opts into individual food expectations, voluntary birth spacing, shared childcare, age-dependent work and household cover for illness and shortage. Nine 30-year growing seeds have no starvation deaths, where v0.4.7 rules starved by year 14 in all three paired seeds. No trial produced a third generation, so multigenerational sustainability remains open. See [Phase F](docs/PHASE_F_DEMOGRAPHY.md); run `npm run household:trials`.

## Ecology sustainability refinement v0.4.7

New worlds default to **Emergent community · refined ecology** without a method grant; choose **Refined ecology (fixed population)** for controls. Mixed paid excursions, voluntary seed-bank retention, finite root-supported regrowth, nutrient-aware allocation and harvest-based planning improve real access without faster skill or crop growth. All three 10-year growing trials reach ten people without modeled shortfalls; one constant-population control sustains three founders for 30 years, but all three growing extensions eventually fail. See [sustainability contract and evidence](docs/ECOLOGY_SUSTAINABILITY_REFINEMENT.md). Run `npm run ecology:sustainability-trials`. v13 saves preserve the older rules.


## Balance (v0.15.0)

Choose **Three peoples · 45 founders (recommended)**. Hungry people look for food in the next valley, starvation follows real evidence, neighbours can trade, and councils weigh how far they trust you. See [the findings, trials and limits](docs/REBALANCE.md).

## Tribal evolution H1–H10 (v0.10.0)

New normal browser scenario starts five independent tribes (20 adults each) in separate actual valleys. Inspect **Tribes · world observer** to see identities, membership, origins, informal local influence, observed contact and completed intertribal exchange. The old **Emergent invention · nine founders** scenario remains available. The world develops autonomously; optional advice can address a present tribe and each adult may decline. Migration, split, voluntary integration and extinction preserve people and ledgers. Core callers explicitly opt into schema 27 with `regionalTribes:true` above G9/culture. Run `npm run tribe:trials -- 1 10 5 20`; see [tribal evolution contract and validation](docs/TRIBAL_EVOLUTION.md). This is a regional experimental foundation, not a calibrated planetary world or a final player-leadership model.

## Regional geography and exchange (v0.11.0)

The new **Five regions · 100 founders (experimental)** scenario uses five flat lowland climate/soil profiles. Geography drives actual weather, soil moisture, grass, wildlife, finite materials and paid adaptation. Qualified physical meetings support raw and food barter with a protected local meal reserve, actual carrying time and dated remembered offers. The observer shows each region, resource flows and recently heard quotes; older scenarios and saves retain previous rules. See [regional geography and exchange](docs/REGIONAL_GEOGRAPHY_EXCHANGE.md). Run `npm run region:trials -- 1 10 5 20 both`; this foundation does not yet implement full biomes, markets, multi-day cargo or a calibrated world.

## Experimental society (v0.13.0)

Choose **Voluntary governance · 45 founders** in New World. As Tribe 1, propose a reserve, preservation or immediate-consumption policy at an inhabited local camp. Actual adults with existing local support consider a proposal and may decline; the meeting and any later work consume real time. Other tribes can autonomously form local agreements. No resources or knowledge can be summoned by a policy. The former default remains unchanged.

See [regional society design and validation](docs/REGIONAL_SOCIETY.md). Run matched trials with `npm run society:trials -- 2 60 3 9 observer` (replace observer with adaptive, short-sighted, or player). Player in this diagnostic is a scripted caller of the same validated action, not a human playtest.

## Experimental settlement economy (v0.12.0)

Select **Woodland & river settlements** (100 or 45 founders) for actual woodland canopy, wider freshwater reaches, renewable deadwood, paid fishing, shelters, drying racks, recent paid work specialization and three-valley social/trade trips. The existing Five regions scenario is still the default because larger-founder stability has not been established. See [settlement mechanics and trial evidence](docs/SETTLEMENT_ECOLOGY.md). Run `npm run settlement:trials -- 1 10 5 20 settlement`. No saltwater coast, full occupations or multi-day cargo yet.

## Strategic governance v0.14.0 (experimental)

Select **Strategic governance · 45 founders (experimental)** and start a new
world. Propose seasonal preparation, protection of vulnerable members,
trade/diplomacy or relocation in the local council; existing reserve,
preservation and immediate priorities remain available. Agreements require
actual willing residents and paid time, and real work can fail. The
founding-community objective requires sustained welfare and reserve security,
living children, learned technology, real intertribal exchange and
actual successful signed collective work, not mere survival. You may explicitly continue a valid living successor or
splinter, without automatic victory. Existing saves retain their former
rules. See [P1–P6 implementation and validation](docs/STRATEGIC_GOVERNANCE.md).

**Experimental water resilience (v0.16.0):** select the Water resilience scenario
for regional drought, observed water availability and voluntary water-aware
migration. Previous scenarios remain unchanged. See
[implementation and evidence](docs/ENVIRONMENTAL_RESILIENCE.md).

**Experimental regional food aid (v0.17.0):** select Water resilience & food
aid to enable paid same-affiliation surplus sharing. Donors retain a modeled
three-day nutrition reserve; actual stocks and labor constrain aid. See
[regional aid](docs/REGIONAL_AID.md).

**Experimental cooperation & diplomacy (v0.18.0):** choose this scenario for
paid aid-seeking, trust-based intertribal gifts, revocable informal council
commitments, physical carrying baskets and a Seek food assistance proposal.
See [implementation and mixed trial results](docs/COOPERATION_AND_AGENCY.md).

**Experimental tribal foundations (v0.19.0):** choose Tribal foundations ·
45 founders for locally negotiated barter, accountable informal mandates,
conditional exchange compacts, physical water vessels and selectable security,
diplomacy or craft objectives. No guaranteed inventions or victory. See
[contract and trial results](docs/TRIBAL_FOUNDATIONS.md).
