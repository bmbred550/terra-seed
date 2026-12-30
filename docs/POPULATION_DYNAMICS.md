# Population dynamics and selective historical retention

Status: owner direction agreed 2026-12-30; design only, no reproduction or archival pruning implemented. This refines POPULATION_SCALE.md, HUMAN_SIMULATION.md and future Phases F/H/I. Numerical rates, retention budgets and implementation order remain proposals.

## Owner direction

Do not retain a complete family tree merely because every human once existed. Keep information that remains useful in gameplay, simulation, actual cultural memory or historical records. A long-extinct family without living references, records or relevance may be forgotten. Distant ancestry need not be routinely retained. Population growth must face meaningful environmental, economic, social and spatial feedback instead of a fixed scripted trajectory. A technologically advanced society may choose fewer births; future migration can redistribute population across regions, and eventually off-world only when the technology and destinations actually exist.

## 1. Selective records

Separate **stable identity** from **permanent full personal history**. While an individual is alive, maintain the information needed for active simulation. On death, stop simulation and remove from occupancy and active queues immediately. Retain the identity and cause/tick required by the existing v5 persistence contract until the future retention migration is implemented. No ID is ever reused. A monotonic persisted allocator or equivalent non-reusing namespace avoids retaining every obsolete ID solely to reserve it. Do not silently erase old saves.

| Record | Retention intent |
|---|---|
| Living persons, dependants, current household | Active state while relevant; minimal immediate family/guardian relationships for reproduction eligibility, care and inheritance. |
| Recently deceased and consequential death | Short, configurable historical window; retain references until all active obligations/relationships resolve. |
| Distant ancestors | Keep only when a living reference, meaningful claim, cultural record, or other gameplay rule needs it; otherwise compact or discard. |
| Extinct family | If no referenced obligations, known historical record or active gameplay relevance remains, discard personal detail and genealogical edges after the relevant window. Extinction alone does not erase existing important records. |
| Historical figures, discoveries, institutions, notable events | Preserve only relevant records and necessary provenance. A technique or artifact can persist independently of its inventor's genealogy. Actual cultural knowledge depends on transmission. |
| Aggregate historical metrics | Age/region cohorts, counts of births/deaths, cause summaries, population totals, resource ledgers and major event summaries; use bounded temporal resolution and long-term rollups. |

A record can be physically archived, compacted to a minimal referenced stub, or removed. No dangling references. A surviving actor's knowledge of a distant relative is different from omniscient world metadata. Preserve direct identity references needed for active kinship/eligibility even if distant ancestry is not modeled. No invented parent identities during cohort reconstruction. Do not use distant lineage as a condition for normal social choices.

Proposed retention algorithm (not an implementation): maintain an indexed set of live obligations, actor memories, claims, artifacts and pinned historical records; evaluate dead records at scheduled archive boundaries, not every physics tick. Resolve or compact referenced records; roll up demographic events into aggregate counts before removal; prune unreferenced details after configurable retention window. Use deterministic order and documented storage budgets. A record's importance is domain-specific, not automatically based on wealth, status, ethnicity or lineage. Preserve culturally recorded facts even if descendants die. Keep reference validation and immutable identity allocation separate from archives. No default 20-generation depth, no fixed number of years, no promise that all history is recoverable after pruning.

## 2. Population accounting

For each region and elapsed interval:

populationNext = populationNow + births - deaths + arrivals - departures

Use exact integer flows in the authoritative ledger. Births must originate from actual viable reproductive outcomes at individual level or a documented calibrated cohort approximation at aggregated level. Deaths include deprivation, disease, ageing, accidents and actual external hazards; no arbitrary culling to reach desired growth. Migration moves existing people, abilities, belongings and demographic attributes (or conserved cohort quantities), never creates or deletes them. Include people in transit as a separate location/stock; global totals conserve migration. Preserve unique live identities at active resolution. Track age structure and dependency burden where modeled rather than deriving births from population alone. Mortality and births may vary by geography, resources, skills, technologies, beliefs and circumstances.

## 3. Feedback rather than a fixed population ceiling

| Mechanism | Proposed causal chain |
|---|---|
| Food and water | More people → consumption and competition rise → resources per person and reserves may fall → unmet needs/health risk, lower reproductive ability and potentially changed childbearing preferences, migration or production. More sustainable production can raise capacity. |
| Land, climate and ecology | Limited arable land, seasonal production, ecological degradation and hazards can lower carrying capacity. Knowledge, adaptation, infrastructure and technology can improve it, subject to physical inputs. |
| Housing, care and household cost | Crowding, dependent-care demands, cost of raising children, work/time trade-offs and insecure living conditions may reduce desired births; social support and infrastructure may increase ability or willingness. |
| Disease and sanitation | Exposure and health affect productivity, survival and fertility. Crowding can raise risks where a modeled pathogen/transmission mechanism supports it; sanitation, medicine and adaptation can mitigate. No universal density multiplier. |
| Conflict | Actual modeled conflict can cause death, displacement, disruption of farming/trade and reduced security. It is not a population-control lever, target, automatic war-on-overpopulation rule or reward. Peaceful responses such as production, exchange, cooperation and migration must remain available when feasible. |
| Development and cultural change | Survival, expectations, education, accessible family planning, autonomy, childcare costs, values and opportunities may affect desired family size and timing. Lower mortality may initially increase growth, and later voluntary lower birth rates may slow or reverse it. These are possible patterns, not a mandatory historical path or wealth-based fertility switch. |
| Migration | Resource pressure or opportunity can motivate relocation. Ability depends on viable destination, route, time, supplies, access, capacity, transport technology and willingness. Local population may decline without changing global total. |
| Interstellar migration (far future) | Same regional migration/transport and resource-conservation contract across worlds, only when independent propulsion, navigation, life-support, destination habitability, travel time and settlement mechanics support it. No present implementation or guaranteed technology unlock. Transit requires capacity and finite supplies; off-world settlements do not remove universal physical constraints. |

Do not force population equilibrium or a target curve. Overshoot, collapse, recovery, stagnation and sustained growth are valid emergent outcomes. Carrying capacity is a diagnostic estimate of local sustainable support under current conditions, not an absolute invisible cap. A technical resource cap for a prototype may pause/aggregate simulation with explicit feedback, but must never covertly kill individuals or prevent biological outcomes.

## 4. Reproductive decisions and demographic transition

H-05/H-06 remain: birth follows probabilistic biological conception independent of marriage. Separate:
- **Opportunity and ability:** eligible adults, mutual consent for the interaction, fertility, health, age and feasible care/resources as relevant to subsequent outcomes.
- **Willingness:** preferences about partnership, pregnancy/children, beliefs, emotional/social circumstances, personal goals, perceived household capacity, access to voluntary family planning. Do not collapse into biological fertility or apply compulsory controls. Intimacy and marriage are not prerequisites.
- **Outcomes:** conditional conception, gestation, pregnancy outcomes and birth, recorded once when implemented. No automatic child from a desire or a relationship. Existing disease modifier is only a seam, not a complete reproductive model.

Do not force wealthy people to have fewer children or poor people to have more. Use individual/contextual inputs and optional emerging cultural expectations, which can differ even under the same material conditions. No prescribed real-world demographics or birth rate numbers. In later cohort simulations, approximate distribution of these variables and preserve aggregate accounting; do not pretend to know each unrecorded relationship.

## 5. Implementation order and gates (proposals)

- Before reproduction: sustainable food/water, finite land and labor budget, small-world movement/observation indexes, active life/death accounting. Establish explicit population ledger and resource pressure queries; no arbitrary caps.
- Phase F: controlled reproduction trials with individual identity, mutually willing adult interaction, age/health/eligibility, gestation and childcare constraints. Test population grows under suitable inputs and can decline naturally under shortage. Separate desired family size from biological fertility.
- Scale: measure memory/time at 100/1,000/10,000; retain live identity and essential references; add bounded archive/compaction rules before high population turnover. Test pruning is deterministic, no ID reuse, no dangling references, no disappearance of still-relevant facts, exact population history after rollup, and save migration preserves currently required information. Test a forgotten extinct family, a surviving dependent claim, and a culturally preserved ancestor separately.
- Later: spatial trade and migration; exact regional and global flows, in-transit ledger, no off-map creation. Conflict only with independent validated domain rules. Psychological/education/care/family planning feedback only with supporting mechanics; test equal wealth different preferences and rising prosperity without mandatory fertility decline. Test possible demographic transition and alternative trajectories.
- Large worlds: separate individual records, aggregate cohort counts and archive tiers. Test conservation and non-duplication across resolution changes, retention budgets, sustained turnover and deterministic reload. Interstellar only after supported destinations and technology.

The existing prototype remains three individuals in two tiles, v0.3.3, schema v5; no change to life events or current persistent records by this design update. Any actual retention or schema change requires migration, tests, and explicit scope. 
