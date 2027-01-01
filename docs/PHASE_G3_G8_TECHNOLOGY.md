# Phase G3–G8 · emergent material technology (v0.8.0, schema 25)

Owner approved the G3–G8 implementation and technology history tracing on 2027-01-01. This is a **narrow end-to-end early-technology foundation**, not a complete civilization-era content pack or calibrated archaeological chronology. The normal nine-founder browser world now enables `regionalTechnology`; the three-founder and fixed-population controls also opt in. Core callers must explicitly enable the mode above regional contact and its dependencies. The v0.7.3 contact scenario and independent v0.7.3 experimental yield scenario remain selectable. Schema 24 and earlier saves migrate with technology off: no retrospective tools, grants, deposits, or history.

## Accepted slices

| Phase | Implemented | Deliberate boundary |
| --- | --- | --- |
| G3: materials and primitive craft | Finite surveyable, collectible stone, deadwood and plant fibre; physical flakes, digging sticks and cordage; individual knowledge, separate practice and use, integer-gram ledgers. | Surface priors rather than surveyed geology; no metal/ore or forest model. |
| G4: experimentation and refinement | Study from paid food work, discrete real prototypes, failure and discarded material, skill-dependent quality, repeat manufacture, recorded improvements and replacement material for repair. | No research points, automatic era unlock, or arbitrary productivity increase. |
| G5: recombination | Bound and reinforced digging tools require prior methods, use evidence, experience and existing physical parts; components are consumed into the new item or failed scrap. | Five new methods in the registry, not an exhaustive historical tree. |
| G6: transmission and retention | Paid in-camp instruction and actual cross-camp teaching or object observation, learner prerequisites, living qualified teachers; local loss, arrival and recovery. | No inherited skills, writing, institutions or immortal teachers. |
| G7: specialization and exchange | Fed people with time choose work; experienced makers are preferred for production, with stock proportional to demand; visited camps may exchange surplus tools for 200 g of needed material or another surplus tool. | Camp-shared pool; no currency, ownership, full market, or guaranteed trade. |
| G8: history and verification | First milestones, recent event log, annual counts of ever-recorded methods and living holders, per-method production/attempts/lessons/losses, inspector, paired trial runner and save validation. | Bounded history, not an exhaustive historical archive or public player knowledge of a future technology tree. |

## Material and capability model

`technology-state.mjs` owns the recipe registry, data, accounting and validators. `technology.mjs` owns authorized transactions and the bounded craft pass. Existing ecology continues to own plant mass. Dry wood is a separately initialized **finite** regional detrital resource (initial 0.15–1.4 g/m² times seeded variation), rather than duplicated grass or a renewing tree resource. Suitable stone derives from sampled gravelly terrain (up to 35 g/m² times variation). Material estimates are written only on paid known-site visits; actual availability is checked in the writer. Fibre is removed from the same live grass pool, retaining a minimal grass residual. No raw materials initially in camp inventory. Raw stock is limited to 12 kg per camp; quantities are integer grams. Organic mass from the deposit, stock, goods and failures is included in existing dry mass/nitrogen accounting; discarded fibre and wood enter the camp patch detritus. Stone ends in a separate scrap ledger or another camp, not in organic mass. The local identity is remaining surface deposits + raw stock + goods + scrap + exports − imports = initial stone. Paired import/export and global physical-good ID uniqueness are validated. Raw organic exchange uses existing arrival/departure accounting.

| Recipe | New input | Actual incorporated parts | Prerequisites | Base craft h | Base service h |
| --- | --- | --- | --- | ---: | ---: |
| Stone cutting flake | 350 g stone | None | Paid plant study | 0.8 | 16 |
| Shaped digging stick | 650 g wood | None | Paid root study | 1 | 32 |
| Twisted fibre cord | 180 g fibre | None | Paid plant study | 0.9 | Component |
| Bound digging tool | 450 g wood | Flake + cord | Three basic methods, 80 stick-use h | 2 | 65 |
| Reinforced digging tool | 200 g wood + 120 g fibre | Bound tool | Bound method, 240 bound-use h and 18 effective craft h | 2.5 | 100 |

No date gate. Study thresholds (30 plant / 20 root hours), prototype thresholds, material densities, skill, service and yield coefficients are illustrative design priors, not empirical archaeological estimates. A prototype requires an extra 0.25 h test and sufficient quality (at least .35); failing spends the entire input. Repeat manufacture can also fail. Maker practice decays with a five-year half-life (120 effective hours cap); experience improves workmanship and reduces base manufacture time at most 25%. Techniques require prior-day successful learning. A teacher needs at least 6 effective craft hours; a learner needs 4 actual lesson hours over separate 0.5-hour sessions. Each participant pays their own time; teaching does not create manufacture experience. Knowledge of manufacture, practical craftsmanship, observed lead, time using a tool, and a physical item are separate. Knowing a method does not magically create the object; using another person's tool is not knowing how to make it. Children start without inherited craft experience or methods. A holder who dies or leaves cannot teach here.

Physical tools provide a quality- and service-limited effect on existing seed/roots gathering, sowing and bin construction only. The existing transaction pays time, checks real available resources and consumes/wears a real item. Service exhaustion removes the item; repair requires 0.5 h, own method and a finite replacement material. No increase to plant growth, fertility, health, innate abilities, or underlying land-area supply. Reported estimated saved hours are modeled equivalent work, not measured net labor savings; collection/travel, failures and repairs remain real costs.

## Scheduler and contact

The existing regional day still resolves care, food, water and other subsistence first. Eligible fed participants (at least 95% of each modeled need, spare ability, independent willingness and age 12+) can engage when stored food covers at least half a camp-day's energy estimate. One local craft pass and one lesson pass per occupied camp-day; harvest and tool wear happen through the existing transactions. Craft priorities are bounded by the five-recipe registry, stable people order, local demonstrated practice and stock. This is not a fixed assignment of profession. A craft-oriented visit may be considered at most every 90 days per camp, to an inhabited camp with fresh route evidence, no remote inventory oracle. Only actual paid contact can be queued for cross-camp extension; resolve after both camps' daily work, with both people present/alive, independently eligible and able to pay additional hours. Respect existing interpersonal refusals. Examining an item supplies a lead, not manufacture knowledge. A surplus tool can be transferred only after real contact and reciprocal item/material payment (adults only). This narrow barter uses camp inventories and does not simulate title, per-person ownership, price formation or caravan logistics.

## Trace, persistence, and performance

`traceTechnology` records actual events, not calendar milestones: discovery, unsuccessful prototype or workmanship, improvement, first repair/wear-out, completed instruction, arrival/loss/recovery, witnessed designs and import/export; existing G1/G2 experiment/discovery events also contribute. Each camp maintains its first event per category/method, 160 most recent events, up to 200 annual snapshots, and cumulative aggregate counters. First milestone and historical maker/teacher IDs are inert evidence labels even after demographic compaction. Active means at least one living local holder; ever-recorded includes physical imports and witnessed local method history. An imported object does not count as a living holder. Annual sampling is after daily reconciliation (365 days). The panel shows current camp's physical stock, method holders/teachers, attempts, goods, milestone and filtered recent history, sampled annual bars, and real maker work. The detailed person inspector shows separate practice, knowledge, tool-use and lessons. The UI is a developer-observer of the simulation, not the NPC decision input.

State is schema 25, flag-isolated; save parsing rejects impossible stock, IDs, quantities, invalid chronology, mismatched balances, goods counts, personal experience and prerequisite violations. Data remains bounded per camp/method, without a permanent event per use or a scan of all pairs of people. This is not a verified million-person performance result.

## Reproduce and extend

```sh
npm run check
npm run technology:trials -- 2 60 tech normal 9
npm run technology:trials -- 2 60 base normal 9
npm run technology:trials -- 2 100 tech normal 9
npm run technology:trials -- 2 200 tech normal 9
npm run technology:trials -- 2 60 tech drought 9
npm run technology:trials -- 3 60 tech cold 9
npm run technology:trials -- 2 60 tech normal 15
npm run technology:trials -- 2 60 tech normal 30
```

The trial runner advances by simulated months, checks ecology and exact stone balance and byte-identical serialization every year, tracks annual births, grandchildren, living people, camps, nutrition, labor, prototypes, available and historically recorded methods, goods, instruction, losses and exchange. Drought quarters rainfall in years 10–11; cold offsets temperature by -4 C. Founders and all older settings are otherwise unchanged. Do not interpret illustrative clocks, four paired seeds or the controlled exchange fixture as statistical calibration. Report endogenous exchange separately from fixture acceptance. Future priorities: calibrate tool life and work value, broaden actual ecological resources (trees, aquatic harvesting), add shelter/fire/containers and storage/transport through real transactions. Only expand to durable settlements and social institutions after longitudinal constraints are reviewed; do not use technology to impose a population trajectory.

## Recorded release acceptance results (2027-01-01)

Node v24.24.0: full regression check **287/287** (277 earlier tests + 10 scoped technology tests); the last history-validator/projection corrections were also checked with all 10 technology tests and syntax checks. Golden older-scenario replay remains unchanged apart from the new false flag. Annual save/reload and balance assertions passed in the following completed normal runs. Actual production/contact priorities were active. Baseline = same seed, nine founders, v0.7.3 behavior, new technology disabled.

| Seed | Base living at 60 | Tech living at 60 | Tech grandchildren observed | Tech methods ever / active | New craft lessons | Barter exchanges |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 8 | 13 | 2 | 10 / 10 | 59 | 5 |
| 2 | 12 | 8 | 0 | 10 / 10 | 43 | 1 |
| 3 | 7 | 14 | 3 | 10 / 10 | 64 | 1 |
| 20261230 | 11 | 18 | 6 | 10 / 10 | 88 | 2 |

"Methods" includes five pre-existing G1/G2 techniques and five new G3–G5 craft designs. In these four runs all five new designs appear. First observed day ranges: cutting flake 18–20, digging stick 10–17, cordage 15–17, bound tool 157–719, reinforced tool 847–1416 (about 2.3–3.9 years). These are simulated outcomes from the provisional recipe and evidence thresholds, not date unlocks or claims about human prehistory. The four seeds record 1–2 failed unknown-design prototypes each, 7–11 failed ordinary productions each, plus 15–30 local losses (some recovered in the same or other camp). Total manufacture ranges 6,916–10,051 goods over 60 years (including consumed components). The nine exchanges are endogenous; controlled fixtures independently check the paid teaching and real trade transaction. Seed 3 has 9 fat-shortfall person-days, the others no modeled shortfalls over 60 years.

| Seed | Material/craft/lesson work h | Estimated saved equivalent work h |
| ---: | ---: | ---: |
| 1 | 33,580 | 25,889 |
| 2 | 24,154 | 37,470 |
| 3 | 26,334 | 34,025 |
| 20261230 | 25,774 | 40,221 |

The latter is a conservative per-transaction equivalent-rate estimate, not a causal measured net gain, and the work column excludes travel. Tool turnover is high and seed 1 has a higher modeled technology work cost than estimated saved work; seeds can benefit differently. Do not rebalance to guarantee success. In seed 2 the 100-year extension actually went extinct at year 82.16, despite all methods appearing and retained at year 60; the three-founder test reaches year 60 with five living and no grandchildren, and the 30-founder test goes extinct at year 0.82 under initial food pressure, with no technology born. Technology alone cannot ensure viability or solve settlement capacity. A four-seed paired trial is not a statistically robust growth effect.

Browser verification: attempted Chromium/Playwright smoke test, but the installed Chromium launcher points to a missing executable. JavaScript syntax and headless simulation tests passed; actual WebGL/mobile rendering and save UI are **not** verified in this workspace. Only Node 24 was available for this release's check; do not claim two-version validation of new behavior.

### Post-merge stress reruns (same rules)

All tested worlds below passed annual conservation/serialization through the endpoint. A stricter interim event validator mistakenly rejected abandoned G2 experiments with no remaining actor, so it was corrected to accept an explicitly absent historical actor, with a regression test, before merging. These reruns used the merged validator.

| Seed / scenario | Horizon requested | Endpoint living | Methods ever / active | Barter exchanges | Outcome |
| --- | ---: | ---: | ---: | ---: | --- |
| 2, drought, 9 founders | 60 y | 8 | 10 / 10 | 2 | Survives; 46 fat-shortfall person-days |
| 3, cold, 9 founders | 60 y | 12 | 10 / 10 | 2 | Survives; zero modeled shortfalls |
| 2, normal, 9 founders | 200 y | 0 | 10 / 0 | 1 | Extinction at 82.16 y (matches 100-year extension); no post-extinction advance |
| 2, normal, 15 founders | 60 y | 23 | 9 / 9 | 1 | Survives; 5 grandchildren, 5 occupied camps, peak 27 people, 11 fat-shortfall person-days |

All four post-merge stress reruns completed successfully. Across the entire acceptance set, the 30-founder and long-horizon extinction outcomes are retained as valid natural outcomes, not failed software tests. The 15-founder result is not proof of large-population scale; compare sustainable resource access and actual founding requirements before changing default headcount.
