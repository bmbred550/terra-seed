# Population scale — architecture proposal and measured baseline

Owner asks whether individual identities can scale from three to hundreds, thousands or millions. Keep individual identities, but do not run detailed cognitive, movement, or rendering simulation for every person every tick. Avoid claiming current code supports millions.

## Measurement (v0.3.3)
Synthetic grid, one compact stationary human per tile, observe intent, one simulated minute (240 ticks); local Node execution, single run, not device benchmark:
- 100 humans: 40,146 UTF-8 bytes for humans-only JSON (~401 bytes/person), about 52 ms per simulated minute.
- 1,000 humans: 403,623 bytes (~404 bytes/person), about 777 ms per simulated minute.
No renderer; no births, production, relationships or movement. Excludes cells, live JS object overhead, diagnostics, save compression and indexes. At same bytes/person one million humans already need ~404 MB raw human JSON, before other state; keeping full JS objects/strings, historical dead records and relationship graphs makes it much larger. Do not extrapolate timings linearly: current local observation scans cells and humans, movement collision scans all humans, tick loop scans all humans and UI/render iterates all humans. Worst case quadratic.

## Recommended tiers (proposed, not implemented)
1. Small fixture: authoritative explicit person records, deterministic simulation and tests. No need for heavy ECS dependency.
2. Hundreds/thousands: chunk spatial indexes for local observations, movement active set instead of all-person physics each tick, schedule sparse decisions and events at appropriate cadences, bounded diagnostic cache for selected/nearby individuals, instanced rendering/LOD only visible agents; measure on target mobile devices.
3. Large settlements: compact typed-array/component tables, dictionary IDs, integer timestamps/quantized bounded attributes, regional stock accounting, staggered jobs and chunked saves. Keep named or interacting individuals accessible; avoid all-pairs relationships (1M²). Use sparse directed ties with budgets.
4. Very large world: multi-resolution simulation. Near player/active conflicts/trade simulate individuals at appropriate detail; distant stable regions aggregate similar demographic/economic cohorts, with persistent seed and stable identity records when resolved. If strict individual identity is mandatory, store compact individual records and scheduled events but aggregate computations; do not generate or discard people arbitrarily. Birth/death, ageing, kinship and stocks must reconcile across LOD transitions without duplication or rerolling identity. No promise of exact individual decision equivalence for aggregated regions: this is a design trade-off requiring owner approval.
5. Dead individuals: retain immutable compact identity, lineage, birth/death dates and cause in archival chunks, not live arrays/physics/render loops. Detailed narrative/event history is optional/bounded; never reuse IDs. Record actual births/deaths once and keep active counts exact.

Avoid real-time millions of per-agent LLMs, dense pairwise relationships, universal pathfinding, full-resolution 3D meshes, all-world scans and full JSON reserialization every frame. Before scaling past small tests, profile CPU, memory, save size, frame time, and deterministic replay at 100/1,000/10,000. Establish identity/ancestry and aggregate-to-individual reconciliation invariants before changing persistence. No optimization changes in this release.
