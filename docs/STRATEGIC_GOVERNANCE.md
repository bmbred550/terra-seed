# v0.14.0 — Strategic governance (P1–P6)

Owner-approved scope: preventive seasonal planning, collective labor and
preservation, distribution and loyalty, political continuity, proactive
regional interaction, and meaningful objectives. This is an **experimental
minimum slice**, not a calibrated victory path or the final player identity.
Choose **Strategic governance · 45 founders (experimental)** in New World.
It uses the same v0.13 settlement ecology and the same physical domain writers.

## Design contracts

- Schema 31 adds world-level `strategy`; `regionalStrategy:true` is an explicit
  create option requiring settlement, advice and a governance mode. Schema 30
  and older saves migrate to `strategy:null`, preserving their former rules.
  The old default remains unchanged.
- Council meetings use earned local influence and the existing individually
  paid voluntary vote; a majority including a living influential leader
  accepts a plan for 30 days. Even a valid proposal does not allocate labor
  or resources. Co-resident communities still share the camp's single store,
  one bounded council per 30 days, and the same physical ecology.
- A strategy observer uses exactly the old physical rules with the new
  outcome telemetry. No neglect modifier, forced population cap, food grant,
  artificially raised fertility, knowledge grant or scripted extinction.

## P1–P6: delivered mechanics

| Priority | Implementation | Boundaries |
|---|---|---|
| P1 | Seasonal policy and visible outlook; seasonal return per paid hour from actual resident experience of consenting participants (or current influential individual for recommendation), plus visible local stock days. A 7–21-day target increases when the next remembered quarter was leaner. Missing seasonal evidence is provisional. | Local reserve is a calorie estimate, not complete nutrition, a climate prediction or a guarantee. Capacity, seed reserve, spoilage and nutrients remain checked. |
| P2 | When a council plan is active, run an urgent collection pass across available residents before discretionary reserve work. Prioritize consenting qualified storage specialists, construct woven storage toward the signed reserve target, and prioritize paid rack work when observed small surplus or recent actual fishing work and a three-day local reserve justify preparation. Preserve actual perishable surplus with existing drying transactions. | The two-pass shared-store schedule can affect everyone, including non-signers, through actual work opportunities. It does not give free labor, bins, racks or skill; ordinary work choices remain valid, and the council does not command adults or create jobs. |
| P3 | Protect-vulnerable policy: consenting healthy adult signers contribute at most 15% of their allocated ration to the same tribe's vulnerable people (small children, pregnant people, low-health people), after existing household sharing. Allocation across recipients is proportional to unmet need; energy and all other nutrients from the same common meal are conserved. Signers compare their own actual short ration with that of the locally known leader; limited directed trust/resentment changes and fairness satisfaction reflect that experience. | No camp-wide loyalty stat, no confiscation from non-signers, no influence on ability or health beyond actual meals. Shared storage is still communal rather than a private household property/tax system. |
| P4 | Existing local earned influence selects a supported leader at every council; a dead or absent leader cannot call the next meeting. Signed policy lasts only its original 30 days for remaining living same-tribe signers. Player affiliation can explicitly continue a living direct splinter or recorded merger successor via `governance.follow`; current community ending is visible, no automatic substitution. Following a successor resets the new objective streak, and the prior affiliation path remains recorded. | This is informal succession, not hereditary rule, a formal office, a compelled merger, or arbitrary tribe switching. Direct successor/splinter choices only; no automatically chasing a chain through extinct communities. |
| P5 | Trade & diplomacy and relocation policies motivate paid social visits on a bounded 14-day cadence. Routes require recent actual sightings, visits require actual meals, capacity and time. A relocation plan may trigger the existing household-by-household voluntary migration comparison earlier, from recent destination evidence and under the existing seasonal travel window. Fresh trade quotes are preferred, and planned outreach/seasonal quotes use a three-day instead of one-day food reserve to negotiate ahead of shortage. Direct barter and social encounters still pass the normal validation. | No guaranteed trade volume, remote inventory sensor, treaty, permanent diplomatic modifier, war, forced migration, or automatic destination choice. Costs and whole-household eligibility still bind. |
| P6 | Tribe-specific annual objective with actual food/water adequacy, protein and fat, fairness satisfaction and local reserve reliability. Victory requires three consecutive secure years, at least two living adults and a child, at least two currently held learned methods and at least one recorded outbound intertribal material deal, and demonstrated collective governance: seven successful signed preventive food transactions and either three real supplemental ration transfers, two paid planned outreach visits, or one voluntary planned migration. | All thresholds are illustrative game-design values, not historical targets. Global survival and global population never count as success. An achieved milestone is not a guarantee of future survival. |

The secure-year gate measures person-days of the tracked affiliation:
at least 98% food-adequate, 90% macro-adequate, 98% water-adequate, mean
fairness-now at least 50%, and local common stores sufficient for three days
of total camp demand on at least 50% of those person-days. Adequacy means
95% of the existing modeled requirements. Measure at the global daily
boundary, including deaths that day and excluding newborns not yet fed.
Membership at that boundary is used (a same-day transfer may therefore
attribute a meal to the destination affiliation). The store metric is a
local availability proxy, not ownership or an individual ration guarantee.
A governance accomplishment is counted only after a successful action by a consenting member of the tracked affiliation, never from proposal submission, a rival's work, or a failed harvest. Following a successor resets the accomplishment counters. The objective cannot change world resources or agent choices. Annual
progress stores just one partial and one completed window, the streak, a few cumulative accomplishment counters, and
the selected lineage; no per-person permanent timeline.

## Validation and ongoing work

`npm run check` exercises legacy v30 migration, deterministic replay, physical
ledgers, paid council consent, provisional seasonal estimates, real
preparation in a controlled qualified-worker fixture, conserved
redistribution, explicit continuity, constrained visits and victory gate.
The scripted player and adaptive AI both use a local recommendation from an
influential individual's remembered pressure, visible food, and received
quotes. Requests can fail and policy effects are not a guaranteed improvement.

Reproduce matched trials (the original v0.13 trial remains the default
`strategy-off` when the final argument is omitted):

```sh
npm run society:trials -- 2 2 3 9 observer forest-on strategy-on
npm run society:trials -- 2 2 3 9 adaptive forest-on strategy-on
npm run society:trials -- 2 2 3 9 short-sighted forest-on strategy-on
npm run society:trials -- 2 2 3 9 player forest-on strategy-on
# Repeat each mode with 5 20 rather than 3 9 for pressure.
```

Do not yet increase scenario density or relax constraints to make the
objective achievable. Larger populations require improved earlier collective
organization, preventative provisioning and route/skill availability.
Longer multi-seed paired trials (60 and 200 years), an actual human playtest,
formal governance offices, treaty institutions, richer communal ownership,
and rebalanced early-camp constraints remain open. A limited optional
starter-world objective is not the game's final campaign.

## Completed validation and balance result

**332/332 tests passed** under Node v24.24.0 (including eight new strategy
tests). Every annual trial snapshot passed dry mass, nitrogen, water and
stone reconciliation as well as an exact serialized reload. Browser syntax
checks passed; a real mobile/WebGL session could not launch because the
available Chromium wrapper pointed at a missing browser executable. No
claim of browser interaction tests or human playtesting.

Final matched trials use seed 2. Counts are world-wide unless explicitly
labeled Tribe 1 (the player never silently switches community). Food,
fat and protein shortfalls are person-days. "Racks built" is a cumulative
physical construction count; it does **not** mean dried food was produced.

### Ten years, 27 initial founders (three tribes of nine)

| Mode | World alive | Tribe 1 alive | Food / fat / protein shortfalls | Accepted councils | Racks built | Resource deals | Tracked enacted reserve / outreach | Victory |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Observer | 34 | 10 | 0 / 0 / 0 | 0 | 0 | 0 | 0 / 0 | No |
| Adaptive | 34 | 0 | 0 / 0 / 0 | 243 | 19 | 3 | 649 / 4 | No |
| Short-sighted | 37 | 12 | 0 / 0 / 0 | 173 | 0 | 1 | 0 / 0 | No |
| Scripted player | 37 | 0 | 0 / 0 / 0 | 238 | 30 | 1 | 681 / 0 | No |

The first welfare-only victory draft (before the enacted-work gate) was
met by the passive observer in year six. This directly contradicted the
owner's requested leadership objective. The final gate distinguishes
natural prosperity from successful leadership by requiring real work
outcomes from council agreements. It never penalizes inactivity physically.
None of the four final runs won. The adaptive group had enacted collective
food preparation and outreach, but its original affiliation ended. The
scripted player also lost its original affiliation despite a larger surviving
world population; living splinter continuity choices were offered
(tribe:4 for adaptive; tribe:4 and tribe:5 for scripted player), not assumed.
The automated script intentionally does not follow a successor. The
short-sighted and observer groups retained the original affiliation despite
not achieving the collective-work objective. These are mixed outcomes, not
proof of optimal strategy or automatic player superiority.

[Raw annual evidence](trials/strategy-27founders-10yr-v0.14.0.json).
Reproduce using the commands above with `10` instead of `2` years.

### Two years, 100 initial founders (five tribes of twenty)

| Mode | World alive | Tribe 1 alive | Food shortfalls | Fat shortfalls | Protein shortfalls | Racks built | Accepted councils |
|---|---:|---:|---:|---:|---:|---:|---:|
| Observer | 31 | 0 | 2924 | 1397 | 978 | 0 | 0 |
| Adaptive | 31 | 0 | 2904 | 1321 | 926 | 3 | 17 |
| Short-sighted | 31 | 0 | 2922 | 1229 | 1050 | 0 | 16 |
| Scripted player | 31 | 0 | 2883 | 1482 | 974 | 3 | 18 |

All four original player groups ended before day 412 with no living direct
successor option. The revised active modes produced small, mixed differences
in nutrition: the scripted player reduced calorie shortfalls by 41
person-days (~1.4%) compared with observer, but fat shortfalls rose by 85.
All have 31 survivors globally; none saved the original tribe. The early
draft built racks without use evidence and resulted in fewer survivors;
the final version conditions speculative construction on recent paid fish
practice or actual surplus, and keeps the original capacity/material/time
checks. This was a mechanics correction, not tuning food yields or deaths.

[Raw annual evidence](trials/strategy-100founders-2yr-v0.14.0.json).

The controlled domain fixtures establish that redistribution,
drying/construction, paid contact, explicit continuity and objective
completion can operate under their prerequisites. They do not establish
endogenous availability: no actual dried food was produced in these
matched final runs, and recorded P3 sharing and P5 planned migration did
not trigger for the tracked affiliation. The strategic actions are not yet
sufficient to avert high-density early collapse. Prioritize faster
legitimate early organization and physically feasible routes/work before
adding complexity; assess effects across independent seeds and 60/200-year
horizons. The balance and human gameplay gate remains open.
