# Wild plant regrowth: checked against field studies (v0.4.12)

The wild food plants in this model are one mixed pool per patch, so no single study describes them. The question asked here was narrower: does opening a crowded stand help as much as v0.4.10 said, and does digging roots cost plants? Values were set from the studies below and before looking at who survives. They are still approximations.

## What the model did

Growth followed a plain logistic curve, r·W·(1 − W/K). Clearing a crowded stand moved it to the steep middle of the curve. In a 20-year test on one patch, tended ground grew 121 kg/ha a year against 59 untended: **+105%**. Digging every root on a patch cost no plants at all.

## What was measured in the field

| Study | Result |
|---|---|
| Konza tallgrass prairie, about ten years, burned against unburned ([ORNL DAAC](https://daac.ornl.gov/NPP/guides/NPP_KNZ.html)) | lowland 477 against 389 g/m² a year (+23%), upland 368 against 340 (+8%) |
| Later Konza analysis ([Knapp et al. 2012](https://ars.usda.gov/ARSUserFiles/52550/1.%20Knapp%20et%20al.%202012%20-%20Journal%20of%20Plant%20Ecology.pdf)) | no significant effect of fire on yearly growth |
| Camas, a dug food bulb ([PMC8668748](https://pmc.ncbi.nlm.nih.gov/articles/PMC8668748/)) | burning: adult plants at 142% of control; one digging: 60% of control, fading by years 5 to 6; both together: 83%, not significant |
| Cape geophytes dug out three years running ([PMC9074880](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9074880/)) | about 41, 37 and 19 kg/ha: down by about half |
| Mowing, many studies together ([AGRIS](https://agris.fao.org/search/en/records/647480632d3f560f80b14374)) | 21% less harvested growth |
| Pasture growth over time ([CSIRO](https://publish.csiro.au/CP/AR9550804)) | S-shaped, with a stretch of steady growth in the middle, not a sharp peak |

So opening a stand gives somewhere between nothing and about +42%, not a doubling, and digging clearly costs plants.

## What changed

- `WILD_PLANTS.peakShare` 0.155: growth levels off at this share of r × K (a logistic peaks at 0.25). Tended ground now grows about **+32%** in the same test. 0.14 gives +19% and 0.18 gives +54%.
- `WILD_PLANTS.digLoss` 0.4: digging all roots of an undug stand once kills 40% of its plants, as in the camas study. `rootsPerPlant` 0.32 is the kg of roots an undug stand holds per kg of plants in this model (0.30 to 0.36 over 9 patches and 3 seeds), so loss follows the kilograms dug.
- Lost plants become litter on the same ground. Mass, nitrogen and water still balance.

Older modes keep their growth rule.

## Effect on tending

In one valley over 60 years and 13 seeds, groups that may tend end at a median of 5 people (grandchildren in 2 seeds), groups that cannot at 6 (3 seeds). So tending no longer brings a measurable gain; v0.4.10 credited it with 13 against 5. People's own tests now mostly say so: of 78 tending tests in the 38 runs of the camps comparison, 3 worked, 29 seemed to bring nothing, 32 were unclear and 14 were given up.

## What this does not settle

- Grass is not camas, and burning is not cutting. The studies bracket the size of the effect; they do not calibrate this plant mix.
- Results depend strongly on `digLoss`. Nine founders in one valley for 60 years, seeds 1, 2 and 20261230: with 0.7 all three groups starved in years 20 to 21; with 0.4 they ended at 4, 5 and 13 people; with 0 at 9, 7 and 8. This is the least certain number that matters most.
- `peakShare` matters less: 0.13 ended at 4, 1 and 4 people, 0.18 at 5, 7 and 11, the old 0.25 at 7, 8 and 11 (all with `digLoss` 0.4).
- Recovery after digging comes only from ordinary growth. Seeds, small bulbs left behind and soil loosened by digging are not modelled.
