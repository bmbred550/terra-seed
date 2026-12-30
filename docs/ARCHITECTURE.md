# Architecture — initial contracts

## Scope and coordinate frame

Ground lives on the XZ plane, world-space Y is up. The soil volume spans X ∈ [0,2] m, Z ∈ [0,1] m, Y ∈ [-1,0] m. World bounds apply to marker centres minus their radius so no marker crosses the edge. Grass and balls are drawn above the soil; they are not included in the soil volume. Terrain cells address fixed integer X/Z coordinates and each represents 1 m². Soil is a depth property; do not allocate cubic voxels for undisturbed underground space.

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
       movement -> ecology (future systems)
                     |
         versioned state + bounded events
                /             \
   persistence adapter      renderer + inspector
```

The simulation never imports renderer, DOM, network or browser storage. The UI does not directly mutate terrain or human fields. Core functions are renderer-independent; `snapshot` gives a detached read copy if needed. The UI owns view selection and camera separately. No ECS framework is required today; the ID-based component-style model permits later splitting of entities into tables without changing external identity. Keep serialization and simulation boundaries even if the rendering technology changes.

### Clock and determinism

One authoritative tick = 0.25 simulated seconds. Motion uses fixed speed per tick, independent of render FPS; ecological updates occur every 240 ticks (one simulated minute). The clock adapter supports pause, fixed step, and speed changes. It clamps elapsed real time after tab stalls instead of attempting an expensive catch-up. Do not run game simulation from rendering callbacks except through the clock adapter. No offline advancement while the tab is closed. Seed affects procedural grass; current core has no random decision logic. When introducing chance, use a stable seeded PRNG and preserve its state in the save. Stable entity order resolves simultaneous moves deterministically. Event history is a bounded 200-event inspection window, not a full replay ledger.

### Mutation and movement contract

`dispatch` accepts structured actions (`human.move`, `human.stop`, `land.water`, `land.trim`) and returns a success or failure object. Rejected actions do not alter state. A move requires an existing entity, finite target within the world, free target and unobstructed straight path. Fixed ticks advance towards the target and revalidate the swept path against other entities. Blocked movement stops. No pathfinder yet; a player can choose intermediate waypoints. Water and trimming are experimental operator tools, not clan abilities or resource-conserving gameplay yet. Future actions must use the same domain validation for players and AI.

### Persistence

Schema v1 contains dimensions, seed, tick, terrain cells, clan and human components, climate, event sequence and bounded history. `serialize` produces JSON; `deserialize` validates the supported schema, field ranges, IDs, terrain cardinality, referential integrity, human bounds and collisions, and event ordering. Browser local storage contains one intentionally minimal save slot. New state version must introduce explicit migrations and tests; never make valid older saves silently unreadable. Full undo/replay and durable history are deferred.

### Rendering

Dependency-free WebGL 2 with vertex positions, normals and colours, shader lighting, depth testing, orbit camera and analytic ray picking. Procedural grass uses the world seed + stable cell coordinates; biomass and moisture drive visible density/colour. Ball colours distinguish individuals; radius currently represents an interaction marker. The renderer does not determine movement, collisions, ecology, or identity. Mesh caches are rebuilt when quantized visual state changes. No custom art pipeline needed now. The renderer is not optimized for a large map yet. GPU context recovery, resource chunking, mobile profiling, and realistic assets are explicit later steps.

## Expansion seams

`expandWorld(world, widthM, lengthM)` adds cells in +X/+Z. Existing cells retain IDs, properties, and positions. Existing human IDs and state are unchanged; new area is additive. Current dense list is capped at 10,000 cells as a safety limit, not a performance guarantee. Before large worlds use region/chunk addressing, localized indexes, sparse soil edits, and independent simulation and rendering levels of detail. Do not scale thousands of high-detail grass meshes indiscriminately. Introduce spatial queries behind core interfaces before adding many agents. Future pathfinding should replace only the local motion planner while respecting validated moves. A capability + action database, local knowledge and deterministic strategic agent policies can be layered over this substrate after survival exists.

## Model boundaries

This version cannot support three real humans in 2 m², and is not intended to. No human needs, death, reproduction, food, inventories, building, culture, seasons, discovery, rival clans, political economy, combat or settlement-scale simulation are implemented. The three balls are a test of identity and spatial mechanics. Ecology formulas are intentionally illustrative and not calibrated; water saturation and grass growth are bounded but there is no complete water, nutrient, or carbon cycle. Avoid treating debug operator controls as clan resources. Exact historical realism and richer visuals are later features, not requirements for this foundation.
