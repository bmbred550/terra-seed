# Phase A — modular decisions (implemented in v0.3.1)

Owner approved implementation: motivation → goal → strategy → action evaluation → validated execution. This is a narrow compatibility release, not a population simulator. Read HUMAN_SIMULATION.md (approved H-01–H-08) for the wider design.

## Actual code

| File | Ownership |
|---|---|
| src/core/decision/motivations.mjs | Derive motivations, goals, willingness, and priority tiers from existing needs and manual intent. |
| src/core/decision/strategies.mjs | Propose contingent plans using local observation and topology. Direct consumption, local rest/observation, or move then consume. |
| src/core/decision/registry.mjs | Immutable action catalogue; each definition declares category, ability, willingness and structured command builder. |
| src/core/decision/engine.mjs | Pure evaluation, hard feasibility gates, ordering and selection; optional validated executor callback with rejection fallback. |
| src/core/survival.mjs | Minute cadence, observation, finite consumption, rest, movement delegation and bounded diagnostic cache. |
| src/core/world.mjs | Shared pure validateMove query, dispatch and fixed tick schedule. |
| src/main.mjs | Selected-human decision inspector (preview or actual last minute). |

The enabled action IDs are eat, drink, rest, observe and move. Player movement is still a validated world command; no autonomous wandering or relocation is added. A strategy may consist of several actions. The only implemented multi-step strategy is move → eat/drink; it replans using fresh observation after arrival, not a persistent queue. If movement is already underway at a minute boundary, the actor remains in motion rather than starting another decision.

## Evaluation contract

The registry is constructed with createActionRegistry(definitions). Each action definition has a unique ID, category, ability(context, plan), willingness(context, plan), and command(plan). The first two return score in [0,1] and a reason; ability also returns explicit feasibility. These functions must be pure and use only supplied observations and validated queries. The command builder produces a structured proposal, not effects. An executor must validate authoritative state again before mutating; rejected effects must not mutate it.

Phase A deliberately retains v0.3 priority policy:
- thirst and hunger activate at 60; willingness is the need /100; tier 2, higher urgency first, thirst wins exact ties;
- rest activates at energy ≤40 or when continuing rest below 65; willingness is (100-energy)/100, tier 1;
- observation is tier 0 and chosen only when no active needs (or manual observation);
- manual intent sets willingness to 1 for the requested goal and 0 for others. A satisfied consumption request becomes observation. Manual intent does not bypass feasibility or cadence.
- Ability is binary 0/1 for current supported operations. Hard infeasibility blocks an action regardless of score. Decision priority is ability × willingness within tiers, with deterministic plan order as final tie-break. An unavailable need can fall back to another useful action; when no active plan succeeds the actor waits. This preserves current illustrative need-led behavior, not a calibrated model.
- Local supplies are checked at selection and again when consuming. Remote supply candidates are limited to observed tiles, with validated straight-line waypoints ordered by distance. Movement executes through dispatch and the same validator used in ability assessment. Stable IDs resolve competition sequentially; no free resources.

Future action definitions may use graded ability (skill, technology, health), and separate willingness evidence (belief, goals, preferences, risks). These inputs are **not implemented as persistent personality attributes** in Phase A. No stochastic selection, invented skills, or beliefs. The test registry demonstrates that identical ability can give different choices when willingness differs. No formula is locked as a permanent biological or behavioral calibration.

## Taxonomy and extension contracts

Keep physical mechanism distinct from motivation, goal, strategy and social interpretation.

- Categories: survival, movement, production, exchange, knowledge, social, reproduction, conflict. Only the five listed action IDs are registered in the current world. Adding a category does not make an action executable.
- **Production:** gather, hunt, fish, farm, manufacture, construct are future method IDs under one production category. The productionAction adapter constructs an action definition with ID produce:<methodId> and a common command shape: type=produce, methodId, siteId, parameters. Each method will supply pure ability/willingness checks; a future production domain must validate site, available labor/time, skills, technology, input resources/inventory, land allocation and output/sinks in a shared transaction. A method can have specialized physical processes (crop growth, prey motion). Do not register any real method until supported. World dispatch rejects produce today.
- **Movement:** migration, exploration, escape, travel are strategies/goals using the same move primitive (and potentially observe, rest and consume); no new physical migrate action. Only local resource seeking is implemented.
- **Conflict:** attack/defend and other future physical actions can use registry and domain validation. They are not registered now.
- **Crime:** a future social/legal classification of physical actions using ownership, consent/permission, custom and applicable law. Not a physical action or category. Belief and perceived consequences can influence willingness separately from ability. Do not prohibit all undesired actions at the physical feasibility layer merely because a future society labels them unlawful.

## Inspector and state compatibility

Select a human. The inspector explains goal, strategy, planned actions, last choice, ability and willingness scores, priority tier and reasons for blocked/alternative candidates. It displays the latest executed decision from a per-world WeakMap diagnostic cache; this is intentionally not serialized or used by the policy. Before the first decision or after reload it shows a clearly labeled current preview; a moving human without cached trace reports current motion. A trace may describe the previous minute even if intent or resources have since changed. Multiple waypoints for the same goal/strategy are grouped in the panel. Manual move destinations are supplied by the existing controls.

Schema remains v3; no changes to identity, geometry, resource units, needs, event format, save slots or v1/v2 migrations. Existing minute rules and tick order are retained. The trace is detached for inspection. No runtime LLM, RNG, dependencies, new biological state, production outputs, criminal law, combat, or death/reproduction.

## Tests and limitations

Run npm run check (41 Node tests, including 8 new decision tests). Coverage includes registration, willingness/ability independence, hard feasibility, fallback, distinct initial decisions, two-step movement/consumption, read-only diagnostics, save/reload, local knowledge, and production command rejection. Existing 33 regression tests remain intact. A separate differential comparison against the pre-Phase-A implementation matched complete world state across 40 scenarios × 15 minutes (600 minute boundaries). Actual WebGL browser smoke test was attempted but could not launch: the Chromium wrapper's executable target was absent in this workspace. The UI is not browser-verified, and the tiny fixture is not a scaling benchmark.

Phase B supersedes the v3-only status above: movement now uses graded health/energy capacity and deceased humans cannot act. See [PHASE_B_BIOLOGY.md](PHASE_B_BIOLOGY.md).
