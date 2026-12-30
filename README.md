# Terra Seed

**Version 0.1.0 — the first two cubic metres.**

An original, offline-first alternative-civilization sandbox. The long-term goal is a world in which clans develop different histories through bounded actions, local knowledge, resources and interacting systems. No fixed technological ages, no runtime LLM and no paid API. This milestone deliberately does not attempt to simulate a viable Stone Age settlement.

## Run the prototype

Requirements: Node.js 20+ and a modern WebGL 2 browser. No npm installation, API key, account or external asset downloads required.

```sh
npm start
# Open http://127.0.0.1:4173
npm test
```

The initial world is paused. Drag the 3D view to orbit; scroll or use +/− to zoom. Select one of three spherical human markers and move it using the X/Z controls or click **Move on terrain**, then click an empty location on the grass. Run time or step one fixed tick. Select a grass plot to inspect, water or trim it. Save and load use this browser's local storage. A new world clears only the working state; the saved state is retained.

## Current scope

- Exact physical bounds: X = 2 metres, Z = 1 metre, soil depth = 1 metre below ground (Y = 0). Surface area = 2 m²; soil volume = 2 m³. Two adjacent 1 m² cells, not a 2-metre-high container.
- Three spherical, individual human **markers**, each with its own immutable ID, clan membership, position, radius and movement state. These are symbolic placeholders, not actual human sizes or fully simulated people.
- Actual 3D WebGL geometry, deterministic procedural grass, layered soil, camera controls, click selection and state-driven presentation.
- Render-independent deterministic fixed-step simulation. Validated movement, boundary and continuous path collision checks, soil water/grass state and versioned saves.
- Constrained actions, no runtime AI service. Ecological formulas are simple placeholders; grass clipping leaves the modeled biomass system and excess water drains into an unmodeled sink. No claims of physical or biological accuracy.

## Repository map

| Path | Purpose |
|---|---|
| `src/core/world.mjs` | Authoritative world state, commands, movement, ecology, expansion, save codec |
| `src/core/clock.mjs` | Fixed step wall-clock adapter |
| `src/core/storage.mjs` | Local persistence adapter |
| `src/view/renderer.mjs` | WebGL presentation, orbit camera, picking and procedural mesh generation |
| `src/main.mjs` | Input and UI orchestration; no simulation rule definitions |
| `test/` | Headless contracts and regression tests |
| `docs/ARCHITECTURE.md` | Cross-system invariants, units and extension seams |
| `docs/ROADMAP.md` | Scoped next milestones and gates |
| `AGENTS.md` | Mandatory engineering guidance for future development |

## Development checks

`npm run check` checks JavaScript syntax and runs the dependency-free Node tests. Changes to time, state, actions, units, collision or persistence must add a regression test. The browser needs WebGL 2. No live deployment is configured.

The tiny world is a technical test fixture, not a realistic habitat. Expand the model only after agreeing a domain and its acceptance tests. Keep all future human representations independent of their simulation identity.
