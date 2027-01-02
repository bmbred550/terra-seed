# Q2 — environmental resilience, first experimental slice (v0.16.0)

The selectable Water resilience scenario uses schema 33, 45 founders and the
explicit regionalResilience flag above geography and rebalance. Old saves
migrate off; the original scenario defaults do not change. Q1 remains Claude's
work. This is not a scripted outcome or a calibrated climate projection.

## Mechanisms
- Deterministic seeded rainfall variability: adjacent two-valley climate bands
  have an illustrative 18% annual chance of a 75-day dry interval at 25%
  rainfall, affecting the existing water ledger and ecological feedbacks.
- Local drinking-source observations retain a rolling seven readings, with
  observation error. Provisional seven-day decline warning requires low stock
  relative to demand. Adults can make paid downstream collection trips using
  observed routes and distribute the actual withdrawn water to deficits.
- Households can consider water and food together when deciding voluntary moves.
  Candidate camps require fresh paid reconnaissance rather than global
  knowledge; a camp known to be dry is not a safe hunger destination. Counters
  report actual collection and water-driven departures.
- UI exposes observed local water information and movements, not guaranteed
  outcomes. Existing ecology provides regeneration and depletion; no water
  creation, forced relocation, or population targets were added.

The 8 L portable load is an illustrative capacity abstraction, not a modeled
waterproof vessel. Explicit water storage and transport technology, disaster
types other than drought, disaster rebuilding, calibrated local weather and
more complete settlement suitability remain open Q2 work.

## Verification
npm run check: 349 passing, zero failures (five new targeted tests).
Matched 45-founder, three-year forced-dry stress fixture (same seed/setup,
resilience on/off, no player intervention); cumulative person-days and counts:

| Seed | Mode | Living | Dehydration deaths | Water-shortfall person-days | Food-shortfall person-days | Water-driven departures |
|---|---|---:|---:|---:|---:|---:|
| 1 | off | 34 | 16 | 192 | 123 | 0 |
| 1 | on | 51 | 0 | 46 | 63 | 35 |
| 2 | off | 35 | 17 | 136 | 120 | 0 |
| 2 | on | 52 | 0 | 0 | 28 | 17 |

These are stress tests, not population targets, and do not establish long-run
viability. Downstream collection is verified in a controlled unit test; the
final natural runs recorded no such trips. Much greater movement in the on
runs deserves further review. No full 60–200-year or browser validation was
completed. Replay using npm run resilience:trials (see script for arguments).

## Follow-up delivery gates
Q2: vessel/storage and other disaster/recovery plus longer paired trials.
Q3: real surplus aid across camps, differentiated production, storage/cargo,
scarcity and price discovery without global markets.
Q4: emergent political legitimacy, institutions and culture grounded in
personal experience and real obligations, with voluntary affiliation.
Q5: paid contact, diplomacy, intertribal cooperation/competition and
consequences of failed agreements.
Q6: problem-driven invention, actual material/tool prerequisites, transmission
and loss, not scheduled discovery.
Q7: clear decision/outcome feedback, player identity and meaningful objectives;
no automatic victory. Each subsequent slice needs validated state, conservation
where relevant, legacy migration, and independent tests.
