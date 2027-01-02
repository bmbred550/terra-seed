# Architecture — initial contracts

## Scope and coordinate frame

Ground lives on the XZ plane, world-space Y is up. New worlds start on one regular pointy-top hex of exactly 1 m² surface area with soil Y ∈ [-1,0] m and sky Y ∈ [0,1] m. Bounding X ≈ 1.075 m and Z ≈ 1.241 m; the previous square's area/vertical volumes are retained, not its literal outline. Axial integer q/r addresses are independent of metre x/z positions. `grid.mjs` supplies stable IDs, tile vertices, six neighbor relations, picking, local tile distance and perimeter/swept-disc checks. Shared edges are traversable, external edges are not. Legacy square saves retain four-neighbor topology. Soil is a depth property; do not allocate cubic voxels for undisturbed underground space. See `GEOGRAPHY.md` for units and topology math.

All measurements are in SI-derived units and explicitly named where ambiguous (`grassKgM2`, `capacityL`, `temperatureC`, `soilDepthM`). Cell water is a storage amount in L; organic matter is currently a reserved property, not an implemented nutrient cycle. Cells are spatial data; humans and clans are individually identified simulation entities. Names, graphics and positions are not IDs.

## Authoritative state versus presentation

```text
User actions (UI) / future decision system
                     |
                     v
       dispatch(world, structured command)
       | validate | explicit state change |
                     |
        step(world, integer fixed ticks)
       movement -> ecology -> survival
                     |
         versioned state + bounded events
                /             \
   persistence adapter      renderer + inspector
```

The simulation never imports renderer, DOM, network or browser storage. The UI does not directly mutate terrain or human fields. Core functions are renderer-independent; `snapshot` gives a detached read copy if needed. The UI owns view selection and camera separately. No ECS framework is required today; the ID-based component-style model permits later splitting of entities into tables without changing external identity. Keep serialization and simulation boundaries even if the rendering technology changes.

### Clock and determinism

One authoritative tick = 0.25 simulated seconds. Motion uses fixed speed per tick, independent of render FPS; ecological and survival updates occur every 240 ticks (one simulated minute), with ecology before survival. The clock adapter supports pause, fixed step, and speed changes. It clamps elapsed real time after tab stalls instead of attempting an expensive catch-up. Do not run game simulation from rendering callbacks except through the clock adapter. No offline advancement while the tab is closed. Seed affects procedural grass; current modular decision engine is deterministic and has no random decision logic. When introducing chance, use a stable seeded PRNG and preserve its state in the save. Stable entity order resolves simultaneous moves deterministically. Event history is a bounded 200-event inspection window, not a full replay ledger.

### Mutation and movement contract

`dispatch` accepts structured actions (`human.move`, `human.stop`, `human.intent`, `land.water`, `land.trim`, `world.expand`) and returns a success or failure object. Rejected actions do not alter state. A move requires an existing entity, finite target within the world, free target and unobstructed straight path. Fixed ticks advance towards the target and revalidate the swept path against other entities. Blocked movement stops. No pathfinder yet; a player can choose intermediate waypoints. Water and trimming are experimental operator tools, not clan abilities or resource-conserving gameplay yet. Future actions must use the same domain validation for players and AI.

### Survival and observation

Each individual owns independent hunger, thirst and energy scores in [0,100]. Higher hunger/thirst and lower energy indicate stronger need. Each simulated minute, hunger increases by 0.08, thirst increases by 0.15 and energy decreases by 0.12 (all unitless test parameters). Rest adds 1.2 energy points. Eating up to 0.10 kg or drinking up to 0.15 L reduces the corresponding need by up to 35 points proportionally; actual consumption is limited by the supply and need. This is a bounded test mechanism, not a human nutrition or physiology model.

The founding cell starts with 0.30 kg rations and 0.45 L drinking water; neither is generated from grass or soil water. New cells have no supplies. Each decision observes only tiles within 0.75 m (distance to polygon), detached geographic metadata, nearby human IDs within that radius, and current-tile access. Exact seam tie-breaking selects one tile so resources cannot be accessed twice. This is a current local observation, not a memory or line-of-sight model. Stable human ID order resolves supply contention and prevents overdrawing. Autonomy tries urgent thirst/hunger at 60+, then rest below 40 (continue resting up to 65), otherwise observes. If an urgent resource is unavailable, the agent can attempt other useful decisions. Local search tries visible plots and validated straight-line waypoints; no global pathfinder. Manual intents (auto/eat/drink/rest/observe) change priority but do not bypass the minute cadence or supply checks. An agent already moving waits for movement to finish. No runtime LLM, replenishment, health/death or biological calibration.

### Persistence

Schema v3 contains grid topology, geography, dimensions, seed, tick, terrain cells, clan and human components, climate, event sequence and bounded history. `serialize` produces JSON; `deserialize` validates the supported schema, field ranges, IDs, terrain cardinality, referential integrity, human bounds and collisions, and event ordering. Browser local storage contains one intentionally minimal save slot. V1 migration adds sky, starter supplies and needs, then v2-to-v3 migration attaches legacy square topology and geography without changing old positions, IDs, quantities or dimensions. Original square worlds remain square; start a new world for hex. Both grid metadata and geographic profiles are validated. The same local storage key is retained so old saves remain discoverable. New state versions must introduce explicit migrations and tests; never make valid older saves silently unreadable. Full undo/replay and durable history are deferred.

### Rendering

Dependency-free WebGL 2 with vertex positions, normals and colours, shader lighting, depth testing, orbit camera and analytic ray picking. Polygon prisms, sky perimeter and tile outlines are computed from topology; picking uses the same point-in-tile rule as simulation. Procedural grass uses the world seed + stable tile coordinates; biomass and moisture drive visible density/colour. Ball colours distinguish individuals; radius currently represents an interaction marker. The renderer does not determine movement, collisions, ecology, or identity. Mesh caches are rebuilt when quantized visual state changes. No custom art pipeline needed now. The renderer is not optimized for a large map yet. GPU context recovery, resource chunking, mobile profiling, and realistic assets are explicit later steps.

## Expansion seams

`expandWorld(world, columns, rows)` adds positive axial rows and columns (or square rows/columns for migrated worlds). Existing cells retain IDs, properties, and positions. Existing human IDs and state are unchanged; new area is additive. The UI exposes a smaller 100-tile demonstration; the core dense list is capped at 10,000 cells as a safety limit, not a performance guarantee. Before large worlds use region/chunk addressing, localized indexes, sparse soil edits, and independent simulation and rendering levels of detail. Do not scale thousands of high-detail grass meshes indiscriminately. Introduce spatial queries behind core interfaces before adding many agents. Future pathfinding should replace only the local motion planner while respecting validated moves. Phase A now supplies a capability/action registry and local contingent strategies; broader strategic policies can be layered over this substrate.

## Model boundaries

This version cannot support three real humans on 1 m², and is not intended to. Basic needs, local decisions and finite test rations are implemented; death, reproduction, inventories, food production, building, culture, seasons, discovery, rival clans, political economy, combat and settlement-scale simulation are not. The three balls are a test of identity and spatial mechanics. Ecology formulas are intentionally illustrative and not calibrated; water saturation and grass growth are bounded but there is no complete water, nutrient, or carbon cycle. Avoid treating debug operator controls as clan resources. Exact historical realism and richer visuals are later features, not requirements for this foundation.

### Geography boundary

The scenario geography module defines a flat temperate-grassland setting with deterministic coordinate-keyed soil profiles. Dynamic grass, water and starter supplies are separate quantities. Geographic metadata includes elevation, slope, biome, landform, climate zone, soil texture, drainage, fertility, surface water, bedrock and survey status. Unassessed geology is not a deposit. No realistic hydrology, variable-height terrain, geology extraction, climate adaptation, technology or combat behavior is implemented yet. See `GEOGRAPHY.md` before extending these systems.

## Human simulation design extension (not implemented)

[HUMAN_SIMULATION.md](HUMAN_SIMULATION.md) records owner requirements for ability and willingness, biological survival/death, disease, reproduction independent of marriage, geography-specific adaptation, agriculture, skills, technology and beliefs. [SIMULATION_MODULES.md](SIMULATION_MODULES.md) proposes future module ownership, scheduling/data contracts and acceptance gates. Existing movement, ecology→survival order, JSON schema v3 and save behavior are unchanged. Any implementation must be scoped, tested and migrated independently; these documents do not approve exact formulas or introduce runtime behavior.

## Implemented Phase A decision seam (v0.3.1)

See [PHASE_A_DECISIONS.md](PHASE_A_DECISIONS.md). The existing minute policy is expressed as needs → motivations/goals → candidate strategies → ability and willingness → validated commands. Registry evaluation is read-only; world movement is validated by the same pure query for planning and dispatch; survival executes finite consumption/rest only at scheduled boundaries. Diagnostics are transient and detached. The save schema, geometry, clock and physical behavior are unchanged.

## Phase B biological extension (v0.3.2)

[PHASE_B_BIOLOGY.md](PHASE_B_BIOLOGY.md) establishes schema v4, life state, minute order ecology → survival → biology, critical exposure and terminal cause records. Only living humans occupy physical space and take actions; dead records persist. Preserve v1–v3 migration and the unchanged storage key. Psychological and leadership systems remain design only in [PSYCHOLOGY_RELATIONSHIPS.md](PSYCHOLOGY_RELATIONSHIPS.md). Prior schema and no-mortality statements describe earlier milestones.

## v0.3.3 extension

See [RIVER_LIFE_EVENTS.md](RIVER_LIFE_EVENTS.md) for v5 persistence, river stock and daily event scheduling; see [POPULATION_SCALE.md](POPULATION_SCALE.md) for measured current bottlenecks and proposed regional/individual simulation tiers.

## v0.3.4 — Region scaffold and ecology dependency

The historical one-/two-hex baseline above remains available via core fixtures, but the new browser default is createEcologyTestWorld(). See [ECOLOGY_ARCHITECTURE.md](ECOLOGY_ARCHITECTURE.md) for the new versioned region metadata, patch accounting (resolved vs reserved), deterministic geography, conditional food budget and prospective module ownership/scheduling, nutrient and food ledgers, validation and performance gates. Schema v6 migrates v5 with territory:null; no old save is enlarged. Only the detailed 1,024 m² initial window is simulated, renderable and traversable; the reserved footprint is not an ecological stock. Current ecology and survival equations unchanged. The core dense cell cap is still 10,000, UI cap now 4,096; view uses overview surfaces over 100 cells. Reproduction waits for E1–E8 gates.

## v0.4.0 — regional runtime and schema v7

[ECOLOGY_IMPLEMENTATION.md](ECOLOGY_IMPLEMENTATION.md) is the implemented contract for canonical patch quantities, detailed projections, day-boundary ecology and subsistence, mass/energy/nutrient ledgers, population/retention and farm trials. E0 and legacy minute fixtures remain supported. Full 3D traversability, hydrology/fish, calibrated ecology and compact scale remain future scope.

## v0.4.1 refined mode
Schema v8 adds optional hydrology and refined soil/observation fields to canonical regional state. See [ECOLOGY_REFINEMENT.md](ECOLOGY_REFINEMENT.md) for single stock ownership, daily order, water and nitrogen boundaries, proportional camp allocation, paid observations, transient movement broad phase and atomic chunked save contract. Existing v7 saves set hydrology to null and keep their original dynamics.

## Phase B regional biology — v0.4.2

Schema v9 adds an explicit `regionalBiology` mode to the existing refined watershed scenario. The daily scheduler remains environment → finite subsistence/production → biology from actual allocated intake (inside subsistence) → life events → demography → periodic retention → detail projection. Biology owns nutrition stress, health, capacity and terminal events; ecology owns resource stocks and consumption. Movement and daily work read a nutrition capacity factor without giving actors extra stock or changing voluntary decisions. New mode only: annualized generic event probabilities; v8 and earlier migrations preserve their original dynamics. See [PHASE_B_REGIONAL_BIOLOGY.md](PHASE_B_REGIONAL_BIOLOGY.md).

## Phase C geography-specific adaptation — v0.4.3

`src/core/adaptation.mjs` owns fixed-size individual exposure and practice records. The daily environment returns the same weather that drives ecology; generic illness reads pre-update thermal familiarity, then surviving actors update once, before birth processing. Actual land transactions charge and record soil-weighted paid work; next-day practice is read through the same bounded efficiency query for production planning and validated execution. Cultivation access is a derived, time/land/seed/method-limited quote. No new resource owner, universal adaptability score, birth inheritance, or per-tile experience allocations. Schema v10 migrates v9/earlier to C disabled. See [PHASE_C_ADAPTATION.md](PHASE_C_ADAPTATION.md).

## Phase D disease and exposure — v0.4.4

`disease-state.mjs` defines pure condition/capability rules; `disease.mjs` owns the independent persisted RNG and typed case ledger, daily spatial exposure snapshot, progression and recoveries. Scheduler order: actual subsistence/biology → disease → ageing/accident → acclimatization → reproduction → retention. World terminal event closes the active case once, irrespective of cause or later archival. Contact history retains only the last recovery day per individual; grid exposure is transient. Schema v11 sets D disabled on migration; only new D scenarios have typed conditions, independent ledger and individual immune history. See [PHASE_D_DISEASE.md](PHASE_D_DISEASE.md).

## Phase E agriculture/care — v0.4.5

Schema v12 enables E only atop D and preserves earlier modes on migration. See [PHASE_E_AGRICULTURE.md](PHASE_E_AGRICULTURE.md) for contracts and results. The ecology owner accounts for actual field growth, planting/crop reserves and the dry fiber represented by bin count, spoilage and seasonal residue. Farm transactions enforce explicit known methods, observed local field, shared land, time, seed, moisture, storage and harvest season. Care time is a separate per-person paid budget assigned once per dependent and reconciled with the regional ledger; scheduler runs after water and before production. No general discovered-method, tool or childcare health system; retain separate G/F/H responsibilities.

## Phase G1 individual method discovery — v0.4.6

[PHASE_G1_KNOWLEDGE.md](PHASE_G1_KNOWLEDGE.md) compacts individual observed evidence, learned method/provenance and practical skill, without globally available technology labels. Real bounded crop/fiber experiments and paid co-present instruction are the only G1 learning paths. Skill credit comes from actual paid method work with next-day effectiveness and slow decay. Physical agriculture/storage remains an independent validated system; paid knowledge work shares the same care/travel/labor budget. Schema v13 migrates v12/earlier to G-disabled; births initialize empty learning and dead inventor abandonment preserves crop residue and ledger. Future beliefs, more methods/tools and fuller demographic care remain separate.

## v0.4.7 — Phase E sustainability refinement

Schema v14 enables `regionalEcologyRefinement` only atop G1; older saves migrate with flag false. `subsistence.mjs` owns observed mixed-excursion planning, one paid visit with actual independent stocks and paid work, and pure finite shared meal selection. `ecology.mjs` transfers stored root to wild plants and rolls completed area/harvest counters at seasonal retirement. `agriculture.mjs` uses measured completed yields only for planning and coordinates knowledgeable adults with the unchanged budget. Domain ownership, daily scheduler, G1 learning rates and adaptation are preserved. [E refinement](ECOLOGY_SUSTAINABILITY_REFINEMENT.md).


## Phase G2 learning — v0.4.9

`methods.mjs` holds the method registry and G2 parameters. `craft.mjs` owns the close-sowing, root-pit and tending transactions through the shared paid-time helpers in `agriculture.mjs`. `ecology.mjs` owns wear, pit spoilage and the growth measured on test plots. Interest is a pure function of seed and identity and is not stored. Schema v16 migrates v15/earlier with `regionalLearning` false. See [PHASE_G2_LEARNING.md](PHASE_G2_LEARNING.md).

## Phase G2 refinement — v0.4.10

Schema v17. `observation.mjs` is the only way from exact stocks to a person's estimate; its noise is a pure function of seed, person, day and subject and does not use the event RNG. `craft.mjs` runs experiments as small state machines that end only on a paid visit, and `knowledge-state.mjs` holds the evidence check, beliefs and the four standings (knows, practised, can teach, free today). `members.mjs` caches membership; `knowledgeCensus`, `householdCensus` and per-clan queues replace repeated population searches. `household.mjs` has a separate G2 outlook next to the unchanged Phase F one. `dmath.mjs` gives portable `pow`, `sin`, `hypot`, `log1p` and `expm1`; `powerIn(world)` keeps `Math.pow` for older modes. `world.sensitivity` (`tending`, `wildRegrowth`, `reserve`) is null outside trials. v16 saves keep their knowledge and goods, and running v0.4.9 experiments are abandoned because their evidence was not observed.

## Founders and gender — v0.4.11

Still schema v17. `founders.mjs` adds six unrelated adults at creation (`createLivingWorld({community:true})`, the browser default; the core default stays at three) and refuses worlds that have started. `gender.mjs` derives female or male from the stored reproductive role, so nothing is kept twice and every save that has roles already shows it. It is used for display and marker colors only; reproduction keeps reading the role.

## Several camps — v0.4.12

Schema v18. The founding valley stays on the world object; every other valley is a record in `world.valleys.list` with its own `ecology`, `agriculture`, `knowledge` and stream source. `withValley(world,n,fn)` swaps those onto the world, with only that valley's people in `world.humans`, runs `fn` and puts everything back; calls do not nest. `livingDay` runs each valley's day in order, then compacts history once for everybody. The event RNG, case ledger, population counts and weather are shared. Detailed ground tiles of other valleys are rebuilt from position and ecology and never saved. `viewValley` gives the interface a read-only picture of one camp. Checks that compare people with counters (who learned what, who was ever ill) hold for all camps together; stocks and mass balance hold per valley, with `arrivedKg` and `departedKg` for carried food. See [CAMPS.md](CAMPS.md).

## Minds — v0.5.0

Schema v19. Each person has `mind` (`emotions`, `causes`, `satisfaction`, `ties`); `world.minds` holds four counters for trials. `mind.mjs` is the only writer. `updateMinds` runs once per camp after work, meals, illness and deaths and before births; events (care, lessons, discoveries, births, deaths, visits, moves) call it directly. Ties fade lazily: a stored tie is valid for its `day`, and `tieTo()` gives today's value. Daily choices use hashes of seed, people and day, so the event RNG is untouched. Each person has about three meetings a day and at most 20 ties, so cost grows with people, not pairs. Modes without `regionalPsychology` store no mind.

## Culture — v0.6.0

Schema v20. With `regionalCulture`, `mind` also has `heard` (person → view, sureness, day, teller; at most 12) and `values` (four numbers from -1 to 1), and each tie has `row`, the day of an unsettled quarrel. `world.culture` holds four counters for trials. `culture.mjs` is the only writer of these; `mind.mjs` calls it from meetings, the daily update and moves. Choices use hashes of seed, people and day, never the event generator. `customs` and `standing` are read-only sums for the page. `household.mjs` reads thrift for the reserve and `valleys.mjs` reads place and welcome for moving.

## Advice — v0.7.0

Schema v21. With `regionalAdvice` each person has `advice` (`trust`, `plans`, `last`, `refused`, `verdict`) and `world.advice` holds the days spoken, the last 12 suggestions, counters and the next answer number. `advice.mjs` is the only writer. The action `advice.suggest` goes through `dispatch`; `human.move`, `human.intent`, `human.stop`, `land.water` and `land.trim` are refused in this mode. Plans are read by `reserveDays` and `huntsReserve` (saving), `considerValleys` and `chooseToMove` (look, move, stay), `scheduleChosenLessons` (learn) and `tryToMakeUp` (peace). Answers use hashes of seed, person and answer number, never the event generator.


## Consolidation — v0.7.1

Schema v22 adds sparse per-person `mind.raisedWith` safeguarding facts in psychology-enabled worlds. These are independent of bounded, mutable emotional ties and are pruned when either endpoint is no longer alive during population compaction. The v21 migration recovers surviving raised flags only. Advice responses inspect known ties in the original answer order, preserving deterministic arithmetic. Departure revalidates the complete household and adult physical readiness in the source valley before changing stocks or positions. See [consolidation](V071_CONSOLIDATION.md).


## Balance foundation audit — v0.7.2

Schema v23 introduces `regionalBalance` independently of advice, only atop regional learning. Each affected human has integer micro-health-point remainders for water, energy and combined malnutrition, preserving integer health and deterministic persistence. Old saves get `regionalBalance:false` with no new per-person fields. Arrival-day journeys return an ephemeral ID→hours map from the validated departure handler into subsistence before water/care/work; it is consumed in the same atomic daily boundary and not persisted. The day still abstracts the route itself. The read-only diagnostic runner samples opportunities monthly and checks conservation. See [audit](V072_BALANCE_AUDIT.md).


## Regional contact and food outlook — v0.7.3

Schema v24 adds independent `regionalContact` and `regionalYield` switches above balance. v23 and older saves migrate with both disabled. Contact uses the existing valley news map, with fresh memory of an intermediate valley required for two-step visits. Only the social scheduler may initiate extended travel; it executes after actual local food/water and before outlook updates. Departure still revalidates every family member, health, route and inhabited destination, then charges distance-scaled one-way time and transfers actual stocks. Counters track extended visits and people moved. No per-person regional directory or runtime all-world pair scan is added. Camps still share paid travel news through the existing aggregate model.

Experimental yield evidence lives in each ecology's `yieldEvidence`: a rolling 365-day harvest total, a bounded snapshot keyed by known patches, and two completed comparable yearly observations. Surveys are ordinary paid observation transactions. Evidence resets on abandonment/reoccupation; the recurring estimate is computed only from those observed inputs and shared by current camp demand. Every new diagnostic field is validated at load. The oracle in `scripts/yield-audit.mjs` is intentionally outside the simulation. See [audit](V073_CONTACT_YIELD.md).

## G3–G8: material technologies and provenance (schema 25)

See [PHASE_G3_G8_TECHNOLOGY.md](PHASE_G3_G8_TECHNOLOGY.md). A camp owns finite deposit, stock, goods and stone accounting in `ecology.technology`; the ecological dry/nitrogen ledger includes organic goods and their inputs. `human.technology` holds sparse personal craft records independent of G1/G2 observations, beliefs, adaptations and skill. Existing food/crop/bin work borrows and wears a real object; the craft pass pays remaining labor and real inputs after subsistence. Cross-camp extensions are queued only after real paid visits and resolved after both camps' days, so work cannot be erased by a daily reset. Local losses and first milestones preserve evidence, not live authority. Serialize all canonical state, avoid retaining unbounded per-person events, keep historical identities inert and non-reused. Explicit opt-in; no backfill of new materials into old save semantics.

## G9: evidence-constrained composition (schema 26)

[PHASE_G9_INVENTION.md](PHASE_G9_INVENTION.md). `invention.mjs` is a pure property-constrained design grammar, not a writer. Stable candidate IDs and immutable recipes compose existing material primitives; valid alternatives never grant knowledge. `technology.mjs` remains the single physical craft writer, pays parts and work through earlier transactions, and uses actual productive work, individual craft/use evidence and local field history for proposal/retention. Personal work/attempt counters and camp work/effort/field-use counters are bounded in shape. No runtime AI, no player-visible future-design checklist, no effect outside implemented actual applications. Preserve prior schema/mode behavior.


## Tribal identities and regional interactions (schema 27)

See [TRIBAL_EVOLUTION.md](TRIBAL_EVOLUTION.md). Tribal affiliation, founding-group origin, physical valley and existing clan/kin accounting are distinct. `tribes.mjs` owns a compact political lineage ledger, observed directional encounter summaries and willingness-only social coordination. `withValley()` is still the exclusive authority for local ecosystem integration. No simulation actor reads the global tribe observer report or historical aggregate opinion. A founding, birth, death, committed voluntary split or affiliation choice must reconcile the per-tribe and global population ledgers; current knowledge, goods and beliefs remain person- or camp-local. Old schema-26 saves migrate with the mode off. Preserve the actual time, stock and independent-consent gates for migration, instruction, exchange and advice.

## Regional geography and exchange (schema 28)

[Regional geography and exchange](REGIONAL_GEOGRAPHY_EXCHANGE.md). Independent `regionalGeography` and `regionalExchange` flags atop tribes preserve old modes. Canonical `geographyAt` determines actual cell and sampled patch profiles, local material deposits and substrate practice. `regionalWeather` is derived from common climate history plus deterministic local profile/weather seed. Regional ecology is still single-owner within `withValley`. `exchange.mjs` is a local quote/ledger seam; the existing technology-contact executor commits validated paid bilateral transactions after both daily budgets initialize. No trade without actual encounter, no remote inventory access, and all physical imports/exports use existing ecology/stone ledgers. Historical quotes/ledger summaries are bounded; only directly remembered fresh offers can motivate extra travel.

## Settlement ecology (schema 29)

[Settlement contract](SETTLEMENT_ECOLOGY.md). `settlement.mjs` contains finite structure mass/area, weather exposure allocation and bounded recent paid task practice. Geography defines canopy and aquatic area; ecology and hydrology own living stocks. Subsistence and technology commit validated transfers only; exchange and migration share the same typed dry-food stores. The new scenario is opt-in. Existing saves and default remain on their previous rules.

## Regional society (schema 30, opt-in)

See [REGIONAL_SOCIETY.md](REGIONAL_SOCIETY.md): patch-level woodland producers join the conservation ledger; local councils store one bounded temporary agreement and request per camp. Governance runs after meals and before discretionary contact/craft work. Commitments affect subsequent validated gathering and preservation planning, not the physical payment rules.

## Strategic governance (schema 31, opt-in)

See [STRATEGIC_GOVERNANCE.md](STRATEGIC_GOVERNANCE.md). `strategy.mjs` owns
seasonal projections, supplemental ration shares, bounded individual
fairness response, explicit player affiliation continuity and objective
telemetry. Governance remains a local paid voluntary decision; the core
subsistence, farm, technology, exchange and valley writers enforce their
own prerequisites and costs. At the global day boundary record the selected
community's actual outcomes after local processing, before archival. The
v30 migration initializes strategy to null; old simulation semantics remain.
The food taxonomy lives in dependency-free `food-types.mjs` and ecology
re-exports its existing public names.

## Balance (schema 32, opt-in)

`regionalRebalance` is a boolean on the world. It needs `regionalContact` and migrates to false. It adds optional `foodM2` (whole-meal energy per square metre) to valley news and optional `hunger: true` to a planned move. It stores nothing else. The worlds offered on the page are in `src/core/scenarios.mjs`. See [REBALANCE.md](REBALANCE.md).

## Neighbours (schema 37, opt-in)

`regionalNeighbours` is a boolean on the world. It needs `regionalInstitutions` and migrates to false. It adds `soakL` and `soakDigs` to a camp's resilience record and `soakDigs` to each person's technology record. Ties stay in the same structure. See [NEIGHBOURS.md](NEIGHBOURS.md).
