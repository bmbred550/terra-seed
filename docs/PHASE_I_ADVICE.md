# Phase I, first part: the player as an assistant (v0.7.0)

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

RESULTS

## Limits

- One adult's trust is a single number. People do not tell honest mistakes from bad intent.
- The assistant has no needs, name or place in the world, and nobody asks it for advice.
- Family moves still need every parent to agree.
- Refused advice is not remembered as good or bad later.
- Balance is not adjusted here; it waits for the later rebalance.
