# Phase G2 — skills and knowledge, refined and expanded (v0.4.9)

Schema v16 adds `regionalLearning`, an explicit mode atop Phase F. New browser worlds use it. v15 and earlier saves migrate with the flag off and keep their own rules; "Household demography (v0.4.8 rules)" stays selectable. Parameters (`CRAFT_RULES` in `src/core/methods.mjs`) are illustrative and provisional, not agronomic or archaeological calibration.

The G1 contract still holds: observation, method knowledge, practical skill, land familiarity and physical goods are separate. Nothing is granted at the start, by a date, by birth or to a whole clan. Learning becomes usable the next day.

## What was weak in G1

- **Craft teaching died out.** Woven bins never wore out, so once enough existed nobody wove, practice faded and no one was practised enough to teach. This happened by years 12–16 in all six long Phase F runs below, while people still "knew" the method.
- **The lowest identity number always went first** in experiments and lessons, and everybody was taught everything.
- **Only two methods**, with no way for one to build on another and no answer to the project's main limit: land that feeds about a dozen people.

## Mechanisms

`methods.mjs` is a small registry: stable ID, label, category, prerequisites. Entries grant nothing.

| Method | Builds on | Evidence needed | Real experiment | Physical effect |
|---|---|---|---|---|
| Cultivation (G1) | – | unchanged | unchanged | unchanged |
| Woven storage (G1) | – | unchanged | unchanged | bins last about six years, then return to litter |
| Close sowing | cultivation | 20 h effective field practice; 500 m² of ordinary seasons to compare with | one season at 0.008 instead of 0.004 kg seed per m²; must bear at least 1.25 × ordinary seasons | twice the real seed and 15% more sowing time; yield still comes only from the crop growth equation |
| Root pits | woven storage | 30 days and 20 h of root digging | dig and line one pit, compare its losses with the open stash for 30 days or more | up to 8 kg of stored roots per pit spoil at 0.4% instead of 1.2% a day; no added storage space; about three years of use |
| Wild plant tending | – | 120 gathering days over two years, and remembered wild food worth under three years of need | clear one crowded patch, leave a similar one untouched, visit both three times; must regrow at least 1.2 × as much | cuts crowded old growth to litter (20 dry kg/h) between autumn and early spring; regrowth comes only from the plant growth equation |

- **Experiments can fail.** A failed close-sowing season means three years before anyone risks the seed again. If the experimenter dies the experiment is abandoned.
- **Personal interest.** Each person has a stable interest in each method, from seed and identity. It decides who tries first, who asks for lessons and how often. It never changes how well they work. People not drawn to a method leave it to others unless fewer than three people under 65 know it.
- **Lessons.** Learners finish what they began, then choose what the fewest people know, then what interests them. The most practised free teacher takes them, and gets up to 1.5 × as much across in the same paid hour. Lessons still give no practice. Prerequisites apply to lessons too.
- **Specialists.** The most practised person does the weaving, digging and sowing first.
- **Upkeep.** Worn goods must be remade, which keeps practice alive. If nobody knows how, storage really shrinks and food that no longer fits is lost.
- **Harvest planning.** People leave four days of space for fresh food, remember grain left standing for want of storage, and take next year's seed from the crop instead of from fat-rich wild seed. Without the first of these, larger harvests filled the store and caused fat shortages.

The inspector shows each person's method, reason and proficiency. A "Shared knowledge" panel shows who holds, could teach, is learning or is testing each method, and says when one is lost.

Code: `knowledge-state.mjs` (records, interest, views, validation), `knowledge.mjs` (daily experiments and lessons), `craft.mjs` (new experiments and upkeep), `ecology.mjs` (wear, pit losses, test-plot growth). A person's record gains three method entries and three root-study fields.

## Results, 2026-12-31

`npm run learning:trials` (groups `growing`, `loss`, `founders`; optional seed). Same seeds under Phase F and G2 rules.

| Nine unrelated founders, 60 years (trial fixture) | Phase F: living / births / grandchildren | G2: living / births / grandchildren | Fat shortfall person-days, F → G2 |
|---|---|---|---|
| Seed 1 | 4 / 4 / 0 | 14 / 14 / 3 | 237 → 245 |
| Seed 2 | 6 / 3 / 0 | 17 / 17 / 7 | 9,309 → 333 |
| Seed 20261230 | 5 / 3 / 0 | 13 / 11 / 3 | 17,091 → 351 |

This is the first third generation in any Terra Seed trial. No one starved.

| Default three founders, 30 years | Phase F | G2 |
|---|---|---|
| Living, seeds 1 / 2 / 20261230 | 6 / 5 / 7 | 6 / 6 / 7 |
| People able to teach weaving at year 30 | 0 / 0 / 0 | 1 / 1 / 1 |
| Completed crop harvest, kg/ha | 190 / 216 / 227 | 281 / 329 / 346 |
| Food spoiled, share of harvest | 7.4 / 6.7 / 6.5% | 3.7 / 3.6 / 3.6% |
| Work and travel, h per person-day | 1.93 / 1.95 / 1.92 | 1.82 / 1.83 / 1.82 |
| Fat shortfall person-days | 197 / 0 / 5 | 0 / 0 / 0 |

- When the most practised weaver dies in year 6, someone else is practised enough to teach again by year 15 in all three G2 runs, and in none under Phase F.
- In the nine-founder G2 runs weaving had spells with no qualified teacher (first at years 13, 35 and 32) and recovered each time.
- All runs reconcile dry mass, nitrogen and water within the existing limits.

## Tried and left out

- **Fishing.** The whole stream holds about 165 fish, under 1 kg of edible dry mass. It cannot matter as food until fish habitat is larger.
- **A hunting skill.** Faster hunting made the land look better than it was. One nine-founder run grew to 14 people, stripped the wild food and all starved after year 30. The same run without it still had people at year 45, when that check ended. Both were run before tending was added.

## Limits

- Tending works because the model's wild plants follow a logistic curve and regrow slowly when crowded. That is a modelling assumption, broadly like burning or cutting to renew wild food plants, but not calibrated. It carries most of the nine-founder gain, so check it first.
- Three seeds per case. The nine-founder groups peaked at 17–19 people and had fallen to 13–17 by year 60. This is not proof of indefinite survival.
- The default three founders still cannot have grandchildren, because all their children share one mother.
- One person usually holds most craft practice, so teaching still depends on few people.
- Beliefs, relationships, writing and a general tool economy remain open.

## Save fix

Rounding in the water ledger builds up to about 0.02 L of 224 million L after 44 years, just past the fixed limit, so such old worlds could be saved but not loaded. The limit now grows with age after 20 years. Younger saves are checked as strictly as before.
