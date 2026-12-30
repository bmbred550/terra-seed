# Roadmap — grow the world, not the feature list

| Milestone | Scope | Gate before expansion |
|---|---|---|
| V0.1 Foundation | 2 m × 1 m × 1 m grass/soil with three spherical clan markers | Stable IDs, movement validation, deterministic ticks, save/load, rendering and expansion invariants |
| V0.2 Spatial continuity | Expand to 10 m × 10 m; terrain neighbors, simple resource deposits, terrain-aware navigation, measure cost | No position drift, stable cells, bounded and consistent local movement and resource quantities |
| V0.3 Living individuals | Basic physical needs, inventory, gathering, water, rest, simple utility decisions | A clan can survive or fail through understandable rules; no unexplained resources; no runtime LLM |
| V0.4 Knowledge | Observe, experiment, learn, teach, preserve capabilities | Reproducible experiments; no unlock by calendar age; effort, materials and prior knowledge matter |
| Later | Larger region, multiple clans, exchange and divergence, eventually settlement and institutions | Replayable alternative histories; identical rules for player and rivals; measured CPU/memory/GPU costs |

V0.1 is intentionally a test world, not survival gameplay. Do not add every proposed V0.2 feature at once. The next suggested first change is an in-world 2×1 → larger plot expansion demonstration, followed by terrain resource quantities and transfer semantics. Add a chunk/render test before any 100×100 m visual map. Large-world architecture can grow from this foundation, but must be profiled and revised rather than assumed complete.
