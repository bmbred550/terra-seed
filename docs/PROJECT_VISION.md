# Terra Seed — project vision, delivery plan and agent handover

**Current release:** 2027-01-02, v0.20.0 / schema v37 / [main](https://github.com/bmbred550/terra-seed/tree/main). This is a strategic overview and entry point for developers, not a second competing implementation roadmap. [ROADMAP.md](ROADMAP.md) owns the detailed delivery history and next scoped milestones; [PROJECT_STATUS.md](PROJECT_STATUS.md) owns release evidence. Update the baseline, status and next priorities in this document when a milestone changes. Detailed contracts and owner decisions take precedence over this summary. Proposed future scopes and numerical targets require review; this document does not authorize implementing them all.

## 1. Vision

Build an original, offline-first, alternative-history civilization sandbox that begins with a few individually simulated humans in a physically grounded environment and can eventually support many communities, cities, civilizations and, if the foundations permit, planetary and interstellar societies.

The world should evolve through interactions between ecology, individual biology, experience, cognition, production, social relationships and institutions. A player may influence individuals or lead a community through bounded actions; results depend on physical ability, willingness, local information and circumstances. Other populations obey the same world rules. The player is an assistant whose suggestions people may refuse, not a ruler or a god ([Phase I](PHASE_I_ADVICE.md)); progression interface and victory conditions are still open.

Development stages are not in-game historical ages. Agriculture, culture, technology, political institutions and demographic transitions should arise when their particular prerequisites exist, not because a calendar date or scripted era has been reached. Different environments and choices should produce different plausible histories, including failure, loss of knowledge, migration and extinction. Realism means explicit causal mechanics, conservation and honest assumptions before detailed graphics.

## 2. Core principles and cross-system architecture

- **One world, one authoritative state.** Stable IDs and canonical geography; finite, conserved resources; explicit units and allocation ownership. Renderers and inspectors read state, never determine physical outcomes. Detail views project the regional stock rather than duplicate it.
- **Ability is not willingness.** Health, skill, accessible methods, tools, material inputs and relevant environmental familiarity affect feasible capability. Needs, beliefs, emotion, expectations and relationships can affect willingness. Hard physical prerequisites cannot be bypassed by motivation or player intent.
- **Separate knowledge, skill, belief and technology.** Knowledge includes learned observations and reproducible methods; skill is task-specific proficiency from actual practice or instruction; beliefs may conflict and change through experience/social transmission; technology requires usable methods and real material tools/infrastructure. Local acclimatization and paid substrate practice are separate, slow and contextual. Do not grant universal bonuses, instant or inherited familiarity, or an omniscient technology tree.
- **People remain people.** Birth, death, care, age, fertility and choices must follow explicit rules. Reproduction is probabilistic and independent of marriage; ordinary reproductive interaction requires mutual adult willingness and biological eligibility. Keep non-consensual harm abstract and non-interactive. No forced fertility, scripted culling/population ceiling, or conflict as a population-control lever.
- **Meaningful memory, not permanent complete genealogies.** Preserve live references, active obligations and consequential recorded history, roll quantities into aggregate demographic ledgers, prune obsolete unreferenced records deterministically, and never reuse IDs. Migration transfers people and their state; it does not create population.
- **Deterministic, inexpensive and extensible.** Use simulated time, explicit seeded RNG state, single domain writers, validated structured commands and tests. No runtime LLMs, per-NPC external AI calls, paid APIs or backend dependency without approval. Keep project independent of Albion Tides.

Causal loop: canonical geography/weather → finite ecological stocks and opportunities → observation and local familiarity → needs, health, ability and willingness → validated action and paid time/input use → actual production or interaction → consumption, experience, relationships and demographic feedback. Preserve the present daily scheduler unless a separately approved and tested change modifies it. See [ARCHITECTURE.md](ARCHITECTURE.md), [HUMAN_SIMULATION.md](HUMAN_SIMULATION.md) and [SIMULATION_MODULES.md](SIMULATION_MODULES.md).

## 3. What is implemented at the v0.9.0 baseline

| Domain | Status | Evidence / remaining boundary |
|---|---|---|
| Physical world / geography | Implemented foundation | 1 m² regular axial hex, 1 m soil and 1 m sky, stable IDs, continuous local movement, 1 km² basin; 1,024 detailed cells and 100 canonical ecological patches. Flat test geography, no full terrain-height navigation, multi-biome planet or regional pathfinder. |
| Phase A: decisions | Scoped implementation | Motivation, goals, strategies, separate ability/willingness, action registry and validation. Regional production uses real transactions; no full belief/personality or learning engine. [Phase A](PHASE_A_DECISIONS.md) |
| Ecology E0–E10 | Narrow regional implementation + watershed refinement | Seasonal weather, soil water, finite biomass/N/water stocks, terrestrial and aquatic cohorts, river reaches and groundwater, finite gathering/hunting and shared reserve. Fish habitat exists but wild fishing is not a harvest method. Model is illustrative, not field-calibrated. [Ecology implementation](ECOLOGY_IMPLEMENTATION.md), [refinement](ECOLOGY_REFINEMENT.md) |
| Phase B: biological survival | Scoped implementation + regional refinement v0.4.2 | Gradual nutritional stress, health, recovery, labor/motion capacity, mortality and provisional annual ageing/accident probabilities. Biological rules are game parameters, not clinical calibration. [Phase B](PHASE_B_REGIONAL_BIOLOGY.md) |
| Phase C: adaptation | Scoped implementation v0.4.3 | Independent thermal acclimatization and paid substrate familiarity, gradual acquisition/decay, finite land-work access. Supported geography only, no general skill unlocks, speedup from simply crossing hexes or inherited experience. [Phase C](PHASE_C_ADAPTATION.md) |
| Phase D: disease/age | Completed scoped disease milestone v0.4.4 | Fictional environmental and source-dependent contact illness, incubation/symptoms, susceptibility, gradual progression, temporary condition-specific protection, work/motion/fertility effects, exact case ledger. No real pathogen, treatment, full age/medical model or spontaneous epidemic. [Phase D](PHASE_D_DISEASE.md) |
| Phase E: agriculture | Scoped implementation v0.4.5 + E refinement v0.4.7 | Seasonal hand crop, distinct natural/accessible/used land, paid storage bins, protected/emergency seed reserve and paid care/allocation. Explicit method grant only. All 3 refined ten-year growing trials survive; 30-year constant-population control succeeds but growing extensions fail; multi-generation gate open. [Phase E](PHASE_E_AGRICULTURE.md) |
| Phase F: reproduction and population | Household demography implemented v0.4.8 ([Phase F](PHASE_F_DEMOGRAPHY.md)); third generation demonstrated in some trials | Mutually willing eligible adult conception, gestation and new identity, dependent work cost, exact population ledger and selective retention. Individual expectations, spacing, shared care and age-based work shape births; autonomous neighbouring-valley migration implemented in v0.4.12; general transport and full social/demographic mechanics remain open. |
| Phase G: knowledge, skills, beliefs, technology | G1–G9 scoped through v0.9.0 | Individual evidence-based cultivation and woven-storage discovery, paid teaching and slow distinct proficiency. No global grant or copied newborn knowledge. G3–G8 add conserved materials, five physical craft designs, recombination, wear, repair, contact teaching, limited barter and bounded technology history. [G3–G8](PHASE_G3_G8_TECHNOLOGY.md). G9 composes a bounded space of new variants from practiced capabilities, material properties, working problems and actual parts, recording field use independently. [G9](PHASE_G9_INVENTION.md). [Phase G1](PHASE_G1_KNOWLEDGE.md). G2 (v0.4.9) adds methods that build on others, wear, personal interest and better lessons; v0.4.10 adds personal observation, uncertain experiments and beliefs about methods. [Phase G2](PHASE_G2_LEARNING.md) |
| Phase H: psychology and relationships | Implemented v0.5.0 and v0.6.0 | Emotions, contentment, sparse directed ties and mutual consent ([Phase H](PHASE_H_MINDS.md)); making up, hearsay and shared beliefs ([second part](PHASE_H_CULTURE.md)) |
| Phase I: leadership and institutions | Player as assistant implemented v0.7.0, consolidated v0.7.1 ([first part](PHASE_I_ADVICE.md)); how camps decide is design | No functioning economy, government, law, polity, diplomacy or rival-community simulation yet. |
| Persistence / performance / UI | Working foundation, constrained | Explicit migrations through schema v23, chunked atomic IndexedDB adapter, transient local indexes, deterministic headless tests; default world measured in Chromium with software WebGL only, real GPU and phone performance not verified. Human spheres are placeholders. |

Earlier v0.7.2 verification: **269 passing Node tests**; current technology evidence is in [G3–G8](PHASE_G3_G8_TECHNOLOGY.md). see [v0.7.2 balance audit](V072_BALANCE_AUDIT.md) for the paired demographic diagnostics and [v0.7.1 consolidation](V071_CONSOLIDATION.md) for advice scaling. Earlier implementation evidence follows. Three 10-year supplied controls maintained three founders with no modeled calorie/protein/fat/water shortfall person-days (births/life events disabled). Three 3-year birth/life-event trials had five living people each (two births, no deaths); environmental illness recovered. Contact controls distinguish source-dependent acquisition from isolated sources. The previous 30-year fixed-population refinement test is not a claim of multi-generational viability.

## 4. Primary difficulty and Phase E/G1 delivery evidence

The ten-year Phase D growing-population trial (seed 20261230) starts with three founders, records five births and eight starvation deaths, ends with zero living people, and has 280 calorie, 103 protein, 95 fat and zero water shortfall person-days. All 24 environmental cases recovered; zero disease deaths. Phase B/C extended controls also failed through food/labor pressure. This is a provisional model failure mode worth investigating, not evidence that humans, this geography or all real communities cannot survive.

Population growth increases demand and dependent-care time; less productive labor and inadequate reserves cause shortfalls, which reduce health and further reduce effective labor. Inspect the existing 3-day reserve plan, finite 25 kg dry camp store, time-budgeted excursions, per-parent care costs, task assignment, explicit farm/capture capability grants and actual food composition. Do not replace this loop with free food, instant adult labor, disease immunity, accelerated adaptation, a fertility quota or a hidden population cap.

Phase E now implements the bounded improvement described in [PHASE_E_AGRICULTURE.md](PHASE_E_AGRICULTURE.md). The original ten-year farm seed reaches 10 living people from 3, 819.1 kg harvest and no modeled shortfalls; another survives with shortfalls and one fails. The 30-year extension goes extinct by year 11; no claim of generational viability. All 133 tests pass, 13 trials complete, and four older trial suites match v0.4.4. Below is the original E work breakdown retained for traceability; follow the actual E contract for completed scope and limitations.

| Proposed slice | Deliverable and gate |
|---|---|
| E-A1: diagnose baseline | Reproduce seed 20261230 and controls; instrument age/dependency, care hours, travel, available work, planned/actual harvest, stores/spoilage, allocated nutrients, soil and disease capacity. Explain causal bottleneck without changing outcomes. Compare larger seeded viable fixture groups without pretending they descended from three founders. |
| E-A2: land/production | Distinguish natural suitability, accessible area and cultivated area; quote and validate actual usable land, crop/seed, water, nutrients, effective labor, paid familiarity and harvest. No duplicate farm/pasture area, no omnipotent global adaptation bonus. |
| E-A3: tools/storage | Minimal finite tools, inputs and storage only as physically supported; account for time, material use, capacity, spoilage and access. Keep experimental grants explicitly separate from discovered methods. |
| E-A4: care and allocation | Evaluate flexible, voluntary, capacity-aware care/task allocation with a single time budget and exact dependent obligations. Prevent double-booked labor/care and investigate expected security/childbearing decisions only when the appropriate F/H seams are scoped. |
| E-A5: G integration seam | Define stable IDs and pure capability queries for a small number of known methods, skills, tools and observations; retain genuine prerequisites, avoid a giant taxonomy or technology tree. Implement minimal Phase G slice if required for E, or retain clearly labeled experimental grants until approved. |
| E-A6: acceptance | Run fixed-population controls, larger/longer growing-population and adverse-weather cases with/without method availability. Report age structure, care, labor, resource/nutrient balances, births/deaths, failures and save/replay. Demonstrate that a small community under explicitly feasible conditions can sustain itself for multiple generations, without requiring a particular growth curve. If still failing, report cause rather than forcing success. |

The baseline was reproduced and the bounded E-A1–E-A6 trial delivered; E-A3 contains paid woven storage but not a generalized tool material system, E-A4 contains simplified paid care, and E-A5 retains experimental method grants. The E-A6 multi-generation gate remains unmet. G1 now removes the experimental capability dependency for hand cultivation and woven storage: in two of three growing ten-year tests, 3 founders grow to 10 people without nutrient or water shortfalls and without a grant (706.6 / 735.0 kg crop harvest). In the original-seed 30-year extension all ten still starve by year 11. Taught successors continue producing after inventor death; 144 tests pass and 11 G1 trials complete. See [Phase G1 results](PHASE_G1_KNOWLEDGE.md). Keep earlier scenarios selectable and their persisted behavior unchanged. If a required G or F/H capability is genuinely blocking E, build a narrow approved prerequisite instead of completing an entire phase unnecessarily.

The v0.4.7 E refinement establishes combined paid excursions, retained seed and finite root regrowth, physical nutrient-aware allocation and measured yield planning. All 3 growing seeds reach 10 living at year 10 with zero modeled shortfalls; the 30-year fixed-population 20261230 control maintains all three founders with zero shortfalls and 4,313.5 dry kg harvest. Growing cases still reach extinction by years 12–14, with too few adults relative to care and food demand. See [E refinement](ECOLOGY_SUSTAINABILITY_REFINEMENT.md). Prior modes remain separate.

## 5. Long-term implementation map

**Rule: phases A–I name systems, not rigid alphabetical implementation steps.** A phase may be revisited when a real dependency becomes available. Ecology E0–E10 names the narrower ecology delivery sequence; do not confuse it with human Phase E. This map follows the strategic discussion; exact release numbers and order beyond the next scoped slice are not commitments.

| Development milestone | Systems to integrate | Readiness gate |
|---|---|---|
| Physical world and living environment | Existing grid, ecological ledger, climate/hydrology; refine geography, species/nutrients and calibrated parameters incrementally | Finite resource accounting, deterministic simulation, viable supplied and failure controls |
| Living human | A–D maintenance, G knowledge/skill/belief/method interfaces, H psychology/relationships, F care and fertility | Local observation and learning, meaningful capability/willingness, gradual experience, clear explanations and tested life outcomes |
| Founding community (first major playable milestone) | E sustainable production, household care, shelter, storage, finite tools, division of labor, individual G/H inputs, demographic feedback | A small plausible community can learn and sustain multiple generations under feasible conditions, or fail for explainable reasons; player has meaningful bounded influence |
| Multiple communities / tribes | Settlement inventory and access, migration/routes, knowledge/culture transmission, exchange, leadership, territorial and social interactions | Independent communities diverge naturally, migration reconciles population, trade reconciles stocks, shared rules apply to player/rivals |
| Early civilizations | Cities, occupations, infrastructure, markets, money, law, institutions, organized leadership, diplomacy and later conflict | Stable ownership/accounting, meaningful collective decisions and persistent institutions; conflict only with suitable terrain, logistics and validated rules |
| Industrial and advanced societies | Energy, science, tools/production chains, transport, health, economic and demographic transitions | Actual inputs, infrastructure, labor, research, logistics and environmental constraints; no mandatory historical trajectory |
| Planetary and interstellar societies (long-term aspiration) | Distributed worlds, transport, life support, settlements, migration, communications, planetary resources | Explicit feasible transport, validated destinations, conserved people/materials, scalable representation; no near-term implementation |

The current stage is the founding-community prototype, including multiple camps and bounded player advice. The next meaningful product gate is **repeatable multi-generational viability under plausible conditions**, not a release claiming a completed civilization game.

## 6. Continuing technical challenges and research backlog

| Difficulty | Why it matters / action |
|---|---|
| Physical and ecological calibration | Current weather, food webs, metabolism and disease are illustrative. Run sensitivity and disturbance/recovery controls across supported profiles; add new geography, water quality and nutrition only with actual physical mechanisms. Distinguish calibrated data from game assumptions. |
| Knowledge/skills/beliefs taxonomy | Avoid universal scores or registering every academic discipline. Use small extensible stable category/method IDs, prerequisites, contextual practice, teaching and provenance; develop breadth incrementally. Beliefs must affect choices without magically changing physical capability. |
| Population and care | Fix genuine care, resource-access and work-budget issues before increasing scale; no permanent full family tree or hidden cap. Test voluntary demographic feedback, childcare, ageing and supported migration separately. |
| Spatial scale and pathfinding | Current detail window and patch excursions represent different resolutions of the same territory. Need settlement/route access, sparse chunks and aggregate transport without duplicated land/stock or teleportation. |
| CPU, memory, persistence | Phase D reported one synthetic full day at 100/1,000/10,000 stationary actors: ~8/12/203 ms and 0.69/1.72/17.02 MB JSON; all severe food-shortfall workloads, not device or viable-settlement benchmarks. Profile moving and interacting actors and real saves; avoid per-person-per-tick full scans and all-pairs relationships. |
| Large populations and history | Near-term: explicit people with spatial queries and scheduled decisions; later compact component records and local interactions; only after tests consider multi-resolution regional/cohort state with exact identities/ledger reconciliation. 100,000 or million-person support is a goal, not a current capability or fixed tier threshold. |
| Gameplay / visual clarity | Prototype is intentionally symbolic. Provide useful decision explanations, time controls and player feedback; establish actual browser/WebGL/IndexedDB/mobile verification before claiming playability. No live deployment currently configured. |
| Cross-agent coordination | Stable contracts and verified main are source of truth. Work in small cohesive changes; don't silently change old scenarios or formulas. Document proposed vs approved vs implemented, evidence and limitations. |

## 7. How another developer should continue

1. Read [AGENTS.md](../AGENTS.md), [README.md](../README.md), this overview, [ROADMAP.md](ROADMAP.md), [PROJECT_STATUS.md](PROJECT_STATUS.md), [ARCHITECTURE.md](ARCHITECTURE.md), [GEOGRAPHY.md](GEOGRAPHY.md) and relevant domain contracts. Many older sections explain historical versions; latest release contracts govern current behavior.
2. Verify the latest main commit, package version, schema and active work before editing. Do not assume this dated snapshot remains current. Avoid overwriting concurrent changes.
3. For maintaining Phase E inspect `src/core/agriculture.mjs`, `src/core/subsistence.mjs`, `src/core/ecology.mjs`, `src/core/population.mjs`, `src/core/adaptation.mjs`, `src/core/biology.mjs`, `src/core/world.mjs` and corresponding tests/trials. Read [POPULATION_DYNAMICS.md](POPULATION_DYNAMICS.md), [POPULATION_SCALE.md](POPULATION_SCALE.md), [ECOLOGY_ARCHITECTURE.md](ECOLOGY_ARCHITECTURE.md), [PHASE_D_DISEASE.md](PHASE_D_DISEASE.md).
4. For a proposed implementation, write a short slice contract: domain ownership, inputs/outputs, units, time cadence, hard constraints, deterministic ordering, failure cases, validation and compatibility/migration. Separate the actual change from deferred improvements; ask for owner decisions on unresolved high-impact tradeoffs.
5. Run `npm run check` and relevant scripted trials: `npm run ecology:refined-trials`, `npm run biology:trials`, `npm run adaptation:trials`, `npm run disease:trials`; benchmark with `npm run ecology:scale -- --disease` as applicable. Preserve old deterministic outputs where behavior is intentionally unchanged. Run real browser tests when available and state if unavailable. Avoid exposing debug grants as normal gameplay.
6. Record measured results and any failing scenarios with reproduction commands, seed, duration, state and known limits. Update the detailed domain document, project status, roadmap and this overview's baseline/next step as appropriate. Commit cohesive scoped work, not unrelated features.

For future agents: the owner wants the foundation correct before adding breadth. Phase I’s first slice is implemented. v0.7.2 addresses nutritional rounding, numerical meal thresholds and one-way migration time; paired monthly diagnostics identify land expectations and dispersed family cohorts as key barriers without prescribing population growth. v0.7.3 implements paid extended contact and the separate experimental yield outlook. v0.8.0 implements the first material technology loop; v0.9.0 composes property-driven variants from it. Next review trial results, service life, economic costs, regional resource breadth, shelter and sustainable settlement foundations; keep failure controls and prior modes. The next Phase I slice (emergent camp decision-making) remains a separate scoped design, not permission to implement a preset government or leader.


## v0.10.0: autonomous tribes before final player identity

Owner authorized the tribal H1–H10 track (distinct from earlier minds/culture H). [Tribal evolution](TRIBAL_EVOLUTION.md) implements five founder communities, local paid discovery and interactions, political identity separate from cultural origin/kin/residence, informal influence, real material exchange, voluntary settlement splits/integration, observer and optional local advice. Existing survival and invention remain authoritative. Initial numbers are test parameters, not a population target. Continue with broader geography, longer multi-seed evidence, group resource/knowledge opportunities and measured performance; keep the final player/leader role, institutions and war separate until the owner decides.

## v0.11.0: physical divergence and local exchange

[Regional geography and exchange](REGIONAL_GEOGRAPHY_EXCHANGE.md) introduces five physical temperate lowland profiles with local weather, common substrate lookup and conserved stock transactions. Independent regional flags allow matched experimental controls, and all old saves retain their rules. Contacts can buy or barter tiny raw/food lots with actual need, local reserve, voluntary willingness and time gates; successful or attempted exchanges create dated local evidence, not an omniscient market. Continue by diagnosing adverse-region viability and actual trade costs, then broaden physical subsistence, shelter, water/transport and material opportunities. Do not use fixed tribes, geography bonuses or extra resources to guarantee victory.

## v0.12.0: local productive ecology

[Experimental settlement economy](SETTLEMENT_ECOLOGY.md) adds physically constrained freshwater, woodland, consumption and productive capital. It begins to distinguish local food/material work and access to trade, without preassigning roles or populations. The older default remains because the experimental larger group trials show deterioration. Diagnose subsistence and capital affordability before advancing to permanent jobs, city buildings, wider world/coasts or political institutions.

### Q-track handover (2027-01-02)
See [Q2 implementation and Q2–Q7 gates](ENVIRONMENTAL_RESILIENCE.md).
Keep Q1 with Claude. Realized histories may diverge across intentional mechanic
revisions; deterministic replay of the same rules and seed remains necessary.
Do not select population outcomes or schedule historical milestones.

Q3's first experimental slice is [regional food aid](REGIONAL_AID.md);
the remaining economic and society milestones remain open.

The [Q3–Q7 cooperation/agency slice](COOPERATION_AND_AGENCY.md) links
local outreach, voluntary councils, intertribal relations, physical technology
and player proposals. It remains opt-in with mixed stress-trial evidence.

### Current default (v0.20.0)

The default world is the v0.19.0 foundation with the corrections in [NEIGHBOURS.md](NEIGHBOURS.md).

### Early tribal foundation (v0.19.0)

The experimental scenario adds local mutually beneficial barter, accountability
for actual council work, conditional bilateral compacts, earned physical
water vessels, and welfare-based objectives. See [TRIBAL_FOUNDATIONS.md](TRIBAL_FOUNDATIONS.md)
for numerical trial evidence, limitations and full next gates. Do not mistake
controlled conditions for spontaneous evolution or the experimental milestone
for default-ready balance.
