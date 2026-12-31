# Phase G2 — skills and knowledge (v0.4.9, refined in v0.4.10)

`regionalLearning` is an explicit mode atop Phase F, used by new browser worlds. Schema v17 (v0.4.10) refines v0.4.9 (schema v16) so that people learn only from what they really did and saw. Older saves migrate; modes up to Phase F keep their rules. Every number below is an illustrative game parameter (`CRAFT_RULES`, `OBSERVATION_RULES`, `HOUSEHOLD_RULES`), not agronomic, archaeological or medical calibration.

The aim is not to make people more successful. It is to make success and failure follow from what they did and could know.

## Four separate things

| Thing | Where it lives | How it changes |
|---|---|---|
| Knowing a method | `learning.methods[id].learnedDay` | own completed experiment, or paid lessons |
| Practical skill | `practiceHours` (fades), `workedHours` (actual hours, never fades) | paid work only |
| Belief about a method | `learning.beliefs[id]`, −1 to 1 | experiment outcome, own use, part of a teacher's opinion; fades over years |
| Physical goods | bins, pits, seed, crop, cut growth | real transactions; bins and pits wear out |

Someone can know a method and doubt it, be good at it and explain it badly, or own a pit nobody can replace.

## What people can see

The world keeps exact amounts. People do not get them. A look (`observation.mjs`) costs paid time and travel and returns an estimate up to 30% off for a half-hour look, less for longer looks and familiar ground. The error is a fixed function of seed, person, day and subject, so replay is exact.

- What is remembered about a patch is a rough impression with its date. Someone who gathers until nothing they would take is left knows that much for certain.
- "Crowded" means crowded compared with the thickest stand the camp remembers. Nobody knows the model's maximum.
- Each person remembers how fields they themselves worked in turned out, ordinary and closely sown.
- The two G1 methods keep their G1 study and trial rules.

## Methods and experiments

| Method | Needs first | Real experiment | Judged on |
|---|---|---|---|
| Cultivation, woven storage (G1) | – | unchanged | unchanged |
| Close sowing | cultivation, 20 h field practice, two remembered ordinary seasons | two seasons at twice the real seed, with visits | grain per m² the person saw, against seasons they remember; 1.25 × or more |
| Root pits | woven storage, 30 days and 20 h of root digging | dig one pit, then four looks at least 10 days apart, with roots in both places | rot seen in the pit at most half of rot seen in the open |
| Wild plant tending | 120 gathering days over two years, wild food that looks short | cut one crowded patch, leave a similar one, watch both over two growing seasons, three visits each | new growth seen, 1.2 × or more |

- `learnFromCompletedExperiment()` checks the evidence itself: running experiment, same living experimenter, finished seasons and looks, and the outcome. Calling it without that grants nothing.
- An experiment ends only on a visit its experimenter pays for. Elapsed time alone ends it as **inconclusive**. Outcomes are worked, no benefit, inconclusive, or abandoned when the experimenter dies.
- After "no benefit" the camp waits three years before trying again, after an unclear one a year.
- `tendPatch()` accepts only a patch object the world owns and the camp knows, a capable person, the right season, finite hours, and either the method or their own running test. Hours that are NaN, infinite, negative or beyond the day's budget are refused in every knowledge action before anything changes.

How often a test says "worked", by the true effect (20,000 simulated tests each, noise only):

| Close sowing: true effect | × 1.0 | × 1.25 | × 1.4 | | Tending: true effect | × 1.0 | × 1.1 | × 1.2 | × 1.3 | × 1.5 |
|---|---|---|---|---|---|---|---|---|---|---|
| says "worked" | 3.5% | 49% | 81% | | says "worked" | 0.5% | 11% | 50% | 87% | 99.9% |

A pit that really cuts rot to 0.33 is always recognized, one that cuts it to 0.55 is accepted 14% of the time. So people can be misled. In ordinary runs the effects are large and most tests succeed (counts below).

## Pace

Phase C adaptation and all G1 learning rates are unchanged. In v0.4.9 the lesson bonus depended on the teacher's skill at the work, which made mastery the same as good teaching. That was the one defect changed: clarity now comes from a personal knack and hours spent teaching, 0.75 to 1.25, about 1 on average. New crafts start at 0.75 of normal speed and need more practice before teaching (16 h). Hours paid (`instructionHours`, `workedHours`) are stored apart from weighted progress (`lessonProgress`, `practiceHours`).

## Household decisions

Only in this mode; Phase F is unchanged. Each person still decides alone and can always refuse.

- Expected food rests on what the household saw itself bring in per working hour of everyone, by season. Food counts once, when it comes in. Weaving, digging, teaching and field hours count as shared work, so a specialist is not read as idle.
- Grain is added at the smaller of the last two harvests, because more hands do not enlarge the field. The leanest season must also suffice.
- Each person's margin grows with their caution, remembered hunger, unmet care, full days, poor health and thin shared experience. Someone who does not expect to see a child grown says so.
- No headcount target, cap or quota exists.

## Four counts in the panel

"Shared knowledge" separates people who know a method, practised workers (4 h or more), qualified teachers, and teachers free today (present, well, with time). It also shows running tests, past outcomes and when a method was lost.

## Reproducibility

The reviewer's 60-year results differed slightly from the v0.4.9 report. Cause found here: `Math.pow` changed between V8 12.4 (Node 22) and 13.6 (Node 24), by one rounding step for some inputs, and long histories amplify it. Nine founders, 60 years, v0.4.9 code, living / births / grandchildren:

| Seed | Node 22.24.0 (as reported) | Node 24.24.0 |
|---|---|---|
| 1 | 14 / 14 / 3 | 14 / 13 / 3 |
| 2 | 17 / 17 / 7 | 14 / 12 / 3 |
| 20261230 | 13 / 11 / 3 | 17 / 14 / 6 |

The reviewer's runtime is not recorded, so this is the likely cause, not a confirmed one. G2 worlds now use portable arithmetic (`dmath.mjs`). A 60-year run of seed 1 ends in the same state on Node 22.24.0 and 26.15.1, and a regression test pins a recorded state that also passed on 20.0.0, 20.20.2, 24.24.0 and 25.9.0. All on Linux x64; browsers and ARM were not compared. Older modes keep `Math.pow`, so their results stay as recorded and may still differ between engines.

## Results, 2026-12-31 (v0.4.10 rules)

> Superseded in part by v0.4.12. The plant growth behind these numbers was checked against field data and corrected, starving hunters may use the prey reserve, and groups can settle new valleys. Current results: [CAMPS.md](CAMPS.md) and [PLANT_REGROWTH.md](PLANT_REGROWTH.md).

Node 22.24.0, V8 12.4.254.21, Linux x64. Nine unrelated founders (default three plus ages 19, 22, 24, 27, 30, 33), life events and births on, 60 years. Every run saved and reloaded yearly and reconciled dry mass, nitrogen and water.

**Main comparison, 13 seeds** (1–12 and 20261230):

| | Living at year 60 | Median | Runs with grandchildren | Died out |
|---|---|---|---|---|
| G2 | 20 7 10 16 5 13 3 20 15 15 9 7 18 | 13 | 6 of 13 | 0 |
| G2, tending impossible | 5 6 7 5 5 8 4 5 5 4 7 7 6 | 5 | 3 of 13 | 0 |
| Phase F rules | 4 6 4 3 8 3 0 7 7 6 6 7 5 | 6 | 0 of 13 | 1 |

Lists are in ascending seed order, 1 to 12 and then 20261230.

v0.4.9 reported grandchildren in all three seeds. With honest observation seed 2 has none.

**Sensitivity, seeds 1 | 2 | 20261230** (`npm run sensitivity:trials`): living at the end / peak, grandchildren (gc).

| Case | Result |
|---|---|
| Tending allowed | 20 / 21, gc 7 · 7 / 14 · 18 / 19, gc 6 |
| Tending impossible | 5 / 12 · 6 / 12, gc 1 · 6 / 12 |
| Phase F rules | 4 / 12 · 6 / 12 · 5 / 12 |
| Wild regrowth x0.5 | 2 / 9 · 2 / 9 · 3 / 9 |
| Wild regrowth x0.75 | 7 / 12 · 6 / 12 · 4 / 11 |
| Wild regrowth x1.5 | 18 / 20, gc 9 · 20 / 25, gc 8 · 25 / 27, gc 11 |
| Wild regrowth x0.5, no tending | 4 / 9 · 2 / 9 · 3 / 9 |
| Wild regrowth x0.75, no tending | 8 / 11, gc 3 · 3 / 10 · 4 / 11 |
| Wild regrowth x1.5, no tending | 6 / 12 · 7 / 14 · 6 / 13 |
| Leaves 0x the usual food standing | **died out, year 12** · 11 / 18 · **died out, year 13** |
| Leaves 3x the usual food standing | 16 / 16, gc 7 · **died out, year 12** · **died out, year 31** |
| Leaves 6x the usual food standing | **died out, year 1** · **died out, year 1** · **died out, year 1** |
| Three years at half rain from year 10 | **died out, year 12** · **died out, year 12** · 10 / 15, gc 4 |
| Two years at a quarter of the rain from year 10 | **died out, year 11** · **died out, year 11** · **died out, year 11** |
| Always 30% drier | **died out, year 26** · **died out, year 2** · **died out, year 2** |
| 4 C colder | **died out, year 51**, gc 3 · **died out, year 47** · **died out, year 47**, gc 3 |
| 4 C warmer | 5 / 12 · 15 / 15, gc 8 · **died out, year 31** |
| Default three founders | 3 / 5 · 3 / 6 · 3 / 6 |
| Six founders | 7 / 10 · 4 / 10 · 7 / 11 |
| Fifteen founders | 8 / 14 · 5 / 18 · 8 / 19 |
| Nine older founders | 4 / 12 · 7 / 12, gc 4 · 5 / 13 |
| Nine young founders | 17 / 18, gc 4 · 15 / 16, gc 2 · 9 / 13 |

What this shows:

- **Tending carries the gain.** Without it the group ends about where Phase F does. It rests on the model's logistic plant growth, which is not calibrated.
- **Long droughts kill.** Two years at a quarter of the rain ended all three groups. The cause recorded is malnutrition from lack of fat, while roughly 500 small animals were still alive: hunters always leave one per 2,500 m², even when starving. Phase F groups also died in the half-rain drought in two of three seeds. This is reported, not tuned away.
- **Cold and dry worlds fail,** the cold one after about 50 years as soil nitrogen runs out.
- **Harvest habits matter.** Leaving six times the usual food standing starves everyone in the first year. Stripping places bare killed two of three groups by year 13.
- **Outcomes are noisy.** Small changes in early decisions lead to very different groups after 60 years, so three seeds show failure modes, not rates. The warmer case ranges from 15 people to extinction.

Tests started in those 63 G2 runs: close sowing 61 (3 inconclusive), pits 60, tending 46 (3 inconclusive), and none judged useless. In surviving runs no method was lost completely, but at year 60 nobody could teach pits in 17 of 44 runs, or tending in 7 of the 29 that had found it. Regression tests cover total loss of a method, tests that show no benefit and tests nobody looked at.

**Default three founders, 30 years, Phase F → G2** (`npm run learning:trials`): living 6/5/7 → 5/6/5, no grandchildren in either; nobody able to teach weaving at year 30 → one person in each; crop 190/216/227 → 286/331/346 kg/ha; food spoiled 7.4/6.7/6.5 → 3.9/3.7/3.7%. When the best weaver dies in year 6 of a fixed trio, someone can teach again by year 11 in all three G2 runs, never under Phase F.

Household trials and 16 runs across every older mode are identical to `main`.

## Cost

`npm run learning:scale`, one simulated day, Node 22 on 4 shared cores. Synthetic crowds with supplied food and skills: this measures cost, not viability.

| People | Day | v0.4.9 | Work / lessons / care, h per person-day | Load a save |
|---|---|---|---|---|
| 100 | 30 ms | 39 ms | 3.8 / 0.29 / 0.25 | 16 ms |
| 1,000 | 205 ms | 282 ms | 3.6 / 0.29 / 0.24 | 58 ms |
| 10,000 | 1.6 s | 5.4 s | 3.0 / 0.04 / 0.03 | 0.5 s |

Cost now grows in proportion to people. Teachers, carers and knowledge holders use one daily count and ordered queues instead of repeated searches. At 10,000 few lessons and little care happen, because everybody shares one camp and both need people within about 14 m of it. Millions need many camps and regional aggregation, which do not exist yet. The dead lose their private working memory after 30 days and are removed once no living person refers to them; totals and the first and last day of each method stay.

## Limits

- Experimenters rarely fail in ordinary worlds, because the true effects in this model are large. Weaker or local effects would give more honest failure.
- Observation error is random, not biased. People do not see what they hope to see, and do not mix up causes beyond weather and place.
- What the camp remembers about patches is shared by everyone. Individual maps are not modelled.
- The planner still knows its own gathering rates and food values exactly.
- The default three founders cannot have grandchildren: all their children share one mother.
- Not a claim of lasting survival. Most groups shrink after their peak.

Tried in v0.4.9 and left out: fishing (the whole stream holds under 1 kg of edible dry mass) and a hunting skill (caused overshoot and starvation after year 30).

Code: `observation.mjs` (looks and memory), `knowledge-state.mjs` (records, evidence, counts, validation), `knowledge.mjs` (daily scheduling, lessons), `craft.mjs` (experiments and upkeep), `household.mjs` (outlook), `members.mjs`, `dmath.mjs`. Tests: `test/learning.test.mjs`, `test/authenticity.test.mjs`.
