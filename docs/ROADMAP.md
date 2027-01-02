# Roadmap — grow the world, not the feature list

For the strategic vision, current milestone, known difficulties and cross-agent handover, see [PROJECT_VISION.md](PROJECT_VISION.md). This roadmap remains the detailed delivery history and dependency/gate reference.

| Milestone | Scope | Gate before expansion |
|---|---|---|
| V0.1 Foundation | Original grass/soil foundation with three spherical clan markers (historical v1 interpretation) | Stable IDs, movement validation, deterministic ticks, save/load, rendering and expansion invariants |
| V0.2 Survival test | Corrected 1 m × 1 m × 2 m plot; hunger, thirst, energy, observation, finite starter supplies and decisions | Independent agents, conservation, deterministic decisions, old save migration |
| V0.3 Hex geography | One 1 m² hex with six-neighbor topology, expansion, geography and tile inspector | Stable axial IDs, equal areas, seam movement, perimeter collision, no resource refill, v1/v2 migration |
| V0.3.1 Phase A decisions | Motivation, goals, strategies, action registry, independent ability/willingness and inspector | Existing physical behavior preserved; 41 passing Node tests; browser verification pending |
| V0.3.2 Phase B biology | Critical needs, recovery, terminal mortality, external hazard interface | 52 Node tests; v4 migration; browser verification pending |
| V0.4 Spatial ecology | Expand measured small grids; terrain elevation, local climate/hydrology, surveyed deposits, terrain-aware navigation | Conserved quantities, accurate geometry, stable expansion and measured cost |
| V0.5 Living individuals | Refine physical needs; add inventory, gathering, sustainable food/water, health and survival consequences | A clan can survive or fail through understandable rules; no unexplained resources; no runtime LLM |
| V0.6 Knowledge | Observe, experiment, learn, teach, preserve capabilities | Reproducible experiments; no unlock by calendar age; effort, materials and prior knowledge matter |
| Later | Larger region, multiple clans, exchange and divergence, eventually settlement and institutions | Replayable alternative histories; identical rules for player and rivals; measured CPU/memory/GPU costs |

V0.3 is a geography and survival mechanism test, not a viable civilization habitat. Topology is now expandable. Next, choose a narrow geography-driven system (soil/water transfer or terrain elevation) and define conservation/movement tests before expanding scale. Follow GEOGRAPHY.md for the ecology, technology, adaptation and combat extension contracts. Add a chunk/render test before any 100×100 m visual map. Large-world architecture can grow from this foundation, but must be profiled and revised rather than assumed complete.

## Human simulation design backlog (2026-12-30)

The owner-approved requirements are recorded in [HUMAN_SIMULATION.md](HUMAN_SIMULATION.md); the proposed slices, dependencies, tests and open decisions are in [SIMULATION_MODULES.md](SIMULATION_MODULES.md). This is documentation only, not a new release or permission to build all future mechanics. Preserve the v0.4 spatial ecology milestone; the isolated decision seam is now implemented without new geography, then extend v0.5 living individuals in small survival/health, adaptation/disease, agriculture and reproduction slices as prerequisites permit. V0.6 knowledge will cover skills, reproducible methods/tools and belief-driven willingness, with minimal earlier interfaces as needed. Exact order and parameters are not yet approved. Combat, disasters, genetics and institutions remain later scopes.

Phase A is complete at the compatibility scope in [PHASE_A_DECISIONS.md](PHASE_A_DECISIONS.md); the production adapter reserves a proposal interface only. Subsequent modules require their own physical mechanics and tests.

Phase B is implemented before broad spatial ecology as a small fixture; continue with v0.4 physical ecology prerequisites for Phase C. Phase H (emotion, satisfaction and relationships) and Phase I (leadership/institutions) are future scope per [PSYCHOLOGY_RELATIONSHIPS.md](PSYCHOLOGY_RELATIONSHIPS.md).

## v0.3.3 — river and life event precursor

Basic river access and preliminary disease/ageing/accident events implemented independently of full Phase C/D; geographical adaptation, exposure, proper life tables and hydrology remain open. Next narrow sustainable food-production slice and population performance gates per [POPULATION_SCALE.md](POPULATION_SCALE.md).

## Population retention and feedback (design only)

Before Phase F and large population turnover, define resource pressure, exact demographic flows, active reference retention and deterministic archival compaction. Future voluntary fertility and migration respond to contextual conditions, not fixed ages of civilization. See [POPULATION_DYNAMICS.md](POPULATION_DYNAMICS.md). No population ceiling, automated conflict mechanic, or interstellar gameplay is introduced.

## v0.3.4 — E0 ecology territory (current)

Owner-approved direction: expand the territory and establish ecology architecture before reproduction. New browser worlds reserve 1 km² with a 32 × 32 detailed founding window. E0 implements spatial metadata, deterministic geography query, additive expansion, local observation broad-phase, overview mesh and save migration only. No renewable food or ecological patch stocks yet.

[ECOLOGY_ARCHITECTURE.md](ECOLOGY_ARCHITECTURE.md) is the authoritative dependency roadmap for ecology: E1 regional resource/area accounting → E2 water/soil → E3 producers → E4 finite gathering/consumption → E5 decomposition and sustainability trials → E6 food webs → E7 sustainable yield → E8 population ledger/retention/indexing → E9 reproduction. E10 agriculture/domestication may advance earlier when necessary. The previous generic V0.4/V0.5 milestones are refined by these explicit gates. Do not begin reproduction until the food and population gates pass.

## v0.4.0 — E1–E10 minimum test slices

Implemented the narrow E1–E10 scope in [ECOLOGY_IMPLEMENTATION.md](ECOLOGY_IMPLEMENTATION.md). The next priorities are calibration/longer sustainability controls, river/catchment and fish habitat, scalable movement and persistence, knowledge-dependent farming, childcare and population expansion. Historical E0 roadmap remains useful as the architecture proposal; no claim that all broad E1–E10 acceptance targets are complete.

## v0.4.1 — watershed and performance refinement
Implemented [ECOLOGY_REFINEMENT.md](ECOLOGY_REFINEMENT.md). Next: empirical and scenario sensitivity calibration; landscape elevation/catchment discharge and water quality, realistic seasonal terrestrial cohort demography and nutritional variety; validated knowledge/time-driven fishing and farming; storage and multiple settlements with spatially distinct resource access; real browser profiling. The 25 kg single-camp stash and one access point are experimental bottlenecks, not demographic caps. Conflict, societal transitions and far-future migration remain deferred.

## v0.4.2 — Phase B regional biology refinement

[PHASE_B_REGIONAL_BIOLOGY.md](PHASE_B_REGIONAL_BIOLOGY.md) connects the daily watershed food and water ledger to accumulated deficits, ability, recovery and mortality. The next scoped C/D work is geography-specific adaptation and exposure/condition mechanisms, not a new phase numbering. Before broader demographic plans, investigate the measured long-term dependent-care and finite labor/food bottleneck under existing reproduction; retain voluntary decisions, finite resources, exact population accounting and natural failure. No arbitrary population cap, combat, social institutions, psychology or interstellar migration implemented.

## v0.4.3 — Phase C implemented (supported geography only)

[PHASE_C_ADAPTATION.md](PHASE_C_ADAPTATION.md) connects shared regional weather and substrate samples to bounded individual thermal acclimatization, paid local land practice, and actual labor-limited land access. Proceed to Phase D for separable pathogen/exposure and condition mechanisms, not generalized immunity. Preserve gradual time- and practice-dependent adaptation; future climates/biomes need physical support and explicit new profile state, not arbitrary penalties from crossing hexes. Retain the long-run care/food bottleneck as a separate demographic problem; future knowledge/skills must avoid double-counting contextual familiarity.

## v0.4.4 — Phase D implemented (fictional game conditions)

[PHASE_D_DISEASE.md](PHASE_D_DISEASE.md) provides the actual disease contract: explicit source, separate environmental exposure and contact acquisition, severity, gradual progression, distinct waning protection, work/fertility and exact terminal accounting. The prior climate adaptation pace is preserved. Next Phase E refines the existing narrow agriculture experiment and investigates care/food/labor constraints in growing settlements. Do not mask the recorded long-run starvation feedback with scripted population caps, automatic food or disease. No real pathogen model, treatment, spontaneous epidemic, or broad new geographical/medical mechanics.

## v0.4.5 — Phase E scoped implementation, Founding Community gate open

[PHASE_E_AGRICULTURE.md](PHASE_E_AGRICULTURE.md) implements seasonal land/seed/crop transactions, paid dry-grain storage and pooled care/production time; old scenarios stay compatible. Two of three ten-year farm controls survive, including original seed 20261230 with zero modeled shortfalls; its extended trial still collapses. Next prioritize a narrow Phase G capability/learning and transfer seam for production and validated material tools, and Phase F care/demographic refinement as prerequisites warrant. Do not confuse scoped Phase E completion with multi-generation sustainability.

## v0.4.6 — G1 discovery and transmission implemented

[PHASE_G1_KNOWLEDGE.md](PHASE_G1_KNOWLEDGE.md) implements authentic seed/fiber experiments, individual knowledge, paid teaching and slow practical proficiency for the two currently supported methods; G1 ordinary worlds receive no experimental grant. E agriculture can now emerge and survive original inventor death through taught successors. The ten-year trial improvements are real but extended starvation shows the Founding Community gate remains open. Next scoped priority: E/F labor and sustainable production/care/demography refinement with genuine material tool access and appropriate voluntary willingness seams; further G belief and knowledge categories only where mechanics warrant.

## v0.4.7 — E sustainability refinement implemented

[E refinement](ECOLOGY_SUSTAINABILITY_REFINEMENT.md) addresses gathering logistics, regenerative resource access, meal selection and measured season planning. All three growing 10y trials survive and a fixed-population 30y control maintains food/water/nutrients; growing 30y extensions still collapse (years 12–14). Next scoped dependency: F voluntary reproduction security/care and age-labor feedback. Tools, regional fields and other food webs are future physical/knowledge dependencies; not arbitrary productivity or fertility changes.

## v0.4.8 — Phase F household demography implemented

[PHASE_F_DEMOGRAPHY.md](PHASE_F_DEMOGRAPHY.md): Schema v15 opts into individual food expectations, voluntary birth spacing, shared childcare, age-dependent work and household cover for illness and shortage. Nine 30-year growing seeds have no starvation deaths, where v0.4.7 rules starved by year 14 in all three paired seeds. No trial produced a third generation, so multigenerational sustainability remains open. Next scoped dependency: unrelated founders together with additional real food production.


## v0.4.9 — Phase G2 skills and knowledge implemented

[PHASE_G2_LEARNING.md](PHASE_G2_LEARNING.md): Schema v16 adds a method registry with prerequisites, close sowing, root pits and wild plant tending, goods that wear out, personal interest and better lessons. Craft teaching no longer dies out, and nine unrelated founders reach a third generation in all three 60-year trials. The default three founders still cannot. Next scoped dependencies: an ordinary start with unrelated founders, checking the tending assumption, and more fields or fish habitat as real resources.

## v0.4.10 — Phase G2 refinement implemented

[PHASE_G2_LEARNING.md](PHASE_G2_LEARNING.md): genuine experiments, personal observation, honest pace, household view of shared work, sensitivity trials and benchmarks. Open before any wider claim: the uncalibrated plant growth behind tending, hunters who keep the prey reserve while starving in a drought, an ordinary start with unrelated founders, and more than one camp. Phase H has not begun.

## v0.4.11 — unrelated founders and gender implemented

The ordinary start now has nine unrelated founders, and gender is part of the game. Still open: hunters who keep the prey reserve while starving, the uncalibrated plant growth behind tending, and more than one camp. Social roles, relationships and customs around gender belong to Phase H and have not begun.

## v0.4.12 — crisis hunting, plant regrowth and several camps implemented

The four steps agreed after G2 are done: people in a food crisis, plant growth against published data, unrelated founders and more than one camp. Next candidates, not started: the fat shortage rule from Phase B, which kills well-fed people too fast; food sharing or exchange between neighbouring camps; animals that spread back into emptied ground; and smaller saves for many camps. Phase H has not begun.

## v0.5.0 — Phase H, first part implemented

The owner chose to go on to Phase H and to rebalance later, once more of the main mechanisms exist. Done: emotions, contentment, directed ties, consent of both sides, and their effects on everyday choices. The second part followed in v0.6.0. Collected for the later rebalance: the Phase B fat shortage rule, digging losses, no exchange between camps, animals that do not spread back, and birth rates under Phase H.

## v0.6.0 — Phase H, second part implemented

Done: making up, reputation by talk, beliefs shared through experience and talk ([PHASE_H_CULTURE.md](PHASE_H_CULTURE.md)). Next candidate, not started: Phase I, perceived leadership and group decisions. The rebalance still waits for the owner.

## v0.7.0 — Phase I, first part implemented

Done: the player as an assistant ([PHASE_I_ADVICE.md](PHASE_I_ADVICE.md)). Next: how camps come to decide, or not, by custom: each alone, together, by elders or those who know, or by following someone. No leader and no agreement is required, and a camp's way can change. The rebalance still waits for the owner.


## v0.7.1 — consolidation implemented

[Consolidation notes](V071_CONSOLIDATION.md): confirmed edge cases, sparse caregiving safeguards, advice scaling and cross-agent handover. Next proposed gate: review demographic/ecological balance and explicit migration travel time before expanding Phase I collective decision-making. No numerical retuning or government feature is authorized by this patch.


## v0.7.2 — balance foundation audit

[Evidence and contract](V072_BALANCE_AUDIT.md). Corrected nutrition damage rounding, meal equality and arrival-day household travel. Diagnostic monthly snapshots distinguish observed shortages, individual expected food security and available adult peers. Next: scoped paid multi-camp contact and movement opportunities (including across empty neighbouring ground), then validate remembered sustainable food returns and household projections before institutional expansion. No forced pairings, nutrient creation, population quotas or automatic transfer of truth across camps.


## v0.7.3 — regional contact and yield experiment

[Implementation and evidence](V073_CONTACT_YIELD.md). Paid two-valley contacts are enabled for new normal worlds; the seasonal food-outlook and surveys are opt-in until broader validation. Next gates: compare more 60–100-year runs and stress larger/dispersed populations, examine the remaining age/cohort/household bottlenecks, refine forecast uncertainty, route interruptions and actual in-transit provisions before broader trading journeys. Then consider collective decision-making without predetermined leaders, outcomes or institutions. Do not treat observed net yield as a calibrated carrying capacity.

## v0.8.0 — G3–G8 narrow technology loop implemented

[PHASE_G3_G8_TECHNOLOGY.md](PHASE_G3_G8_TECHNOLOGY.md): schema 25 implements five early material methods, their finite stock/tool transactions, fallible experiments, prerequisites and improvement, actual teaching, loss, local specialization, limited two-camp barter and bounded historical tracing. Prior v24 modes remain available. The next gate is review of 60/100/200-year paired and stress results, including craft labor/benefit and whether cross-camp transfer really occurs, then add only supported material/ecological opportunities (wood regrowth, aquatic foods, shelter, fire, containers and transport) with accounting tests. No calendar-driven ages, predetermined tech success, forced population growth, currency, political institutions or leader role in this milestone.

## v0.9.0 — G9 composition-driven invention foundation

[PHASE_G9_INVENTION.md](PHASE_G9_INVENTION.md): schema 26, opt-in new normal scenario. Compose cutting and soil-tool variants from practiced cutting/shaping/binding and physical head/handle/joint primitives; actual paid work determines need, available materials and uncertain prototypes determine feasibility, actual field use determines validation history. Existing paid teaching, trade, wear, losses and old-save semantics remain. Next review 60-year adoption/cost and loss, then add real physical domains (fire, shelter, containers, aquatic work, renewable wood) one at a time. No scripted eras or unrestricted physics invention.


## v0.10.0 — Tribal evolution H1–H10 minimum slice

[Tribal evolution](TRIBAL_EVOLUTION.md) implements independent founding populations, stable membership and lineage, shared existing survival systems, paid travel and contact, personal directed opinions, real technology exchange, informal influence, voluntary fragmentation/integration and extinction, and a diagnostic local advice interface. H1–H10 here refer to the owner-approved **tribal track**, not the previous Phase H psychology and culture. Next gates: many-seed, long-horizon viability, wider actual geography, measured scalability and discovered-only player information. Formal governance, warfare and political borders remain separate unapproved designs.

## v0.11.0 — geography and resource exchange

[Implementation and evidence](REGIONAL_GEOGRAPHY_EXCHANGE.md). Five flat lowland climates/soils, local deterministic weather and exact conserved direct food/raw and raw/raw exchange, paid quotes, bounded preparation and known-route decisions. Prior tribal mode stays available. Next gates are multiple seeds/horizons across different profiles, physical productive options in harsh locations, actual transport/storage and cost of exchange, broader ecology/terrain, and scaling. Do not introduce full markets, war, state governance or political territorial claims without their own contracts and owner approval.

## v0.12.0 — settlement economy (experimental opt-in)

[Contract and trial evidence](SETTLEMENT_ECOLOGY.md): woodland mosaic/renewal, freshwater marsh proxy and paid fishing; shelter and drying material/time accounting; bounded local task practice and three-valley day trips. Next: isolate regional viable-area/yield and labor bottlenecks, compare paired multi-seed 60–200-year results, test autonomous drying/capital adoption, then real terrain, tidal/coastal ecosystems, boat/cargo transport and explicit division of labor. No arbitrary demographic targets or assumption of a viable global market.

## Society integration gate (v0.13.0 onward)

The revised six-step track has begun with the [regional society experiment](REGIONAL_SOCIETY.md). Advance only after stress trials demonstrate real causal consequences of neglected systems. Next: land stewardship and collective storage/distribution allocation; richer willingness and leadership continuity; varied rival strategies; multi-seed 60–200-year matched trials and an explicit meaningful success condition. Do not force collapse by scripted penalties or retune yields to a target outcome.

## v0.14.0 — P1–P6 strategic governance (experimental)

[Strategic governance contract and validation](STRATEGIC_GOVERNANCE.md).
Implemented seasonal outlook and active reserve planning, cooperative
work ordering and preventive physical storage/preservation, optional
vulnerable-member ration protection with personally experienced fairness,
explicit successor affiliation, proactive paid contacts/migration planning
and a tribe-specific multi-year development objective. The balance gate
remains open until enough paired trials demonstrate meaningful influence,
early crisis prevention and generational viability; do not advance to
formal warfare/governments merely because all six code slices exist.

## v0.15.0 — review, balance and speed (implemented)

See [REBALANCE.md](REBALANCE.md). Candidates after this: body fat that is stored in good times, a land outlook that counts fat, help between camps of one people, and cheaper plants and weather for worlds of thousands.

## v0.16.0 — Q2–Q7 development track

[Q2 first slice and follow-up gates](ENVIRONMENTAL_RESILIENCE.md).
Q1 is reserved for Claude. Q2 first slice implemented; complete vessel/storage,
broader hazards/recovery and paired long-run validation. Q3 economy, Q4 political
and cultural institutions, Q5 intertribal relations, Q6 emergent technology,
and Q7 gameplay are subsequent gates, not implemented by this release.

## v0.17.0 — Q3 first economy slice

[Regional aid contract](REGIONAL_AID.md): same-affiliation inter-camp surplus
sharing without a matching barter lot, real food stock and cargo time,
recipient need, donor reserve and refusal. Still need evidence of endogenous
aid under scarcity, better targeted requests and consent, wider economic
institutions and price/transport/storage mechanisms. Q4–Q7 remain open.

## v0.18.0 — Q3–Q7 integrated first slice

[Cooperation and agency](COOPERATION_AND_AGENCY.md). The first integrated
implementation links actual locally motivated outreach, consent and directed
intertribal relations, physical cargo technology and a specific player proposal.
The next gate is causal investigation of the negative scarcity trial, then
richer productive economies, institutions, treaties, technology domains and
gameplay outcomes. Q3–Q7 remain ongoing.

## v0.19.0 — Q3–Q7 early tribal foundations

Functional experimental milestone: unequal negotiated exchange, accountable
voluntary mandates, conditional exchange compacts, actual water-carrying
technology, and selectable objectives tied to real welfare and action. See
[contract, controlled and natural trials, and next gates](TRIBAL_FOUNDATIONS.md).
Next priority is diagnosing rare spontaneous emergence and drought failure,
then broader economy/governance/diplomacy/technology and mobile gameplay
validation; Q1 remains Claude's scope. No default change.

## v0.20.0 — review, and the order of work from here

[Neighbours, dry streams and speed](NEIGHBOURS.md). The proposed order of work, for the
owner to confirm. Each stage closes with a check that can be run.

| Stage | Check that closes it |
|---|---|
| 1. A game worth an hour: goals of different lengths, a story of events and causes, a guided start | The owner plays an hour on a phone and can say why things went well or badly |
| 2. Lasting families: stored body fat, land outlook that counts fat, partners from other peoples, changing wishes | 100-year worlds where births follow food and safety, over 10 seeds |
| 3. Food people grow and keep: more fields, stores, water storage | Camps with fields and stores get through a dry year better than camps without |
| 4. Goods, trades and routes | Trade grows where places differ and shrinks where they are alike |
| 5. Customs and disputes | Peoples end up with different customs, and some with none |
| 6. Towns and thousands | 1,000 people run smoothly on a phone, with the same rules as 45 |

Nothing here sets a population target, a fixed era or a guaranteed leader.
