# Regional geography and resource exchange — v0.11.0 / schema 28

Owner approved expanding to actual geographic diversity and resource exchange after tribal H1–H10 on 2027-01-01. This release extends the existing physical, social and technology loops, not a finished planetary economy. No runtime AI, new dependencies, staged historical ages, appointed leaders, politics, warfare or arbitrary population target.

## Geography: actual physical differences

New browser scenario **Five regions · 100 founders (experimental)** retains five founding tribes of 20 adults, occupying valleys 0, 2, −2, 4 and −4. Two independent explicit switches above `regionalTribes`: `regionalGeography` and `regionalExchange`. Either can be tested without the other; both are true in the new default. All schema-27 and older saves migrate with both false, preserving historical stocks, rules and outcomes. The previous five uniform temperate tribes and nine-founder invention scenarios remain available.

Five lowland profiles use existing 1 m² cell geometry, 1 km² valleys, existing plants, animals, river channel, substrate and material types. Regional bands are two adjacent valley indices wide and repeat after ten valleys for this experimental **one-dimensional** world; the seed and coordinates vary the actual substrate and weather within them. These are scenario parameters, not sampled climatic or geographic data.

| Profile | Loam / clay / sand / gravel weights | Temperature offset | Rainfall multiplier |
|---|---|---:|---:|
| Fertile lowland | 60 / 25 / 10 / 5 | 0 °C | 1.05 |
| Wet clay lowland | 25 / 60 / 10 / 5 | +1 °C | 1.35 |
| Dry sandy lowland | 15 / 10 / 65 / 10 | +2 °C | 0.72 |
| Cool lowland | 40 / 25 / 15 / 20 | −4 °C | 1.15 |
| Stony lowland | 15 / 15 / 15 / 55 | −1 °C | 0.90 |

`geographyAt(world,q,r,n)` is the shared canonical lookup for detailed tiles, reserved coordinates, patch soil samples, paid land familiarity and finite surface-stone deposits. No explicit yield, health or skill multiplier by region. The existing gravel fraction sets surface stone; wood remains finite existing driftwood/branches, fibre comes from finite grass. `regionalWeather` applies the profile's temperature/rain modifiers to the existing global climate baseline and uses a stable valley-specific weather seed. Weather actually changes plant growth, water, soil drying, river routing, farm conditions, environmental exposure and gradual thermal adaptation. No new live forest, oceans, elevation, mineral ore or species. All plots remain flat temperate grassland with a channel; no new flow between separate catchments. Soil and deposits never reroll on revisits or expansion. Existing undiscovered-valley spin-up is bounded at ten years; the same location/weather contract applies during it, and the generated ecology is then advanced persistently.

## Exchange: bilateral and local, not a market oracle

The previous craft tool barter and qualified instruction remain. New barter matches two local quotes only during a paid real encounter. A quote is a list of lots the camp can spare and materials/food it wants, not the hidden remote inventory. Refusal, adult eligibility, actual good health/intake, motion status, available work/travel time and real stock checks remain in the existing contact executor. Neither side can be compelled by player advice. Trade does not create resources, a price system or a general barter inventory owned by individual households.

- Raw stone, deadwood, plant fibre: 200 g lot. An offer requires at least 600 g in local stock (retaining at least 400 g); a need requires under 200 g and actual storage room.
- Food: 250 g lot from already harvested seed, root, meat or crop food. The donor must be able to allocate a modeled full next-day balanced meal for its living residents *after* donation; the receiver must have room and an improvement in its modeled next-day reserve without reducing any nutrient coverage. No planting seed, crops still in field, or unseen wild stocks. These are provisional small batch and precaution choices, not prices or a chosen historical market ratio.
- Raw-for-raw or food-for-raw: both sides must explicitly seek what the other offers. No raw-to-same-raw, food-for-food, gift, currency, market or multi-hop caravan yet. Meetings may benefit shared camp stock even when two different tribes cohabit; physical transfer is between different valleys only. Tribe history counts cross-affiliation exchange as before. Existing physical carrying assumptions apply to small hand-carried lots and paid round trip; there is no in-transit cargo state.
- Successful bargain pays both adults 0.25 h plus existing travel-to-camp costs, and both sides' actual store ledgers debit/credit the lot. Organic dry mass and nitrogen follow the existing ecology arrival/departure ledger; stone follows its exact integer ledger. Each camp keeps typed integer grams sent/received, total deals and at most 40 recent local transactions. Global sums reconcile and counts are not treated as assets.
- A paid bilateral discussion can store the partner's quoted offers/requests, even if it cannot find a deal; it refreshes at most once per partner per 90 days when no deal occurs. At most four directly reachable partners, no all-pairs global market. Stale quotes cannot motivate extra trade-seeking travel. Both sides must pay; actual deals recheck fresh local stocks, need, refusal and work. Additional trade visits (one camp slot every 30 days) require a compatible remembered quote and fresh route evidence, never an unseen inventory. Ordinary technology/contact visits continue at their old cadence.
- At most one bounded raw batch every 15 days may be prepared during existing discretionary technology work if a real recent partner wanted it, the local camp wants something the partner offered, and the local raw stock is not itself critically low. Collection pays actual labor and local trip, takes finite material, and uses known sites. Not a production bonus or guaranteed sale.
- Accepted or failed/discussed exchanges are outcomes of existing decision systems, not a forced minimum frequency. Food-reserve rule and fed travellers mean this is precautionary trade rather than famine aid. Formal trade offices, contract obligations, multi-day carry, humanitarian sharing, currency, ownership rights and routes beyond two valleys are deferred.

## Modules and validation

`geography.mjs`, `environment.mjs`, `territory.mjs`, `adaptation.mjs`, `technology-state.mjs` share the same soil lookup. `ecology.mjs` owns physical stocks and validates profile-consistent capacities/fertility. `exchange.mjs` defines pure local quote/matching rules, bounded dated memory, reports and strict save/global ledger validation. `technology.mjs` commits both sides only after the existing paid social visit and completed daily budgets; `valleys.mjs` uses known route evidence and remembered quotes for visit selection. UI displays region labels and local sent/received amounts, offers/requests and recent exchanges in the observer; it does not reveal this report to simulation actors. The existing observer is explicitly not fog-of-war gameplay. Each profile, trade rate, lot and reservation threshold is provisional.

Reproduction and growth parameters, plant equations, technology recipes and previous modes have not been changed. A harsh profile can fail legitimately. The proper response is diagnosis and broader productive opportunities, not lowering resource requirements to hit a target.

## Verification

```sh
npm run check
npm run region:trials -- 1 10 5 20 both
npm run region:trials -- 1 10 5 20 geography
npm run region:trials -- 2 10 5 9 both
npm run region:trials -- 2 10 5 9 geography
```

Trial modes: `baseline` (both off), `geography`, `exchange`, `both`. Each year checks exact stone balance, ecology water/dry mass/nitrogen balance, strict save validation/byte-identical serialization, populations, encounters, resource deals and sent grams. Test controls cover geography consistency, paid sighting, two-sided raw and food barter, failed/declined/unfunded actions, reserve protection, paid quote memory and physical preparation, replay and old-save migration.

Browser verification attempted with Playwright using system Chromium. The executable wrapper exists, but the actual /usr/lib/chromium/chromium binary is absent. Static UI syntax checks are not real WebGL, phone layout or IndexedDB testing.

### Completed results (Node 24.24.0)

Final `npm run check`: **311/311 tests passed** (304 existing and seven additional); earlier golden world and math hashes unchanged. Four 10-year paired autonomous runs completed with annual full-state round-trip and ledger checks. Baseline rows below are the matching year-10 checkpoints from the previously archived [H1–H10 trials](trials/tribes-v0.10.0.json), not reruns. No assistant advice used.

| Seed / initial adults | Mode | Living | Births / deaths | Active tribes | Extinct tribes | Paid visits | All cross-tribe exchanges | New resource deals (all camps) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 / 100 | H10 uniform | 122 | 24 / 2 | 11 | 0 | 811 | 29 | — |
| | Geography only | 101 | 24 / 23 | 12 | 1 | 694 | 16 | — |
| | Both (final) | 100 | 23 / 23 | 11 | 1 | 714 | 13 | 3 |
| 2 / 45 | H10 uniform | 61 | 20 / 4 | 9 | 0 | 557 | 3 | — |
| | Geography only | 64 | 20 / 1 | 11 | 0 | 581 | 5 | — |
| | Both (final) | 63 | 20 / 2 | 12 | 0 | 583 | 1 | 0 |

Seed 1 dry sandy valley lost its entire initial community within year one in both geography-enabled modes. Across the full ten years, geography-only has 536 modeled calorie shortfall person-days, 196 protein, 239 fat; both modes have 1,348 calorie, 574 protein, 1,274 fat shortfall person-days. The latter still records one more starvation death despite similar overall population. Seed 2 had no calorie/protein shortfall; final both-mode had three fat-shortfall person-days. No modeled water shortfall in the four runs. The profile is a hard environment under current work/care/storage and plant rules; this is **not** a calibrated assessment of real-world lowlands. Differences in work, contact and RNG histories mean this paired evidence alone cannot attribute the later shortfalls to a specific trade transaction.

Seed 1's three resource deals transferred 750 g dry seed food and 600 g raw material (200 g stone, 400 g wood) in total; seed 2's final mode produced none. Trade is physically functional but very sparse, and these trials do **not** establish stable markets, regional specialization, or improved resilience. The earliest experimental extra journeys were selected from only one's own supply/need; in seed 1 that policy made 1,299 visits, one new deal, 85 living, two extinct tribes, versus 714 visits, three new deals and 100 living in the revised policy. Seed 2 old test: 1,151 visits, zero deals, 62 living; revised 583, zero deals, 63 living. The revised rule removes speculative extra trips and stores paid quote evidence rather than forcing trade. Both early run records remain for diagnosis, but the rejected policy is not selectable or shipped.

Raw annual data: [regions-v0.11.0.json](trials/regions-v0.11.0.json). Longer horizons, more founders/seeds, geographic field calibration, emergency sharing, materially differentiated productive methods, scalable cargo, and actual browser verification remain open. Treat this as an initial developmental slice, not a released balanced game.
