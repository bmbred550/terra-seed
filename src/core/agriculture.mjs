import {builtArea} from './settlement.mjs';
/** E10 explicitly enabled method experiments; no calendar unlock or automatic
 * crop/animal spawning. Wild seed and live animals are debited on establishment. */
import {toolFactor,traceTechnology} from './technology-state.mjs';
import {wearTool} from './technology.mjs';
import {CRAFT_RULES} from './methods.mjs';
import {LEARNING_RULES as K,knowsMethod,studyReady,skillFactor,recordSkillPractice,sowingKgM2,sowsClosely,prefersCloseSowing,experimentEvidence,verdictFor} from './knowledge-state.mjs';
import {noteFieldYield,fieldMemory,lookSpread,perceive} from './observation.mjs';
import {FARM_RULES as R,sowSeason,harvestSeason,storageCapacity} from './farm-state.mjs';
import {availableMoisture} from './environment.mjs';
import {landEfficiency,landFamiliarity,recordLandPractice,substrateWeights} from './adaptation.mjs';
import {isAlive} from './biology.mjs';
import {isMember} from './members.mjs';
import {recordReturn} from './household.mjs';
import {discovered} from './mind.mjs';
import {workCapacity,travelToCamp,travelToPatch,needsFor} from './subsistence.mjs';
import {tileAtPoint} from './grid.mjs';
import {FOOD_TYPES,patchForCell,storeRoom,SMALL_ANIMAL_BODY_DRY_KG,SMALL_ANIMAL_EDIBLE_DRY_KG} from './ecology.mjs';
import {seasonalOutlook,seasonalPolicy,enactedPolicy} from './strategy.mjs';
export const METHOD_IDS=['cultivation','domestication','woven-storage'];
export function initialAgriculture(){return {knownMethods:[],cultivatorId:null,herderId:null,harvestedKg:0,meatHarvestedKg:0,captured:0};}
export function validAgriculture(world){
  const a=world.agriculture;if(a===null)return world.ecology===null;
  if(world.regionalKnowledge&&(a.knownMethods.length||a.cultivatorId!==null||a.herderId!==null))return false;
  if(world.regionalAgriculture&&world.ecology.patches[0].farmM2>naturalArableArea(world,world.ecology.patches[0])+1e-8)return false;
  return !!a&&!!world.ecology&&Array.isArray(a.knownMethods)&&new Set(a.knownMethods).size===a.knownMethods.length&&a.knownMethods.every(k=>METHOD_IDS.includes(k)&&(world.regionalAgriculture||k!=='woven-storage'))&&
    [a.cultivatorId,a.herderId].every(v=>v===null||world.humans.some(h=>h.id===v&&isAlive(h)))&&Number.isFinite(a.harvestedKg)&&a.harvestedKg>=0&&Number.isFinite(a.meatHarvestedKg)&&a.meatHarvestedKg>=0&&Number.isSafeInteger(a.captured)&&a.captured>=0;
}
/** Scenario/knowledge domain only. This records a real capability grant by an
 * experiment setup, not an unrestricted player technology unlock. */
export function enableMethod(world,id,actorId){
  const a=world.agriculture,h=world.humans.find(h=>h.id===actorId);
  if(world.regionalKnowledge||!a||!METHOD_IDS.includes(id)||!isAlive(h)||id==='woven-storage'&&!world.regionalAgriculture)return {ok:false};
  if(!a.knownMethods.includes(id))a.knownMethods.push(id);
  if(id!=='woven-storage')a[id==='cultivation'?'cultivatorId':'herderId']=actorId;return {ok:true};
}
const localPatch=(world,h)=>patchForCell(world,tileAtPoint(world,h.position));
function workerActor(world,h,method,hours){
  const a=world.agriculture;
  if(!(world.regionalKnowledge?knowsMethod(world,h,method):a.knownMethods.includes(method))||!isAlive(h)||!h.subsistence||h.needs.intent!=='auto'||h.subsistence.workHours+h.subsistence.travelHours+hours+(world.regionalAgriculture?travelToCamp(world,h):0)>workCapacity(world,h)+(world.regionalAgriculture?1e-9:0))return null;
  return h;
}
function worker(world,id,method,hours){return workerActor(world,world.humans.find(h=>h.id===id),method,hours);}
/** Today's physical, time and inventory constrained potential new sowing area.
 * No technique discovery and no claim that fertility index is an area fraction. */
export function cultivationAccess(world,h){
  if(world.regionalAgriculture)return farmAccess(world,h);
  const workerActor=h&&world.agriculture&&worker(world,h.id,'cultivation',0);
  const p=workerActor&&localPatch(world,workerActor);
  if(!p)return {accessibleM2:0,freeLandM2:0,seedLimitedM2:0,laborLimitedM2:0,hoursPerM2:.02};
  const freeLandM2=Math.max(0,availableLand(world,p)-p.farmM2-p.pastureM2),seedLimitedM2=world.ecology.store.seed/.004;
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
  if(!p||areaM2+p.farmM2+p.pastureM2>availableLand(world,p)||e.store.seed<seed)return {ok:false};
  e.store.seed-=seed;p.cropKg+=seed;p.farmM2+=areaM2;h.subsistence.workHours+=hours;recordLandPractice(world,h,p,hours);return {ok:true};
}
export function capture(world,id,count){
  if(!world.agriculture||!Number.isSafeInteger(count)||count<=0)return {ok:false};
  const hours=count*2,h=worker(world,id,'domestication',hours);
  if(!h)return {ok:false};
  const p=localPatch(world,h);
  const newPasture=Math.max(0,105*(p?.domestic+count)- (p?.pastureM2??0));
  if(!p||p.herbivores<count||p.farmM2+p.pastureM2+newPasture>availableLand(world,p)||h.subsistence.workHours+h.subsistence.travelHours+hours+newPasture*.01+(world.regionalAgriculture?travelToCamp(world,h):0)>workCapacity(world,h)+(world.regionalAgriculture?1e-9:0))return {ok:false};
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
  return !!h&&!(world.regionalKnowledge&&method==='cultivation'&&world.knowledge.trial)&&(world.regionalKnowledge||h.id===world.agriculture.cultivatorId)&&workerActor(world,h,method,0)&&localPatch(world,h)===home(world)&&world.ecology.knownPatches.includes(home(world).id);
}
export const remainingHours=(world,h,travel)=>{const left=workCapacity(world,h)-h.subsistence.workHours-h.subsistence.travelHours-travel-travelToCamp(world,h);return left>0?left:0;}; // NaN means no time
export const chargeWork=(world,h,hours,travel,practice=false,method=null,place=home(world))=>{if(!(Number.isFinite(hours)&&hours>=0&&Number.isFinite(travel)&&travel>=0))throw new RangeError('Invalid work');h.subsistence.workHours+=hours;h.subsistence.travelHours+=travel;if(practice)recordLandPractice(world,h,place,hours);if(method)recordSkillPractice(world,h,method,hours);};
const availableLand=(world,p)=>p.landM2-(p.woodlandM2??0)-builtArea(world.ecology,p);
export function naturalArableArea(world,p){
  // Sampled substrate shares, not fertility-as-area. Hand cultivation excludes gravel.
  const weights=substrateWeights(world,p);return availableLand(world,p)*(weights.loam+weights.clay+weights.sand);
}
// Field experience carries over to close sowing; the better of the two counts.
const sowingSkill=(world,h)=>Math.max(skillFactor(world,h,'cultivation'),sowsClosely(world,h)?skillFactor(world,h,'close-sowing'):0);
function farmAccess(world,h){
  const p=home(world),arableM2=naturalArableArea(world,p),freeLandM2=Math.max(0,Math.min(arableM2,availableLand(world,p)-p.pastureM2)-p.farmM2);
  const seedLimitedM2=world.ecology.farming.seedReserveKg/sowingKgM2(world,h),hoursPerM2=R.sowHoursM2*(h&&sowsClosely(world,h)?CRAFT_RULES.closeSowHoursFactor:1)/(h?landEfficiency(world,h,p)*sowingSkill(world,h)*toolFactor(world,'sow'):1);
  const eligible=localFarmer(world,h)&&sowSeason(world.ecology.day)&&availableMoisture(p)>.10;
  const laborLimitedM2=eligible?remainingHours(world,h,travelToPatch(world,h,p))/hoursPerM2:0;
  return {arableM2,freeLandM2,seedLimitedM2,laborLimitedM2,hoursPerM2,accessibleM2:Math.min(arableM2,freeLandM2,seedLimitedM2,laborLimitedM2)};
}
function sowSeasonal(world,id,areaM2){
  const h=world.humans.find(h=>h.id===id),q=farmAccess(world,h);
  if(!Number.isFinite(areaM2)||areaM2<=0||areaM2>q.accessibleM2)return {ok:false};
  const e=world.ecology,f=e.farming,p=home(world),seed=areaM2*sowingKgM2(world,h);
  const practice=sowsClosely(world,h)?'close-sowing':'cultivation';
  f.wildSeedKg=Math.max(0,f.wildSeedKg-seed);f.seedReserveKg=Math.max(0,f.seedReserveKg-seed);f.seedPlantedKg+=seed;p.cropKg+=seed;p.farmM2+=areaM2;
  if(f.sownDay===null)f.sownDay=e.day;
  if(practice==='close-sowing')f.closelySown=true;
  chargeWork(world,h,areaM2*q.hoursPerM2,travelToPatch(world,h,p),true,practice);wearTool(world,h,'sow',areaM2*q.hoursPerM2);return {ok:true};
}
export function reservePlantingSeed(world,id,kg){
  if(!world.regionalAgriculture||!Number.isFinite(kg)||kg<=0)return {ok:false};
  const h=world.humans.find(h=>h.id===id),e=world.ecology,hours=kg/R.seedSortKgHour,travel=h?travelToCamp(world,h):0;
  if(!localFarmer(world,h)||kg>e.store.seed||hours>remainingHours(world,h,travel))return {ok:false};
  e.store.seed-=kg;e.farming.seedReserveKg+=kg;e.farming.wildSeedKg+=kg;e.farming.seedReservedKg+=kg;chargeWork(world,h,hours,travel,false,'cultivation');return {ok:true};
}
export function buildFoodBin(world,id){
  if(!world.regionalAgriculture)return {ok:false};
  const h=world.humans.find(h=>h.id===id),p=home(world),travel=h?travelToPatch(world,h,p):0;
  const hours=R.binHours/(h?skillFactor(world,h,'woven-storage')*toolFactor(world,'bin'):1);
  if(!localFarmer(world,h,'woven-storage')||p.grassKg<R.binFiberKg||hours>remainingHours(world,h,travel))return {ok:false};
  p.grassKg-=R.binFiberKg;world.ecology.farming.bins++;chargeWork(world,h,hours,travel,!world.regionalKnowledge,'woven-storage');wearTool(world,h,'bin',hours);return {ok:true};
}
export function harvestSeasonal(world,id,kg,seedKg=0){
  if(!world.regionalAgriculture||!Number.isFinite(kg)||kg<=0||!Number.isFinite(seedKg)||seedKg<0||seedKg>kg)return {ok:false};
  const h=world.humans.find(h=>h.id===id),e=world.ecology,p=home(world),travel=h?travelToPatch(world,h,p):0,hours=kg/(R.harvestKgHour*(h?landEfficiency(world,h,p)*skillFactor(world,h,'cultivation'):1));
  if(!localFarmer(world,h)||!harvestSeason(e.day)||e.farming.sownDay===null||kg>p.cropFoodKg||kg>storeRoom(e)||hours>remainingHours(world,h,travel))return {ok:false};
  p.cropFoodKg-=kg;e.store.crop+=kg-seedKg;e.farming.seedReserveKg+=seedKg;e.farming.seedRecoveredKg+=seedKg;
  e.ledger.harvestedKg+=kg;e.metrics.harvestKg+=kg;world.agriculture.harvestedKg+=kg;if(world.regionalEcologyRefinement)e.farming.seasonHarvestKg+=kg;recordReturn(world,h,'crop',kg);chargeWork(world,h,hours,travel,true,'cultivation');noteFieldYield(world,h,lookSpread(Math.max(hours,.1)));return {ok:true};
}
function updateSeasonalFarm(world){
  if(world.regionalEcologyRefinement)return updateRefinedFarm(world);
  const e=world.ecology,p=home(world),f=e.farming;
  const best=method=>world.humans.filter(h=>localFarmer(world,h,method))
    .map(h=>({h,free:remainingHours(world,h,travelToPatch(world,h,p))}))
    .sort((a,b)=>b.free-a.free||(a.h.id<b.h.id?-1:a.h.id>b.h.id?1:0))[0]?.h;
  const h=world.regionalKnowledge?best('cultivation'):world.humans.find(h=>h.id===world.agriculture.cultivatorId);
  const storage=world.regionalKnowledge?best('woven-storage'):h;
  if(!localFarmer(world,h)&&!localFarmer(world,storage,'woven-storage'))return;
  const total=world.humans.filter(isAlive).reduce((n,v)=>n+needsFor(v,world.tick).energyKcal,0);
  // Planning target: crop supplements up to a quarter of annual demand, based
  // on a provisional yield prior; actual harvest can differ dramatically.
  const target=world.regionalKnowledge&&!h?0:Math.min(naturalArableArea(world,p),availableLand(world,p)-p.pastureM2,total*365*.25/(3800*.07));
  const seedTarget=target*R.seedKgM2;
  // Preserve a near-term edible seed reserve before allocating planting input.
  // Bins are explicit, paid fiber construction, only when planned stock needs room.
  const foodReserve=total*7/4000;
  const harvestStorage=target*.07; // kg dry grain planning prior, not guaranteed yield
  if((!e.lastDay||e.lastDay.energyIntakeKcal>=.95*e.lastDay.energyDemandKcal)&&storageCapacity(e)<foodReserve+seedTarget+harvestStorage&&e.store.seed+e.store.root+e.store.meat>total/4000)storage&&buildFoodBin(world,storage.id);
  if(!localFarmer(world,h))return;
  if(harvestSeason(e.day)&&p.cropFoodKg>1e-8){
    const kg=Math.min(p.cropFoodKg,storeRoom(e),remainingHours(world,h,travelToPatch(world,h,p))*R.harvestKgHour*landEfficiency(world,h,p)*skillFactor(world,h,'cultivation'));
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


/** E-R: plan from completed seasons, not an optimistic fixed yield.
 * The historical estimate affects requested area only, never living crops. */
export function expectedCropYield(e){
  const f=e.farming;
  return f.completedAreaM2>0?Math.max(.015,Math.min(.12,f.completedHarvestKg/f.completedAreaM2)):.03;
}
/** G2: what today's farmers themselves remember fields bearing, grain left standing
 * included. When nobody who remembers is left, they are back to a guess. */
export function rememberedCropYield(world,farmers){
  let kg=0,n=0;
  for(const h of farmers){
    const m=fieldMemory(world,h),close=prefersCloseSowing(world,h)&&m.closeN>0,seasons=close?m.closeN:m.ordinaryN||m.closeN;
    kg+=(close||!m.ordinaryN?m.closeMean:m.ordinaryMean)*seasons;n+=seasons;
  }
  return n?Math.max(.015,Math.min(.12,kg/n)):.03;
}
function updateRefinedFarm(world){
  const e=world.ecology,p=home(world),f=e.farming;
  const workers=method=>world.humans.filter(h=>localFarmer(world,h,method)).map(h=>({h,free:remainingHours(world,h,travelToPatch(world,h,p))})).sort((a,b)=>b.free-a.free||(a.h.id<b.h.id?-1:a.h.id>b.h.id?1:0)).map(a=>a.h);
  // With G2 the most practised person does the job others would take longer over,
  // so specialists emerge from practice instead of from whoever has the freest day.
  const skilled=(list,id)=>world.regionalLearning?list.map((h,i)=>({h,i,f:skillFactor(world,h,id)})).sort((a,b)=>b.f-a.f||a.i-b.i).map(a=>a.h):list;
  const farmers=skilled(workers('cultivation'),'cultivation'),weavers=skilled(workers('woven-storage'),'woven-storage'),weaver=weavers[0];
  const planner=world.strategy?weavers.find(h=>seasonalPolicy(world,h)):null;
  const forecast=planner?seasonalOutlook(world):null;
  const total=world.humans.filter(isAlive).reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0);
  const yieldKgM2=world.regionalLearning?rememberedCropYield(world,farmers):expectedCropYield(e),target=farmers.length?Math.min(naturalArableArea(world,p),availableLand(world,p)-p.pastureM2,total*365*.25/(3800*yieldKgM2)):0;
  // Seed is set aside for the densest sowing someone here knows or could test.
  const seedKgM2=world.regionalLearning&&farmers.some(h=>prefersCloseSowing(world,h)||world.knowledge.sowingTrial?.actorId===h.id||studyReady(world,h,'close-sowing'))?CRAFT_RULES.closeSeedKgM2:R.seedKgM2;
  const seedTarget=target*seedKgM2;
  // A store packed with grain leaves nowhere to put fresh food, and grain alone
  // is short of fat. With G2 people keep a few days' space and harvest later.
  const keepFreeKg=world.regionalLearning?CRAFT_RULES.freshFoodDays*total/4000:0;
  const actualEnergy=Object.entries(e.store).reduce((n,[k,kg])=>n+kg*FOOD_TYPES[k].kcal,0);
  const secure=actualEnergy>=total&&(!e.lastDay||e.lastDay.energyIntakeKcal>=.95*e.lastDay.energyDemandKcal);
  // A consenting qualified storage specialist can prepare capacity before
  // the lean season. Do not spend time on storage while today's food is short.
  const storageDays=forecast?forecast.targetDays:7;
  if(secure&&weaver&&storageCapacity(e)<total*storageDays/4000+seedTarget+target*yieldKgM2+keepFreeKg){const worker=planner??weaver;if(buildFoodBin(world,worker.id).ok)enactedPolicy(world,worker,'food');}
  if(harvestSeason(e.day)&&p.cropFoodKg>1e-8){
    for(const h of farmers){
      const kg=Math.min(p.cropFoodKg,storeRoom(e)-keepFreeKg,remainingHours(world,h,travelToPatch(world,h,p))*R.harvestKgHour*landEfficiency(world,h,p)*skillFactor(world,h,'cultivation'));
      if(kg>1e-8)harvestSeasonal(world,h.id,kg,Math.min(kg,Math.max(0,seedTarget-f.seedReserveKg)));
    }
    return;
  }
  // Optional preparation competes with food and care. Planting takes priority
  // within its short seasonal window but no work or seed is invented.
  if(!secure)return;
  // With G2, while a crop stands its grain will supply next year's seed, so the
  // fat-rich wild seed stays food. Any gap is made up before the next sowing.
  const cropWillSeed=world.regionalLearning&&f.sownDay!==null&&!sowSeason(e.day);
  if(!harvestSeason(e.day)&&farmers.length&&!cropWillSeed){
    const h=farmers[0],excess=Math.max(0,e.store.seed-total*.35/4500);
    const need=Math.max(0,seedTarget-(sowSeason(e.day)?p.farmM2*seedKgM2:0)-f.seedReserveKg);
    const kg=Math.min(excess,need,remainingHours(world,h,travelToCamp(world,h))*R.seedSortKgHour,.5);
    if(kg>1e-8)reservePlantingSeed(world,h.id,kg);
  }
  if(sowSeason(e.day))for(const h of farmers){
    const q=farmAccess(world,h),area=Math.min(q.accessibleM2,Math.max(0,target-p.farmM2),1.5/q.hoursPerM2);
    if(area>1e-8)sowSeasonal(world,h.id,area);
  }
}

// G1 discovery: bounded physical experiments, no method grant or speculative
// full-field production. Trial crop shares the existing home field and ledger.
export function localExperimenter(world,h){
  return !!h&&isAlive(h)&&h.needs.intent==='auto'&&!h.target&&workCapacity(world,h)>0&&localPatch(world,h)===home(world)&&world.ecology.knownPatches.includes(home(world).id);
}
export const actualLearningActor=isMember;
const grant=(world,h,id)=>{const m=h.learning.methods[id];m.learnedDay=world.ecology.day;m.source='experiment';world.knowledge.discoveries[id]++;traceTechnology(world,'discovered',id,{actor:h.id,reason:'Completed existing method experiment'});discovered(world,h);return true;};
/** Grants nothing on request: the claim is checked against the experiment on
 * record, its own experimenter, today's paid work and what that person saw. Woven
 * storage has no record to point at, so only the weaving itself can grant it. */
export function learnFromCompletedExperiment(world,h,id){
  if(!world.regionalKnowledge||id==='woven-storage'||!actualLearningActor(world,h)||!localExperimenter(world,h)||!(h.subsistence.workHours>0)||!studyReady(world,h,id))return false;
  if(id==='cultivation'){
    const t=world.knowledge.trial;
    if(!t||t.actorId!==h.id||t.observations<K.trialObservations||t.harvestedKg<t.plantedKg*K.trialYieldRatio||t.sownDay!==world.ecology.farming.sownDay)return false;
  }else if(verdictFor(id,experimentEvidence(world,h,id))!=='worked')return false;
  return grant(world,h,id);
}
export function beginCultivationTrial(world,h){
  if(!world.regionalKnowledge||!localExperimenter(world,h)||!studyReady(world,h,'cultivation')||!actualLearningActor(world,h))return false;
  const e=world.ecology,p=home(world),f=e.farming,area=K.trialAreaM2,kg=area*R.seedKgM2,travel=travelToPatch(world,h,p)+travelToCamp(world,h),hours=area*R.sowHoursM2+kg/R.seedSortKgHour;
  if(world.knowledge.trial||p.farmM2!==0||!sowSeason(e.day)||availableMoisture(p)<=.10||
    Math.min(naturalArableArea(world,p),availableLand(world,p)-p.pastureM2)<area||e.store.seed<kg||hours>remainingHours(world,h,travel))return false;
  // Real seed is sorted and planted atomically. No private surplus or new stock.
  e.store.seed-=kg;f.seedReservedKg+=kg;f.seedPlantedKg+=kg;p.cropKg+=kg;p.farmM2=area;f.sownDay=e.day;
  chargeWork(world,h,hours,travel,true,'cultivation');
  world.knowledge.trial={actorId:h.id,sownDay:e.day,plantedKg:kg,harvestedKg:0,observations:0,lastObservedDay:null,maxBiomassKg:kg};
  world.knowledge.trialsStarted++;traceTechnology(world,'trial-started','cultivation',{actor:h.id,hours,reason:'Planted physical trial plot'});return true;
}
export function observeCultivationTrial(world,h){
  if(!world.regionalKnowledge||!localExperimenter(world,h)||!actualLearningActor(world,h))return false;
  const e=world.ecology,p=home(world),t=world.knowledge.trial,travel=travelToPatch(world,h,p),mass=p.cropKg+p.cropFoodKg;
  if(!t||t.actorId!==h.id||t.observations>=K.trialObservations||e.day-(t.lastObservedDay??t.sownDay)<K.trialObservationInterval||!world.regionalLearning&&mass<=t.maxBiomassKg+.001||K.trialObservationHours>remainingHours(world,h,travel)||harvestSeason(e.day))return false;
  chargeWork(world,h,K.trialObservationHours,travel,false);
  if(world.regionalLearning){
    // G2: the walk is paid before anyone knows whether the plot has come on.
    const seen=perceive(world,h,900006,mass,lookSpread(K.trialObservationHours,landFamiliarity(world,h,p)));
    if(!(seen>t.maxBiomassKg))return false;
    t.observations++;t.lastObservedDay=e.day;t.maxBiomassKg=seen;return true;
  }
  t.observations++;t.lastObservedDay=e.day;t.maxBiomassKg=mass;return true;
}
export function harvestCultivationTrial(world,h){
  if(!world.regionalKnowledge||!localExperimenter(world,h)||!actualLearningActor(world,h))return false;
  const e=world.ecology,p=home(world),t=world.knowledge.trial,travel=travelToPatch(world,h,p);
  if(!t||t.actorId!==h.id||!harvestSeason(e.day)||e.farming.sownDay!==t.sownDay)return false;
  const rate=R.harvestKgHour*landEfficiency(world,h,p),kg=Math.min(p.cropFoodKg,storeRoom(e),remainingHours(world,h,travel)*rate);
  if(kg<=1e-8)return false;
  const seed=Math.min(kg,Math.max(0,t.plantedKg-e.farming.seedReserveKg));
  p.cropFoodKg-=kg;e.store.crop+=kg-seed;e.farming.seedReserveKg+=seed;e.farming.seedRecoveredKg+=seed;
  e.ledger.harvestedKg+=kg;e.metrics.harvestKg+=kg;world.agriculture.harvestedKg+=kg;if(world.regionalEcologyRefinement)e.farming.seasonHarvestKg+=kg;t.harvestedKg+=kg;recordReturn(world,h,'crop',kg);
  chargeWork(world,h,kg/rate,travel,true,'cultivation');noteFieldYield(world,h,lookSpread(Math.max(kg/rate,.1)));
  if(t.observations>=K.trialObservations&&t.harvestedKg>=t.plantedKg*K.trialYieldRatio&&learnFromCompletedExperiment(world,h,'cultivation'))world.knowledge.trial=null;
  return true;
}
export function weaveStorageTrial(world,h){
  if(!world.regionalKnowledge||!localExperimenter(world,h)||!studyReady(world,h,'woven-storage')||!actualLearningActor(world,h))return false;
  const e=world.ecology,p=home(world),travel=travelToPatch(world,h,p),fiber=R.binFiberKg+K.weavingRejectKg;
  if(p.grassKg<fiber||K.weavingTrialHours>remainingHours(world,h,travel))return false;
  // Actual prototype plus discarded fiber; no bin from evidence alone.
  p.grassKg-=fiber;p.detritusKg+=K.weavingRejectKg;e.farming.bins++;
  chargeWork(world,h,K.weavingTrialHours,travel,false,'woven-storage');
  return grant(world,h,'woven-storage');
}
