# Human simulation — design requirements and proposed mechanics

Status: design specification, 2026-12-30. Applies to Terra Seed after v0.3.0. No executable behavior or schema changes are authorized by adding this document.

Read [ARCHITECTURE.md](ARCHITECTURE.md), [GEOGRAPHY.md](GEOGRAPHY.md) and [SIMULATION_MODULES.md](SIMULATION_MODULES.md) for existing contracts and future integration.

## 1. Decision record

The following requirements come directly from the project owner's design in the World game conversation. They are approved design direction, not a claim that the features exist today.

| ID | Owner requirement |
|---|---|
| H-01 | A human's decisions depend on both ability and willingness. Skills and technology affect ability; beliefs affect willingness. |
| H-02 | Humans can die when basic needs are not met, including food, water and energy. |
| H-03 | Disease can cause death; disease-related risk increases with age and unfamiliar geography. |
| H-04 | External forces can kill humans, including war, murder and natural disasters. |
| H-05 | Birth occurs probabilistically as a consequence of sexual intercourse, independently of marriage. |
| H-06 | Disease can disable fertility, reduce productivity and increase mortality risk. |
| H-07 | Arable land increases food production. |
| H-08 | High adaptability to a particular geography increases arable land usable there and reduces disease in that geography; it can potentially enhance skills and technology. |

Existing project principles also remain binding: simulate individuals and environment under explicit bounded rules; no runtime LLM, fixed historical ages, omniscient actors or gratuitous systems; preserve stable entity IDs, local knowledge, deterministic ticks and additive geography. The 1 m² hex and three markers are a mechanism fixture, not a viable population or an anatomically scaled habitat.

**Proposed, not approved as exact mechanics:** ability/willingness scoring, health and immunity components, deprivation thresholds, fertility and gestation details, cause-specific hazards, acclimatization/learning models, the distinction between natural/accessible/cultivated arable land, knowledge transmission, and the module/cadence proposals below. Exact numeric parameters, demographic assumptions, data models and milestone order need review and tests before implementation. This record deliberately does not adopt a fixed technology tree or demographic target.

## 2. Decisions (H-01)

For a candidate action, maintain independent concepts:

- **Ability:** can the actor perform it? Relevant skill, accessible technology/tools, physical health, energy, material inputs and valid local opportunity affect this. A hard prerequisite (e.g. unavailable tool, invalid path or insufficient resources) cannot be bypassed by a high skill.
- **Willingness:** does the actor choose to perform it? Beliefs, needs, goals, preferences, experience and anticipated consequences can favor or oppose the action. Belief must not be encoded as physical incapacity. Conflicting beliefs and needs can be represented later; no fixed religion or cultural identity is required.
- **Execution:** local observation supplies candidates; a deterministic policy evaluates ability and willingness, ranks competing feasible actions and issues validated attempts. The world rechecks actual resources and conditions on execution, since multiple agents can compete.

Proposed evaluation output: action type and target ID, feasibility + blocking reasons, ability and willingness scores if useful, relevant evidence and expected cost/benefit. A bounded product A × W is one illustrative scoring option, not an accepted formula or requirement for stochastic actions. A no-op or observation can be a valid choice. Keep player intent, actor willingness, execution validation and success separate; manual intent does not magically confer capability. Decide explicit player-control semantics before introducing belief-based refusal.

Example: an experienced hunter may choose not to hunt because of a belief; a novice can want to hunt yet lack the required skill or tool. A hunter in an unfamiliar biome may possess general skills but lack local knowledge. Record which constraint mattered rather than presenting an unexplained outcome.

## 3. Biological needs, ageing and death (H-02–04, H-06)

Current v0.3 hunger/thirst/energy values are illustrative bounded scores, updated each simulated minute. They do not model nutritional reserves, water balance, disease, age, injury or death. Keep them compatible until a specific migration is approved.

Proposed separate biological state: time since birth / age, nutrition and hydration, recoverable energy/fatigue, health and injuries, disease conditions and exposure history, fertility state, alive/dead status and cause record. Define physical units, range and update intervals per field; distinguish health, symptom severity and productive capacity.

- Deprivation: sustained lack of food or drinking water, or prolonged inability to recover energy, can become fatal. Ordinary fatigue should first limit action and trigger rest; a single low energy meter reading should not itself imply immediate death. Exact deprivation and recovery thresholds are undecided. Real resources, not free meter resets, must satisfy food/water needs.
- Disease/age: disease hazard should be affected by exposure, susceptibility, age and relevant local adaptation. Higher age is a risk trend, not a fixed death age; avoid inventing clinically calibrated rates. Disease can be temporary or persistent, affect health and usable work capacity, and possibly reduce fertility to zero. A disease's effect profile determines severity and recovery rather than a universal multiplier. Local adaptation lowers relevant hazard, not guaranteed immunity; unfamiliar geography is a proxy for exposure and lack of acclimatization or local practice, not a magical penalty for crossing a tile seam.
- External causes: accept documented validated hazard or injury events (e.g. disaster or future combat) from their own systems. Biology determines survival/death and does not implement fighting or disaster generation itself.
- Proposed stochastic model: use cause-specific risks in explicit simulated time units with seeded, persisted RNG; for a constant hazard per unit time, p = 1 - exp(-hazard × elapsed time) is one option. Do not apply a yearly probability every tick, double-count the same cause or sample risk for already dead humans. Exact distributions, competing risks, ageing curves and disease catalogs are unresolved.
- Death is a single terminal transition. Stop pending actions, movement, consumption, learning and reproduction by the deceased; retain stable identity and cause/tick for future lineage/records. Define how belongings, pregnancy, clan membership, physical occupancy and historical display are handled without duplication. Do not recycle IDs. Decide explicit dead-entity storage and migration semantics before coding; the current movement/validation assumes all entries in humans are active markers.

Acceptance scenarios: sufficient supplies and rest avoid deprivation deaths in a controlled run; failed access cannot create nourishment; prolonged deprivation can kill; risk increases under otherwise equal high-age or relevant unfamiliar exposure; illness reduces productivity and can disable fertility; an external hazard can cause death; death is emitted once and remains terminal across save/load. Test randomness with fixed seeds or known mocked draws and controlled risk comparisons, not flaky one-run frequency assertions.

## 4. Reproduction and population (H-05–06)

Reproduction is a biological mechanism independent of marriage. Marriage may later develop as a belief, custom or institution, never as the switch enabling biological conception.

Proposed event chain: a valid, mutually willing adult interaction between eligible living individuals → probabilistic conception based on reproductive eligibility and effective fertility → gestation progression and pregnancy outcomes → birth of a new individual with a new stable ID. Keep interactions abstract/non-graphic; no visual sexual simulation. Health, age and disease can modify fertility; severe conditions can disable it. Pregnancy, birth probability, pregnancy loss and dependent care are proposals, not yet calibrated or implemented. Do not infer founder sex, age, fertility, pregnancy, genetics, relationships or population viability from the three current markers.

Separate interaction/consent validation from conception; no automatic pairing solely from proximity or clan. No birth from marriage without conception, or from invalid/dead/ineligible participants. A scheduled birth must execute once and allocate identity atomically. Specify how to place a newborn in a valid location without overlap, and what happens if the test world lacks room or a caregiver; do not silently spawn outside its perimeter. Support parent IDs independently of clan and marriage status; adoption/kinship/inheritance systems are later work.

Acceptance scenarios: eligible unmarried participants can conceive at a nonzero configured probability; marriage alone does not generate a birth; disease-imposed zero fertility prevents conception; fixed randomness reproduces outcomes; pregnancy/identity survives serialization; newborns have unique IDs and no invalid positions. Define and test blocked placement, death during pregnancy, and duplicate-event prevention before enabling births.

## 5. Geography-specific adaptability (H-03, H-08)

An individual or population can be well adapted to one environmental profile yet poorly adapted to another; do not assign one universal adaptability scalar or treat cultures as intrinsically superior. Adaptability should be grounded in shared canonical tile facts (climate, biome, substrate, hydrology, local hazards), not tile labels alone.

Proposed model separates:
1. Individual experience/acclimatization in a relevant environmental profile, including exposure duration and transferable familiarity.
2. Learned local survival and productive skills, as distinct from the ability to access a specific tool or method.
3. Shared practices/knowledge and material technology that mitigate environmental limitations.
4. Possible long-term biological adaptation only if heredity/genetics are explicitly scoped later; no instant innate change from moving.

Adaptation must not instantly turn unrelated geography into familiar geography. Repeated experience or teaching may improve familiarity and effective skill or open opportunities for experiments, but does not award arbitrary tech unlocks. Disease reduction should be exposure-specific and bounded. Track the provenance of each contribution to avoid rewarding the same knowledge twice in both skill and adaptation.

## 6. Agriculture, land and food (H-07–08)

Proposed distinctions, all in m² per tile or explicit aggregates:

- Natural arable area: land physically suitable for particular crops under actual soil, slope, water, climate and seasons.
- Accessible arable area: land that humans can cultivate using their adaptation, knowledge, labor, tools, water access and infrastructure. This can rise through appropriate techniques; adaptation alone does not change underlying soil/geology or create water.
- Cultivated area: land humans choose to cultivate and actually allocate labor/resources to.

All areas must be nonnegative and no single-use plot can exceed the physical tile surface (currently 1 m²); cultivated area ≤ accessible area. Natural area is a reference baseline, not a universal upper bound on accessible area after validated physical improvements (e.g. irrigation). If inaccessible land becomes productive, specify the physical improvement or knowledge/access change. Avoid duplicating the same land across households or crops in the same interval. Keep geography descriptors, changing soil/ecology quantities, management and actor knowledge separate.

Proposed production pipeline: allocate usable area and validated inputs → crop growth constrained by water, nutrients, weather, crop and time → harvest with labor/tool capacity → finite edible food stock → consumption, spoilage or trade. Area raises potential output under other equal conditions; zero labor, water or other critical inputs can still yield no food. Seed, crop growth, nutrient cycles, sustainability and seasonal calibration are future scopes. Grass biomass is not rations; soil water is not potable water. Current starter supplies cannot be regenerated by expansion.

Acceptance scenarios: more cultivated suitable area increases attainable harvest under otherwise identical conditions; locally adapted workers with suitable methods can use additional land without exceeding physical bounds; labor, crop and input constraints are respected; harvest and consumption reconcile their sources and sinks; no unsupported crop growth from a biome label.

## 7. Skill, technology and beliefs (H-01, H-08)

| Domain | Proposed ownership and behavior |
|---|---|
| Skill | Individual, task-specific proficiency; practice, instruction and relevant experience may change it. Effective ability also depends on health and materials. |
| Technology | Knowledge of a reproducible method and available physical tools/infrastructure are distinct. Methods may be discovered, tested, taught or lost if no surviving accessible record/teacher remains. An unlocked label is not sufficient to execute an action. |
| Belief | Individual attitudes/preferences and possible later shared culture. A belief affects willingness and may be influenced by experience/social transmission, but never substitutes for physical capability. |
| Adaptability | Geography-specific familiarity and usable practices; feeds relevant hazards and productive capability, not a universal tech bonus. |

Discovery and knowledge transmission are proposed future systems. Require prerequisites, observations, effort and resources for experiments rather than mandatory calendar unlocks. Distinguish shared clan knowledge from what a particular person knows and can access. Do not predefine civilization outcomes or conflate belief with technology; identical environments can yield divergent histories.

See [SIMULATION_MODULES.md](SIMULATION_MODULES.md) for proposed integration contracts, staged tests and open decisions.

## Subsequent owner-approved refinements

Phase B is implemented in [PHASE_B_BIOLOGY.md](PHASE_B_BIOLOGY.md); older descriptions of no mortality are historical. The owner also agreed the separate psychological, satisfaction and directional relationship design, including possible consensual encounters between strangers. See [PSYCHOLOGY_RELATIONSHIPS.md](PSYCHOLOGY_RELATIONSHIPS.md) for the distinction between intimacy, consent, biological fertility and abstract non-interactive harm consequences. No reproduction or psychological code is introduced.

## Population feedback and retention refinement

The owner clarified that complete permanent genealogies are not required. Keep active kinship and meaningful historical information, and allow future deterministic pruning of obsolete unreferenced records; no ID reuse and no runtime/schema change until separately scoped. [POPULATION_DYNAMICS.md](POPULATION_DYNAMICS.md) specifies proposed causal population pressures, voluntary reproductive choices, regional migration and far-future off-world migration.
