# Phase F — household demography (v0.4.8)

v0.7.2: paired monthly diagnostics distinguish households’ expected security from actual food availability and local adult opportunities. New balance worlds also use the existing meal numerical tolerance for willingness. No change to consent or fertility rates. See [audit](V072_BALANCE_AUDIT.md).

Schema v15 adds `regionalDemography`, an explicit mode atop the v0.4.7 refinement. New browser worlds use it. v14 and earlier saves migrate with the flag off and keep their own rules; "Refined ecology (v0.4.7 rules)" stays selectable. All parameters (`HOUSEHOLD_RULES` in `src/core/household.mjs`) are illustrative and provisional, not calibrated human data.

Owner direction: population growth should emerge from circumstances, not from an arbitrary ceiling. No rule reads a target, quota or head-count limit. A test accepts a 60-person household under the same rules when its hands and land suffice.

## Mechanisms

- **Individual expectations.** Each person remembers their own food return per hour (180-day memory), their own short meals (365-day), recent care strain, and how the wild food they saw on trips changed between whole years. From this they form two expectations for the present household plus one more child, over the ten years until that child could begin to help:
  - *hands*: expected working hours × own return, against expected need;
  - *land*: present consumption, corrected by the change they have seen, plus running down what still stands, against expected need.
  The lower one must exceed 1 plus a personal caution margin (5–35%), raised by remembered shortage and care strain. The household must also be able to feed itself for 7 days without its strongest worker. Observations can be stale; unseen regional stock is never consulted. People assume housemates do not live far past 75.
- **Voluntary spacing.** Each person has their own preferred interval of 2–5 years after their youngest living child, lengthened by shortage and strain. Both partners decide independently; either can decline. Biological eligibility, conception probability and gestation are unchanged.
- **Childcare.** Demand is unchanged (3 h/day at birth, falling to 0 at six). Parents carry infants under two. From two, parents carry half and the rest goes first to people with the least field capacity: elders, then older children (at most half of their small day). Refusal is respected and uncovered care is reported.
- **Age and work.** Work ability starts at 10% at age ten, reaches 100% at 18, and declines from 60 to 30% at 85. This replaces the previous 0% → 100% step at 18 in this mode only. Elders keep full time for care.
- **Resilience.** Seriously ill people are nursed by housemates out of the same paid day, easing (never cancelling) up to 25% of that illness's daily damage. In a shortage adults give up at most 15% of their share to children under six and pregnant members; the total meal is unchanged. With woven bins, the reserve goal is 7 days, plus 7 in autumn, plus up to 14 when members remember shortage. Labor, stock and storage still bind.

Preferences come from seed and identity, not the event random stream.

## Results, 2026-12-31

`npm run household:trials` (groups: `growing`, `baseline`, `control`, `stress`, `founders`, `founders-baseline`; optional seed).

| 30 years, three founders | v0.4.7 rules | Phase F |
|---|---|---|
| Seed 1 | extinct by year 13 | 6 living |
| Seed 2 | extinct by year 12 | 5 living |
| Seed 20261230 | extinct by year 14 | 7 living |

- Six further seeds (3–8) also reach year 30 without a starvation death. Across all nine: 1–5 births and a peak of 4–8 people. Fat shortfalls still occur in four of nine (5–251 person-days).
- Nine founders (trial fixture, 60 years, seeds 1, 2, 20261230): no starvation, 3–4 births, peak 12, then ageing down to 4–6. Under v0.4.7 rules seed 1 starved by year 7. Two seeds accumulate large fat shortfalls (9,309 and 17,091 person-days).
- Before people remembered the land, nine founders grew to 18–21 and all starved in years 12–21: returns per hour stayed high until the wild stock was gone. What they had seen of it had been falling for about ten years.
- Fixed population, 30 years: no shortfalls.
- Stress (120 dry days in year 8; contact illness at start; 12 years, three seeds): both rule sets survive, so these cases do **not** show that the new resilience rules help.

Regression: the trial suites for v0.4.7 and earlier give unchanged simulation results.

## Browser check

First recorded runtime measurement: headless Chromium with software WebGL (SwiftShader), default world. Median frame 16.7 ms (p95 16.8) paused and at 60×, at 1280×800 and 390×844. "Step week" took 5.3 ms median, 21.6 ms worst, over the first three years. Save 52 ms, load 31 ms. No console errors or sideways overflow. No real GPU, phone hardware or large population was measured.

## Still open

**Multigenerational sustainability is not achieved.** No trial produced a grandchild. The default founders cannot: all children share one mother and close kin do not pair. In the nine-founder fixture people judge that 1 km² of wild food plus one field cannot support more, births stop after the first years, and the group ages. Next candidates are unrelated founders together with more or better food (further fields, fishing), each as a real resource. Expectations are cautious approximations: people cannot know how fast the land would recover if used differently, and childhood mortality is not anticipated. Unmet care has no health effect.
