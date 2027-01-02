# Q3–Q7: early tribal institutions (v0.19.0, schema 36)

## Scope and acceptance

This is a functional **experimental early-tribal milestone**, not a final economy,
government, diplomacy, technology tree or victory balance. Q1 is Claude's scope.
The explicit `regionalInstitutions` mode requires `regionalCooperation`; choose
**Tribal foundations · 45 founders (experimental)** for a new world. Older saves
migrate off and earlier scenarios/default remain unchanged. A deterministic
seed and action log can reproduce a history; different seeds and decisions
need not yield the same history. Never tune towards a predetermined population,
force affiliation or guarantee a player outcome.

| Gate | Implemented contract |
| --- | --- |
| Q3 regional economy | Negotiate 1–3 lots per side using each camp's own local stock scarcity and nutritional deficit. Both sides must benefit; reserve and storage/cargo limits prevail. Raw/raw and raw/food exchange moves real integer grams, and gifts remain separate. Remembered quotes are only invitations to travel, not guaranteed prices. New-mode donor nutrition requirements use the actual community shared-meal ratios (highest protein/fat need per energy). |
| Q4 political institutions | Record an accepted local mandate, its participants, actual enacted actions, and the preceding mandate's outcome; close on expiry/abandonment. Actual consent and refusal, living local leadership, and time/inputs still determine work; no observer-based reputation bonus. |
| Q5 diplomacy | Two local delegates with mutual trust and real endorsement (signed outreach or trusted local support) may form a bilateral exchange compact only after a real cross-tribe exchange or aid. Known volunteers can make paid follow-up visits every 30 days; expiry after 90 days without successful exchange, termination on actual personal refusal. No guaranteed trade or remote transfer. Aid and compact visit outcomes distinguish no contact, no agreement, exchange, gift and refusal; requested conversations take precedence over unrelated lessons. |
| Q6 technology | Carved wooden water vessel: 1.2 kg physical wood, actual stone flake, stone-flake and digging-stick methods, paid prior shaping practice/root study and at least three personally successful downstream collection trips. A three-hour prototype can fail and uses/wears physical material/tools. Quality determines 2–8 L capacity, and service wears it out. Without a vessel a travelling adult can drink but cannot bring water to dependants. Existing abstract transport remains unchanged in older modes. Water remains debit from actual watershed. |
| Q7 gameplay | At annual boundaries choose security, diplomacy or craft milestone. Need three consecutive years of local welfare (food >=95%, protein/fat >=85%, water >=98%, fairness >=50%, two adults), plus respectively seven signed food actions and 50% reserve coverage; two cross-tribe exchanges and one compact fulfilment; or two physically produced goods and four productive service hours. Player choice creates no achievements; actual work counts. Changing followed community resets milestone progress. Existing ten-year founding objective remains. |

The camp UI shows the current and prior mandate, real outcome of outreach,
compact expiry/fulfilment and milestone progress. Counts and relationships
belong to simulation state; UI only observes. All thresholds and bounded
cadences are simulation assumptions rather than calibrated historical facts.

## Evidence

All 367 tests pass with `npm run check` (including syntax checks). Eight dedicated controlled tests exercise unequal barter, ledger reconciliation,
actual voluntary mandate actions, compact formation/renewal/refusal and mirrored
records, physical water carrying and wear, prototype requirements and input
consumption, real aid-request results, welfare and action requirements,
old-save migration, and seeded save/replay. Controlled fixtures deliberately
supply conditions to isolate mechanics; they are not evidence of spontaneous
invention or treaty emergence.

### Matched natural checkpoint (25 years, 45 founders, no advice)

| Seed | Mode | Living | Food shortfall person-days | Water shortfall person-days | Aid transferred (g) | Barter transactions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Previous | 69 | 219 | 0 | 7750 | 28 |
| 1 | Experimental | 74 | 0 | 0 | 8000 | 24 |
| 2 | Previous | 67 | 70 | 0 | 4000 | 21 |
| 2 | Experimental | 77 | 33 | 0 | 6750 | 26 |

Both experimental worlds recorded actual cross-tribe barter (10 and 6 deals);
seed 2 recorded a 250 g cross-tribe gift. Neither formed a compact or made
a vessel in this checkpoint. No player milestone occurred. Each annual
checkpoint reconciles the physical, aid and exchange ledgers and verifies
save round-trip. This is limited two-seed evidence, not a balance target.
A longer 60-year sweep is not an acceptance claim in this release.

### Severe dry stress (five years, rainfall 25% of baseline from year two)

| Seed | Mode | Living at year 5 | Food shortfall person-days | Water shortfall person-days |
| --- | --- | ---: | ---: | ---: |
| 1 | Previous | 0 | 2162 | 477 |
| 1 | Experimental | 0 | 1793 | 478 |
| 2 | Previous | 0 | 359 | 483 |
| 2 | Experimental | 0 | 364 | 522 |

Both modes went extinct in both seeds. This is intentionally retained: a
physical water vessel does not manufacture water, and donors cannot give away
nonexistent reserves. These trials also produced no compacts or vessels.

### Five-year advice trials (same world seed and selected founding community)

| Seed | Advice | Successful proposals | Paid signed food actions | Selected tribe living | Security milestone |
| --- | --- | ---: | ---: | ---: | --- |
| 1 | None | 0 | 0 | 19 | No |
| 1 | Adaptive recommended | 20 | 225 | 16 | No (one qualified year streak) |
| 2 | None | 0 | 0 | 17 | No |
| 2 | Seasonal every 30 days | 34 | 691 | 16 | Yes (day 1095) |

Proposals are accepted dispatches, not forced council agreements. Different
choices matter but are not guaranteed to increase population. These are
not proof of an optimal policy. The two non-security milestones have controlled
test coverage but not yet demonstrated natural achievement.

Reproduction commands:
```sh
npm run check
npm run foundation:trials -- 1 25 on natural 45
npm run foundation:trials -- 1 25 off natural 45
npm run foundation:trials -- 2 25 on natural 45
npm run foundation:trials -- 2 25 off natural 45
npm run foundation:trials -- 1 5 on dry 45
npm run foundation:trials -- 1 5 off dry 45
npm run foundation:player-trials -- 1 5 adaptive
npm run foundation:player-trials -- 1 5 none
npm run foundation:player-trials -- 2 5 seasonal
npm run foundation:player-trials -- 2 5 none
```
Use seed 2 for the corresponding drought controls; replace 25 with 60 for a
longer comparison. No live browser verification in this environment.

## Next gates before enabling default

1. Identify limiting observed opportunities, paid skills, reserves, route
   costs and trust for rare invention and diplomacy; add non-authoritative
   diagnostics and multi-seed sensitivity checks. Never script emergence.
2. Water storage/preservation, new collection or recovery actions only when
   ecological ledgers, material, consent and opportunity costs remain intact.
   Investigate severe dry failure and negative responses, not guaranteed rescue.
3. Expand demand to more goods and local services, then ownership and
   voluntary durable obligations; no global market or currency yet.
4. Broaden council succession and continuity, negotiations, and diplomacy
   after splintering, nonviolent dispute resolution and reliable information.
5. Test more independently feasible technology domains and genuine
   knowledge transmission; no inventions granted by calendar.
6. Browser/mobile playtest of advice and explanatory outcomes; compare
   several human and unattended strategies, 60-year and larger-founder
   runs; ensure good choices are useful without guaranteeing survival.
