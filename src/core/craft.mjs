/** Phase G2 physical experiments and upkeep: close sowing, lined root pits and
 * tending wild food plants.
 * Every step spends real seed, fiber and hours from the shared daily budget. */
import {CRAFT_RULES as C} from './methods.mjs';
import {EXPERIMENTS,runningExperiment,knowsMethod,studyReady,skillFactor} from './knowledge-state.mjs';
import {localExperimenter,actualLearningActor,learnFromCompletedExperiment,remainingHours,chargeWork,cultivationAccess,sow} from './agriculture.mjs';
import {FOOD_TYPES,patchDistance} from './ecology.mjs';
import {FARM_RULES,sowSeason} from './farm-state.mjs';
import {isAlive} from './biology.mjs';
import {travelToCamp,travelToPatch,needsFor,knownWildFood} from './subsistence.mjs';

const home=world=>world.ecology.patches[0];
const able=(world,h,id)=>!!world.regionalLearning&&localExperimenter(world,h)&&actualLearningActor(world,h)&&studyReady(world,h,id);
const fail=(world,id)=>{if(id==='close-sowing')world.knowledge.lastSowingFailDay=world.ecology.day;world.knowledge.craftTrials[id].failed++;world.knowledge[EXPERIMENTS[id]]=null;};

/** Sow this season's field with twice the seed and compare the grain it bore per m²,
 * gathered or left standing, with earlier seasons sown the usual way. Weather can hide the gain. */
export function beginCloseSowingTrial(world,h){
  const k=world.knowledge,f=world.ecology.farming;
  if(!able(world,h,'close-sowing')||k.sowingTrial||k.trial||f.sownDay!==null||!sowSeason(world.ecology.day))return false;
  k.sowingTrial={actorId:h.id,sownDay:null,areaBeforeM2:f.completedAreaM2,grownBeforeKg:f.completedHarvestKg+f.cropLostKg};
  const quote=cultivationAccess(world,h),area=Math.min(quote.accessibleM2,C.closeTrialMaxM2);
  if(area<C.closeTrialMinM2||!sow(world,h.id,area).ok){k.sowingTrial=null;return false;}
  k.sowingTrial.sownDay=f.sownDay;k.craftTrials['close-sowing'].started++;return true;
}
function reviewCloseSowingTrial(world,people){
  const k=world.knowledge,t=k.sowingTrial,f=world.ecology.farming,day=world.ecology.day;
  if(!t||f.sownDay===t.sownDay)return; // still in the ground
  const h=people.find(h=>h.id===t.actorId),area=f.completedAreaM2-t.areaBeforeM2;
  if(t.actorId===null||area<=0||day>=(Math.floor(t.sownDay/365)+1)*365+FARM_RULES.sowStart)return fail(world,'close-sowing');
  if(!h||remainingHours(world,h,travelToPatch(world,h,home(world)))<C.reviewHours)return; // tries again another day
  chargeWork(world,h,C.reviewHours,travelToPatch(world,h,home(world)));
  const now=(f.completedHarvestKg+f.cropLostKg-t.grownBeforeKg)/area,before=f.ordinaryGrownKg/f.ordinaryAreaM2;
  if(now<before*C.closeYieldRatio||!learnFromCompletedExperiment(world,h,'close-sowing'))return fail(world,'close-sowing');
  k.sowingTrial=null;
}

function digPit(world,h){
  const e=world.ecology,p=home(world),travel=travelToPatch(world,h,p),hours=C.pitHours/skillFactor(world,h,'root-pit');
  if(p.grassKg<C.pitFiberKg||hours>remainingHours(world,h,travel))return false;
  p.grassKg-=C.pitFiberKg;e.farming.pits++;chargeWork(world,h,hours,travel,false,'root-pit');return true;
}
/** Dig and line one real pit, then watch what rots there and what rots outside. */
export function beginRootPitTrial(world,h){
  const k=world.knowledge;
  if(!able(world,h,'root-pit')||k.pitTrial||world.ecology.farming.pits||world.ecology.store.root<1||!digPit(world,h))return false;
  k.pitTrial={actorId:h.id,dugDay:world.ecology.day,openKgDays:0,openLostKg:0,pitKgDays:0,pitLostKg:0};k.craftTrials['root-pit'].started++;return true;
}
function reviewRootPitTrial(world,people){
  const k=world.knowledge,t=k.pitTrial;if(!t)return;
  const age=world.ecology.day-t.dugDay;
  if(t.actorId===null||age>C.pitTrialMaxDays)return fail(world,'root-pit');
  if(age<C.pitTrialMinDays||t.openKgDays<C.pitTrialKgDays||t.pitKgDays<C.pitTrialKgDays)return;
  const h=people.find(h=>h.id===t.actorId);
  if(!h||remainingHours(world,h,travelToCamp(world,h))<C.reviewHours)return;
  chargeWork(world,h,C.reviewHours,travelToCamp(world,h));
  if(t.pitLostKg/t.pitKgDays>C.pitLossRatio*t.openLostKg/t.openKgDays||!learnFromCompletedExperiment(world,h,'root-pit'))return fail(world,'root-pit');
  k.pitTrial=null;
}

const tendSeason=day=>day%365>=C.tendSeasonStart||day%365<C.tendSeasonEnd;
const crowded=p=>C.wildCrowdedKgM2*(p.landM2-p.farmM2);
/** People tend when the wild food they remember would not last the household long. */
export function wildFoodLooksShort(world){
  const yearly=365*world.humans.filter(isAlive).reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0);
  return knownWildFood(world).kcal<C.tendWorryYears*yearly;
}
/** One paid visit: cut crowded growth down toward the keep level. The cut mass
 * becomes litter on the same ground. Returns false without any cost if unable. */
export function tendPatch(world,h,p,maxHours=C.tendMaxHours){
  const e=world.ecology,k=world.knowledge;
  if(!world.regionalLearning||!localExperimenter(world,h)||!actualLearningActor(world,h)||!e.knownPatches.includes(p?.id)||!tendSeason(e.day))return false;
  if(!knowsMethod(world,h,'wild-tending')&&k.tendingTrial?.actorId!==h.id)return false;
  const travel=travelToPatch(world,h,p),rate=C.tendKgHour*skillFactor(world,h,'wild-tending'),time=Math.min(maxHours,remainingHours(world,h,travel));
  if(time<C.tendVisitHours)return false;
  const excess=Math.max(0,p.wildKg-C.tendKeepFraction*crowded(p)),cut=Math.min(excess,time*rate);
  p.wildKg-=cut;p.detritusKg+=cut;chargeWork(world,h,Math.max(C.tendVisitHours,cut/rate),travel,true,'wild-tending',p);
  if(excess-cut<1e-6)k.tended[p.id]=e.day;
  return true;
}
const dueForTending=(world,list)=>list.filter(p=>world.ecology.day-(world.knowledge.tended[p.id]??-Infinity)>=C.tendEveryDays);
const knownByDistance=world=>{const e=world.ecology,known=new Set(e.knownPatches);return e.patches.filter(p=>known.has(p.id)&&p!==home(world)).sort((a,b)=>patchDistance(world,home(world),a)-patchDistance(world,home(world),b)||(a.id<b.id?-1:1));};
/** Clear one crowded patch and leave the most similar one nearby untouched. */
export function beginTendingTrial(world,h){
  const k=world.knowledge;
  if(!able(world,h,'wild-tending')||k.tendingTrial||!tendSeason(world.ecology.day)||!wildFoodLooksShort(world))return false;
  const near=knownByDistance(world).slice(0,8),density=p=>p.wildKg/p.landM2;
  const patch=near.find(p=>p.wildKg-C.tendKeepFraction*crowded(p)>=C.tendMinCutKg);if(!patch)return false;
  const control=near.filter(p=>p!==patch).sort((a,b)=>Math.abs(density(a)-density(patch))-Math.abs(density(b)-density(patch)))[0];
  const hours=(patch.wildKg-C.tendKeepFraction*crowded(patch))/C.tendKgHour;
  if(!control||hours>remainingHours(world,h,travelToPatch(world,h,patch)))return false;
  const day=world.ecology.day;
  k.tendingTrial={actorId:h.id,patchId:patch.id,controlId:control.id,startDay:day,visits:0,lastVisitDay:day,tendedKg:0,controlKg:0};
  if(!tendPatch(world,h,patch,hours+1e-6)){k.tendingTrial=null;return false;}
  k.craftTrials['wild-tending'].started++;return true;
}
function reviewTendingTrial(world,people){
  const t=world.knowledge.tendingTrial;if(!t)return;
  const e=world.ecology,age=e.day-t.startDay;
  if(t.actorId===null||age>C.tendTrialMaxDays)return fail(world,'wild-tending');
  const h=people.find(h=>h.id===t.actorId),ground=[t.patchId,t.controlId].map(id=>e.patches.find(p=>p.id===id));if(!h)return;
  if(t.visits<C.tendVisits&&e.day-t.lastVisitDay>=C.tendVisitGapDays){
    // Pays for walking to both places even though they are close together.
    const travel=ground.reduce((n,p)=>n+travelToPatch(world,h,p),0);
    if(remainingHours(world,h,travel)<2*C.tendVisitHours)return;
    chargeWork(world,h,2*C.tendVisitHours,travel);t.visits++;t.lastVisitDay=e.day;
  }
  if(t.visits<C.tendVisits||age<C.tendTrialDays)return;
  const perM2=(kg,p)=>kg/p.landM2;
  if(perM2(t.tendedKg,ground[0])<C.tendGrowthRatio*perM2(t.controlKg,ground[1])||!learnFromCompletedExperiment(world,h,'wild-tending'))return fail(world,'wild-tending');
  world.knowledge.tendingTrial=null;
}
function tendWildPlants(world){
  if(!tendSeason(world.ecology.day)||!wildFoodLooksShort(world))return;
  const due=dueForTending(world,knownByDistance(world));
  for(const h of world.humans){
    if(!due.length)return;
    // Nobody spends the whole day on it: gathering still has to be done.
    if(localExperimenter(world,h)&&knowsMethod(world,h,'wild-tending')&&tendPatch(world,h,due[0],Math.min(C.tendMaxHours,remainingHours(world,h,travelToPatch(world,h,due[0]))/2))&&world.knowledge.tended[due[0].id]===world.ecology.day)due.shift();
  }
}
export function updateCraftTrials(world,people){reviewCloseSowingTrial(world,people);reviewRootPitTrial(world,people);reviewTendingTrial(world,people);}
/** Only while nobody living here already knows the method. */
export function tryCraftExperiments(world,keen){
  for(const [id,begin] of [['close-sowing',beginCloseSowingTrial],['root-pit',beginRootPitTrial],['wild-tending',beginTendingTrial]]){
    if(runningExperiment(world,id)||world.humans.some(h=>isAlive(h)&&h.learning.methods[id].learnedDay!==null))continue;
    for(const h of keen(id))if(begin(world,h))break;
  }
}
/** Ordinary pit digging by someone who knows how, when today's food is covered
 * and more roots are lying in the open than the existing pits can hold. */
export function digRootPit(world,id){
  const h=world.humans.find(h=>h.id===id);
  if(!world.regionalLearning||!localExperimenter(world,h)||!knowsMethod(world,h,'root-pit')||!digPit(world,h))return {ok:false};
  return {ok:true};
}
export function updateCrafts(world){
  if(!world.regionalLearning)return;
  const e=world.ecology,f=e.farming;
  if(!e.lastDay||e.lastDay.energyIntakeKcal<.95*e.lastDay.energyDemandKcal)return;
  const demand=world.humans.filter(isAlive).reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0);
  if(Object.entries(e.store).reduce((n,[k,kg])=>n+kg*FOOD_TYPES[k].kcal,0)<demand)return;
  tendWildPlants(world);
  if(e.store.root<=f.pits*C.pitCapacityKg+C.pitCapacityKg/4)return;
  const digger=world.humans.filter(h=>localExperimenter(world,h)&&knowsMethod(world,h,'root-pit')).map(h=>({h,f:skillFactor(world,h,'root-pit')})).sort((a,b)=>b.f-a.f||(a.h.id<b.h.id?-1:1))[0]?.h;
  if(digger)digRootPit(world,digger.id);
}
