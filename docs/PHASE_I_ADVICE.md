# Phase I, first part: the player as an assistant (v0.7.0)

v0.7.1 consolidation: expired plans are no longer passed on, advice to an invalid valley is refused, and lesson execution recognizes a willing learner who accepted advice (not a learner with unmet prerequisites, doubts or a refusal). Known-tie lookups preserve answer order. See [consolidation](V071_CONSOLIDATION.md).

Status: implemented as its own mode, `regionalAdvice` (schema v21). It needs `regionalCulture`, the [second part of Phase H](PHASE_H_CULTURE.md). Older worlds and modes keep their rules, including the orders they allowed. Code: `src/core/advice.mjs`. All numbers are game parameters, not measured psychology.

## Agreed direction for Phase I

- The player is an assistant. They can influence people, who may refuse. The player is not a god and cannot do everything at will.
- People who trust an authority follow more readily.
- People settle for themselves how they are governed. A leader need not emerge.
- A camp may also have no agreement at all: people simply move if that is their way.

This part covers the player. How camps come to decide is the next part and is not built.

## What the player can do

Speak to one adult, or to everyone in a camp, at most three times in 30 days.

| Suggestion | To | What a yes changes, for how long |
|---|---|---|
| Save more food | person, camp | Wants up to a week more food in store, and holds out longer before hunting the breeding animals; 180 days |
| Look at the next valley | person, camp | Makes the usual paid trip on a day with time for it; 60 days |
| Move to the next valley | person, camp | Weighs moving in the usual season, and accepts somewhat poorer land; 365 days. Someone here must have seen that valley |
| Stay in this valley | person, camp | Is slower to leave; 365 days |
| Learn a craft | person | Puts it first and takes lessons more often; 365 days. A practised teacher and free time are still needed |
| Make peace with someone | person | Is likelier to offer; the other still decides; 60 days |
| Walk somewhere | person | Walks there now |

Orders (walk, stop, no gathering) and watering or trimming land by hand are refused in this mode. A suggestion never adds food, health, skill or knowledge. The player may know more than people do, but people act only on what they have seen or been told.

## How someone answers

Each adult answers alone. For and against count: trust in the assistant, a lasting personal readiness to follow authority, their own beliefs and experience on the question, fear, anger, whether they refused the same thing in the last 60 days, and what people they trust and respect have just answered. Those who trust the assistant most speak first. Nothing makes a yes or a no certain. The page shows the main reason for each answer.

People also pass on advice they took about saving, moving or staying. Whoever hears it decides for themselves.

## Trust

Each person has their own trust in the assistant. When a plan has run its course they compare life now with life when they agreed: food, health and what work brings. They credit or blame the assistant for all of it, fairly or not. Blame weighs more than credit. A look, a lesson or an offer of peace is judged by its outcome. Trust passes slowly between people who talk, and drifts back over years to where that person started.

## Results, 2026-12-31

An assistant who says nothing leaves the world exactly as in v0.6.0: identical for the tested worlds, and seed 1 to 4 end after 60 years with the same 14, 7, 13 and 16 people as there.

`node scripts/advice-trials.mjs <policy> <seed> 60` repeats one kind of advice every month to the largest camp. Nine founders, 60 years, seeds 1 / 2 / 3 / 4, Node 22.24.0, saved and reloaded every year:

| Advice, once a month | Living at year 60 | Grandchildren | Yes / no | Judged well / badly |
|---|---|---|---|---|
| None | 14 / 7 / 13 / 16 | 3 / 0 / 1 / 5 | | |
| Save more food | 8 / 8 / 10 / 9 | 0 / 0 / 0 / 0 | 3,016 / 12,431 | 184 / 184 |
| Move | 7 / 9 / 12 / 11 | 0 / 3 / 2 / 1 | 3,892 / 4,013 | 31 / 33 |
| Look, save, move, save | 13 / 9 / 10 / 7 | 4 / 0 / 0 / 0 | 4,379 / 5,381 | 777 / 404 |

Nobody starved and no group died out. Repeating the same advice did not help: these worlds mostly ended smaller than those left alone. Four seeds are few, and why was not examined. Average trust stayed between 0.29 and 0.54 at year 60.

**Cost** of one simulated day (`npm run valley:scale`): 9 people 8 ms, 99 people 38 ms, 999 people 0.35 s, 9,999 people 4.1 s. That is within the noise of v0.6.0. The save is 158 MB for 9,999 people.

## Limits

- One adult's trust is a single number. People do not tell honest mistakes from bad intent.
- The assistant has no needs, name or place in the world, and nobody asks it for advice.
- Family moves still need every parent to agree.
- Refused advice is not remembered as good or bad later.
- Balance is not adjusted here; it waits for the later rebalance.
