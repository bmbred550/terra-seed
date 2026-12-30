# Ecology architecture — Terra Seed

Status: 2026-12-30. Owner approved expanding territory for a minimum sustainable-food test and establishing the ecology design before reproduction. E0 (territory scaffold) is implemented in v0.3.4; E1–E10 are planned, **not implemented**. This document governs future ecology work alongside GEOGRAPHY.md, SIMULATION_MODULES.md, POPULATION_DYNAMICS.md and AGENTS.md. Numerical inputs below are test hypotheses, not calibrated field data or promises about real-world carrying capacity.

## E0 — starting territory and sizing

The two-tile fixture cannot sustain three humans. Preserve the 1 m² pointy-top axial hex, 1 m of soil and 1 m of sky; do not make a larger tile pretend to be one square metre or change founding IDs/positions.

- New browser scenario: founding basin, 1000 axial columns × 1000 rows = 1,000,000 m² (100 ha, 1 km² surface; bounding rectangle is larger because of hex skew).
- 100 regional accounting patches, each 100 × 100 underlying metre-scale tiles (1 ha). Patch keys are stable; the detailed grid is a subset, never additional area.
- Active detailed founding window: 32 × 32 = 1,024 m², including the existing riverbank hex:1:0, the original three markers and finite starter stocks. Remaining 998,976 m² are reserved coordinates, not simulated resources or accessible land. Regional patch records are derived, not stored individually; geography can be queried deterministically via territoryGeographyAt. Expansion materializes new positive q/r cells in the local window with matching geography. Later chunk streaming must allow arbitrary inhabited patches without rerolling resources.
- Core createWorld() and the createWorld({river:true,lifeEvents:true}) tiny test fixtures remain unchanged apart from schema metadata. New browser worlds use createEcologyTestWorld(). V5 → v6 adds territory:null to existing saves; no expansion, changed positions, refill, invented resources or forced scenario migration for old saves. Exposed view cap 4,096 detailed tiles; core cap 10,000 (technical, not ecological). No new dependencies.
- For large detailed windows (>100 cells) an overview mesh renders exact hex surfaces, river colour and layered perimeter instead of per-tile blades/internal soil walls; Focus centers camera on selected person or tile; Reset view frames the entire **detailed** grid. Region outside it is not rendered or traversable yet. The initial local observation query now uses inverse-coordinate bounded candidates and exact polygon distances, with unchanged result ordering. No population index or large-world streaming yet.

### Conditional sizing budget

For three test adults, choose an illustrative energy budget of 2,400 kcal/person/day, 365 days/year, 70% potentially harvestable area, 5 **net sustainably collectable edible kcal/m²/year** of harvestable area (after other organisms' shares, collection and spoilage), and a 25% contingency over demand.

annualDemand = 3 × 2400 × 365 = 2,628,000 kcal/year
target = annualDemand × 1.25 = 3,285,000 kcal/year
minimumArea = ceil(target / (0.70 × 5)) = 938,572 m²
selectedArea = 1,000,000 m²
hypothetical net yield = 3,500,000 kcal/year

These are explicit scenario design assumptions, NOT measured hunter-gatherer yields, a food spawn rate, or physiological calibration. The area may be inadequate in many climates; calories alone are not balanced nutrition. If net yield is 1 instead of 5 kcal/m²/year, required area becomes 4,692,858 m². Food must exist and be reachable, harvestable in time and nutritionally adequate across seasons; an annual budget alone cannot prove sustainability. Re-size/expand after validating measured model yield, depletion, diet, storage, travel, labor, drought and seasonal harvests. The current river is a bounded potable test point with upstream input, not a fully modeled catchment. Its existing water ledger is retained. The local fixture's grass cannot be eaten and still has no renewable food. Do not claim humans will survive merely because territory is reserved.

## 1. Physical layers and ownership

| Layer | Canonical state and units | First implementation / owner |
|---|---|---|
| Geography | stable cell/patch ID, axial footprint/area m², soil depth m, elevation m, slope degrees, drainage, biome, climate zone | Existing grid/geography; terrain classification is not current biomass |
| Climate / hydrology | rainfall mm/day, incident sunlight or normalized factor, temperature °C, soil water L, surface water L, explicit boundary inflow/outflow; groundwater later | E1–E2 environmental system; distinguish potable water |
| Soil | water holding capacity L, available N/P or nutrient proxy explicitly named/unit-bearing, organic dry matter kg, loss/drainage and soil erosion | E2; existing fertilityIndex is profile descriptor, not a replenishing resource |
| Primary producers | species/functional-group ID; live dry biomass kg, seeds/propagules, edible organ fresh mass kg, growth/maintenance, occupied area or cover | E3; grass vs fruit/seed/tuber; not automatically human food |
| Consumers | species/cohort populations, biomass kg, age classes when needed, intake/demand, habitat suitability, reproduction/mortality, movement | E6; no individual animal unless active gameplay requires it |
| Decomposition | dead biomass, litter and waste kg dry mass, nutrient mineralization, gaseous/leached exports | E5 aggregate process, no individual bacteria/fungi |
| Human subsistence | food lots by source and edible mass, available energy kcal and nutrients, spoilage/processing, finite stock, labor/time, transport, knowledge | E4 survival/production/inventory; distinct ownership of ecology vs harvested stock |

Climate controls ecology but does not instantiate food. Geographic profiles determine inputs; changing ecological state may eventually transition biome via explicit thresholds and timescales rather than hardcoded tile labels. Land allocation fractions must not double count area; overlapping plant strata require explicit rules. Water L vs dry/fresh mass kg vs energy kcal are not interchangeable. Species definitions are reusable data, not separate logic classes. Preserve seed, tile IDs and canonical geography use.

## 2. State and multi-resolution architecture

Proposed fields only (each actual persistent addition requires schema migration, strict validation and tests):

- Species catalogue: stable species/group ID, habitat suitability, temperature/moisture/light response, maximum biomass density kg dry/m², phenology, edible organ and dry/fresh conversion, energy/protein/fat/micronutrient vector per edible kg, reproduction/recruitment, trophic diet and waste fractions. Label uncalibrated values and their source. Start with grass, wild edible seeds/tubers/fruit as representative groups (selection depends on habitat), decomposition; later herbivores, fish and predators.
- Patch state: footprint, available area by habitat, weather, water and nutrient pools, biomass per species/group, age/size cohorts only where needed, detritus, seasonal seed/food stocks, boundary-flow ledger, last-advanced simulated time. Store total quantities or clearly identified density; convert once. Patch index uses region and integer patch q/r.
- Detailed cells and regional patches must have one authoritative quantity owner. During future resolution, suballocate patch pools into active cells deterministically with weights from geography, debiting patch remainder. Aggregation returns remaining states and exact conserved quantities; never reinitialize visited stocks from seed. A patch includes resolved area and unresolved area; sum both once. For nonlinear dynamics, coarse and fine computation may differ: measure and document error, never assert equivalence.
- All processes use typed explicit elapsed time; environmental and biological source/sink ledgers distinguish external imports, exports, transformations, and transfers. The 200-event inspector window is not a ledger. Prefer bounded counters per compartment/time window and rolled-up statistics, independent of debug log.
- Initial implementation can keep a handful of patches/cells in JSON. Later use sparse/chunk storage keyed by patch/region/species ID, compact arrays, cached read-only queries with invalidation, active actor lists, scheduled ecological steps independent of physics. No per-grass-blade/microbe identities, no global all-pairs food search, no unconditional per-tick whole-world rescans; renderer reads selected detail only.

Reserved territory is topology/seed metadata in E0, not live patches. E1–E2 must materialize authoritative aggregate quantities across the region, add explicit ownership and migration, and prove patch-level area/stock accounting before an ecology-wide runtime advance. Do not create a million dense JS cell objects or silently turn reserved area into food.

## 3. Equations and budgets (proposed)

Use daily or subdaily steps with explicit dt in days; test step-size convergence. All rates are named with time and quantity units, clamped by available inputs before commitment.

Water: rainfall L = rain_mm × area_m²; storage_next = storage + runoff_in + infiltration + other_import - evaporation - transpiration - drainage - withdrawal - overflow. Separate surface and soil stocks; move the same volume once from donor to receiver. Limit flows by donor and capacity; record downstream/atmosphere losses. Potable water ledger remains separate from soil moisture. Evaporation and precipitation are external boundaries until atmosphere is modeled.

Plant biomass: K = available area × max dry biomass density × habitat suitability; proposed growth = r_per_day × B × max(0, 1-B/K) × dt × temperatureFactor × lightFactor × moistureFactor, limited by available nutrients/water and K-B when K>0. Where K=0 use zero growth; biomass loss/mortality can move live biomass to detritus if capacity falls. Nutrient limitation consumes a corresponding pool; photosynthesis imports carbon from explicit atmospheric boundary, not from nonexistent soil mass. Growth allocates biomass among non-edible tissue and edible organs; separate dry/fresh conversion tracks associated water. Seed recruitment/mortality and spread are bounded by actual propagules; zero biomass must not spontaneously respawn unless explicit recruitment exists. Phenology controls harvest season. Maximum logistic harvest rK/4 is a theoretical constant-environment diagnostic, not a harvest quota or guaranteed yield.

Consumer cohorts: for each species/patch, next = current + births - deaths + arrivals - departures (integer counts where applicable). Food eaten is bounded by edible biomass and accessibility; conversion efficiencies less than/equal to 1 transfer only the corresponding mass/energy, with retained growth, waste, respiration/heat, mortality dispositions. Food web energy flows one way; nutrient matter cycles. No consumer growth without food; extinction/recolonization from explicit migration/seed bank. Fish habitat depends on water, oxygen/temperature and river connectivity once modeled. Distinct terrestrial and aquatic producers.

Decomposition: decomposed = min(dead stock, k × dead stock × moistureFactor × tempFactor × dt); split into available nutrients, stable organic matter, respiration/export, with bounded fractions and conversion units. Return nutrients once; do not recycle all eaten biomass instantaneously. Waste, senescence, clipping and corpses have explicit dispositions (historical debug trim is an external sink; debug water an external source, not a clan production action).

Harvest: requested edible kg = labor duration × method productivity × skill/access factors; accepted mass ≤ available edible mass, accessible stock, remaining worker time and carrying capacity. Single transaction subtracts from living edible pool (and any associated harvested tissue) and credits food lot or direct intake. Overharvest may reduce future biomass or recruitment. Do not turn grass into rations. Food stocks lose actual spoilage to waste; storage/processing require time and material resources. Human energy/nutrient intake derives from consumed food lots, not harvested mass alone; no free kcal. Add nutrition separately from existing accelerated hunger meters; old mechanics remain until a dedicated migration/calibration slice.

Carrying capacity: estimated sustainable net intake / per-person demand with reserve margin, sorted by location/time, also bounded by potable water, nutrient diversity, travel and labor. Report shortage and uncertainty; never use this number to prohibit births or erase people. Distinguish gross production, net sustainable yield, harvested stock, imports, accessible stock and actual intake.

## 4. Scheduler and human integration

Keep current fixed 0.25 s ticks, minute ecology → survival → biology, day life events until a tested replacement. Proposed future cadences: hourly soil/surface water and weather; daily primary producers and food perishability; daily or weekly consumer cohort dynamics; daily/weekly decomposition and slow soil update; scheduled seasonal seed/fruit events. Motion stays at fixed tick for active humans; don't advance plant/wildlife per physics tick. Specify when transfers become available across domains, catch-up ordering and deterministic stable IDs; don't double-count elapsed time. Seeded variability must round-trip; no wall-clock or runtime LLM.

Before E4, introduce resource queries returning source, amount, unit, accessibility, knowledge, season, distance and opportunity. Decision engine productionAction adapter constructs proposals; only finite-resource domain executor validates living actor, location, knowledge/tools, time, quantity and availability and commits atomic debit/credit. Competition resolved deterministically; rejected action no side effects. Same rules for player, humans, later rivals. Preserve ability/willingness distinction. Discovery, gather, carry, store, prepare and eat can be separate actions. Observation is not omniscient; movement/search must be extended to access food beyond the 0.75 m local view. No teleportation or replenishing ration tile.

Reproduction stays disabled. Later, regional scarcity influences health, survival, voluntary preferences, migration/production; never a fixed population cap, forced fertility, automatic war or kill-to-target. Population/death/arrival/departure accounting exact, historical pruning only after relevant references and totals preserved (POPULATION_DYNAMICS.md). No forced chronology of farming, herding, fishing, industrial/space food; techniques have actual knowledge/energy/material prerequisites.

## 5. Incremental delivery gates

| Phase | Deliverable | Acceptance gate |
|---|---|---|
| E0 (done) | Territory scenario, sizing assumptions, patch partition, local geometry/observation, v6 migration | 1 km² footprint, no double-counted area, exact 1 m² active hexes, original founding resources/IDs/river retained, saved fixture preserved |
| E1 | Regional ownership and resource ledger; environment and area schema | Coarse/fine sum, activate/deactivate without duplicating matter or stock, no phantom access, deterministic resume, finite nonnegative quantities, boundary transfers reconcile |
| E2 | Soil water and nutrients, runoff/infiltration, climate/season inputs | Rain/evap/drain balance, wet/dry differences, no negative pool, water and nutrient mass balance; drought and recovery |
| E3 | Grass + representative edible plant groups, phenology, biomass/recruitment | Growth bounded by available resources; sterile patch does not respawn; species/group habitat suitability; annual net edible yield measurable |
| E4 | Gather/search/transport/store/consume plant food and energy/nutrient accounting | Accessible-only stock, exact debit-credit, shared contention, spoilage, no starter refill, no free calories, same rules for all; separate physiological calibration from fixture meters |
| E5 | Decomposition, nutrient recycling, recovery and multi-season sustainability trial | Closed/boundary pool balance, overharvesting lowers yield, protected control recovers, depleted pool not magically restored; multi-season criteria below |
| E6 | Aquatic and terrestrial cohort food webs | Food limits population, trophic energy loss, predation/grazing affects biomass, extinction/recolonization and no individual-scale explosion |
| E7 | Sustainable harvesting/region metrics, realistic uncertainty, climate disruption | Evaluate scenario sizing using simulated net yield, travel/time and stock; severe shortage possible without scripted cap; food import accounted separately |
| E8 | Human population ledger, selective retention and spatial/active indexes | Exact population flows, non-reused identities, safe compaction, no dangling references; benchmark 100/1,000/10,000 agents/patch resolution; no claim of million-person readiness |
| E9 | Controlled voluntary reproduction and demographic feedback | Birth/death accounting through favorable and shortage runs, gestation/childcare and consent/eligibility; no birth cap or automatic conflict |
| E10 | Agriculture and domestication | Land, labor, inputs, technology and storage constraints; fertility/soil impacts and sustainable vs exhausted comparison; may be advanced before E9 if needed to pass food gate |

Order is dependency based, not scripted civilization history. E1–E5 first; E6–E8 needed before population growth testing, E10 can move earlier when biologically/technically justified.

### Minimum sustainability acceptance (future E5/E7, not passed now)

- Run several complete growing/lean seasons, target at least 3 simulated years after spin-up, with three fixed founders or standardized no-demography demand, no undocumented external food or debug injections. Track actual intake and explicit shortfalls per person, potable water, labor/travel, dietary adequacy, food stocks, ecological state at matched seasons, and gross/net production. Report whether the assumed territory and seed are sufficient rather than tune growth to force a pass.
- Compare unharvested control, sustainable harvest hypothesis, excessive harvest, dry year, loss of a producer and recovery after reduced harvest. Quantify uncertainty/seed variation. Overuse, scarcity, extinction and failure are legitimate results. Evaluate harvest policies using explicit knowledge, not omniscience.
- Conservation and nonnegative invariants every ecological step; migration and reactivation must neither duplicate nor drop matter/people. Save/resume matches uninterrupted run for deterministic control seed. No double-counting between physical material, food lots and energy.
- Profile CPU time per sim day, memory, serialized bytes and renderer mesh counts for 100 patches, active cells and 100/1,000/10,000 agents before raising caps. Report test hardware and actual measurements; choose appropriate cadence and aggregation. Real-browser input/render test when available.

Next implementation: E1 aggregate resource ownership + patch ledger, followed by E2 physical cycles. Do not add reproduction or generate food in this milestone.

## Implementation update — v0.4.0

E0 section describes the historical fixture. [ECOLOGY_IMPLEMENTATION.md](ECOLOGY_IMPLEMENTATION.md) supersedes its design-only status for implemented narrow E1–E10 slices and distinguishes remaining calibration, full ecology, hydrology, knowledge and scalability gates.
