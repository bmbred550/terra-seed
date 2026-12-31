# Modular human simulation — integration plan

Status: wider proposed architecture, 2026-12-30. Phase A is implemented in v0.3.1; see [PHASE_A_DECISIONS.md](PHASE_A_DECISIONS.md) for the actual module interfaces and scope. Remaining slices are design only. [HUMAN_SIMULATION.md](HUMAN_SIMULATION.md) records the owner's explicit requirements H-01–H-08 and separates them from proposed mechanics. Existing engineering contracts in [ARCHITECTURE.md](ARCHITECTURE.md), [GEOGRAPHY.md](GEOGRAPHY.md) and [../AGENTS.md](../AGENTS.md) still govern all changes. Names and interfaces below are illustrative until implemented, not files that currently exist.

## Verified baseline (main at 9e0ae543)

- `src/core/world.mjs`: schema v3 JSON, `createWorld`, validated `dispatch`, `step`, `expandWorld`, save migration and validation. Movement each 0.25 s; ecology then survival every 240 ticks (one simulated minute). The world has three identified human markers, clans, terrain cells, climate and bounded events.
- `src/core/survival.mjs`: need meters, `observeHuman` detached observations, auto/eat/drink/rest/observe intents, deterministic priority decisions and atomic supply depletion in stable ID order. Existing policy is a placeholder for ability/willingness, not a calibrated decision model. No mortality or reproduction.
- `src/core/geography.mjs` and `grid.mjs`: seeded flat grassland profiles, stable tile IDs and topology, polygon-based tile lookup, seams and boundaries. Geography is canonical, not actor knowledge; expansion preserves existing data. Legacy square saves stay square.
- `src/core/clock.mjs`: wall-clock adapter; all new simulation logic must use simulated elapsed time. The renderer and UI remain presentation and command adapters.

Keep all of this behavior unchanged until a milestone specifically replaces a part and supplies regression tests. No new fields, schema bump, dependencies, or runtime changes are made by this documentation change.

## Module ownership (proposed)

| Domain / candidate module | Authoritative ownership | Reads / interfaces | Output and boundary |
|---|---|---|---|
| World coordinator (existing world.mjs) | Identity allocation, execution schedule, mutation/validation, serialization | Domain updates and validated commands | Applies committed changes/events; no renderer access |
| Geography & grid (existing) | Canonical physical/topological facts | Tile ID, position, local profile, spatial queries | Read-only facts to other domains; no fabricated deposits |
| Survival (existing, extend incrementally) | Need meters, consumption requests, rest | Observations, accessible finite stocks, biology capacity | Validated consumption/rest; no independent death or birth logic |
| Decision (implemented src/core/decision/) | Candidate generation, ability/willingness assessment, intent selection | Observations, needs, skills, tech access, health, beliefs | Action proposals and blocking reasons; no direct resource mutation |
| Biology (partial implementation biology.mjs) | Age, health, deprivation, injury, alive/dead state, effective capacity | Need changes, disease effects, external hazards, simulated duration | Capacity and terminal transitions; no decision policy |
| Disease (future disease.mjs) | Exposure/condition records, progression/recovery, hazard modifiers | Age/health, contact/environment, relevant adaptation | Health/fertility/productivity effects exactly once; biology resolves mortality |
| Reproduction (future reproduction.mjs) | Eligibility assessment, pregnancy records and scheduled outcomes | Validated consenting adult interaction, health/fertility, time | Conception and birth request; coordinator allocates identity and validates placement |
| Adaptation (future adaptation.mjs) | Experience and familiarity by geography/profile | Tile match, lived experience, relevant skills/practice | Contextual hazard and usable-land modifiers; no alteration of canonical geography |
| Agriculture (future agriculture.mjs) | Land-use allocations, crops, growth/harvest records | Tile area, soil/water, season, labor, technology, adaptation | Finite outputs, resource ledger entries; no free stock generation |
| Inventory/resource layer (future) | Item/stock quantities, transfers, durable tools | Validated production/consumption/transfer actions | Atomic reservation/transfer and conservation; not yet present beyond tile supplies |
| Skills (future skills.mjs) | Individual proficiency/learning | Practice, instruction, local experience | Skill changes and competency queries |
| Technology (future technology.mjs) | Methods, prerequisites, known/accessed knowledge | Experiments, tools and inputs, teaching | Reproducible capability queries; no unlock by age alone |
| Beliefs (future beliefs.mjs) | Individual preferences and beliefs, later social transmission | Experience and social interaction | Willingness evidence; no mutation of physical capability |

Use small pure queries and deterministic domain reducers/writers rather than an all-knowing NPC object or import cycles. Module names do not require a separate file for every domain in the first slice. Domain ownership describes who validates/writes the authoritative state; derived outputs should be computed on demand or cached with explicit invalidation, not independently mutable copies. Share stable IDs, not references that cannot survive JSON serialization.

## Conceptual data extension seams

Preserve `world.humans[].id`, clan, position, radius and movement state. Add components only as implemented in a new schema version. Candidate data (not a migration now):

- Human: needs (existing), biology and life status, skills, beliefs, geography-specific experience, known methods, inventory references; parent/child IDs if births are enabled.
- Tile: geography (existing), ecology/storage quantities (existing), future crop/use allocations and physical improvements keyed by tile ID; maintain authoritative available area and finite resources.
- Shared knowledge: stable method IDs, prerequisite IDs, holder/location/access references; actual tools remain physical inventory/infrastructure records.
- Disease and pregnancy: stable record IDs, participant references and simulated times, status and provenance. Distinct from marriage.
- World: persisted PRNG state (versioned algorithm, seed and state), monotonic entity/record allocators, explicit domain schedules, bounded diagnostic events. Existing 200-event window cannot be authoritative storage for ancestry, disease or pregnancy.

Validate referential integrity, ranges, units, allocation limits, lifecycle status and unknown/unsupported states at the save boundary. Add explicit migrations from v3 and preserve original v1/v2 migration semantics, position, supplies and tile topology. Do not fabricate founder ages/sexes or histories in existing saves without an agreed policy. Avoid renumbering IDs on death, expansion or load. Historical identities may require separate records so live collision loops do not include the deceased.

## Proposed scheduling and data flow

Keep the existing 0.25 s fixed tick and minute update for the current prototype. Future cadences for disease, agriculture, ageing, beliefs, skill and knowledge are undecided; slow systems should not run every physics tick. Give all probability inputs explicit elapsed-time units. Prototype minute meters remain illustrative; an accelerated clock for long demographic times must not accidentally change risk or resource semantics.

At a relevant scheduled boundary, the following is a candidate order to test before adopting:

1. Advance movement/time and update due environmental quantities from canonical tile state.
2. Read immutable snapshots/local observations; advance due biological needs and disease progression, derive effective health/capacity. Resolve any due terminal transitions before admitting actions by deceased actors.
3. Enumerate action candidates, evaluate ability and willingness separately, select feasible intentions with explicit deterministic tie-breaks.
4. Resolve commands and shared resource contention in stable order (or a separately specified deterministic fairness policy). Revalidate resources, opportunity and life status, commit transfers and record outcomes. No side effects on rejection.
5. Apply due production, exposure, injury, reproduction, recovery and learning effects with a single writer per domain; biology resolves any remaining death transitions exactly once, then coordinator checks due birth outcomes/placement. Defer newly learned capability until a defined next decision boundary.
6. Publish detached inspector data and bounded events. The renderer never advances state.

Order rules are consequential: the current ecology→survival order and stable ID consumption must remain until deliberately revised. Define whether a resource obtained at a boundary can avert death at that same boundary, how simultaneous hazards are attributed, and how pregnancy and death interact. Avoid double-applying elapsed time when a domain is split into pre/action/post stages. Newly born/dead IDs must not cause unstable iteration. No hidden event scheduler, random draws, or wall-clock state in renderer.

Example causal loop: geography → local opportunity/exposure → individual adaptation → ability/hazard; skills and tool access → ability; beliefs → willingness; needs → motivation and health; decision → validated action → real resource transfer / practice; agriculture → food stock → health and future action. Social institutions emerge from interactions later rather than driving a fixed progression script.

## Diagnostics and scalability

Expose compact explanation records keyed by actor and action: simulated time, observed target, relevant constraints, ability/willingness contributions, chosen/failed outcome and effect sources. For deaths record cause and simulated time once; for births record parent references and outcome. For production report area, inputs and outputs/sinks. Avoid logging every individual every physics tick; keep bounded summaries. Store long-lived state separately from transient diagnostics.

All randomness must be deterministic and replayable, with saved RNG state and a declared stable sampling order. Distinguish scenario/coordinate hashing (existing) from event randomness; adding unrelated tiles should not reroll existing geography. Tests should pin seeds, compare resumed and continuous runs, and inspect invariants. No runtime LLM, external API or per-agent generation. Start with a few individuals and small grids; spatial indexes, scheduled cohorts and aggregation are future performance work and must preserve individual outcomes where simulated. No claim that the current grid can run a civilization at scale.

## Incremental delivery gates (proposed backlog)

Integrate with [ROADMAP.md](ROADMAP.md), not a parallel competing roadmap. No full simulation implementation in one change.

| Slice | Narrow outcome | Gate before proceeding |
|---|---|---|
| A — Decision seam (H-01, implemented) | Document/refactor candidate evaluation around current eat/drink/rest/observe without changing defaults; isolate ability and willingness | Existing outcomes, movement, manual intent and conservation intact; feasible but unwilling and willing but infeasible cases tested |
| B — Survival/health (H-02, H-04, implemented) | One controlled deprivation and recovery mechanism, basic life status, external hazard interface | Supplied vs deprived controls, terminal transitions, ID and occupancy semantics, valid v3 migration |
| C — Geography and adaptation (H-03, H-08) | Prerequisite spatial ecology work, bounded experience in supported profiles and contextual effects | Shared tile facts, no rerolled expansion, different profiles yield explainable contextual result; no unmodeled biomes claimed |
| D — Disease/age (H-03, H-06) | One illustrative condition with age/exposure risk and health/fertility effects | Seeded repeatability, time-unit consistency, recovery and zero-fertility checks, no duplicate death |
| E — Agriculture (H-07, H-08) | One crop and constrained land/labor/input/output loop on viable expanded test habitat | Area/resource conservation, profile-sensitive usable land and production; no free food |
| F — Reproduction (H-05, H-06) | Biological interaction, probability, gestation/outcome and newborn identity independent of marriage | Adult eligibility, mutual willingness, no conception at zero fertility, save/load, no overlapping/off-map/new ID duplication |
| G — Knowledge & beliefs (H-01, H-08) | Practice/teaching and one method/tool prerequisite; simple conflicting belief effect; experiments later | Distinct skills, technology and belief state, no calendar unlocks, different choices with same capability, no free materials |

A can be done without spatial expansion; B–G require chosen scope and controlled fixtures. The existing roadmap places spatial ecology before broad living individuals and knowledge. Resolve whether reproduction or agriculture comes first based on viable habitat and available resources; the table is a dependency guide, not owner approval to implement all of it. Actual combat, natural disasters, institutions, genetics, large populations and production economies remain deferred beyond validated prerequisites.

## Open decisions for the owner / future design review

- Simulation scale: initial fixture vs actual habitat, simulated duration and time acceleration, founder demographic fields and migration defaults.
- Ability/willingness representation, refusal/manual-control rules, learning and prioritization, chance vs deterministic selection and contention fairness.
- Biological calibration, deprivation/recovery thresholds, disease/exposure definitions, age and fertility risk curves, and terminal-event priority.
- Reproductive eligibility, gestation/childcare and blocked births, population/kinship records and lineage data retention.
- Environmental profile granularity, acclimatization vs learned skills, natural vs accessible area, crop inputs, water accounting and improvement rules.
- Knowledge sharing/access, loss, cultural influence, performance target and exact event/RNG schema.

Before a slice, write its exact data ownership, units, state invariants, validation, migration, tests and scope in a short design note. Run `npm run check` for implementation changes; verify actual browser rendering when touched and available; document limitations and update project status. Do not silently promote proposed formulas to approved requirements.

The earlier baseline and proposed schedule describe the wider future model. The actual Phase A schedule retains ecology then survival; no biology, disease, reproduction, agricultural or belief state was introduced.

Phase B is implemented; see [PHASE_B_BIOLOGY.md](PHASE_B_BIOLOGY.md) for actual schedule, state, deterministic damage and migration. Future H (psychology/relationships) and I (leadership/institutions) are documented in [PSYCHOLOGY_RELATIONSHIPS.md](PSYCHOLOGY_RELATIONSHIPS.md).

## Population dynamics refinement

[POPULATION_DYNAMICS.md](POPULATION_DYNAMICS.md) supersedes any assumption of permanently retained complete ancestry. Future population accounting must reconcile births/deaths/arrivals/departures; archive only required references and relevant history, with exact aggregate rollups. Model resource and voluntary demographic feedback before scaling reproduction. No runtime changes.

Phases B–D now have scoped regional implementations in [PHASE_B_REGIONAL_BIOLOGY.md](PHASE_B_REGIONAL_BIOLOGY.md), [PHASE_C_ADAPTATION.md](PHASE_C_ADAPTATION.md) and [PHASE_D_DISEASE.md](PHASE_D_DISEASE.md). The earlier design table describes dependency gates, not a claim that the full wider systems are complete. E10 and the early reproduction slice already exist experimentally; Phase E should refine agriculture and address the measured growing-population labor/food bottleneck.


Phase E now has a scoped implementation: [PHASE_E_AGRICULTURE.md](PHASE_E_AGRICULTURE.md) covers seasonal fields, finite cultivation and paid storage, protected planting inputs and exact pooled care time. Ordinary discovery and tool infrastructure require a dedicated Phase G slice; the Founding Community viability gate remains open.


G1 is implemented in v0.4.6: [PHASE_G1_KNOWLEDGE.md](PHASE_G1_KNOWLEDGE.md). Distinct individual method, skill, observations, physical inputs and contextual adaptation replace experimental grants for two methods in the new mode. Beliefs and complex tool chains remain unimplemented; no change to earlier reproductive or psychological policy. The first viable-community gate remains open.

### v0.4.7 E refinement

See [ECOLOGY_SUSTAINABILITY_REFINEMENT.md](ECOLOGY_SUSTAINABILITY_REFINEMENT.md) for actual new mode. Resource/regrowth and completed-season counters remain ecology-owned; mixed paid excursions and actual food composition remain subsistence-owned; observed yields guide agriculture planning without changing biophysical yield. F voluntary expected security remains separate, as do G1 study/skill, adaptation and physical tools.
