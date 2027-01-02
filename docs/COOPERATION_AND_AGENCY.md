# Q3–Q7 integrated experimental slice (v0.18.0, schema 35)

The new Cooperation & diplomacy scenario explicitly enables
regionalCooperation above regionalAid and strategic governance. Other scenarios
and schema 34 saves remain off. No fertility, survival, population,
weather, yield, or donor reserve targets were modified. Q1 stays with Claude.

## Q3: economic cooperation

A camp with an incomplete next-day balanced nutrition reserve and personally
experienced shortage (or a signed outreach/seek-aid plan) may seek assistance.
At most one successful paid visit attempt per camp in 14 days, considered
weekly. A volunteer needs time, fitness, food and water, a remembered occupied
camp, and a remembered food offer or personally trusted contact there.
Outdated information can lead to an unsuccessful trip. No remote stock is
queried in planning. Gifts still require real surplus beyond three days of
balanced donor nutrition, recipient nutritional improvement and actual paid
bilateral contact. There is no guaranteed supply or forced generosity.

## Q4: political legitimacy

Council voting retains directed personal support, temperament and seeded
variation but now has a modest signed relevance term from the individual's
shortage, local stock, vulnerable members, or trusted contacts. A signer
no longer acts on a plan if its leader is absent, dead, affiliated elsewhere,
or personally refused. This is a revocable informal commitment, not a formal
office, electoral system, or automatic political affiliation change.

## Q5: diplomacy through actual cooperation

Separate affiliations may voluntarily exchange gifts, only if their two
homogeneous camps otherwise satisfy the existing physical aid rules. The
representatives need mutual familiarity and trust, and a strict majority of
donor adults must trust the donor representative (or be that individual);
any donor adult's actual refusal of the recipient vetoes the gift. This is a
provisional relationship-based delegation proxy, not explicit property rights
or a formal meeting of all voters. Recipient representative trust rises modestly
only on actual transfer, never from membership or a global reputation.
Directional intertribal aid totals and a bounded historical event are observer
evidence, distinct from barter, with cross-camp and pairwise ledger reconciliation.

## Q6: physical technology responding to need

A bound fibre carrying basket uses 400 g fibre, 180 g wood and one existing
cordage component. A first prototype requires prior personal binding practice,
plant study and at least 750 g of actual personally carried food aid. Production
uses real material and time; failed attempts consume their inputs, successful
ones create an item with finite service life. The item reduces the visitor's
cargo labour according to actual quality/service, never increases food or
teleports it; each use wears the basket. Manufacturing, teaching, exchange,
repair and loss continue through the existing technology system. This is an
illustrative material recipe, not calibrated archaeology; it is deliberately
one new functional technology rather than a scripted era transition.

## Q7: actionable gameplay

A new Seek food assistance council proposal is exposed only in the new mode.
A proposal does not grant obedience or objective credit; a signed visitor
actually returning with a gift can enact outreach. Council and camp inspectors
show local nutritional reserve, remembered—not guaranteed—offers, paid visits,
cross-tribal food received, active volunteers and usable basket stock.
Directional tribal contact views distinguish aid from barter. Player remains
an adviser; no new objective is awarded for clicking.

## Validation

Six focused tests cover paid remembered-route requests, revocable council
participation, cross-affiliation trust/delegation gating and conservation,
successful/failed physical basket prototype and wear, save migration and replay,
and no objective credit until an actual gift. Full npm run check: 359 passing, zero failures; final
verification completed. Browser smoke test was attempted but the environment's Chromium
wrapper lacks its executable; browser rendering and input are not verified.

Paired 45-founder, 3-year dry stress test using
npm run cooperation:trials -- SEED 3 on|off dry. Resilience and prior aid mode
active in both conditions. Cumulative counts at year 3:

| Seed | Cooperation | Living | Food-shortfall person-days | Water-shortfall person-days | Paid aid-seeking visits | Aid g | Baskets made | Moves |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | off | 51 | 63 | 46 | 0 | 0 | 0 | 385 |
| 1 | on | 51 | 403 | 0 | 5 | 0 | 0 | 506 |
| 2 | off | 52 | 28 | 0 | 0 | 0 | 0 | 372 |
| 2 | on | 51 | 43 | 0 | 0 | 0 | 0 | 368 |

This is negative/mixed evidence, not a demonstrated benefit: aid requests
occurred but no endogenous gift or basket appeared. Food shortfalls worsened;
seed 1 had greater migration and less water shortage. These coupled runs do
not isolate the cause of the food shortfall. Controlled fixtures demonstrate
possible lawful transactions and innovation, not natural frequency. Do not
lower donor nutrition reserves merely to force gifts or population results.
The new scenario remains opt-in while these tradeoffs are investigated.

## Remaining gates

- Q3: isolate travel/stock/nutrition/contact timing, longer diverse regions,
  real price discovery, transport/storage, occupation and explicit ownership.
- Q4: actual mandate/obligations, legitimacy after personally observed results,
  institution continuity and political diversification, not instant loyalty.
- Q5: mutually negotiated durable agreements, actual compliance, dispute
  resolution and breakdown; no omniscient tribe minds or forced treaties.
- Q6: broader material/function grammar, practical water vessel, domain
  opportunities, skill transmission/loss and autonomous emergence evidence.
- Q7: validate desktop/mobile UI, political identity choice, feedback on
  rejected or unfulfilled agreements; more varied meaningful objectives.
- Run 60–200-year paired multi-seed comparisons before promoting this scenario
  to default. Preserve emergent histories and report failure cases.
