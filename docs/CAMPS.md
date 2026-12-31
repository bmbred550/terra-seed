# More than one camp, and hunting in a crisis (v0.4.12)

v0.7.2: new balance worlds pay nominal one-way travel on the arrival day, before other work/care. Physical path, travel-specific rations, and interruption remain abstractions. See [audit](V072_BALANCE_AUDIT.md).

v0.7.1 consolidation: queued departures now revalidate adult eligibility and the full household in the source valley before loading food or moving people. Actual travel-hour accounting for relocation is still a future refinement. See [consolidation](V071_CONSOLIDATION.md).

Schema v18, only in the current mode (`regionalLearning`). Older saves migrate; older modes keep one camp and their rules. All numbers are illustrative game parameters.

## Valleys

One camp already reached every patch of its 1 km², so a second camp there would have shared the same food. Each new camp therefore gets a neighbouring valley: its own 1 km², stream, animals, stores, field, running experiments and remembered places. Valleys lie side by side and are numbered from the founding one (0), east positive and west negative. Camps are about 1.1 km apart.

`valleys.mjs` makes one valley "the world here" for the length of a call (`withValley`), so the rest of the simulation is unchanged. People carry `valley`; who they are, what they know and their skills go with them.

## How a camp starts

Nobody is sent and nobody knows what lies next door.

1. **Doubt.** Once a camp knows its whole valley, adults who have seen a full year there and expect too little from the land look further. This is the same outlook that decides about children.
2. **A look.** One of them pays for a day trip: about 1.5 h of walking and 2 h of looking at three places. They bring back an estimate of the plants and a head count. Land first reached that day gets the past it must have had: up to ten years of the same weather without people.
3. **A choice.** In spring and early summer each doubting adult compares plants per person there and here, and wants a margin that grows with their own caution. Those who go first make staying better for the rest, so a camp usually divides. Parents and their children under 18 go together or not at all. An empty valley needs at least three adults.
4. **The walk.** They leave next morning with at most 8 kg of food per adult and no more than their share. It leaves one store and enters the other, kilogram for kilogram. They arrive with no field, no bins and ground to explore.

People also move between living camps. Someone who wants a child and has no possible partner in camp may visit next door twice a year and stay if they meet one. The last adult in a camp goes to live with neighbours they know. A valley's shared memory is lost when its last resident leaves.

Lessons, childcare, meals and contagion stay within a camp.

## Hunting into the reserve

Hunters used to leave one small animal per 2,500 m² even while starving. Now someone whose body has run down from hunger may take those too. A cautious person holds out longer. The animals taken are gone: emptied ground stays empty, because animals do not wander between patches.

Checking this showed that the reserve was not the main cause of the drought deaths. Planners counted all the fat in the store, and 250 kg of roots holds enough on paper, though nobody can eat that much in a day. They now plan by what one day's meal can really hold.

## Results, 2026-12-31

Nine unrelated founders, 60 years, Node 22.24.0. Every run saved and reloaded yearly, and mass, nitrogen and water balanced in every valley.

**Ordinary weather, seeds 1 to 12 and 20261230:**

| | Living at year 60 | Median | Seeds with grandchildren | Died out |
|---|---|---|---|---|
| Neighbouring valleys allowed | 20 13 16 11 18 10 13 22 19 9 13 12 10 | 13 | 10 of 13 | 0 |
| One valley only | 4 5 4 6 5 12 4 5 7 5 7 6 13 | 5 | 2 of 13 | 0 |

People ended up in 2 to 4 camps. Nobody starved in either set.

**Droughts from year 10, seeds 1 | 2 | 20261230, living at year 60:**

| | Several valleys | One valley only |
|---|---|---|
| Three years at half rain | **died out, year 12** · 14 · 13 | died out in year 12, all three |
| Two years at a quarter of the rain | 18 · 9 · 21 | died out in year 11, all three |

- In the seed that died out, every stream ran dry in the same month of the third year and 13 people died of thirst.
- **Hunting into the reserve saves nobody here.** In one valley all six groups starved in the same year with it or without it. With several valleys people never got hungry enough to use it.
- Groups peak and then shrink in many runs, so this is not a claim of lasting survival.

## Cost

`npm run valley:scale`, one simulated day, Node 22, copies of a four-year-old camp of nine:

| Camps | People | Day | Save |
|---|---|---|---|
| 1 | 9 | 7 ms | 0.6 MB |
| 11 | 99 | 38 ms | 1.7 MB |
| 111 | 999 | 0.34 s | 13 MB |
| 1,111 | 9,999 | 2.9 s | 128 MB |

Cost grows with camps and people, not with pairs. A visited but unsettled valley costs about 0.15 ms a day. Saves grow by about 115 KB per camp, which is the next limit on the way to very large populations.

## Limits

- One camp per valley, and only neighbours on two sides. Nobody gathers or hunts across the ridge.
- Weather is the same in every valley, so a drought hits all camps at once and moving is no escape from it.
- Camps do not trade, help each other with food or argue over land. Relationships between groups belong to later phases.
- Someone short of fat for about 50 days dies in this model even with full calories. That looks too harsh next to real low-fat diets; the rule is from Phase B and was left alone.

Code: `src/core/valleys.mjs`, `household.mjs` (`huntsReserve`), `subsistence.mjs` (`mealToday`). Tests: `test/valleys.test.mjs`, `test/crisis.test.mjs`.
