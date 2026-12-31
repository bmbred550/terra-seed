/** E10 explicitly enabled method experiments; no calendar unlock or automatic
 * crop/animal spawning. Wild seed and live animals are debited on establishment. */
import {FARM_RULES as R,sowSeason,harvestSeason,storageCapacity} from './farm-state.mjs';
import {availableMoisture} from './environment.mjs';
import {landEfficiency,recordLandPractice,substrateWeights} from './adaptation.mjs';
import {isAlive} from './biology.mjs';
import {workCapacity,travelToCamp,travelToPatch,needsFor} from './subsistence.mjs';
import {tileAtPoint} from './grid.mjs';
import {patchForCell,storeRoom,SMALL_ANIMAL_BODY_DRY_KG,SMALL_ANIMAL_EDIBLE_DRY_KG} from './ecology.mjs';
export const METHOD_IDS=['cultivation','domestication','woven-storage'];
export function initialAgriculture(){return {knownMethods:[],cultivatorId:null,herderId:null,harvestedKg:0,meatHarvestedKg:0,captured:0};}
export function validAgriculture(world){
  const a=world.agriculture;if(a===null)return world.ecology===null;
  if(world.regionalAgriculture&&world.ecology.patches[0].farmM2>naturalArableArea(world,world.ecology.patches[0])+1e-8)return false;
  return !!a&&!!world.ecology&&Array.isArray(a.knownMethods)&&new Set(a.knownMethods).size===a.knownMethods.length&&a.knownMethods.every(k=>METHOD_IDS.includes(k)&&(world.regionalAgriculture||k!=='woven-storage'))&&
    [a.cultivatorId,a.herderId].every(v=>v===null||world.humans.some(h=>h.id===v&&isAlive(h)))&&Number.isFinite(a.harvestedKg)&&a.harvestedKg>=0&&Number.isFinite(a.meatHarvestedKg)&&a.meatHarvestedKg>=0&&Number.isSafeInteger(a.captured)&&a.captured>=0;
}
/** Scenario/knowledge domain only. This records a real capability grant by an
 * experiment setup, not an unrestricted player technology unlock. */
export function enableMethod(world,id,actorId){
  const a=world.agriculture,h=world.humans.find(h=>h.id===actorId);
  if(!a||!METHOD_IDS.includes(id)||!isAlive(h)||id==='woven-storage'&&!world.regionalAgriculture)return {ok:false};
  if(!a.knownMethods.includes(id))a.knownMethods.push(id);
  if(id!=='woven-storage')a[id==='cultivation'?'cultivatorId':'herderId']=actorId;return {ok:true};
}
const localPatch=(world,h)=>patchForCell(world,tileAtPoint(world,h.position));
function worker(world,id,method,hours){
  const a=world.agriculture,h=world.humans.find(h=>h.id===id);
  if(!a.knownMethods.includes(method)||!isAlive(h)||!h.subsistence||h.needs.intent!=='auto'||h.subsistence.workHours+h.subsistence.travelHours+hours+(world.regionalAgriculture?travelToCamp(world,h):0)>workCapacity(world,h)+(world.regionalAgriculture?1e-9:0))return null;
  return h;
}
/** Today's physical, time and inventory constrained potential new sowing area.
 * No technique discovery and no claim that fertility index is an area fraction. */
export function cultivationAccess(world,h){
  if(world.regionalAgriculture)return farmAccess(world,h);
  const workerActor=h&&world.agriculture&&worker(world,h.id,'cultivation',0);
  const p=workerActor&&localPatch(world,workerActor);
  if(!p)return {accessibleM2:0,freeLandM2:0,seedLimitedM2:0,laborLimitedM2:0,hoursPerM2:.02};
  const freeLandM2=Math.max(0,p.landM2-p.farmM2-p.pastureM2),seedLimitedM2=world.ecology.store.seed/.004;
  const hoursPerM2=.02/landEfficiency(world,workerActor,p);
  const laborLimitedM2=Math.max(0,workCapacity(world,workerActor)-workerActor.subsistence.workHours-workerActor.subsistence.travelHours)/hoursPerM2;
  return {accessibleM2:Math.min(freeLandM2,seedLimitedM2,laborLimitedM2),freeLandM2,seedLimitedM2,laborLimitedM2,hoursPerM2};
}
export function sow(world,id,areaM2){
  if(!world.agriculture||!Number.isFinite(areaM2)||areaM2<=0)return {ok:false};
  if(world.regionalAgriculture)return sowSeasonal(world,id,areaM2);
  const actor=world.humans.find(h=>h.id===id),quote=world.regionalAdaptation?cultivationAccess(world,actor):null;
  if(quote&&areaM2>quote.accessibleM2)return {ok:false};
  const hours=areaM2*(quote?.hoursPerM2??.02),h=worker(world,id,'cultivation',hours);
  if(!h)return {ok:false};
  const p=localPatch(world,h),seed=areaM2*.004,e=world.ecology;
  if(!p||areaM2+p.farmM2+p.pastureM2>p.landM2||e.store.seed<seed)return {ok:false};
  e.store.seed-=seed;p.cropKg+=seed;p.farmM2+=areaM2;h.subsistence.workHours+=hours;recordLandPractice(world,h,p,hours);return {ok:true};
}
export function capture(world,id,count){
  if(!world.agriculture||!Number.isSafeInteger(count)||count<=0)return {ok:false};
  const hours=count*2,h=worker(world,id,'domestication',hours);
  if(!h)return {ok:false};
  const p=localPatch(world,h);
  const newPasture=Math.max(0,105*(p?.domestic+count)- (p?.pastureM2??0));
  if(!p||p.herbivores<count||p.farmM2+p.pastureM2+newPasture>p.landM2||h.subsistence.workHours+h.subsistence.travelHours+hours+newPasture*.01+(world.regionalAgriculture?travelToCamp(world,h):0)>workCapacity(world,h)+(world.regionalAgriculture?1e-9:0))return {ok:false};
  p.pastureM2+=newPasture;p.herbivores-=count;p.domestic+=count;world.agriculture.captured+=count;
  // Recruitment reserve from an entirely removed wild cohort becomes litter.
  if(!p.herbivores){p.detritusKg+=p.herbivoreRecruitment*.8;p.herbivoreRecruitment=0;}
  h.subsistence.workHours+=hours+newPasture*.01;return {ok:true};
}
export function updateAgriculture(world){
  const a=world.agriculture;if(!a)return;
  const e=world.ecology;
  if(world.regionalAgriculture)updateSeasonalFarm(world);
  else if(a.cultivatorId){
    const h=worker(world,a.cultivatorId,'cultivation',1),p=h&&localPatch(world,h);
    if(p){
      if(p.farmM2===0)sow(world,h.id,50);
      else if(p.cropKg>p.farmM2*.04&&p.cropFoodKg>.02){
        const mass=Math.min(p.cropFoodKg*.35,.8,storeRoom(e));p.cropFoodKg-=mass;e.store.crop+=mass;e.ledger.harvestedKg+=mass;e.metrics.harvestKg+=mass;
        a.harvestedKg+=mass;h.subsistence.workHours++;recordLandPractice(world,h,p,1);
      }else if(p.cropKg===0&&e.store.seed>=p.farmM2*.004){
        const seed=p.farmM2*.004;e.store.seed-=seed;p.cropKg+=seed;h.subsistence.workHours++;recordLandPractice(world,h,p,1);
      }
    }
  }
  if(a.herderId){
    const h=worker(world,a.herderId,'domestication',2),p=h&&localPatch(world,h);
    if(p&&p.domestic===0)capture(world,h.id,1);
    else if(p&&p.domestic>2&&storeRoom(e)>=SMALL_ANIMAL_EDIBLE_DRY_KG){p.domestic--;e.store.meat+=SMALL_ANIMAL_EDIBLE_DRY_KG;p.detritusKg+=SMALL_ANIMAL_BODY_DRY_KG-SMALL_ANIMAL_EDIBLE_DRY_KG;e.ledger.harvestedKg+=SMALL_ANIMAL_EDIBLE_DRY_KG;e.metrics.harvestKg+=SMALL_ANIMAL_EDIBLE_DRY_KG;a.meatHarvestedKg+=SMALL_ANIMAL_EDIBLE_DRY_KG;h.subsistence.workHours+=2;}
  }
}


// Phase E: ordinary worlds have no method grant. Only one surveyed home field,
// hand sowing/harvesting; no imaginary tools or material supply.
const home=world=>world.ecology.patches[0];
function localFarmer(world,h,method='cultivation'){
  return !!h&&h.id===world.agriculture.cultivatorId&&worker(world,h.id,method,0)&&localPatch(world,h)===home(world)&&world.ecology.knownPatches.includes(home(world).id);
}
const remainingHours=(world,h,travel)=>Math.max(0,workCapacity(world,h)-h.subsistence.workHours-h.subsistence.travelHours-travel-travelToCamp(world,h));
const charge=(world,h,hours,travel,practice=false)=>{h.subsistence.workHours+=hours;h.subsistence.travelHours+=travel;if(practice)recordLandPractice(world,h,home(world),hours);};
export function naturalArableArea(world,p){
  // Sampled substrate shares, not fertility-as-area. Hand cultivation excludes gravel.
  const weights=substrateWeights(world,p);return p.landM2*(weights.loam+weights.clay+weights.sand);
}
function farmAccess(world,h){
  const p=home(world),arableM2=naturalArableArea(world,p),freeLandM2=Math.max(0,Math.min(arableM2,p.landM2-p.pastureM2)-p.farmM2);
  const seedLimitedM2=world.ecology.farming.seedReserveKg/R.seedKgM2,hoursPerM2=R.sowHoursM2/(h?landEfficiency(world,h,p):1);
  const eligible=localFarmer(world,h)&&sowSeason(world.ecology.day)&&availableMoisture(p)>.10;
  const laborLimitedM2=eligible?remainingHours(world,h,travelToPatch(world,h,p))/hoursPerM2:0;
  return {arableM2,freeLandM2,seedLimitedM2,laborLimitedM2,hoursPerM2,accessibleM2:Math.min(arableM2,freeLandM2,seedLimitedM2,laborLimitedM2)};
}
function sowSeasonal(world,id,areaM2){
  const h=world.humans.find(h=>h.id===id),q=farmAccess(world,h);
  if(!Number.isFinite(areaM2)||areaM2<=0||areaM2>q.accessibleM2)return {ok:false};
  const e=world.ecology,f=e.farming,p=home(world),seed=areaM2*R.seedKgM2;
  f.wildSeedKg=Math.max(0,f.wildSeedKg-seed);f.seedReserveKg=Math.max(0,f.seedReserveKg-seed);f.seedPlantedKg+=seed;p.cropKg+=seed;p.farmM2+=areaM2;
  if(f.sownDay===null)f.sownDay=e.day;
  charge(world,h,areaM2*q.hoursPerM2,travelToPatch(world,h,p),true);return {ok:true};
}
export function reservePlantingSeed(world,id,kg){
  if(!world.regionalAgriculture||!Number.isFinite(kg)||kg<=0)return {ok:false};
  const h=world.humans.find(h=>h.id===id),e=world.ecology,hours=kg/R.seedSortKgHour,travel=h?travelToCamp(world,h):0;
  if(!localFarmer(world,h)||kg>e.store.seed||hours>remainingHours(world,h,travel))return {ok:false};
  e.store.seed-=kg;e.farming.seedReserveKg+=kg;e.farming.wildSeedKg+=kg;e.farming.seedReservedKg+=kg;charge(world,h,hours,travel);return {ok:true};
}
export function buildFoodBin(world,id){
  if(!world.regionalAgriculture)return {ok:false};
  const h=world.humans.find(h=>h.id===id),p=home(world),travel=h?travelToPatch(world,h,p):0;
  if(!localFarmer(world,h,'woven-storage')||p.grassKg<R.binFiberKg||R.binHours>remainingHours(world,h,travel))return {ok:false};
  p.grassKg-=R.binFiberKg;world.ecology.farming.bins++;charge(world,h,R.binHours,travel,true);return {ok:true};
}
export function harvestSeasonal(world,id,kg,seedKg=0){
  if(!world.regionalAgriculture||!Number.isFinite(kg)||kg<=0||!Number.isFinite(seedKg)||seedKg<0||seedKg>kg)return {ok:false};
  const h=world.humans.find(h=>h.id===id),e=world.ecology,p=home(world),travel=h?travelToPatch(world,h,p):0,hours=kg/(R.harvestKgHour*(h?landEfficiency(world,h,p):1));
  if(!localFarmer(world,h)||!harvestSeason(e.day)||e.farming.sownDay===null||kg>p.cropFoodKg||kg>storeRoom(e)||hours>remainingHours(world,h,travel))return {ok:false};
  p.cropFoodKg-=kg;e.store.crop+=kg-seedKg;e.farming.seedReserveKg+=seedKg;e.farming.seedRecoveredKg+=seedKg;
  e.ledger.harvestedKg+=kg;e.metrics.harvestKg+=kg;world.agriculture.harvestedKg+=kg;charge(world,h,hours,travel,true);return {ok:true};
}
function updateSeasonalFarm(world){
  const e=world.ecology,p=home(world),f=e.farming,h=world.humans.find(h=>h.id===world.agriculture.cultivatorId);
  if(!localFarmer(world,h))return;
  const total=world.humans.filter(isAlive).reduce((n,v)=>n+needsFor(v,world.tick).energyKcal,0);
  // Planning target: crop supplements up to a quarter of annual demand, based
  // on a provisional yield prior; actual harvest can differ dramatically.
  const target=Math.min(naturalArableArea(world,p),p.landM2-p.pastureM2,total*365*.25/(3800*.07));
  const seedTarget=target*R.seedKgM2;
  // Preserve a near-term edible seed reserve before allocating planting input.
  // Bins are explicit, paid fiber construction, only when planned stock needs room.
  const foodReserve=total*7/4000;
  const harvestStorage=target*.07; // kg dry grain planning prior, not guaranteed yield
  if((!e.lastDay||e.lastDay.energyIntakeKcal>=.95*e.lastDay.energyDemandKcal)&&storageCapacity(e)<foodReserve+seedTarget+harvestStorage&&e.store.seed+e.store.root+e.store.meat>total/4000)buildFoodBin(world,h.id);
  if(harvestSeason(e.day)&&p.cropFoodKg>1e-8){
    const kg=Math.min(p.cropFoodKg,storeRoom(e),remainingHours(world,h,travelToPatch(world,h,p))*R.harvestKgHour*landEfficiency(world,h,p));
    if(kg>1e-8)harvestSeasonal(world,h.id,kg,Math.min(kg,Math.max(0,seedTarget-f.seedReserveKg)));
    return;
  }
  // Do not invest time and edible seed in optional construction/planting
  // when the prior day's intake was severely short.
  if(e.lastDay?.energyDemandKcal>0&&e.lastDay.energyIntakeKcal<.95*e.lastDay.energyDemandKcal)return;
  if(!harvestSeason(e.day)){
    const excess=Math.max(0,e.store.seed-total*.6/4500),need=Math.max(0,seedTarget-(sowSeason(e.day)?p.farmM2*R.seedKgM2:0)-f.seedReserveKg);
    const kg=Math.min(excess,need,remainingHours(world,h,travelToCamp(world,h))*R.seedSortKgHour,.5);
    if(kg>1e-8)reservePlantingSeed(world,h.id,kg);
  }
  if(sowSeason(e.day)){
    const q=farmAccess(world,h),area=Math.min(q.accessibleM2,Math.max(0,target-p.farmM2),2/q.hoursPerM2);
    if(area>1e-8)sowSeasonal(world,h.id,area);
  }
}
