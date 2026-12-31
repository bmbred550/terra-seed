# Phase H, second part: making up, reputation and shared beliefs (v0.6.0)

Status: implemented as its own mode, `regionalCulture` (schema v20). It needs `regionalPsychology`, the [first part](PHASE_H_MINDS.md). Older worlds and modes keep the rules they began with. Code: `src/core/culture.mjs`. All numbers are game parameters, not measured sociology.

## Making up after a quarrel

A quarrel now stays open between two people until it is settled or the anger has faded. Once a day somebody may try to end one, more likely if they care about the other, trust them, and are warm and patient by nature. The other person decides for themselves. Agreement removes much of the anger and fear, and builds a little trust. Being turned down hurts and adds some resentment. If somebody both of them are fond of is in the camp, a yes is more likely.

## Reputation

People talk about others they feel strongly about. The listener keeps a view of that person, how sure they are, and who told them; at most 12 people. A listener believes someone they trust more than someone they resent. Each telling changes the story a little, so a reputation can be unfair. Hearsay loses half its weight in a year, and counts less the better the listener knows the person themselves. It colours the first impression of a stranger and the willingness to learn from or be with them. Between camps it travels only with people.

There is no reputation score. What the page shows is a count over the people in that camp.

## Beliefs

Each person holds a view, from one side to the other, on four everyday questions:

| Question | One side | Other side | What it changes |
|---|---|---|---|
| Work | Everyone who can should do their share | People help as they can | Anger at those who do much less |
| Food | Keep food back for bad times | Eat well while there is food | Days of food a camp wants to hold; patience before hunting the reserve |
| Newcomers | People from other camps are welcome | Better to keep to ourselves | Willingness to join a camp where others live |
| Place | This valley is where we belong | Be ready to move on | Willingness to leave |

Neither side is right. Views move with what a person lives through: hunger, long plenty, unequal work, being nursed, visits that go well or badly, a grave in the valley, moving away. They also move a little when someone trusted speaks, three times as much for children. Without a push they return, over years, to the person's own leaning, which follows from seed and identity. Opinions about methods, such as whether storage pits work, travel the same way and may be mistaken; hearing an opinion never gives the knowledge.

A **shared belief** is only a reading: at least three adults, three quarters of them on the same side, and a clear average. Nothing stores it, hands it out or enforces it, and it disappears with the people who held it.

These change willingness only. Ability, skill, knowledge and stocks are untouched.

## Results, 2026-12-31

Nine founders, 60 years, several valleys, Node 22.24.0, saved and reloaded every year. First-part figures are the v0.5.0 runs in [PHASE_H_MINDS.md](PHASE_H_MINDS.md). Repeat with `node scripts/sensitivity-trials.mjs culture <seed> 60` and `culture-drought`.

| Seeds 1 to 12 and 20261230 | Living at year 60 | Median | Seeds with grandchildren | Died out |
|---|---|---|---|---|
| With this part | 14 7 13 16 12 8 16 7 10 9 8 10 12 | 10 | 5 of 13 | 0 |
| First part only | 14 7 11 11 11 9 9 8 11 11 12 12 11 | 11 | 5 of 13 | 0 |

The median hardly moves, and 13 seeds cannot show a difference this small. In seed 6 one person of 81 starved in year 58, alone in a valley the others had left.

| Drought from year 10, seeds 1 / 2 / 20261230 | With this part | First part only |
|---|---|---|
| Two years at a quarter of the rain | 8 / 6 / 9 living, no grandchildren, two starved in seed 1 | 8 / 8 / 8 |
| Three years at half rain | died out in year 12 / 11 living / 15 living | died out in year 12 / 9 / 8 |

The two groups that survived the half-rain drought are not evidence that beliefs help: three seeds are too few, and small changes move single runs a long way.

At year 60, over the 13 ordinary seeds, 111 pairs were close on both sides, 81 on one side only, and 13 held a strong grudge (106, 69 and 23 in the first part). Offers to make up were refused about as often as accepted. Most camps with shared beliefs agreed that everyone should do their share; many also came to eat well while there is food, because long hunger was rare. Views on newcomers went either way, and many small camps shared nothing.

**Cost** of one simulated day (`npm run valley:scale`): 9 people 8 ms, 99 people 47 ms, 999 people 0.37 s, 9,999 people 4.1 s. Without this part, measured the same day: 7 ms, 34 ms and 0.34 s for the first three. The save is 158 MB for 9,999 people.

**An error found on the way:** a world of 10,000 people could be saved but not loaded. The check on hours taught allowed only a fixed rounding error, too small for sums of 400,000 hours. It now grows with the sum and still refuses invented hours.

## Playing on a phone

Checked on a local copy of the published files at Pixel 7, iPhone SE and desktop size, in Chromium's phone emulation, not on a real phone. Changed: two fingers zoom; the long line of numbers folds away so the people are visible; the title is no longer cut off; buttons are at least 44 px high; the clock shows year and day; Run starts at one day per second, with one week per second as the fastest; choosing a person brings their details into view.

## Limits

- Everyone hears and judges in the same way. There is no lying on purpose, only drift.
- Beliefs do not lead to rules, punishment, leaders or group decisions. Those belong to Phase I.
- The four questions are fixed by the design; people cannot come up with a new one.
- The strength of persuasion, leanings and memory is assumed. A first version persuaded ten times as strongly and had no personal leaning; within a few years every person in every camp thought the same, which was the reason for changing it.
- Someone old who stays behind alone gets no help unless another camp happens to visit.
- Balance is not adjusted here; it waits for the later rebalance.
