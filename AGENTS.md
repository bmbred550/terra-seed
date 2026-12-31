# Terra Seed — instructions for future development agents

Read `README.md`, `docs/ARCHITECTURE.md`, `docs/GEOGRAPHY.md`, and `docs/ROADMAP.md`, `docs/HUMAN_SIMULATION.md`, `docs/SIMULATION_MODULES.md`, and `docs/PHASE_A_DECISIONS.md` before changing the project.

## Non-negotiable direction

- Confined player freedom; consequences arise from explicit world rules. Do not add a runtime LLM, external AI API, arbitrary text-to-action generation or per-NPC generative calls.
- Start small, use incremental testable milestones, preserve dynamic alternative history. No fixed historical ages or predetermined civilization identities. Do not add unrequested gameplay features.
- Keep Terra Seed independent from Albion Tides. General procedural asset techniques can be adapted later without tying repositories together.
- Realism means traceable mechanics and consistent quantities, not necessarily photorealistic art. Placeholders must be clearly labelled.

## Engineering contracts

1. World state is authoritative and serializable JSON. Keep the simulation independent of rendering, DOM, wall clock, storage and network. Renderers only read state.
2. Coordinates/quantities use explicit units: metres (X/Z ground, Y up), seconds, kg, L, °C. For new initial plots, regular hex area exactly 1 m², Y ∈ [-1,+1] m (1 m soil, 1 m sky, ground Y=0). Hex axial q/r and world-space metre x/z are distinct. Legacy square saves keep their original footprint. Preserve topology IDs and positions through expansion; do not encode graphics-space coordinates into state.
3. All gameplay mutations go through validated actions or documented deterministic systems. Reject unsupported or invalid commands without side effects. Keep player and future rival AI subject to the same rules.
4. Keep stable IDs independent of array position, mesh identity and display text. A sphere is a visual marker, not a human body.
5. Never use `Math.random()`, `Date.now()`, `performance.now()`, browser state, or framerate inside core simulation. Use world seed plus explicit deterministic RNG state for future random events. Clock supplies fixed ticks.
6. Bump schema version and add an explicit migration + tests when changing persistent schema. Do not silently drop old state. No silent state loss on loading an invalid save.
7. Write a relevant test and run `npm run check`. Verify 3D rendering and input in a real WebGL browser when available; distinguish actual browser checks from test doubles. Record limitations honestly.
8. Current renderer is intentionally minimal and local scale. Add chunking, spatial indexing and LOD only when needed and measured, without changing simulation semantics. Do not claim large-scale performance from the small hex prototype.
9. Keep dependencies small and justified, do not introduce backend hosting or recurring costs without agreement. Preserve a local runnable development path.
10. Update project status and architecture documents after structural work. Commit cohesive changes; avoid rewriting existing history.

11. Geography is shared canonical tile metadata, distinct from changing resource quantities and individual knowledge. Keep future ecology, technology, adaptability, navigation and combat derived from the same geography. Do not create landforms or resource deposits that are unsupported by geometry and simulation. Follow `docs/GEOGRAPHY.md`.

12. Human simulation: follow the owner requirements H-01–H-08 in `docs/HUMAN_SIMULATION.md`. Keep ability and willingness independent, biological reproduction independent of marriage, disease effects explicit, and adaptation tied to geography. The document distinguishes approved direction from proposed formulas and details.
13. Use `docs/SIMULATION_MODULES.md` as a proposed integration and acceptance-test guide. Do not treat future component names as existing code or implement a full simulation without incremental scope approval. Preserve v0.3 behavior and topology until the relevant slice is explicitly authorized and tested.

14. Phase A is implemented: follow `docs/PHASE_A_DECISIONS.md`. Register supported physical actions via the decision registry; keep strategy and legal/social interpretation distinct from execution. Future production methods share the production adapter and require a validated finite-resource domain executor. Migration reuses movement; crime is social classification. Do not enable unsupported actions or treat the illustrative scores as calibrated.

15. Phase B: read `docs/PHASE_B_BIOLOGY.md`; preserve terminal identities, exclude dead agents from action, collision, observation and rendering, and validate v4 migration and external hazard provenance. No player hazard command.
16. For Phase F/H/I, read `docs/PSYCHOLOGY_RELATIONSHIPS.md`; keep emotions, satisfaction, directed intimacy/trust, consent, fertility and leadership perceptions separate. Reproduction does not depend on existing intimacy or marriage. Non-consensual harm is never an interactive or optimized action. Psychology remains design-only.

17. Read docs/RIVER_LIFE_EVENTS.md and docs/POPULATION_SCALE.md before expanding water, disease or population; preserve one-source ledger, v5 save migration, seeded event order and stable identities. Profile before scaling; do not claim million-agent support.

18. Follow `docs/POPULATION_DYNAMICS.md` before implementing birth, archiving or migration. Do not permanently retain every genealogy; retain necessary references and meaningful history, archive/roll up aggregate population counts, and prune only through tested deterministic migrations. Never reuse IDs. Use causal demographic feedback rather than arbitrary population caps, forced fertility, or conflict as a population-control lever. Migration conserves people; interstellar migration remains far-future design only.

19. Read [docs/ECOLOGY_ARCHITECTURE.md](docs/ECOLOGY_ARCHITECTURE.md) before ecology, production, or reproduction work. E0 territory is implemented: one-square-metre underlying hexes, 1 km² reserved region, 1,024 m² detailed initial window; reserve is not simulated food. Preserve exact area and single ownership of stocks across patch/detail resolution. E1–E5 physical ecology and sustainable plant food first; E6–E8 food webs, sustainable yield, population accounts/retention/indexes before reproduction. Never generate food from a geography label or claim a conditional planning budget proves sustainability. Do not allocate a million dense tiles or exceed technical limits without measured redesign.

20. For v0.4.0 read [docs/ECOLOGY_IMPLEMENTATION.md](docs/ECOLOGY_IMPLEMENTATION.md), the actual E1–E10 minimum-slice contract. Schema v7 regional mode runs daily canonical patch ecology and time-budgeted camp excursions; legacy/E0 saves do not acquire new state. Do not double-count projected local quantities, manufacture food, bypass voluntary demographic eligibility, or claim indefinite sustainability from ten-year uncalibrated controls. Run both regression tests and relevant ecology trials; record real-benchmark limitations. Full fishery/hydrology, field calibration, movement/large-world persistence, technology discovery and demographic realism remain open.

21. For v0.4.1 follow [docs/ECOLOGY_REFINEMENT.md](docs/ECOLOGY_REFINEMENT.md): schema v8 refined scenario is opt-in in core and default in the browser. Keep the channel corridor inside the same area/accounting space, never count the one-litre access buffer twice, and distinguish measured physical stocks from illustrative habitat indices. Preserve v7 behavior on migration. Do not convert fish to food without an explicit knowledge/time/stock transaction. Re-survey costs real travel and labor; no omniscient resource refresh. Run refined trials as well as `npm run check`. IndexedDB is browser persistence only, and the motion index is transient.

22. For v0.4.2 follow [docs/PHASE_B_REGIONAL_BIOLOGY.md](docs/PHASE_B_REGIONAL_BIOLOGY.md): schema v9 opts into cumulative nutrition stress and annualized generic life-event risk only for the new watershed scenario, preserving v8/older outcomes. Biology receives actual allocated intake ratios, never creates food/water. Keep thresholds illustrative and separate from actual medical/actuarial claims. Rerun `npm run biology:trials`, prior refined ecology trials and `npm run check` when changing relevant systems. The long-term growing-clan failure is recorded; investigate genuine care, labor and food insecurity instead of introducing a covert cap, forced fertility, automatic food or founder invulnerability.

23. Follow [docs/PHASE_C_ADAPTATION.md](docs/PHASE_C_ADAPTATION.md) for v0.4.3: owner explicitly cautioned against fast adaptation. Schema v10 enables C only atop refined regional biology; prior modes migrate unchanged. No adaptation from crossing seams, no instant universal modifier or inherited experience. Thermal exposure is simulated daily and gradual; paid land practice is distributed across actual sampled substrate types, bounded by paid work and effective only the following day. Keep this contextual familiarity distinct from technical skill/knowledge, and keep cultivation constrained by real land, time, seeds and method. No disease immunity or clinical calibration; Phase D must model distinct exposures. Run `npm run adaptation:trials`, prior relevant trials and regression checks; retain honest long-run demographic constraints.
