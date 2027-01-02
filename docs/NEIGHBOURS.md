# v0.20.0: neighbours, dry streams and speed

Schema 37. `regionalNeighbours` is an explicit opt-in above `regionalInstitutions`. Every world
saved by an earlier version, and every older choice under **New world**, keeps its old rules and
gives the same results as before. The speed work applies to all worlds.

This is a review of v0.16.0 to v0.19.0. Nothing was added to reach a population size, and no
yield, birth rate or learning rate was changed.

## What was wrong, and what changed

| Found in v0.19.0 | Rule now (`regionalNeighbours`) |
|---|---|
| People forgot everybody from other camps within about a month, because the monthly tidy of weak ties treated them like passing strangers at home. Trust between peoples could never add up, so no alliance formed in three 60-year worlds. | Somebody met in another camp is remembered for a year after the last contact. A full circle of 20 ties at home keeps room for the five best-known outsiders. |
| A visitor talked to whoever was there, never to the person they knew. | Visitors ask for the person they know. Two adults who take to each other, and have no quarrel, grow a little closer. Those who don't gain nothing. |
| A completed gift or swap between camps hardly changed trust. | A gift adds .08 (was .035) and a swap .06 (was .025). These are judgements, not measurements. |
| Without a vessel, adults walked downstream to drink while children at home went thirsty. | An adult takes up to two thirsty children along. The walk costs the adult the same paid time. |
| People died of thirst on top of 24,000 to 40,000 L of groundwater. | When the stream is dry, a person can spend one paid hour digging in its bed. A hole gives at most 12 L, less for beginners, and all holes together at most 0.2% of the groundwater a day. |
| Families who had just moved ignored the food they could see around their own camp, while counting food they had seen next door. | Both count in the same way. |

Holes in dry river and creek beds are a [real and old source of water](https://en.wikipedia.org/wiki/Soakage_(source_of_water)).
The page describes holes up to several metres deep and calls them the most dependable source in drought. It gives no
yield, so 12 L an hour and 0.2% a day are judgements.

Dug water is taken from groundwater in the same ledger as every other flow. Nothing is created.

## Trials

Node 22.24, 45 founders, nobody plays, 60 years.

| Seed | Rules | Living in year 5 / 20 / 40 / 60 | Births | Starved | Swaps | Alliances formed |
|---|---|---|---:|---:|---:|---:|
| 1 | v0.19.0 | 56 / 70 / 76 / 49 | 40 | 1 | 153 | 0 |
| 1 | v0.20.0 | 56 / 72 / 79 / 51 | 44 | 4 | 187 | 2 |
| 2 | v0.19.0 | 53 / 71 / 70 / 56 | 46 | 0 | 176 | 0 |
| 2 | v0.20.0 | 50 / 70 / 68 / 44 | 39 | 2 | 97 | 4 |
| 3 | v0.19.0 | 53 / 73 / 76 / 50 | 37 | 1 | 157 | 0 |
| 3 | v0.20.0 | 57 / 74 / 74 / 58 | 48 | 0 | 257 | 5 |
| 4 | v0.19.0 | 55 / 81 / 82 / 53 | 49 | 4 | 211 | 0 |
| 4 | v0.20.0 | 55 / 77 / 80 / 51 | 46 | 1 | 273 | 4 |

Alliances now form in every world. Nothing else clearly changed: over the four worlds 204 people are
living at the end against 208, with 177 births against 172 and 7 starved against 6. All 7 died in camps
where nobody else was left, and 6 of them were 74 or older.

### Drought

A quarter of the normal rain. Living after the dry years:

| Dry years | Seed | v0.19.0 | v0.20.0 |
|---|---|---:|---:|
| Years 2 and 3 | 1 | 50 | 50 |
| Years 2 and 3 | 2 | 51 | 49 |
| Years 2 to 5 | 1 | 0, gone in year 4 | 0, gone in year 5 |
| Years 2 to 5 | 2 | 0, gone in year 4 | 0, gone in year 4 |

Digging buys time and does not save anybody from four such years in a row: groundwater runs low too.
It was not tuned further.

## Speed

450 people, 15 peoples of 30, Node 22.24 on the same machine:

| | ms per simulated day |
|---|---:|
| v0.15.0 | 194 |
| v0.19.0 | 203 |
| v0.20.0 code, same v0.19.0 world | 106 |

The last two rows end in exactly the same world. Planning food trips now rules out a place when even
its best case can't beat the best plan so far, instead of working out every place in full.

## Limits

- Four seeds are few. Differences of ten people between single runs are normal here.
- Numbers still fall after about year 45. In one world examined closely, the main brake on births for the first
  25 years was that women expected the land to give too little. After year 30 it was the lack of a partner who is
  neither close kin nor unwanted. Neither was changed.
- No water vessel was ever made in these worlds.
- Bodies still store no fat from good times, and the land outlook still counts energy, not fat.
- Old people are still left alone in camps the others have left.
- It was checked in Chromium at desktop and simulated phone sizes, not on a real phone.

Run `npm run rebalance:trials -- <seed> <years> neighbours <silent|player>` to repeat the long worlds.
