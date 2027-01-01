# Geography and hex tiles — contract for future agents

## Founding world

One regular pointy-top hexagon with **1 m² surface area**, 1 m soil depth and 1 m sky height. The previous square's area and volumes are retained, not its literal square outline. Circumradius ≈ 0.6204 m, bounding width ≈ 1.0746 m, bounding length ≈ 1.2408 m. The two vertical metres still mean Y = -1…+1 m around the flat ground. Three individual markers keep stable human IDs. This is a strategy/simulation test unit, not a real habitat.

Each hex is identified by immutable axial coordinates `(q,r)` and ID `hex:q:r`. Six neighbor offsets in edge order are (+1,-1), (+1,0), (0,+1), (-1,+1), (-1,0), (0,-1). The third cube coordinate is `s=-q-r` if needed later. Metre positions `x,z` remain separate. The first hex's center is (W/2,R), and center(q,r) = (W(q+r/2+1/2), R(1+3r/2)). Shared seams are traversable; the external perimeter is not. Current grid is a bounded dense parallelogram of axial rows/columns, not a global map. Negative coordinates, streaming chunks, and arbitrary sparse shapes are future work requiring explicit migrations.

## The layers of a tile

| Layer | Canonical data in v0.3 | Status |
|---|---|---|
| Identity / topology | ID, q/r, six neighbors, 1 m² area | Implemented |
| Physical land | Surface Y, soil depth, elevation (m), slope (degrees), landform | Flat plain only |
| Ecology | Biome, vegetation biomass kg/m², organic mass kg/m², soil water L and capacity L | Simple grass growth and bounded soil water |
| Soil / hydrology | Texture, drainage class, fertility index, surface-water class | Scenario descriptors; profiles initialize soil water, capacity and grass. No flow simulation |
| Climate | Climate zone, world temperature °C, precipitation mm/hour, sunlight | Temperate, shared climate; no spatial weather yet |
| Geology / resources | Bedrock survey status and resource survey status, distinct finite test food/water stores | Unassessed geology/minerals. No hidden or invented deposits |
| Society | Individuals, clans, local observation | Position and identity kept separate from geography |

Geography is a relatively stable **description** of the land; ecology and resources are mutable quantities. Do not equate biome labels with biomass or assume a resource exists just because a geology label would make it plausible. Soil water is not potable water, grass is not food, and the sky envelope is not a weather simulation.

## Seeded scenario profiles

New tiles vary deterministically by seed and coordinates. Existing tiles never get rerolled by expansion. Starter `hex:0:0` is always loam grassland. All profiles are temperate flat grassland deliberately; no fabricated terrain height, river or vegetation type unsupported by the simulation. The values are illustrative game parameters, not measured soil properties.

| Profile | Texture | Drainage | Fertility index | Initial soil water / capacity (L per tile) | Initial grass (kg/m²) |
|---|---|---|---:|---:|---:|
| loam | loam | moderate | 0.65 | 125 / 250 | 0.19 |
| clay | clay | slow | 0.60 | 185 / 320 | 0.21 |
| sand | sand | fast | 0.35 | 60 / 160 | 0.13 |
| gravel | gravelly loam | fast | 0.45 | 85 / 200 | 0.16 |

Only the starting tile has the finite 0.30 kg food and 0.45 L drinking-water test supplies. Fertility and drainage labels are exposed to observers/inspectors but do not yet change the minute ecology equations. A realistic ecology requires calibrated properties and conservation.

## Future systems must read the same tile facts

| Domain | Expand the geography contract before implementing gameplay |
|---|---|
| Ecology | Soil horizons, fertility/nutrients, water-table and runoff, real vegetation assemblages, local climate and carrying capacity. Add surface/groundwater transfer and seasonal cycles with conservation. |
| Technology | Surveyed resource deposits with quantities, grades, accessibility and extraction cost. Techniques discover and use available materials (clay, fibres, wood, stone, ores), never unlock solely by calendar age or grant resources from labels. |
| Adaptability | Track individual and clan knowledge of locally observed climate, food, hazards and terrain; clothing, shelter and subsistence adapt through learning/experiments. Separate actual facts from incomplete knowledge. |
| Navigation | Elevation/slope, substrate friction, water depth and passability, movement cost per mode, roads and crossings. Real-height geometry and continuous collision rules are prerequisites for non-flat terrain. |
| Combat | Future game-only movement, visibility, high ground, cover, supply and chokepoints derived from terrain and adjacency, not hardcoded biome bonuses or a separate map. Do not implement combat until terrain and movement support it. |
| Expansion | Landforms (hill, valley, mountain, floodplain, coast), biomes (forest, wetland, steppe, desert, tundra), hydrology (river/lake/sea), substrate/bedrock and geology; add each only with physical representation and validated rules. |

No new behavior is implied merely by documenting a future system. Treat the current profile enumeration as versioned data, not the finished geographic taxonomy.

## Engineering entry points

- `src/core/grid.mjs`: `coordinate`, `tileId`, `tileCenter`, `tileVertices`, `tileAtPoint`, `neighbors`, `tileDistance`, `validCenter`, `clearTerrainPath`.
- `src/core/geography.mjs`: scenario geography generation and schema validation.
- `src/core/world.mjs`: JSON authority, validated actions, expansion and migrations.
- `src/core/survival.mjs`: local observations, detached geography records and finite consumption; uses topology helpers.
- `src/view/renderer.mjs`: topology-derived land/sky geometry, outlines and picking. Do not define gameplay in renderer.

Expansion uses `dispatch(world, {type:'world.expand',columns,rows})` (or core `expandWorld` for tests). The UI adds one axial row and column (1 → 4 → 9 tiles) to demonstrate adjacency, not a full map generator. UI capped at 100 tiles for the prototype. Old v1/v2 worlds migrate as square grids with their original IDs, positions, resources and dimensions; start a new world for hex. Do not silently convert their geometry or discard their saves.

## Human geography extension (design only)

The owner requires geography-specific adaptability to reduce disease risk in that geography, increase usable arable land and potentially enhance skills/technology. Arable land increases potential food production. See [HUMAN_SIMULATION.md](HUMAN_SIMULATION.md) (H-03, H-07, H-08) for requirements and proposed distinctions between natural, accessible and cultivated area. Adaptation is not an implicit modification of soil, geometry or resource stocks. [SIMULATION_MODULES.md](SIMULATION_MODULES.md) proposes integration with biology, disease, agriculture and learned capability. These are future extensions; the current flat temperate profiles, tile size and expansion contract remain unchanged.

## Riverbank fixture

The optional new two-hex scenario adds exactly one riverbank profile with symbolic blue channel geometry, finite potable stock and explicit upstream/downstream ledger; see [RIVER_LIFE_EVENTS.md](RIVER_LIFE_EVENTS.md). Full hydrology and adaptation remain future work.

## v0.3.4 territory extension
The original topology stays canonical. The ecology test scenario reserves 1000 × 1000 axial addresses, with 100 × 100 underlying cells per regional accounting patch. The 32 × 32 detailed window occupies part of patch 0:0; it is not added to the regional area. Reserved geography is deterministic and queryable but unmaterialized (no usable stocks or traversal). See [ECOLOGY_ARCHITECTURE.md](ECOLOGY_ARCHITECTURE.md); future patch activation must conserve resources rather than refill cells.

## v0.4.0 simulation resolution

The new regional scenario simulates all 100 accounting patches, distinct from old E0 reserved geometry. Local metre-scale physical geometry and stable IDs are preserved; grass/moisture/organic values are projections of regional patch stocks, with no second owner. Reserved geometry cannot be directly traversed, but camp excursions resolve via finite travel time. See [ECOLOGY_IMPLEMENTATION.md](ECOLOGY_IMPLEMENTATION.md).

## Refined watershed geography (v0.4.1)
The new scenario reserves the q=1 axial corridor in the existing basin (1,000 tiles, 1,000 m²), not extra terrain. Ten 100-tile reaches own water and aquatic stocks; channel geography is deterministic even in reserved coordinates. The first cell remains the sole camp access point; other channel cells have no terrestrial food/soil/grass stock. Detailed geometry remains flat and does not yet simulate flooded banks, swimming or elevation-driven navigation. See [ECOLOGY_REFINEMENT.md](ECOLOGY_REFINEMENT.md).

## Geography and adaptation (v0.4.3)

Phase C uses the watershed's existing deterministic daily weather and the existing stratified soil sample coordinates. Soil familiarity is weighted by actual sampled land profiles, not generated from a new biome or from a tile ID; seasonal context is common within this temperate region. Crossing a seam does not confer instant experience or increase generic illness risk. Independent durable individual practice and temporary seasonal exposure are documented in [PHASE_C_ADAPTATION.md](PHASE_C_ADAPTATION.md). New climate and biomes require their own validated physical simulation/profile contracts.

## v0.11.0 regional lowlands

[Regional geography and exchange](REGIONAL_GEOGRAPHY_EXCHANGE.md): optional diverse regions use a common coordinate/profile function for actual soil at all resolutions and a deterministic local climate/weather function. These are still flat temperate grassland, not mountains, forest, desert or ocean geometry. Existing hydrology, ecology, adaptation and surface material sampling react to actual parameters; no biome label grants knowledge, food or material stocks.
