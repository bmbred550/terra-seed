/** Phase E physical storage and seasonal field state; all quantities dry kg or m².
 * Illustrative hand-farming parameters, not measured agricultural data. */
import {CRAFT_RULES as C} from './methods.mjs';
export const FARM_RULES=Object.freeze({seedKgM2:.004,sowHoursM2:.02,harvestKgHour:2,seedSortKgHour:4,binCapacityKg:10,binFiberKg:2,binHours:2,sowStart:65,sowEnd:115,harvestStart:210,harvestEnd:275});
export const seasonDay=day=>day%365;
export const sowSeason=day=>seasonDay(day)>=FARM_RULES.sowStart&&seasonDay(day)<=FARM_RULES.sowEnd;
export const harvestSeason=day=>seasonDay(day)>=FARM_RULES.harvestStart&&seasonDay(day)<=FARM_RULES.harvestEnd;
export function initialFarming(refined=false,expanded=false){return {...(expanded?{pits:0,binWear:0,pitWear:0,binsWornOut:0,pitsWornOut:0,closelySown:false,ordinaryAreaM2:0,ordinaryGrownKg:0}:{}),...(refined?{seasonHarvestKg:0,completedHarvestKg:0,completedAreaM2:0}:{}),bins:0,seedReserveKg:0,wildSeedKg:0,seedReleasedKg:0,sownDay:null,seedPlantedKg:0,seedReservedKg:0,seedSpoiledKg:0,seedRecoveredKg:0,cropLostKg:0,careDemandHours:0,careProvidedHours:0,careUnmetHours:0,lastCare:{demand:0,provided:0,unmet:0}};}
export const storageCapacity=e=>25+(e.farming?.bins??0)*FARM_RULES.binCapacityKg;
export const farmingDryKg=e=>e.farming?e.farming.seedReserveKg+e.farming.bins*FARM_RULES.binFiberKg+(e.farming.pits??0)*C.pitFiberKg:0;
export function validFarming(world){
  const e=world.ecology,f=e?.farming;
  if(!world.regionalAgriculture)return f===undefined||f===null;
  const nn=v=>Number.isFinite(v)&&v>=0,eq=(a,b)=>Math.abs(a-b)<1e-7*Math.max(1,a,b);
  if(!f||!Number.isSafeInteger(f.bins)||f.bins<0||!['seedReserveKg','wildSeedKg','seedReleasedKg','seedPlantedKg','seedReservedKg','seedSpoiledKg','seedRecoveredKg','cropLostKg','careDemandHours','careProvidedHours','careUnmetHours'].every(k=>nn(f[k]))||!f.lastCare||!['demand','provided','unmet'].every(k=>nn(f.lastCare[k])))return false;
  if(world.regionalEcologyRefinement?!['seasonHarvestKg','completedHarvestKg','completedAreaM2'].every(k=>nn(f[k]))||!eq(f.seasonHarvestKg+f.completedHarvestKg,world.agriculture.harvestedKg)||f.sownDay===null&&f.seasonHarvestKg!==0||f.completedAreaM2>world.ecology.patches[0].landM2*Math.ceil(e.day/365)+1e-8:['seasonHarvestKg','completedHarvestKg','completedAreaM2'].some(k=>f[k]!==undefined))return false;
  if(world.regionalLearning?!['pits','binsWornOut','pitsWornOut'].every(k=>Number.isSafeInteger(f[k])&&f[k]>=0)||!['binWear','pitWear'].every(k=>nn(f[k])&&f[k]<1)||typeof f.closelySown!=='boolean'||f.closelySown&&f.sownDay===null||!nn(f.ordinaryAreaM2)||f.ordinaryAreaM2>f.completedAreaM2+1e-8||!nn(f.ordinaryGrownKg)||f.ordinaryGrownKg>f.completedHarvestKg+f.cropLostKg+1e-6:['pits','binWear','pitWear','binsWornOut','pitsWornOut','closelySown','ordinaryAreaM2','ordinaryGrownKg'].some(k=>f[k]!==undefined))return false;
  if(f.wildSeedKg>f.seedReserveKg+1e-8||!eq(f.seedReserveKg,f.seedReservedKg+f.seedRecoveredKg-f.seedPlantedKg-f.seedSpoiledKg-f.seedReleasedKg)||!eq(f.careDemandHours,f.careProvidedHours+f.careUnmetHours)||!eq(f.lastCare.demand,f.lastCare.provided+f.lastCare.unmet))return false;
  const charged=world.humans.filter(h=>h.biology.status==='alive'||Math.floor((h.biology.death?.tick??-1)/345600)===e.day).reduce((n,h)=>n+(h.subsistence?.careHours??0),0);
  if(!eq(charged,f.lastCare.provided))return false;
  const p=e.patches[0];
  if(e.patches.slice(1).some(p=>p.farmM2||p.cropKg||p.cropFoodKg))return false;
  if(f.sownDay===null)return p.farmM2===0&&p.cropKg===0&&p.cropFoodKg===0;
  return Number.isSafeInteger(f.sownDay)&&f.sownDay>0&&f.sownDay<=e.day&&sowSeason(f.sownDay)&&Math.floor(f.sownDay/365)===Math.floor(e.day/365)&&seasonDay(e.day)<=FARM_RULES.harvestEnd&&p.farmM2>0;
}

// Emergency use of real protected planting stock. Preserve its origin so
// releasing crop grain does not magically acquire wild seed's nutrient profile.
export function releasePlantingSeed(e,energyGap){
  const f=e.farming;if(!f||!Number.isFinite(energyGap)||energyGap<=0)return 0;
  const grain=Math.min(Math.max(0,f.seedReserveKg-f.wildSeedKg),energyGap/3800);
  const wild=Math.min(Math.max(0,f.seedReserveKg-grain),f.wildSeedKg,Math.max(0,energyGap-grain*3800)/4500);
  f.seedReserveKg=Math.max(0,f.seedReserveKg-grain-wild);f.wildSeedKg-=wild;f.seedReleasedKg+=grain+wild;e.store.crop+=grain;e.store.seed+=wild;
  return grain+wild;
}

// Spread stored grain toward the next harvest, rather than eating an entire
// harvest during a few productive weeks. Emergency consumption may exceed this.
export function plannedCropKg(e){
  if(!e.farming)return e.store.crop;
  const d=seasonDay(e.day),until=d<FARM_RULES.harvestStart?FARM_RULES.harvestStart-d:365+FARM_RULES.harvestStart-d;
  return e.store.crop/Math.max(1,until);
}
