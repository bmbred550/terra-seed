# Phase H, first part: feelings, contentment and relationships (v0.5.0)

v0.7.1 (schema v22): known childhood and care exclusions are retained in a sparse `raisedWith` map independently of emotional ties. Compaction prunes nonliving links; older saves recover only flags still present. See [consolidation](V071_CONSOLIDATION.md).

Status: implemented as its own mode, `regionalPsychology` (schema v19). It needs the G2 rules. Older worlds and modes keep the rules they began with. Follows the agreed design in [PSYCHOLOGY_RELATIONSHIPS.md](PSYCHOLOGY_RELATIONSHIPS.md). Code: `src/core/mind.mjs`. All numbers are game parameters, not measured psychology, except where a source is given.

## Three separate things

- **Emotions** (joy, anger, fear, sadness) answer events and fade: half gone after 5, 4, 20 and 60 days. Each remembers its latest main cause. Grief lasts longer for someone lonely. Surprise and disgust from the design are left out because nothing in the world causes them yet.
- **Contentment** in six areas (food and water, health and safety, company, freedom to choose, sharing the work, what work brings) compares recent life (20 days) with what the person has come to expect (400 days). The same meal can please one person and disappoint another.
- **Ties** are one person's own view of another: familiarity, attachment, trust, respect, attraction, resentment and fear. A's view of B is stored apart from B's view of A and often differs. At most 20 per person.

A stable nature (warmth, sensitivity, patience) and how one person takes to another follow from the seed and identity, like birth spacing and caution.

## Where ties come from

Only from things that happen: working the same place, an evening with somebody they like, a chance talk, paid care, nursing, lessons, a shared child, a visit. Nobody starts with ties; the nine founders begin as strangers. People notice when others who could work do much less. Hunger, anger and old grudges make quarrels likelier. A quarrel hurts feelings only, never a body.

Word of deaths and moves passes between camps only when somebody walks there.

## What they change

Willingness only. Ability, skill, learning speed and physical limits are untouched.

- **Work:** the rested and willing go out first, instead of always the lowest number. Someone grieving may skip work that can wait, never today's food.
- **Care:** a child or sick person is first helped by whoever they are closest to.
- **Teaching:** nobody teaches or learns from someone they strongly resent or fear.
- **Children:** fear and grief add doubt about having another child.
- **Moving:** people close by hold someone back, people who have left draw them, and a life worse than expected loosens the hold. A lonely person may visit someone they miss next door and stay.

## Consent

Each adult answers separately on the day. Strangers may both be willing; being close, sharing a child or having agreed before settles nothing. Strong resentment or fear always means no. Anyone under 18 is excluded, as are close relatives, and people who knew each other while one was a child and the other grown never become partners. There is no non-consensual act in the model.

Up to G2 a willing pair had a 1.2% chance of conception every day, which already averages over ordinary days. Phase H knows on which days both said yes, so those days use the measured chance for one random encounter, 3.1% ([Wilcox and others, 2001](https://www.sciencedirect.com/science/article/abs/pii/S0010782401001913)). Keeping 1.2% would have counted the days without an encounter twice.

## Results, 2026-12-31

Nine founders, 60 years, several valleys, Node 22.24.0, saved and reloaded every year. G2 figures are the v0.4.12 runs in [CAMPS.md](CAMPS.md). Repeat with `node scripts/sensitivity-trials.mjs psychology <seed> 60` and `psychology-drought`.

| Seeds 1 to 12 and 20261230 | Living at year 60 | Median | Seeds with grandchildren | Died out |
|---|---|---|---|---|
| Phase H | 14 7 11 11 11 9 9 8 11 11 12 12 11 | 11 | 5 of 13 | 0 |
| G2 rules | 20 13 16 11 18 10 13 22 19 9 13 12 10 | 13 | 10 of 13 | 0 |

Fewer children are born when two people must also want each other and fear or grief adds doubt. Nobody starved.

| Drought from year 10, seeds 1 / 2 / 20261230 | Phase H | G2 rules |
|---|---|---|
| Two years at a quarter of the rain | 8 / 8 / 8, no grandchildren | 18 / 9 / 21 |
| Three years at half rain | died of thirst in year 12 / 9 / 8 | died out in year 12 / 14 / 13 |

At year 60, over the 13 seeds, 106 pairs were close on both sides, 69 on one side only, and 23 held a strong grudge. A world saw 1 to 22 lonely people move to be with someone they missed. Average contentment is almost always near 0.5 because people get used to how they live; it shows change, not wealth.

**An error found on the way:** a first version kept the 1.2% daily chance on top of the consent of both and gave 5, 8 and 6 living with no grandchildren in seeds 1 to 3. The chance was replaced for the reason given under Consent, not to reach a population.

**Cost** of one simulated day (`npm run valley:scale`): 9 people 6 ms, 99 people 34 ms, 999 people 0.28 s, 9,999 people 3.4 s. Saves grow by about 15%: 147 MB for 9,999 people.

## Limits

- Attraction exists only between women and men in this version, because it feeds only into having children.
- Making up, reputation and beliefs came with the [second part](PHASE_H_CULTURE.md). Leadership and group decisions belong to Phase I.
- With many people in one camp each person still knows at most 20.
- Balance is not adjusted here; it waits for the later rebalance.
