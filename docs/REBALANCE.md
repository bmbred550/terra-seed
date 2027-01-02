# v0.15.0: review, balance and speed

Schema 32. `regionalRebalance` is an explicit opt-in above `regionalContact`. Every world
saved by an earlier version, and every older choice under **New world**, keeps its old
rules and gives the same results as before. The speed work applies to all worlds.

The aim was not to make people more successful. Each change below corrects something people
could not plausibly fail to do, or something the model got wrong about bodies or land.

## What was wrong, and what changed

| Found in v0.14.0 | Rule now (`regionalRebalance`) |
|---|---|
| Groups of 15 to 20 starved in their first year beside valleys full of food. Moving needed a full year of experience, the right season and every part of the home valley seen. | Adults who see that food will not last, or are already hungry, look over the ridge and may take their household there at any time of year. They compare what they remember here with what somebody from their camp saw there. Nobody knows a valley nobody has looked at. A few stay. |
| A healthy adult died after about two weeks without food, and after about 40 days without fat. | Damage is slower and follows the size of the shortage (see *Starvation*). |
| Lack of fat alone took away three quarters of a person's strength, even with a full stomach. People then could not walk to food, and whole camps starved with tonnes of roots still in the ground. | Lack of fat or protein alone takes at most about 30%. Lack of energy can still take 75%. |
| People judged food by energy only, so a valley with nothing but roots looked rich. | The hunger decision counts whole meals: roots have to go with enough seed, meat or fish. |
| Anyone who settled in an empty valley became a new tribe at once, so the player's people dissolved within a few years. | A camp becomes its own people only after three years apart with few living ties to the rest. |
| A council ignored how far people trust the player, and without a leading figure no proposal could be discussed. | Trust in the assistant and readiness to follow authority are half of each answer. Whoever trusts you most can raise your idea. Refusal stays possible. |
| Families counted uneaten wild food as a heap used up once, so small camps in rich valleys thought the land could not feed a child. | After a full year of watching, a quarter of the uneaten food counts as coming back each year, and only the camp's own share of it. |
| Groups that moved every year never watched one valley for a full year, so they never trusted any land and grew old without children. | Food that somebody from the camp saw next door within the year counts in the same way, shared with whoever lives there. |
| Neighbouring camps met thousands of times and never traded: a camp wanted food only when short, and a short camp has nothing to give. The community goal needs one trade, so it could not be reached. | While there is room to store it, food is an acceptable return for a material the other side asked for. Sellers still keep their own reserve. |
| Settlers in a valley knew what strangers there had once been quoted. | Those memories go when the camp empties. |

With trade working, the founding community goal could be met on the first possible day after
three years. Rebalanced worlds need **ten** secure years in a row.

## Starvation

Time until death for a healthy, resting adult with enough water:

| Supply | Before | Now |
|---|---:|---:|
| No food | 14 days | 53 days |
| Half the energy | 31 days | 175 days, very weak from about day 60 |
| 80% of the energy | 78 days | 672 days |
| No fat, full energy | 41 days | 214 days |

What these were set against:

- Ten men died in the [1981 Irish hunger strike](https://cain.ulster.ac.uk/events/hstrike/chronology.htm) after 46 to 73 days without food.
- In the [Minnesota Starvation Experiment](https://en.wikipedia.org/wiki/Minnesota_Starvation_Experiment) 36 men lived on about 1,560 kcal a day, half their usual food, for 24 weeks. They were meant to lose about a quarter of their weight. No deaths are reported.
- [Essential fatty acid deficiency](https://www.merckmanuals.com/professional/nutritional-disorders/undernutrition/essential-fatty-acid-deficiency) is rare and shows mainly as skin and blood problems. The source gives no time to death, so the 214 days without any fat is a judgement, not a measurement.

The rates were chosen from these durations, not fitted to population results. The 30% limit on weakness
from lack of fat was added after a long trial showed camps too weak to walk to food. Real bodies also store fat in good times; the model does not.

## Trials

Node 22.24. The v0.14.0 "Strategic governance · 45 founders" world against the same world
with the new rules. Nobody plays; 60 years.

| Seed | Rules | Living in year 5 / 20 / 40 / 60 | Peak | Births | Starved or malnourished |
|---|---|---|---:|---:|---:|
| 1 | v0.14.0 | 55 / 64 / 49 / 16 | 65 | 28 | 38 |
| 1 | v0.15.0 | 55 / 71 / 69 / 42 | 71 | 35 | 0 |
| 2 | v0.14.0 | 56 / 68 / 66 / 24 | 68 | 29 | 22 |
| 2 | v0.15.0 | 55 / 76 / 79 / 69 | 85 | 59 | 1 |
| 3 | v0.14.0 | 56 / 70 / 66 / 22 | 72 | 36 | 35 |
| 3 | v0.15.0 | 57 / 75 / 80 / 58 | 83 | 51 | 1 |
| 4 | v0.15.0 | 57 / 85 / 89 / 66 | 92 | 57 | 4 |

Seed 4 was not run with the older rules. Numbers still fall after about year 45 in every
world, because births slow down and the first large generation dies of age. Three of the six
who starved were over 74 and alone in a valley; the other three were two adults and a child of 6 in one valley.

**Drought.** A quarter of the normal rain in years 4 and 5, counted at the end of year 7:

| Seed | v0.14.0 | v0.15.0 |
|---|---|---|
| 1 | 9 living, 43 starved, 3 died of thirst | 32 living, 22 died of thirst |
| 2 | 8 living, 45 starved, 3 died of thirst | 54 living, 3 died of thirst |

**The community goal.** A scripted player reached it in seeds 1, 2 and 3 on day 3,650, the first
day it is possible. A silent player did not reach it in any world. Under v0.14.0 rules no
trade took place in a three-year test, so it was out of reach.

**100 founders.** Seed 1 grew to 113 in seven years with nobody starving.

## Speed

Same results, less work. Milliseconds for one simulated day in Node 22, on a shared machine:

| World | v0.14.0 | v0.15.0, old rules | v0.15.0, new rules |
|---|---:|---:|---:|
| 45 people, first two years | 13 | 9 | not measured |
| 450 people, after day 40 | 430 to 530 | 300 | 130 |

With the same rules that is about a third less time. New worlds with many people gain more,
because fewer of them spend the day searching for food that is not there. The gain comes from remembering walking distances, skipping patches too far away to beat the
best trip found so far, and not working out the same meal twice. Thirteen older kinds of
world were compared with v0.14.0 after 300 days and were identical, byte for byte.

The long lists of rule switches in the page are now one table, `src/core/scenarios.mjs`.

## Limits

- The goal may now be too easy for a steady player, and ordinary years are safe. Drought is still deadly.
- People do not leave for water the way they leave for food. All streams share one weather, so it is not known how much leaving would help.
- Trials are few and single runs differ a lot. Treat them as examples, not as averages.
- Two numbers are judgements: 45 days of visible food before people worry, and the quarter of
  uneaten food that counts as coming back (the model's own decay gives half for seed and a
  quarter for roots).
- The land outlook for families still counts energy, not fat.
- Worlds of thousands are still slow in a browser. Most time now goes to plants, weather and
  planning food trips, spread evenly.
- It was checked in Chromium at desktop and simulated phone sizes, not on a real phone.

Run `npm run rebalance:trials -- <seed> <years> <scenario> <silent|player>`. The scripted
player follows the council panel's own suggestions; it is not a human playtest.
