# Phase B — biological survival and mortality (v0.3.2)

Scope: owner approved H-02/H-04 implementation after Phase A. This is a deterministic accelerated mechanism fixture, not a medical model or viable habitat. No disease, ageing, fertility, pregnancy, agriculture, combat, or psychological system implemented. Existing hunger/thirst/energy meters, rations, cadence and world geometry are retained.

## Authoritative state and rules

Each human has a biology component: health (integer 0–100), status (alive/dead), deprivationMinutes (food, water, energy), death (null or {tick,cause}). Deprivation counters count consecutive critical simulated minutes, capped at their respective grace boundary; they reset when the relevant meter is no longer critical. Health is an illustrative game score, not a physiological measurement. Founder demographics remain unspecified.

| Game condition | Grace (simulated minutes at saturation) | Health loss per subsequent minute |
|---|---:|---:|
| Hunger = 100 | 240 | 1 |
| Thirst = 100 | 60 | 4 |
| Energy = 0 | 30 | 2 |

These are provisional accelerated fixture parameters selected to make failure observable; not estimates of actual human survival times. After movement and ecology, survival increases needs, selects and executes actions in stable ID order, then biology evaluates post-action meters once per simulated minute. A successful meal, drink or rest that clears the critical state at that boundary prevents its damage and resets its clock. Simultaneous critical causes add together once; largest contributor is primary death cause (tie order water, energy, food). No immediate death from a single depleted meter. Recovery is +1 health per minute if hunger/thirst are both below 60 and energy ≥40, capped at 100; it does not restore food/water or invent supplies. There is no separate injury treatment yet. At health zero, death is terminal and emitted once. No random numbers.

## Ability and life state

Motion capacity = health/100 × min(1, energy/20); zero energy blocks new movement and cancels in-progress movement on the next tick. Dead actors have zero capacity. Phase A move evaluation receives the same capacity and validity query as dispatch, movement velocity is scaled accordingly. Local eating/drinking/rest/observation remain possible for live actors even at zero energy. The five existing actions are unchanged; no new action is unlocked. This first graded ability is subjective gameplay calibration, not measured physiology.

The humans array retains deceased records, positions at death, clan and stable IDs (do not reuse). Death clears target; needs/action states freeze. Dead records have no physical occupancy, consume nothing, cannot act, are omitted from live observation, rendering and picking. Their profiles remain selectable from the inspector list. No modeled cadaver, inheritance or inventory yet. Death cause/tick is persistent even when the bounded event history expires.

External hazards: world.applyExternalHazard(world,{id,cause,damage}) is a trusted internal integration interface for future domain systems. It validates living ID, cause (accident, disaster, conflict, violence) and integer damage 1–100, emits hazard and resolves possible death immediately. Rejected calls have no side effects. It is not exposed as a player dispatch command, and no hazard generation, combat or disaster gameplay exists. Future systems must validate their own event provenance and apply each unique incident once; this adapter does not deduplicate nonfatal incidents.

## Persistence and testing

Schema v4 adds biology; v1→v2→v3 migrations retain square geometry, v3→v4 initializes every record alive/healthy with counters zero (no retroactive injury, invented age, sex or history). Preserve needs, supplies, IDs, terrain, tick, events and existing storage key. Strict v4 validation rejects invalid life state, health, counters, death cause/time, dead movement and living overlaps, permits historical position overlap with dead records. Saves continue deterministically after reload.

The inspector shows health, life state, critical-exposure counters and movement capacity; dead records show cause/time and no action controls. Step 1 hr advances 60 existing minute boundaries, not a different time model. Finite founder supplies are deliberately not replenished; the tiny test world eventually fails. To study a stable population, implement sustainable production and an adequately sized habitat later.

Test gate: npm run check (52 Node tests, 11 added). Controls cover individual deprivation and grace, real resource use, recovery, boundary rescue, external hazards, death exactly once, cleared occupancy, frozen state/commands, deterministic save and reload, v3 migration/validation and full fixture extinction. Existing 41 tests remain. No actual WebGL browser verification in this workspace (Chromium executable absent); do not claim visual verification.

## Regional successor

The accelerated fixture above remains available. The new watershed Phase B revision uses daily nutritional stress and annualized generic life events, detailed in [PHASE_B_REGIONAL_BIOLOGY.md](PHASE_B_REGIONAL_BIOLOGY.md). Earlier saves retain the original rules.
