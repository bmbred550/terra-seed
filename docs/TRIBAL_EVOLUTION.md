# Tribal evolution H1–H10 — v0.10.0, schema 27

Owner approved the ten-step tribes plan on 2027-01-01. This is the **tribal evolution track** H1–H10, not a replacement for the earlier Phase H minds/culture work. It builds on G9, the previous Phase I assistant, and the existing multi-valley regional engine.

## Scope and contract

New browser scenario **Five tribes · 100 founders (experimental)** starts five independent founding populations of 20 unrelated adults each, on valleys 0, 2, −2, 4, −4. The previous nine-founder G9 scenario remains selectable. Core scenario uses `regionalTribes:true` on top of `regionalInvention` and `regionalCulture`; `tribeCount` (1–15) and `foundersPerTribe` (9–30) are configurable initial fixture bounds, not population ceilings or a target. Old saves migrate into schema 27 with the new system off. No later human spawn, stock refill, fixed tech unlock, grant, artificial population target, or special player tribe.

The existing regional geography is one-dimensional temperate grassland valleys with individual soil profiles, stream, animal and plant stocks, fields, craft stores and observations. Each founding group has its own full 1 km² ecology and paid travel. There is no simulated forest/highland/coastal world or calibrated carrying-capacity placement yet. Separation is two existing valley widths, with empty intervening land first reached by ordinary paid exploration. Founders have the same birth/health/learning/action rules irrespective of group; ages and starting locations are illustrative parameters.

| Step | Implemented foundation |
|---|---|
| H1 identity | Stable `tribeId` (current political/community membership), `originTribeId` (founding affiliation, not a genetic or fixed culture trait), existing `clanId` (kin/household production accounting), and actual `valley` stay distinct. Newborn affiliation follows the gestational parent's current and origin identities without copying beliefs, skills, tech or political views. Each group records creation, parent, founding valley, births, deaths, entrants, exits, extinction or merger. |
| H2 founding populations | Initialize independent actual ecology and separate clan ledgers at day zero. No knowledge of other settlements, no common initial store or technique. No independent magically spawned societies after day zero. |
| H3 survival | Same individual work/care/food/water/expectations/innovation/health systems and pooled local production apply to all camps. Collective settlement choices respond to remembered land and actual personal insecurity. Earlier culture and reserve customs remain derived from personal experience, not imposed society-wide. |
| H4 territorial activity | Existing finite paid walks, headcount/land impressions, voluntary household migration and carried food ledgers. On a valid partial departure into empty ground with at least three adults of one tribe, create an independent daughter community; a whole tribe relocating keeps its identity. Smaller parties may retain their community across valleys. No hard borders or ownership claims. |
| H5 discovery | A paid non-social look may sight people and learn the headcount without meeting them. A paid social visit can lead to at most three actual conversations, subject to food, route, health and available time. Separate discretionary curiosity trips per camp slot complement partner/technology trips; no access to hidden remote inventories or beliefs. Direct conversations begin individual ties and tribal-contact history. Detailed footprints, rumor about entire tribes and messenger routes remain future physical features. |
| H6 relations | Direct encounters update the existing directional personal familiarity, trust, fear, respect, attachment and resentment. Sparse historical directed edges record first and last contact, real conversations and quarrels, and sample averages of observed ties. Averages are observer diagnostics only, not camp-wide reputations or authoritative views. Recorded history doesn't grant knowledge or dictate friendship. |
| H7 exchange | Existing material lessons and two-camp barter require actual contact, both parties' available work time, living qualified teacher, personal prerequisites and finite stock. Tribal edges count actual paid incoming instruction hours/completions and exchanged goods; local existing-method lessons are counted if they occur across different affiliations. Local non-material method instruction still uses the existing clan-based teacher scope. No new general trade market, food gift system or culture broadcast. |
| H8 emergent influence | Read local informal influence from adults voluntarily looking up to known same-tribe adults with trust/respect, no office or mandatory leader. Once someone genuinely volunteers for a migration party, people who know/trust that volunteer may personally reduce their reluctance (up to 0.18 margin); every adult still independently weighs land, bonds and ability, with household and route revalidation. No preset government or imposed decision. |
| H9 lifecycle | Partial voluntary migration can split communities. On 30-day boundaries, after at least 180 days of membership and co-residence, each adult must independently prefer the same locally known community based on at least two trusted local ties, relative to their strongest own-community tie. Whole dependent households integrate only with every relevant adult's assent. A target needs a resident who is not switching away. Mere migration does not change affiliation. Last living departure into another affiliation records merger; last death records extinction. Origins persist, and people, stocks, skills and personal beliefs are never copied or discarded. |
| H10 observer/advice/tests | Browser has world-observer tribes panel (global diagnostic, including separate living methods, origins, local influence, camp navigation, directed encounter evidence and recent lineage events). Advice may target a particular present tribe or adult; refusal remains possible, locality and voice budgets apply. A final leader/player identity, fog-of-war-only playable mode, formal diplomacy and coercive orders are not implemented. Trial runner checks annual exact save/load and per-valley dry-mass, nitrogen, water and stone conservation. |

### Scheduling and accounting

- `world.mjs`: schema 27 and opt-in; start independent populations, increment tribe births/deaths in existing authoritative events, run per-camp affiliations after minds and demography; resolve actual tech contacts after local work budgets initialized as before.
- `founders.mjs`, `valleys.mjs`: stable IDs; separate ecology and observations. Technology history, kin protection, food carry and journey time are unchanged.
- `tribes.mjs`: current living headcount is derived from the living people; every group must satisfy `founders + births + joined - deaths - left = living`. Global sum matches population, and joined equals left. Stable unique group IDs never reuse; terminal identity summary retained. History is bounded to 160 recent entries plus compact origin/terminal records and actual observed edges; no all-pairs initialization. Directed personal ties remain bounded by the original mind system. Do not use historical aggregates as decision inputs.
- All time is simulated day/tick, travel follows existing units; no new runtime service or external AI. Staggered discretionary trips use seeded identity/day motivation, no new global random stream. The same seed and actions replay exactly.
- Advice is an explicit optional flag. The trial runner is autonomous (no assistant enabled). The browser remains an observer and optional assistant, not a committed final player identity.

## Reproduce

```sh
npm run check
npm run tribe:trials -- 1 10 5 20
npm run tribe:trials -- 2 60 5 9
```

Arguments: seed, simulated years, initial communities, adults per community. The runner prints annual measurements, with progress every five simulated years. The trial uses G9 and the actual ecological ledger, not an offline invented population. The runner stops if everyone dies; it does not hide failure or force survival. Use longer horizons (200/500/1000) and wider seeds after profiling; these are not promised calibration gates already passed.

## Verification and limits

- Unit/regression tests: final `npm run check`: 304/304 passed, including eight new focused tests (founders, paid sighting/contact, migration/splits, consent-based local affiliation, informal influence, finite material barter, death/extinction, malformed saves, assistant locality, replay and schema migration). Existing v18 golden replay retained.
- Headless Chromium WebGL attempt was blocked by the execution image's missing browser binary. JavaScript syntax and core browser-view contracts are tested by `npm run check`; actual 320px viewport, WebGL rendering and IndexedDB browser flows are **not** verified.
- Not calibrated for historical tribal demographics, geography, rates or technology. The 1D valley model, correlated weather, fixed 1 km² per initial community, finite existing agriculture/material domains, and camp-wide pooled resources limit ecological and political diversity. Social consolidation thresholds, lineage inheritance convention, and initial bounds are provisional game design choices. Cross-tribe technology and individual knowledge differ; no automatic civilization trait, no formal states, war, colonization, currency, national borders or worldwide multi-resolution simulation.
- The observer can inspect hidden groups for development. Actors may use only observed information. A player-facing discovered-only world view is a later layer, not a prerequisite for this autonomous test.

### Completed autonomous trials (Node 24.24.0)

Each year the runner checked all valley ecology/stone ledgers, validated the full save and confirmed byte-identical serialize → deserialize → serialize. "Moves" counts relocated people, potentially repeatedly. Contact encounters count actual conversations between different affiliations, including later co-residence; they are not all long-distance visits. Lessons count completed real method instruction, not every lesson session. Trade counts matched actual barter transactions once.

| Seed | Initial groups × adults | Years | Living | Births / deaths | Active / recorded tribes | Splits / mergers / extinctions | Moves | Completed lessons | Exchanges |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 5 × 20 | 10 | 122 | 24 / 2 | 11 / 11 | 6 / 0 / 0 | 156 | 197 | 29 |
| 3 | 5 × 20 | 10 | 137 | 39 / 2 | 15 / 15 | 10 / 0 / 0 | 165 | 181 | 39 |
| 2 | 5 × 9 | 60 | 67 | 60 / 38 | 8 / 13 | 8 / 5 / 0 | 273 | 97 | 5 |

Seed 1: 811 paid visits, 12 occupied valleys, 16 discovered valleys. No calorie, fat or water shortfall person-days in this run; the trial runner explicitly reports these three metrics. Initial five groups still exist; daughter communities are not caps or reinforcements. Seed 3: 890 paid visits, 15 occupied valleys and 19 discovered valleys, also no calorie, fat or water shortfall person-days. Ten years is not proof of generational stability.

The 60-year seed 2 control started with 45 unrelated adults. At year 60 it had 67 living people, eight active and thirteen ever-recorded tribal identities (eight daughter communities and five merged identities), 4,921 paid visits, 273 relocated people, eleven occupied valleys, fifteen discovered valleys and no recorded calorie/fat/water shortfalls. Peak headcount: 84. No tribal extinction in these three autonomous runs, but the explicit terminal-state fixture verifies that mechanism. Different outcomes between the 45- and 100-founder runs are not evidence of causal population-size effects: seeds and durations differ.

The 100-founder scenario has only completed ten-year trials so far; 200-, 500- and 1,000-year horizons remain untested. Do not extrapolate long-term demographic or ecological stability. The complete yearly trial outputs are in [tribes-v0.10.0.json](trials/tribes-v0.10.0.json).
