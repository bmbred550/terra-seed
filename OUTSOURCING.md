# Terra Seed — optional outsourcing backlog (Muse AI)

**Reviewed:** 2027-01-01 · v0.12.0 / schema 29 · [main snapshot](https://github.com/bmbred550/terra-seed/commit/eeb70b7f2602306cfa31c01de0db00a116273af2).

This is an optional work queue for the owner's free-tier Muse AI, not a new feature roadmap, a claim of scientific calibration, or authorization to change the game. [AGENTS.md](AGENTS.md), [PROJECT_VISION](docs/PROJECT_VISION.md), [ROADMAP](docs/ROADMAP.md), [PROJECT_STATUS](docs/PROJECT_STATUS.md) and the relevant implementation contracts take precedence. Assign one packet at a time. All packets are initially **ready for assignment, not assigned or completed**. Estimates are output budgets, not claims about Muse's actual quota or capabilities.

## Why these tasks now

- The Five regions browser start still uses v0.11 rules; v0.12 woodland/river settlement is experimental and opt-in. Old saves retain their behavior.
- In the documented seed 1, 100-founder paired ten-year comparison, v0.11 ended with 100 living and 1,348 food-shortfall person-days; settlement mode ended with 46 living and 2,560 shortfall person-days. A two-year single-seed diagnostic excluding actual woodland area ended with 78 living versus 39 in the full experimental mode; suppressing discretionary construction/drying also ended with 39. These are preliminary diagnostic variants, not a generalized causal estimate. The trials precede final land/access guard hardening.
- The revised 45-founder, seed 2, 60-year woodland trial ended with 14 living (24 births, 55 deaths). Fishing, wood collection and shelters emerged; no drying racks or dried food did. Drying and dried-food barter work in controlled fixtures, not yet in the autonomous runs.
- Earlier regional trials also expose dry-sandy lowland failure and sparse barter. Increasing population, yield, fertility or trade frequency to make numbers look better is explicitly out of scope.
- The next roadmap gate is repeatable, explainable founding-community viability, with physically grounded forest food, affordable storage/capital, regional ecology and longer paired evidence. No need to outsource the already implemented G1–G9 technology engine or H1–H10 tribal engine.

Sources: [settlement contract and results](docs/SETTLEMENT_ECOLOGY.md), [regional exchange](docs/REGIONAL_GEOGRAPHY_EXCHANGE.md), [roadmap](docs/ROADMAP.md). The authoritative implementation is the current repository; this dated backlog must be rechecked against newer milestones when selected.

## Priority queue

| ID | Assignment | Priority | Size / output cap | Dependency | Status |
|---|---|---|---|---|---|
| M01 | Seasonal woodland food — nuts and fruits | P0 | Small, 5 rows, ≤650 words | None | Ready |
| M02 | Woodland food — edible underground plants and fungi | P0 | Small, 4 rows, ≤650 words | None | Ready |
| M03 | Independent settlement trial evidence check | P0 | Very small, 6–8 checks, ≤450 words | Supplied summary excerpt only | Ready |
| M04 | Early preservation and storage economics | P0 | Small, 4 rows, ≤650 words | None | Ready |
| M05 | Dry-sandy lowland resource opportunities | P1 | Small, 4 rows, ≤650 words | None | Ready |
| M06 | Settlement edge-case test ideas | P1 | Small, 5 scenarios, ≤600 words | Supplied contract and existing test titles | Ready |
| M07 | Freshwater fish reference data | P1 | Small, 3 profiles, ≤550 words | None | Ready |
| M08 | Later transport / carrying reference | P2 | Small, 3 examples, ≤500 words | Research only; implementation deferred | Ready |

P0: current bottleneck; P1: supporting evidence or verification; P2: reserve for spare capacity. M01 and M02 complement one another but need not run together. Start with M01 alone; if research access is poor, try M03 instead. Do not ask Muse to process all eight at once.

## Handoff and resource rules

1. Paste only the selected packet's prompt and, where indicated, the short excerpt from its linked source. Do not upload the repository, full trial JSON, all design docs or private data. No account access, GitHub write permissions, long simulations, installing tools, broad autonomous agents or paid searches are necessary.
2. All Muse outputs are standalone Markdown proposals; no edits to source, tests, schemas, parameters, save fixtures, AGENTS.md, milestones or GitHub branches. No runtime AI service or extra dependencies. Return results to the owner or integrating agent first.
3. For research, prefer accessible peer-reviewed studies, government data, university or museum sources. Give claim-specific URL/DOI, study species, place, unit, measurement basis and uncertainty. Distinguish fresh/wet kg, dry kg, edible mass, standing stock, annual yield and delivered harvest; never silently convert or invent numbers. If no reliable source or browsing is available, write **unverified / unknown** and ask for verification; do not fabricate citations.
4. For proposed game implications, label them hypotheses. Keep actual land/water/biomass/nitrogen/material ledgers, dated local observation, paid time, distinct knowledge/skill/willingness, voluntary adult decisions and deterministic validated execution. Do not recommend generic biome buffs, free resources, universal technology unlocks, forced roles, hidden population caps or targeted birth rates. A candidate is not a granted capability.
5. Stay within each packet's cap (excluding links). Stop if blocked. No follow-on work or unsolicited feature designs. For status tracking record ID, assignment date, basis commit, result link or filename, review verdict and remaining uncertainties. A returned proposal is not accepted implementation.
6. Integration owner (core developer plus project owner where a new scope is involved): independently verify sources, units, model fit and overlap with active changes; decide whether to accept, reject, split or defer. Any later code/schema change requires its own approved incremental scope, relevant regressions, `npm run check`, paired trial evidence, prior-mode/save preservation and honest browser limitations. Do not ask Muse to run the costly validation suites.

## M01 — Seasonal woodland food: nuts and fruits (P0)

**Scope:** Research only wild edible seeds/nuts and fruit of temperate woodland analogous to the game's flat lowland profiles. Current settlement canopy excludes normal open-plant/crop area; forest foods must be separate finite stocks, not a second use of the same land. See [SETTLEMENT_ECOLOGY](docs/SETTLEMENT_ECOLOGY.md#physical-substrates) and its next investigation. No dependency.

**Copy to Muse:**

> Terra Seed is a deterministic civilization simulation. Its experimental temperate woodland has real canopy area, but canopy currently has no plant food harvest. Research up to five wild edible nut/seed or fruit examples relevant to temperate lowland woodland. Make a compact table: species or representative food, habitat, edible part, harvest season, evidence for edible yield (units and fresh/dry basis; unknown if not available), collection effort evidence, variability or regeneration/reserve constraint, source link and confidence. Distinguish annual production from standing biomass and sustainably collected food. Give no universal game yield or code; propose at most two plausible research hypotheses with physical constraints. Maximum 650 words, five rows, up to five credible sources. Stop if source access is unavailable and flag gaps.

**Acceptance:** Five or fewer distinctly identified examples; evidence tied to the stated habitat; seasonality and regeneration explicitly covered; units/basis unambiguous; at least one credible verifiable source for each evidence claim or marked unknown. No target-population calibration, species registry or assumption that all canopy is productive.

## M02 — Seasonal woodland food: underground resources and fungi (P0)

**Scope:** Separate study of non-fruit woodland food. Existing root regrowth/digging assumptions already have field evidence ([PLANT_REGROWTH](docs/PLANT_REGROWTH.md)); do not duplicate the whole wild root model. No dependency on M01.

**Copy to Muse:**

> For Terra Seed, research up to four examples of wild edible underground plant organs or woodland fungi in temperate lowland forests. Focus on seasonal availability, whether taking the edible part removes or damages a living plant/organism, recovery times or uncertainty, habitat/soil, edible harvest measurements with units and source, and identification/collection knowledge as a gameplay constraint. Make a short evidence table plus two limitations. Do not provide real-world foraging identification or preparation instructions; no advice to eat wild species. No numerical game parameter, code, new biomes or generic yield bonuses. Maximum 650 words, four rows and five reliable sources. Mark unsupported evidence unknown.

**Acceptance:** Differentiates underground plant and fungal ecology; separates edible from nonedible biomass and recovery mechanisms; accounts for destructive versus renewable harvest; identifies data gaps and avoids implying blanket safety or automatic access.

## M03 — Independent check of settlement trial evidence (P0)

**Scope:** Arithmetic and interpretation only, no simulation run. Provide Muse the paired ten-year, two-year attribution, and completed 60-year tables/paragraphs from [SETTLEMENT_ECOLOGY](docs/SETTLEMENT_ECOLOGY.md#validation); do not send the large raw JSON.

**Copy to Muse:**

> Review only the pasted Terra Seed trial summary. Check that final living equals founders + births − deaths for the rows where all inputs are available. Compute absolute changes in living and food-shortfall person-days for matched 10-year seed 1 rows and check the 60-year population identity. Identify the difference between a single-seed diagnostic ablation and general causation, between controlled rack/dried-food fixtures and autonomous adoption, and between a pre-final-guard trial and the final release. Return 6–8 checks with PASS, MISMATCH, or NOT VERIFIABLE, the arithmetic or quote location, and one sentence of interpretation. Do not extrapolate population rates, fill missing inputs or propose parameter changes. Maximum 450 words; no code or reruns.

**Acceptance:** Calculations reproducible; same seed/founders/horizon compared; missing inputs not inferred; adverse outcomes preserved; distinguishes fixtures, autonomy and version limitations. Send any discrepancy to the integrating agent to check against the archived raw files, not edit them.

## M04 — Early preservation and storage economics (P0)

**Scope:** The new-mode drying rack exists but was not adopted autonomously in logged trials; distinguish realistic costs/constraints from untested strategy behavior. [SETTLEMENT_ECOLOGY](docs/SETTLEMENT_ECOLOGY.md#subsistence-and-capital), [PHASE_E_AGRICULTURE](docs/PHASE_E_AGRICULTURE.md).

**Copy to Muse:**

> Research four small-scale preindustrial food preservation/storage examples, such as drying racks or storage of seasonal plant foods, using archaeological, ethnographic or other reliable historical evidence. For each, report input food, materials, approximate labor where documented, weather/season requirements, usable capacity and spoilage/maintenance evidence, source, and uncertainty. Separate food moisture loss from dry edible mass and distinguish an observed preservation method from its economics. Explain two possible reasons a food-insecure household might rationally never build/use preservation capital. This is game research, not instructions for safely preserving food. No recipe, food safety guidance, code, invented precise rates, or date-based unlocks. Maximum 650 words, four examples and five sources.

**Acceptance:** At least one directly relevant drying/storage reference or explicit missing-data verdict; work, material and capacity constraints are separate; hypotheses about capital affordability do not claim proven causes of v0.12 starvation; no extra nutrition created through storage.

## M05 — Dry-sandy lowland opportunity scan (P1)

**Scope:** Existing dry-sandy lowland uses 65% sand weight, +2 °C and 0.72 rainfall factor as illustrative game settings; these are not real climate observations. Some communities fail early. [REGIONAL_GEOGRAPHY_EXCHANGE](docs/REGIONAL_GEOGRAPHY_EXCHANGE.md#geography-actual-physical-differences). No dependency.

**Copy to Muse:**

> Research up to four temperate or comparable seasonally dry lowland subsistence opportunities on sandy soils (wild plants, appropriate small-scale cropping or actual water-access constraints). For each, report place and climate context, soil/water requirement, edible output or relevant measured quantity with units/basis, season/limitations, knowledge/labor needed where evidenced, and source. Do not assume a desert, ocean, irrigated farm, or exotic climate exists in Terra Seed. Separate environmental facts from possible game implications. Maximum 650 words, four rows, five credible sources. No code, irrigation system design or food/yield bonus; explicitly mark unknown data.

**Acceptance:** Soil/moisture limits grounded in evidence; no comparison of incompatible wet/dry or per-area quantities; physical resource opportunities not arbitrary region modifiers; does not imply dry regions must support any fixed population.

## M06 — Settlement edge-case QA proposals (P1)

**Scope:** Test design, not execution. Supply Muse the settlement validation/subsistence sections and the eight test titles in [test/settlement.test.mjs](test/settlement.test.mjs); the existing tests already cover area partition, renewal, fishing, structures, three-valley visits, migration/replay, bilateral exchange and decay. Also reference [test/regions.test.mjs](test/regions.test.mjs). Don't resend large code files.

**Copy to Muse:**

> Based only on the supplied contract and existing test titles, propose at most five small, distinct boundary-condition tests NOT obviously covered by those titles. Consider exact remaining material or work, interrupted transport, an occupied/saturated structure, bad or stale observations, and disabled-mode compatibility. For each supply setup, attempted action or tick, observable expected invariant and why it may add coverage; label existing coverage as uncertain until a developer reads the tests. A rejected action must be atomic; legitimate work must conserve time, area, mass and state. No JS, new systems, changed parameters, repo edits or claim that you've found an actual bug. Maximum 600 words.

**Acceptance:** Each scenario is testable on a bounded deterministic fixture; clear expected acceptance/refusal and invariants; avoids assuming unsupported features or duplicating full existing suites; integrating developer checks actual assertions before coding.

## M07 — Freshwater fish ecological reference (P1)

**Scope:** The current widened reaches are a freshwater marsh/channel proxy; actual fish are modeled as small bodies, with 8 g dry body, 5 g dry edible and a provisional 12 fish/h base capture rate. These are game parameters, not a calibrated fishery. [SETTLEMENT_ECOLOGY](docs/SETTLEMENT_ECOLOGY.md#physical-substrates).

**Copy to Muse:**

> Find up to three published freshwater small-fish or comparable stream/marsh fish profiles relevant to shallow temperate lowlands. Extract habitat, seasonal presence, size/body mass and whether it is wet or dry, evidence for edible fraction if available, population recovery/reproductive season, and catch effort context if a study measured it. Keep density, biological production and actual catch separate. Include source URLs and uncertainty. No real-world fishing procedural instructions, boats, marine species, extrapolated generic catch rates, code or recommended game tuning. Maximum 550 words and four sources; unknown rather than guessed.

**Acceptance:** Explicit distinction of measured fresh versus dry weights, whole versus edible mass and effort basis; contextualized source-backed ranges or unknown; no conversion without conversion evidence, or replenishment independent of live stock.

## M08 — Small-load transport economics (P2, reserve)

**Scope:** Current exchange works only through paid local meetings and small lots; no carts, bulk market, cargo inventory in transit or multi-day journeys yet. The v0.12 three-valley visits require previous sightings and full trip time; migration remains two valleys. [REGIONAL_GEOGRAPHY_EXCHANGE](docs/REGIONAL_GEOGRAPHY_EXCHANGE.md#exchange-bilateral-and-local-not-a-market-oracle), [SETTLEMENT_ECOLOGY](docs/SETTLEMENT_ECOLOGY.md#interregional-contact).

**Copy to Muse:**

> Research three examples of preindustrial hand-carried material transport or simple carrying containers. Report what was carried, place/context, evidence-backed load and travel/handling effort with clear units, material and maintenance constraints if documented, and uncertainty. Distinguish round-trip versus one-way distances and whether labor includes gathering. Do not recommend a carrying limit, price, route, transport system, animal vehicle, or new gameplay mechanic; do not implement anything. Maximum 500 words and four sources.

**Acceptance:** Units and direction/time definitions explicit; evidence versus analogy distinguished; no implication that the current small barter proves bulk trade viability. Record material as later research only.

## Not suitable for free-tier outsourcing now

Keep architecture and integration, deterministic simulation/stock changes, ecology balancing, demographic calibration, save migrations, G9 invention logic, societal governance, conflict, new terrain/biome implementations, performance profiling and 60–200-year multi-seed experiments with core developers. These touch shared invariants, require code understanding or may be expensive. Do not ask Muse to generate a giant technology tree, full species catalogue, broad game design, or duplicate work already completed. Historical and scientific data are valuable only when relevant to a supported or explicitly proposed physical mechanism.

## Review register (append on return)

| ID | Assigned to/date | Basis commit | Result location | Review | Follow-up |
|---|---|---|---|---|---|
| M01–M08 | Unassigned | eeb70b7 | — | Pending | Start M01, one packet only |

All assignments are advisory until reviewed; implementation priority stays with the owner and the main roadmap. If another developer supersedes the baseline or starts an overlapping task, mark the packet stale/duplicate and retire it rather than competing.
