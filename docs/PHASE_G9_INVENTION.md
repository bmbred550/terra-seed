# Phase G9 — composition-driven invention foundation (v0.9.0, schema 26)

Approved 2027-01-01: build the generalized mechanism before implementing more content (fire, shelter, pottery, fishing or renewable wood). The original G3–G8 five craft designs remain possible. New normal worlds enable `regionalInvention` above `regionalTechnology`; older schemas load with the new flag **off**, retaining their historical rules. The scenario selector provides **Material technology (v0.8.0 rules)**, plus the earlier v0.7.3 contact and yield controls. No backfilled goods, principle mastery, calendar unlock, population target, productivity or ecology calibration.

## What is a generalized invention in this release?

A bounded **functional design grammar**, not a hard-coded recipe for each outcome or an unrestricted physics/AI inventor. It composes reusable head, handle and joint primitives from the existing stone, wood and fibre properties. Candidate enumeration does not confer awareness, knowledge, skill, physical goods or a reason to invent. At the same simulated date, different people/camps may work on different designs, never discover them or lose them again. The twelve candidates are an engineering scope limit for this experiment, not twelve scheduled advances or twelve independent scientific principles.

| Layer | Implemented | Evidence or boundary |
| --- | --- | --- |
| Need | Cutting/plant handling (seed gathering and bin making); loosening soil (root gathering and sowing) | Record actual paid productive transaction hours; not dates or abstract research points. |
| Principles | Cutting, shaping a rigid shaft, binding | Personal prior-day knowledge of a base method **and** paid manufacture (0.8/1/0.9 h), or actual tool use (4 h for cutting/shaping). Instruction alone is not hands-on material evidence. |
| Material constraints | Surface stone hardness, deadwood rigidity, fibre flexibility | Screening eliminates candidates that cannot meet modeled requirements. No discovery of new raw materials in this release. |
| Construction | Edge/point, compact/extended wooden handle, single/double fibre joint | Actual components and additional wood are consumed. Equations derive construction labor, quality fit, service life and function-specific effects; no individually authored recipe for each generated combination. |
| Prototype | Individual evidence, willingness, skill, materials, spare time and uncertain manufacture | Existing G3–G8 physical writer; real spent inputs on success or failure. |
| Field evidence | A working specimen can be borrowed for actual gathering, sowing or bin building | Two productive service hours in a camp produce a dated field-tested milestone. The modeled equivalent benefit is logged separately from maker knowledge. Unproductive work does not prove a design. |
| Adoption | Observed local task pressure, real stock, first-hand experience, actual measured use and wear | A purpose-based stock target rather than a quota per candidate. Known useful designs are reproduced; low observed benefit or high turnover can motivate alternatives. |
| Transmission | Existing paid lessons, witnessed objects, real exchange, migrant knowledge and local retention/loss | No global discovery grant, no disembodied archive teacher, no unseen remote knowledge. |

## Design grammar

`src/core/invention.mjs` contains the independent deterministic primitives, material suitability checks and evidence queries. The old recipe registry is unchanged for earlier modes; the new mode compiles candidate recipes from the grammar and validates by stable canonical design IDs:

```
design:<purpose>:<head>:<handle>:<joint>
```

- Purposes: cutting and digging (two existing pairs of productive applications).
- Head: stone cutting flake (hardness ≥ .7 for cutting, ≥ .35 for digging) or shaped wooden point (digging only); head material and geometry produce different outcomes.
- Compact/extended handle: 320/680 g real wood; extended reach has higher leverage but lower precision.
- Single/double joint: one/two actual cordage objects; flexible joint stability is a function of the drawn component count and leverage load. The longer single-bound handle has a stability penalty; the double joint costs more, may fit better and lasts longer.

This yields 4 cutting and 8 digging combinations, automatically excluded if material-property constraints fail. `generateDesigns` is pure and deterministic; setting stone hardness below required thresholds removes stone-assisted designs, lowering fibre flexibility below the joint threshold rules them all out. New material/use domains must supply validated physical transactions and principles, then extend the grammar instead of manually listing all combinations. Do not present the coefficients as experimentally calibrated biomechanics.

## Discovery and verification transaction

The existing day scheduler pays care and subsistence before discretionary craft. `wearTool` is called only from trusted actual productive transactions; in G9 it also records the actor's work problem even if no tool is available. Problem evidence is productive equivalent hours (paid hours × actual obtained fraction), accumulated under the four applications. A candidate experiment needs at least 40 accumulated productive hours for the purpose and at least 32 additional hours since the individual's previous attempt for that purpose. These are provisional **experience** requirements, not scheduled ages; a gap of elapsed days alone cannot grant eligibility. Base material practices, prior-day method prerequisites, health, food, willingness, time, actual stock and component presence are all rechecked in the writer.

The local planner considers only living eligible people, their actual productive work and practiced principles, shared local goods and local experiment/use history. It ranks reach versus control by the actor's real task mix, familiar construction experience, actually available stock and previous failed attempts. It does not inspect future prototype quality or rank formula-derived productivity as if that were NPC omniscience. Repeated wear of single-lashed tools can motivate a double-lashed experiment after additional real work; doing this is still optional. One generated-tool pool per purpose (modest population-scaled target) prevents stocking each undiscovered variant. It does not require all designs to appear.

Discretionary generated craft is considered inside the existing one-craft-action daily pass after maintenance and before legacy replenishment (not additional work days). It is gated by a small illustrative local economy budget: 5.5% of accumulated actual productive application hours minus generated effort, with sufficient room for the attempted craft session. Preparation of an actually missing component invokes the existing paid base maker/collect writer, one session at a time. At most one local project reserves existing distinct goods, for at most 14 days; reserved goods remain in the mass ledger but are not loaned for other work, consumed by other recipes or exchanged. Death, departure or expiration releases their physical reservation during daily reconciliation. No physical stock is duplicated. Generated construction, preparation and repair are tracked in the camp and per-design effort ledger; travel and instruction are separately paid through existing ledgers. After at least three specimens made, two worn-out items and real productive field evidence, a design whose observed equivalent benefit is below 80% of charged effort becomes unattractive for repeated autonomous manufacture. This provisional decision criterion is not guaranteed profitability and may change as further use accumulates. Knowledge and remaining goods are retained. The budget is a planning guideline, not a hidden stock, research currency or hard ceiling on repairs. A prototype consumes physical parts even on failure. Repeated cordage slots must refer to distinct objects, and the exact complete assembled mass is checked by save validation.

A successful functional workshop test grants *manufacture knowledge*, not demonstrated real-world productivity. A useful unverified item is eligible for a bounded field loan on a matching actual productive action, and wears by actual usage. Once two productive service hours accumulate locally, a first `field-tested` event is recorded. This is observed successful game use, not scientific proof of superiority. `fieldBenefitHours` is the same modeled equivalent-work estimate used by G3–G8, not a causal productivity measurement. Existing land/crop stocks, energy, service life and time remain authoritative. Failed/weak prototypes may survive or be discarded by normal outcomes; no calendar, hidden material grant or forced upgrade.

## State, testing and history

Personal state adds a sparse-method-compatible `technology.invention` ledger: productive hours by application and attempt watermark by purpose. Evidence of a practiced principle is derived from prior-day individual knowledge and existing work/tool hours. A newborn starts with neither method knowledge nor work evidence. Camp state adds aggregate actual work and design effort, an optional bounded project with real reserved component IDs, plus generated-method counts for productive field hours, equivalent benefit, charged effort and first field-tested day. Goods still have globally unique IDs, exact integer-gram mass, maker/first-day labels, bounded quality and service. Older G3–G8 goods remain compatible and all other modes reproduce. New validators reject designs in legacy modes, unknown canonical IDs, inconsistent part mass, invalid reservations, impossible/negative field or work records, inconsistent aggregate and per-design effort and attempt watermarks beyond actual accumulated work.

The normal UI presents **Practiced capabilities**, actual design work, known/attempted composed designs, their physical parts/material, current project, actual effort, estimated equivalent benefit and field-test history in the existing technology panel. The inspector shows individual principle practice and problem work. Unattempted generated combinations are omitted from the method list. Annual bars scale dynamically to the number actually recorded. Field-tested events use the bounded history/first milestones. The observer-facing UI is not a simulation information source.

```sh
npm run check
npm run technology:trials -- 1 60 invention normal 9
npm run technology:trials -- 2 60 invention normal 9
npm run technology:trials -- 3 60 invention normal 9
npm run technology:trials -- 20261230 60 invention normal 9
npm run technology:trials -- 2 60 tech normal 9
npm run technology:trials -- 2 60 invention drought 9
```

The same trial runner exports per-generated-design first-day, living holders, failures, production, lessons, local losses, productive field hours, modeled benefit, and first field proof, plus civilization population and nutrition checks. Annual balance and byte-identical save/reload gates stay active. A 60-year run is an emergence/retention test, not a claim of archaeological pace or long-run population calibration. Four normal seeds cannot prove resilience. New variants can displace older methods or divert labor; report costs, losses and failures honestly.

## Next scoped extension

Generalize opportunity/operation primitives domain-by-domain. Fire must have real heat source/fuel, time, hazards and energy/food transformations. Shelter needs land, materials, construction and weather exposure. Containers need usable materials, real storage and spoilage/leak accounting. Fishing needs local aquatic stocks and sustainable harvest; renewable wood needs real trees/regrowth. These are **not implemented** by G9. Do not generate labels for unavailable simulation mechanics or treat a new tool variant as a new scientific principle. Broader capability networks, food ecology, technological pace and larger-population scaling remain independent validation gates.

## Release validation (2027-01-01, Node v24.24.0)

`npm run check`: **296/296 tests passed** (287 previous + 9 G9). Tests cover property-constrained combinations, zero starting principle knowledge, paid first-hand work and no unpaid unlock, genuine autonomous success/field use, required physical components, actual reservation/abandonment without mass duplication, work-return decisions, exact old-mode migration, temporal replay and malformed evidence. The previous seed-2 v0.8.0 60-year result was independently reproduced on the new schema with invention off: 8 living, 10 retained methods, one exchange, 24,154 material/craft/lesson work hours and about 37,470 estimated saved equivalent hours.

### Why the first planner was refined

An exploratory four-seed, 60-year run of the initial G9 planner generated 3–5 field-tested variants per seed, but normal-seed generated preparation/production/repair consumed 18,882–25,134 work hours. The planner kept rebuilding components that could be used by ordinary subsistence before it assembled the planned design. Its known-design retention also did not consider actual cumulative effort. Do not confuse these exploratory results with the final release. We addressed both coordination and adoption causally: actual expiring component reservations and measured work-return feedback, neither changing population, food growth nor material inputs/fertility to chase an outcome.

### Final three-year example, original seed 20261230

No starting craft grants. The seven designs below all reached real productive field proof. Costs include preparation, construction and repairs; equivalent benefit is a model estimate, not measured causal hours saved. Five lower-return lines met the threshold for reduced repeated production, while compact stone-cutting and double-lashed compact stone digging continued to make viable working specimens.

| Generated design | First built (day) | Field tested (day) | Made by year 3 | Preparation/craft/repair h | Estimated equivalent benefit h |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compact stone cutter, single joint | 379 | 380 | 39 | 137.4 | 331.2 |
| Extended stone cutter, single joint | 127 | 128 | 6 | 29.1 | 22.8 |
| Extended stone cutter, double joint | 294 | 295 | 4 | 43.2 | 31.0 |
| Compact stone digging tool, single joint | 207 | 208 | 3 | 15.6 | 10.0 |
| Compact stone digging tool, double joint | 275 | 276 | 39 | 187.8 | 541.5 |
| Compact wooden digging point, single joint | 115 | 119 | 3 | 13.1 | 7.1 |
| Compact wooden digging point, double joint | 157 | 158 | 3 | 21.4 | 9.3 |

Browser check: the selected workspace's Chromium launcher still fails because `/usr/lib/chromium/chromium` is absent; syntax and headless core tests pass, but actual WebGL/mobile rendering has not been checked. Only Node 24 was checked for the new mode, no claim of dual-major replay or million-person scale.

### Final 60-year paired comparisons

All four normal runs began with nine unrelated founders and successfully completed annual ecological/stone conservation and byte-identical save/reload checks. G3–G8 controls are the recorded v0.8.0 same-seed runs; the seed-2 control was rerun on schema 26 with invention off. "Generated" is the number of distinct derived designs, not fundamental principles. All recorded generated designs were actually field-tested.

| Seed | v0.8 living | G9 living | G9 all methods ever / retained | Generated field-tested / retained | Grandchildren observed | Endogenous exchanges |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 13 | 10 | 16 / 16 | 7 / 7 | 0 | 0 |
| 2 | 8 | 19 | 20 / 18 | 10 / 8 | 8 | 1 |
| 3 | 14 | 18 | 15 / 14 | 6 / 5 | 5 | 0 |
| 20261230 | 18 | 9 | 17 / 15 | 7 / 5 | 0 | 0 |

The normal runs recorded no modeled calorie, water, protein or fat shortfall person-days. First generated designs were built on days 39–115 across seeds; new variants still appeared late (seed 2's compact double-lashed stone cutter at day 21,630, around year 59.3). A number of learned designs were later lost, not all twelve possibilities arose, and the relative population benefit was mixed. Observe both the productive discoveries and the cost of exploration.

| Seed | Design effort h | Generated estimated equivalent benefit h | All tech work h | All estimated equivalent benefit h |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 17,008 | 14,427 | 37,594 | 26,122 |
| 2 | 20,637 | 16,091 | 33,464 | 31,859 |
| 3 | 19,278 | 18,984 | 35,242 | 41,191 |
| 20261230 | 17,555 | 17,503 | 30,816 | 30,553 |

Reservations and observed-return adoption increased design diversity and generally reduced the generated effort compared to the exploratory planner, but modeled benefits do **not** exceed all costs in every settlement/seed. Especially in a dispersed society, some projects still use significant preparation/coordination labor without ever completing enough specimens to establish work return. Aggregate figures omit separately paid travel and are not causal net savings. Do not claim calibrated economic gains, uniform demographic improvement or robust endogenous trade. Distinguish historical knowledge from current physically usable goods and from retained practitioners. A natural next refinement is to diagnose short-lived abandoned projects and their opportunity cost before increasing the number of functional domains.

Drought stress (seed 2, rainfall quartered in years 10–11): survives to year 60 with 12 living, 16/16 methods recorded/retained including 6/6 generated field-tested/retained, 9 fat-shortfall person-days (no calorie, protein or water shortfalls), zero exchanges, 19,635 design effort h and 19,149 estimated generated equivalent benefit h. Annual save and conservation gates passed. The result is a stress case, not validation of population carrying capacity.
