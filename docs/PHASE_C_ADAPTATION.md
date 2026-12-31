# Phase C — geographical adaptation (v0.4.3)

Owner direction: proceed with C, explicitly guard adaptation pace. Scope is individual acclimatization and transferable familiarity with the supported environment. Distinguish (1) exposure, (2) local land practice, (3) later learned skill/knowledge and technology, (4) future cultural transmission and genetic adaptation. No new unsupported geography, inherited experience, instant immunity, automatic knowledge, new disease conditions, fertility or population caps.

## Initial pacing (provisional game parameters, not physiological estimates)

- Seasonal thermal exposure from the *same* deterministic daily weather used by the watershed. Cool exposure ramps from 0 at 18°C to 1 at 10°C; warm exposure from 0 at 20°C to 1 at 28°C. These are scenario thresholds, not human safety/medical limits. The entire implemented climate/biome is temperate grassland; these are seasonal contexts within it, not desert/arctic biome models. One day maximum per person, after actual elapsed time, regardless of position updates. Cool and warm experience are independent; at sustained full exposure each closes half its remaining gap after 60 simulated days; absence halves retained familiarity over 180 unexposed days. Partial exposure proportionally slows gains and allows decay. Newborns and new founders start at zero; no invented prehistory.
- Four stable substrate contexts are the canonical loam, clay, sand, gravelly-loam profiles. The prior 25 stratified geography samples per patch estimate its land composition (stream samples excluded). Practice is paid *on-site work*, not travel or arbitrary elapsed time. Allocate validated plant gathering, land scouting/re-survey, and cultivation labor among the sampled substrate weights. No new geologic data or stock is created. Actual land work is the same recorded labor that limits access to food/farming. No work may be credited twice; maximum 8 h/day. A paid but depleted plant search still counts as familiarity with the land. No credit from unexecuted plans or rejected actions.
- Effective practice for each profile is 1−2^(−hours/480); 480 actual full-profile hours reaches 50%, 960 reaches 75%, 2400 capped hours reaches 96.875%. A mixed patch distributes hours instead of simultaneously awarding all profiles a full hour. First-day practice is not usable until the next day; decay half-life 1825 elapsed days without practice. Fixed-size state per individual, no per-tile memory, no all-pairs comparison.
- The weighted relevant soil familiarity increases validated plant gathering rate and decreases sowing labor per m² relative to base by at most the shared 12% land-work efficiency factor. It cannot unlock methods or create seeds, land, labor, stocks or food, and does not increase crop biological yield or change physical soil. A pure cultivation access quote is limited by free patch land, actual work budget, seed inventory and granted cultivation capability. It expresses *today's cultivable area*, not a new permanent land type or entitlement. No change to hunting mechanics. This is contextual familiarity, not technical skill; later skill/technology should compose without double-counting.
- Only the unfamiliar *current seasonal exposure* can add up to 15% relative to Phase B's provisional generic illness annual probability, before the existing 0.95 probability cap. Familiarity removes that additional burden; it does not reduce baseline disease, age or nutrition-related risk to zero. No pathogen transmission, river water-quality assumptions, shelter/garment or clinical risk model yet. Traversing a soil/stream tile seam never triggers disease or an instant climate penalty.

Phase C mode is explicit and requires refined watershed plus Phase B. Old saves migrate with C disabled; no fictional experience, changes in event RNG or retroactive gain. All daily resource mutation stays in existing domain transactions. Weather and exposure use the same day; nutrition and disease resolve before thermal experience updates; newborns do not receive birth-day exposure. Existing Phase B life-event/biology, earlier geography and resource ledgers, reproduction and legacy modes remain otherwise intact. Tests must prove pace, retention, continuous exposure (not position changes), practice and capacity constraints, actual seeded trials, deterministic migration/reload and bounded profile storage.

## State and validation

Schema v10 adds `regionalAdaptation`; enabling it requires `regionalBiology` and thus refined watershed. Per human: `adaptation.thermal = {cool,warm,day}`, `adaptation.land = {hours:{loam,clay,sand,gravel},pending:{...},day}`. Day is an integer simulated ecology-day, pending is the current credit, and only older pending contributes to effective familiarity. The current-day pending total is bounded by both paid work and the eight-hour maximum. Values are bounded and shape-validated at load; pre-v10 mode is false and records remain absent. Thermal experience is advanced once after life events; dead actors stop updating, and the read-only elapsed decay query freezes at death. Births initialize zero independently. The renderer only presents read-only diagnostics. The three new browser scenarios (regional, control, farm) use C; "Phase B (v0.4.2 rules)" is selectable. No new unrestricted action.

## Validation and observed pace (2026-12-31)

`npm run check`: **115 tests pass** (104 pre-existing + 11 C). Tests cover theoretical full exposure/absence, seam movement and duplicate updates, contextual illness, shared soil composition, partial transfer, paid practice/next-day gating, gradual loss, finite resource/land/labor access, invalid saves, death/birth, deterministic replay and supplied-year control. All seven v0.4.1 ecology trial JSON results and all eleven v0.4.2 biology trial JSON results exactly match archived local outputs.

`npm run adaptation:trials` — hypothetical full thermal exposure (not physiological thresholds) reaches 1.15% on day 1, 7.77% on day 7, 29.29% on day 30, 50% on day 60, 87.5% on day 180. Real simulated mixed-soil practice is much slower. Founding seed 20261230 supplied control, first gatherer (the existing stable-order system gives it most gathering work):

| Elapsed simulated time | Cool-season familiarity | Warm-season familiarity | Relevant home-soil familiarity | Land-work efficiency |
|---|---:|---:|---:|---:|
| Day 1 | 1.15% | 0% | 0% | 100% |
| Day 7 | 7.65% | 0% | 1.32% | 100.16% |
| Day 30 | 27.83% | 0% | 5.86% | 100.70% |
| Day 90 | 41.27% | 0.08% | 16.29% | 101.96% |
| Year 1 | 66.15% | 39.01% | 47.84% | 105.74% |
| Year 10 | 72.62% | 45.32% | 96.72% | 111.61% |

At year 1 the other founders' relevant home-soil familiarity is only 3.18% and 0.49%, reflecting their much smaller land-work contributions, not different innate ability. Stable-ID work allocation is still a prototype policy; future division of labor should allocate tasks according to actual capabilities/preferences, not institutionalize ID priority. Climate exposure is similar for colocated founders because they share the modeled weather.

| Trial | Duration | Living | Births / deaths | Calorie / protein / fat / water shortfall person-days |
|---|---:|---:|---:|---|
| Supplied controls, seeds 1 / 2 / 20261230 (births/life events off) | 10 years each | 3 each | 0 / 0 each | 0 / 0 / 0 / 0 each |
| Demography/life events, seed 1 | 3 years | 3 | 1 / 1 | 0 / 0 / 0 / 0 |
| Demography/life events, seed 2 | 3 years | 5 | 2 / 0 | 0 / 0 / 0 / 0 |
| Demography/life events, seed 20261230 | 3 years | 5 | 2 / 0 | 0 / 0 / 0 / 0 |
| Extended population, seed 20261230 | 10 years | 0 | 4 / 7 | 202 / 97 / 76 / 0 |
| Granted agriculture, seed 20261230 | 3 years | 3 | 0 / 0 | 0 / 0 / 0 / 0 |
| No rain, seed 1 | 3 years | 0 | 0 / 3 | 12 / 9 / 12 / 24 |

Every C trial snapshot validates including biomass, water and nitrogen balances. Granted agriculture still transfers finite real crop and meat harvest (6.4701 kg and 4.68 kg dry); familiarity is not a technology grant. Extended population still fails through labor/food pressure: slower, modest adaptation is deliberately not a magic solution to childcare and economic constraints.

Synthetic stationary one-day throughput `npm run ecology:scale -- --adaptation`: 100 / 1000 / 10000 individuals in one Node v24.24.0 sample = 18 / 13 / 186 ms; serialized states ~0.675 / 1.669 / 16.519 MB. All have calorie shortfalls; no device, moving-agent or million-person performance promise. Fixed-size per-person state and transient per-patch sample cache only. Browser launch could not be verified: available Chromium wrapper/Playwright lacks actual browser binary. Core, headless renderer, syntax and storage regression checks pass. No new biomes, full epidemic model, teaching, heredity or calibration to actual physiology. Proceed to D context-specific disease/exposure after reviewing this initial pacing.
