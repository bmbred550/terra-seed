import {isStreamCoordinate} from './hydrology.mjs';
import {getTile} from './grid.mjs';
import {geographyFor,landOffset} from './geography.mjs';
/** E0 scenario metadata. A region reserves coordinates, not simulated food or biomass. */
export const ECOLOGY_TEST_TERRITORY=Object.freeze({
  id:'region:founding-basin',columns:1000,rows:1000,patchSize:100
});
export const ECOLOGY_LOCAL_SIDE=32;
export const MAX_DENSE_CELLS=10000;
export const MAX_VIEW_CELLS=4096;

// Scenario planning inputs, deliberately uncalibrated. Not current human need meters.
export const FOOD_BUDGET=Object.freeze({
  energyKcalPerPersonDay:2400,daysPerYear:365,
  harvestableAreaFraction:.70,netEdibleKcalPerHarvestableM2Year:5,
  reserveFraction:.25
});
export function territoryBudget(people,areaM2,inputs=FOOD_BUDGET){
  if(!Number.isSafeInteger(people)||people<0||!Number.isFinite(areaM2)||areaM2<0)throw new RangeError('Invalid territory budget');
  const {energyKcalPerPersonDay,daysPerYear,harvestableAreaFraction,netEdibleKcalPerHarvestableM2Year,reserveFraction}=inputs;
  if(![energyKcalPerPersonDay,daysPerYear,harvestableAreaFraction,netEdibleKcalPerHarvestableM2Year,reserveFraction].every(Number.isFinite)||energyKcalPerPersonDay<=0||daysPerYear<=0||harvestableAreaFraction<=0||harvestableAreaFraction>1||netEdibleKcalPerHarvestableM2Year<=0||reserveFraction<0)throw new RangeError('Invalid budget inputs');
  const annualDemandKcal=people*energyKcalPerPersonDay*daysPerYear;
  const targetKcal=annualDemandKcal*(1+reserveFraction);
  const yieldPerM2=harvestableAreaFraction*netEdibleKcalPerHarvestableM2Year;
  return {annualDemandKcal,targetKcal,assumedAnnualYieldKcal:areaM2*yieldPerM2,
    minimumAreaM2:Math.ceil(targetKcal/yieldPerM2)};
}
export function validTerritory(territory,grid){
  if(territory===null)return true;
  return !!territory&&grid.kind==='hex'&&territory.id===ECOLOGY_TEST_TERRITORY.id&&
    territory.columns===ECOLOGY_TEST_TERRITORY.columns&&territory.rows===ECOLOGY_TEST_TERRITORY.rows&&
    territory.patchSize===ECOLOGY_TEST_TERRITORY.patchSize&&grid.columns<=territory.columns&&grid.rows<=territory.rows;
}
/** Regional patches subdivide the SAME axial space; local cells are contained, not added.
 * No stocks or independent geography here. An unmaterialized patch is not accessible terrain.
 */
export function territoryPatches(world){
  const t=world.territory;if(!t)return [];
  const patches=[];
  for(let r=0;r<t.rows;r+=t.patchSize)for(let q=0;q<t.columns;q+=t.patchSize){
    const columns=Math.min(t.patchSize,t.columns-q),rows=Math.min(t.patchSize,t.rows-r);
    const detailedM2=Math.max(0,Math.min(columns,world.grid.columns-q))*Math.max(0,Math.min(rows,world.grid.rows-r));
    const areaM2=columns*rows;
    patches.push({id:`${t.id}:patch:${q/t.patchSize}:${r/t.patchSize}`,q,r,columns,rows,areaM2,detailedM2,reservedM2:areaM2-detailedM2});
  }
  return patches;
}

/** Read-only scenario geography lookup. Reserved coordinates have a deterministic
 * profile but no simulated resources/stock, and are not traversable yet. */
export function territoryGeographyAt(world,q,r){
  const t=world.territory;
  if(!t||!Number.isInteger(q)||!Number.isInteger(r)||q<0||r<0||q>=t.columns||r>=t.rows)return null;
  const cell=getTile(world,q,r);
  const geography={...(cell?.geography??geographyFor(world.seed,q+landOffset(world),r).geography)};
  if(!cell&&world.ecology?.hydrology&&isStreamCoordinate(q,r))Object.assign(geography,{landform:'stream-channel',surfaceWater:'stream'});
  return {q,r,materialized:!!cell,geography};
}
