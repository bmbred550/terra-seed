import {WATER_RULES,observeSource,waterSight} from './resilience.mjs';
import {policyFor} from './governance.mjs';
import {toolFactor,waterVessel,vesselCapacity} from './technology-state.mjs';
import {wearTool,useWaterVessel} from './technology.mjs';
import {hypot,powerIn} from './dmath.mjs';
import {recordPlantStudy} from './knowledge-state.mjs';
/** E4 daily camp excursion, finite production transaction and nutrition.
 * Times and nutrient targets are game hypotheses; not dietary recommendations. */
import {allocateCare} from './care.mjs';
import {YIELD_RULES} from './food-forecast.mjs';
import {productiveFraction,recordReturn,updateOutlooks,mealShares,reserveDays,huntsReserve} from './household.mjs';
import {byReadiness,withdrawn} from './mind.mjs';
import {releasePlantingSeed,plannedCropKg} from './farm-state.mjs';
import {patchImpression,lookSpread,OBSERVATION_RULES} from './observation.mjs';
import {diseaseWorkFactor} from './disease-state.mjs';
import {landEfficiency,landEfficiencyToday,landFamiliarity,recordLandPractice} from './adaptation.mjs';
import {waterAvailableAtCamp,drinkFromWatershed,refillCampBuffer,collectReachWater,collectSoakWater} from './hydrology.mjs';
import {isAlive,damageHealth,nutritionCapacity,updateRegionalBiology} from './biology.mjs';
import {ageYears} from './life-events.mjs';
import {tileCenter} from './grid.mjs';
import {isMember} from './members.mjs';
import {fishingRate,recordSettlementWork} from './settlement.mjs';
import {FISH_BODY_DRY_KG,FISH_EDIBLE_DRY_KG,reachForPatch} from './hydrology.mjs';
import {loseDugPlants,FOOD_TYPES,patchDistance,storeRoom,SMALL_ANIMAL_BODY_DRY_KG,SMALL_ANIMAL_EDIBLE_DRY_KG} from './ecology.mjs';
import {productionAction,createActionRegistry} from './decision/registry.mjs';
import {evaluatePlans} from './decision/engine.mjs';
import {seasonalOutlook,strategicReserveDays,strategicShares,seasonalPolicy,enactedPolicy} from './strategy.mjs';

const WALK_M_H=1400,WORK_H=8;
const clamp=(v,lo=0,hi=100)=>Math.max(lo,Math.min(hi,v));
const finite=v=>Number.isFinite(v)&&v>=0;
const sorted=world=>world.humans.filter(isAlive).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
export function initialSubsistence(regionalAgriculture=false){return {...(regionalAgriculture?{careHours:0}:{}),workHours:0,travelHours:0,energyKcal:0,proteinKg:0,fatKg:0,waterL:0,deficitDays:0,waterDeficitDays:0,nutrientDeficitDays:0,lastPatchId:null};}
export function validSubsistence(s,regionalAgriculture=false){return !!s&&['workHours','travelHours','energyKcal','proteinKg','fatKg','waterL','deficitDays','waterDeficitDays','nutrientDeficitDays'].every(k=>finite(s[k]))&&s.workHours+s.travelHours+(s.careHours??0)<=WORK_H+1e-8&&(regionalAgriculture?finite(s.careHours):s.careHours===undefined)&&Number.isInteger(s.deficitDays)&&Number.isInteger(s.waterDeficitDays)&&Number.isInteger(s.nutrientDeficitDays)&&(s.lastPatchId===null||typeof s.lastPatchId==='string');}
export function needsFor(h,tick){
  const age=ageYears(h,tick)??30,scale=age<18?.42+.58*age/18:1,pregnant=h.demography?.pregnancy!==null&&h.demography?.pregnancy!==undefined;
  return {energyKcal:2400*scale+(pregnant?300:0),proteinKg:.05*scale,fatKg:.05*scale,waterL:3*scale};
}
export function travelToCamp(world,h){
  const camp=tileCenter(world.grid,{q:0,r:0});
  return 2*hypot(h.position.x-camp.x,h.position.z-camp.z)/WALK_M_H;
}
export function travelToPatch(world,h,p){
  // Round trip from current position through founding camp; aggregate excursion,
  // not a renderer teleport. Camp is the only supported storage/return location.
  return travelToCamp(world,h)+fromCamp(world,p);
}
// Ground does not move: the walk from camp to a patch and back is worked out once.
const walks=new WeakMap();
function fromCamp(world,p){
  let hours=walks.get(p);
  if(hours===undefined){
    const camp=tileCenter(world.grid,{q:0,r:0}),center=tileCenter(world.grid,{q:p.q+(p.columns-1)/2,r:p.r+(p.rows-1)/2});
    walks.set(p,hours=2*hypot(center.x-camp.x,center.z-camp.z)/WALK_M_H);
  }
  return hours;
}
const dependentCache=new WeakMap();
function prepareDependants(world){
  const counts=new Map();
  for(const c of world.humans)if(isAlive(c)&&ageYears(c,world.tick)<6)
    for(const id of c.demography?.parentIds??[])counts.set(id,(counts.get(id)??0)+1);
  dependentCache.set(world,{day:world.ecology.day,counts});
}
export function physicalWorkCapacity(world,h){
  const age=ageYears(h,world.tick)??30;
  if(!isAlive(h)||!world.regionalDemography&&age<18||h.target)return 0;
  return WORK_H*h.biology.health/100*nutritionCapacity(h)*diseaseWorkFactor(h)*(world.regionalDemography?productiveFraction(age):1);
}
/** Phase F: hours available for care. Field strength declines with age before
 * the time to look after children does; young people's whole load stays small. */
export function careCapacity(world,h){
  const work=physicalWorkCapacity(world,h),age=ageYears(h,world.tick)??30;
  return world.regionalDemography&&age>=18&&work>0?work/productiveFraction(age):work;
}
export function workCapacity(world,h){
  const capacity=physicalWorkCapacity(world,h);
  if(world.regionalDemography)return Math.max(0,Math.min(capacity,careCapacity(world,h)-h.subsistence.careHours));
  if(world.regionalAgriculture)return Math.max(0,capacity-h.subsistence.careHours);
  if(!capacity)return 0;
  const cached=dependentCache.get(world);
  const dependants=cached?.day===world.ecology.day?(cached.counts.get(h.id)??0):world.humans.filter(c=>isAlive(c)&&ageYears(c,world.tick)<6&&c.demography?.parentIds.includes(h.id)).length;
  return Math.max(0,capacity-Math.min(4,dependants*1.5));
}
/** Remember a place after being there. In G2 the camp keeps the visitor's rough
 * impression, how many plants stood there included; before G2 it kept exact stock. */
export function noticePatch(world,h,p,pickedOver={}){
  if(!world.regionalLearning)return observed(world.ecology,p);
  const seen=patchImpression(world.seed,h.id,world.ecology.day,p,world.ecology.patches.indexOf(p),lookSpread(OBSERVATION_RULES.referenceHours,landFamiliarity(world,h,p)));
  // Someone who worked a place until nothing they would take was left knows that
  // much for certain, whatever the rest of the place looked like.
  for(const [k,left] of Object.entries(pickedOver))seen[k]=Math.min(seen[k],left);
  world.ecology.observed[p.id]=seen;
  if(world.regionalSettlement&&p.q===0){const r=reachForPatch(world.ecology,p);world.ecology.settlement.fishSeen[r.id]={day:world.ecology.day,count:Math.floor(r.fish*.9)};}
}
function observed(e,p){e.observed[p.id]={seedKg:p.seedKg,rootKg:p.rootKg,herbivores:p.herbivores,...(e.hydrology?{day:e.day}:{})};}
const baseGatherRate=kind=>kind==='seed'?.25:kind==='root'?.45:SMALL_ANIMAL_EDIBLE_DRY_KG/2;
const gatheringRate=(world,h,p,kind,efficiency=landEfficiency(world,h,p))=>baseGatherRate(kind)*(kind==='meat'?1:efficiency*toolFactor(world,kind));
function feasible(world,h,p,hours){
  const travel=travelToPatch(world,h,p),s=h.subsistence;
  return isAlive(h)&&!h.target&&Number.isFinite(hours)&&hours>0&&s.workHours+s.travelHours+travel+hours+travelToCamp(world,h)<=workCapacity(world,h)+1e-9;
}
/** Trusted domain transaction. It charges travel + labor, rechecks live stock and
 * transfers dry mass exactly once. No direct unchecked command in world.dispatch. */
export function gather(world,h,p,kind,hours,{reserveCount=0}={}){
  const e=world.ecology;
  if(!e||!isMember(world,h)||!e.patches.includes(p)||!e.knownPatches.includes(p.id)||!['seed','root','meat'].includes(kind)||!Number.isSafeInteger(reserveCount)||reserveCount<0||!feasible(world,h,p,hours))return {ok:false,reason:'Invalid actor, site, method or time budget'};
  const key=kind+'Kg',rate=gatheringRate(world,h,p,kind);
  // Actual arrival observes depletion; a failed search still consumes travel/time.
  let got;
  if(kind==='meat'){
    const taken=Math.min(Math.max(0,p.herbivores-reserveCount),Math.floor(hours/2+1e-8),Math.floor(storeRoom(e)/SMALL_ANIMAL_EDIBLE_DRY_KG+1e-8));p.herbivores-=taken;got=taken*SMALL_ANIMAL_EDIBLE_DRY_KG;p.detritusKg+=taken*(SMALL_ANIMAL_BODY_DRY_KG-SMALL_ANIMAL_EDIBLE_DRY_KG);
    if(!p.herbivores){p.detritusKg+=p.herbivoreRecruitment*.8;p.herbivoreRecruitment=0;}
  }else{got=Math.min(p[key],hours*rate,storeRoom(e));p[key]-=got;if(kind==='root')loseDugPlants(world,p,got);}
  h.subsistence.workHours+=hours;h.subsistence.travelHours+=travelToPatch(world,h,p);h.subsistence.lastPatchId=p.id;
  if(kind!=='meat'){wearTool(world,h,kind,hours,got/(hours*rate));recordLandPractice(world,h,p,hours);recordPlantStudy(world,h,kind,hours,got);}
  e.store[kind]+=got;recordReturn(world,h,kind,got);e.ledger.harvestedKg+=got;e.metrics.harvestKg+=got;noticePatch(world,h,p);
  return {ok:true,harvestedKg:got};
}
function scout(world,h){
  const e=world.ecology,home=e.patches[0],known=new Set(e.knownPatches);
  if(known.size===e.patches.length)return false;
  const target=e.patches.filter(p=>!known.has(p.id)&&e.patches.some(k=>known.has(k.id)&&Math.abs(k.q-p.q)+Math.abs(k.r-p.r)===p.columns))
    .sort((a,b)=>patchDistance(world,home,a)-patchDistance(world,home,b)||a.id.localeCompare(b.id,'en'))[0];
  if(!target||!feasible(world,h,target,.5))return false;
  h.subsistence.workHours+=.5;h.subsistence.travelHours+=travelToPatch(world,h,target);
  h.subsistence.lastPatchId=target.id;recordLandPractice(world,h,target,.5);e.knownPatches.push(target.id);noticePatch(world,h,target);return true;
}
/** A stale observation is not current stock. Revisit known sites with an
 * explicit travel and survey-time cost; no omniscient inventory access. */
function refreshKnown(world,h){
  const e=world.ecology,home=e.patches[0];
  const target=e.patches.filter(p=>e.knownPatches.includes(p.id)&&e.day-e.observed[p.id].day>=7&&feasible(world,h,p,.25))
    .map(p=>({p,score:patchDistance(world,home,p)/1200-(e.day-e.observed[p.id].day)/30}))
    .sort((a,b)=>a.score-b.score||a.p.id.localeCompare(b.p.id,'en'))[0]?.p;
  if(!target)return false;
  h.subsistence.workHours+=.25;h.subsistence.travelHours+=travelToPatch(world,h,target);
  h.subsistence.lastPatchId=target.id;recordLandPractice(world,h,target,.25);noticePatch(world,h,target);return true;
}
/** Experimental seasonal survey: a motivated, fed adult may use remaining
 * daily work time to revisit one known patch near the annual evidence boundary.
 * This is an actual look, not a free regional inventory or compulsory duty. */
function surveyYield(world,people){
  const e=world.ecology,y=e.yieldEvidence,R=YIELD_RULES;
  if(!world.regionalYield||y.elapsed<R.yearDays-R.maxObservationAge||y.elapsed>R.yearDays)return;
  const known=new Set(e.knownPatches),day=e.day;
  const candidates=e.patches.filter(p=>known.has(p.id)).map(p=>{
    const old=y.start[p.id],seen=e.observed[p.id],match=old&&Math.abs(seen.day-old.day-R.yearDays)<=R.maxSeasonOffset;
    const due=old&&Math.abs(day-old.day-R.yearDays)<=R.maxSeasonOffset;
    return {p,priority:due&&!match?0:day-seen.day>=R.maxObservationAge?1:2,seen:seen.day};
  }).filter(c=>c.priority<2).sort((a,b)=>a.priority-b.priority||a.seen-b.seen||patchDistance(world,e.patches[0],a.p)-patchDistance(world,e.patches[0],b.p)||a.p.id.localeCompare(b.p.id,'en'));
  for(const {p} of candidates){
    const scout=people.find(h=>isAlive(h)&&ageYears(h,world.tick)>=18&&h.demography.wantsChild&&h.needs.intent==='auto'&&h.subsistence.energyKcal>=.95*needsFor(h,world.tick).energyKcal&&h.subsistence.waterL>=.95*needsFor(h,world.tick).waterL&&feasible(world,h,p,.25));
    if(!scout)continue;
    scout.subsistence.workHours+=.25;scout.subsistence.travelHours+=travelToPatch(world,scout,p);scout.subsistence.lastPatchId=p.id;
    recordLandPractice(world,scout,p,.25);noticePatch(world,scout,p);e.metrics.yieldSurveyVisits++;return;
  }
}
const registry=createActionRegistry(['seed','root','meat'].map(kind=>productionAction({methodId:'gather-'+kind,
  ability:(_ctx,plan)=>({score:plan.can?plan.efficiency:0,feasible:plan.can,reason:'Expected collection per travel and labor hour'}),
  willingness:(_ctx,plan)=>({score:plan.want,reason:'Household food reserve and perceived need'})})));
function planGather(world,h,kind,targetKg,maxHours=Infinity){
  const e=world.ecology;
  const plans=[];
  for(const p of e.patches.filter(p=>e.knownPatches.includes(p.id))){
    const rate=gatheringRate(world,h,p,kind);
    const travel=travelToPatch(world,h,p),s=h.subsistence,remaining=workCapacity(world,h)-s.workHours-s.travelHours-travel-travelToCamp(world,h);
    const reserveCount=kind==='meat'?Math.floor(p.landM2/2500):0;
    const available=kind==='meat'?Math.max(0,(e.observed[p.id]?.herbivores??0)-reserveCount)*SMALL_ANIMAL_EDIBLE_DRY_KG:e.observed[p.id]?.[kind+'Kg']??0;
    const raw=Math.min(remaining,maxHours,kind==='meat'?Math.max(2,targetKg/rate):targetKg/rate,available/rate);
    const hours=kind==='meat'?Math.floor(raw/2+1e-8)*2:raw;
    if(hours<=1e-8)continue;
    plans.push({action:'produce:gather-'+kind,targetId:p.id,parameters:{hours,reserveCount},motivation:{tier:1},
      can:feasible(world,h,p,hours),efficiency:Math.min(1,hours/(hours+travel)*(rate/baseGatherRate(kind))),want:Math.min(1,targetKg/Math.max(.1,targetKg+travel*.05))});
  }
  const picked=evaluatePlans({},plans,registry).find(p=>p.feasible&&p.willingness>0);
  if(!picked)return false;
  const p=e.patches.find(p=>p.id===picked.targetId);
  const command=registry.get(picked.action).command(picked);
  return command.type==='produce'&&command.siteId===p.id&&command.methodId==='gather-'+kind&&gather(world,h,p,kind,command.parameters.hours,{reserveCount:command.parameters.reserveCount}).ok;
}
// E-R: one paid round trip can collect several food groups at the same patch.
const foragingKinds=['seed','root','meat'];
const orders=foragingKinds.flatMap(k=>foragingKinds.filter(j=>j!==k).map(j=>[k,j,foragingKinds.find(v=>v!==k&&v!==j)]));
const seedBankKg=p=>p.landM2*.0001;
const preyReserve=p=>Math.floor(p.landM2/2500);
// What gatherers leave standing. The multiplier is 1 except in sensitivity trials,
// where people leave more, roots included, or strip a place bare.
const reserveOf=world=>world.sensitivity?.reserve??1;
const leftBehind=(p,kind,reserve,crisis=false)=>kind==='meat'?crisis?0:Math.floor(preyReserve(p)*reserve):kind==='seed'?seedBankKg(p)*reserve:seedBankKg(p)*Math.max(0,reserve-1);
function gatherable(p,kind,stock,emergency,reserve=1,crisis=false){
  if(kind==='meat')return Math.max(0,stock.herbivores-leftBehind(p,kind,reserve,crisis))*SMALL_ANIMAL_EDIBLE_DRY_KG;
  return Math.max(0,stock[kind+'Kg']-(emergency?0:leftBehind(p,kind,reserve)));
}
// Nobody lives on roots alone: they fill people but hold little fat. This is the
// least share of a day's energy that must come from seeds, meat or fish instead.
const FAT_NEED=.05/2400,ROOT_FAT=FOOD_TYPES.root.fatKg/FOOD_TYPES.root.kcal,DENSE_SHARE=(FAT_NEED-ROOT_FAT)/(FOOD_TYPES.seed.fatKg/FOOD_TYPES.seed.kcal-ROOT_FAT);
/** Energy that can really be eaten as whole meals from so much root and richer food. */
export const wholeMeals=(rootKcal,richKcal)=>Math.min(rootKcal+richKcal,richKcal/DENSE_SHARE);
/** Remembered (possibly stale) routine wild food on patches the camp has visited. */
export function knownWildFood(world){
  const e=world.ecology,known=new Set(e.knownPatches);let kcal=0,areaM2=0,rootKcal=0;
  const patches=world.regionalYield?[]:null;
  for(const p of e.patches)if(known.has(p.id)){
    areaM2+=p.landM2;let value=0;
    if(patches)for(const k of foragingKinds)value+=gatherable(p,k,e.observed[p.id],false,reserveOf(world))*FOOD_TYPES[k].kcal;
    if(patches){kcal+=value;patches.push({id:p.id,day:e.observed[p.id].day,kcal:value,areaM2:p.landM2});}else for(const k of foragingKinds){const v=gatherable(p,k,e.observed[p.id],false,reserveOf(world))*FOOD_TYPES[k].kcal;kcal+=v;if(k==='root')rootKcal+=v;}
  }
  return {kcal,areaM2,...(patches?{patches}:{}),...(world.regionalRebalance?{rootKcal}:{})};
}
/** Committed multi-food excursion: same time/stock/storage validation for all
 * components. No actual stock is consulted by the planner; failed visits cost time. */
export function gatherMixed(world,h,p,jobs,{emergency=false,crisis=false}={}){
  const e=world.ecology;
  if(!world.regionalEcologyRefinement||!isMember(world,h)||!isAlive(h)||h.needs.intent!=='auto'||!e.patches.includes(p)||!e.knownPatches.includes(p.id)||!Array.isArray(jobs)||jobs.length<1||jobs.length>3||new Set(jobs.map(j=>j?.kind)).size!==jobs.length||jobs.some(j=>!j||!foragingKinds.includes(j.kind)||!Number.isFinite(j.hours)||j.hours<=0||j.kind==='meat'&&Math.abs(j.hours/2-Math.round(j.hours/2))>1e-8)||typeof emergency!=='boolean'||typeof crisis!=='boolean'||crisis&&!huntsReserve(world,h))return {ok:false};
  const hours=jobs.reduce((v,j)=>v+j.hours,0);
  if(!feasible(world,h,p,hours))return {ok:false};
  h.subsistence.workHours+=hours;h.subsistence.travelHours+=travelToPatch(world,h,p);h.subsistence.lastPatchId=p.id;
  let harvestedKg=0;const pickedOver={};
  for(const {kind,hours:paid} of jobs){
    const rate=gatheringRate(world,h,p,kind);
    let got;
    if(kind==='meat'){
      const count=Math.min(Math.floor(paid/2+1e-8),Math.max(0,p.herbivores-leftBehind(p,'meat',reserveOf(world),crisis)),Math.floor(storeRoom(e)/SMALL_ANIMAL_EDIBLE_DRY_KG+1e-8));
      if(crisis)e.metrics.reserveHunted+=Math.max(0,Math.min(count,leftBehind(p,'meat',reserveOf(world))-(p.herbivores-count)));
      got=count*SMALL_ANIMAL_EDIBLE_DRY_KG;p.herbivores-=count;p.detritusKg+=count*(SMALL_ANIMAL_BODY_DRY_KG-SMALL_ANIMAL_EDIBLE_DRY_KG);
      if(!p.herbivores){p.detritusKg+=p.herbivoreRecruitment*.8;p.herbivoreRecruitment=0;}
    }else{
      got=Math.min(gatherable(p,kind,p,emergency,reserveOf(world)),paid*rate,storeRoom(e));p[kind+'Kg']-=got;
      if(kind==='root')loseDugPlants(world,p,got);
      wearTool(world,h,kind,paid,got/(paid*rate));recordLandPractice(world,h,p,paid);recordPlantStudy(world,h,kind,paid,got);
    }
    if(world.regionalLearning&&gatherable(p,kind,p,emergency,reserveOf(world),crisis)<1e-9)pickedOver[kind==='meat'?'herbivores':kind+'Kg']=emergency&&kind!=='meat'?0:leftBehind(p,kind,reserveOf(world),crisis);
    e.store[kind]+=got;harvestedKg+=got;recordReturn(world,h,kind,got);
  }
  e.ledger.harvestedKg+=harvestedKg;e.metrics.harvestKg+=harvestedKg;noticePatch(world,h,p,pickedOver);
  return {ok:true,harvestedKg};
}
/** Paid shore fishing: a recently observed, actual reach; capture is bounded
 * by effort, storage, and live stock. Offal remains in the same aquatic ledger. */
export function fishAt(world,h,p,hours){
  const e=world.ecology;
  if(!world.regionalSettlement||!isMember(world,h)||!isAlive(h)||h.needs.intent!=='auto'||ageYears(h,world.tick)<12||!e.patches.includes(p)||p.q!==0||!e.knownPatches.includes(p.id)||!feasible(world,h,p,hours))return {ok:false};
  const r=reachForPatch(e,p),s=e.settlement,seen=s.fishSeen[r.id];
  if(!seen||e.day-seen.day>30)return {ok:false};
  const count=Math.min(Math.floor(hours*fishingRate(e,h)+1e-8),Math.max(0,r.fish-Math.ceil(r.areaM2*.03)),Math.floor(storeRoom(e)/FISH_EDIBLE_DRY_KG+1e-8));
  h.subsistence.workHours+=hours;h.subsistence.travelHours+=travelToPatch(world,h,p);h.subsistence.lastPatchId=p.id;
  const kg=count*FISH_EDIBLE_DRY_KG;r.fish-=count;r.detritusKg+=count*(FISH_BODY_DRY_KG-FISH_EDIBLE_DRY_KG);
  if(!r.fish){r.detritusKg+=r.fishRecruitment*FISH_BODY_DRY_KG;r.fishRecruitment=0;}
  e.store.fish+=kg;e.hydrology.fishHarvestedKg+=kg;s.fishHours+=hours;s.fishCaught+=count;
  e.ledger.harvestedKg+=kg;e.metrics.harvestKg+=kg;recordReturn(world,h,'fish',kg);if(count>0)recordSettlementWork(e,h,'fish',hours);
  noticePatch(world,h,p);return {ok:true,harvestedKg:kg,count};
}
function nutrientStock(stock,cropKg){
  const n={energy:0,protein:0,fat:0};
  for(const k in stock){const f=FOOD_TYPES[k],mass=k==='crop'?cropKg:stock[k];n.energy+=mass*f.kcal;n.protein+=mass*f.proteinKg;n.fat+=mass*f.fatKg;}
  return n;
}
const coverage=(have,need)=>Math.min(1,have/Math.max(1e-9,need));
const stockValue=(n,req,days)=>8*(coverage(n.energy,req.energy)+.18*coverage(n.protein,req.protein)+.38*coverage(n.fat,req.fat))+
  coverage(n.energy,req.energy*days)+.18*coverage(n.protein,req.protein*days)+.38*coverage(n.fat,req.fat*days);
/** G2: the best single meal today's store allows. A heap of roots holds plenty of
 * fat in total, but nobody can eat a heap; only the meal says what is missing. */
function mealToday(e,req){
  const meal=balancedMeal(e,{energyKcal:req.energy,proteinKg:req.protein,fatKg:req.fat});
  return nutrientStock(meal,meal.crop);
}
function mixedPlan(world,h,req,days,emergency=false,crisis=false,meal=null){
  const e=world.ecology,s=h.subsistence,room=storeRoom(e),crop=Math.min(e.store.crop,plannedCropKg(e)*days),stock=meal??nutrientStock(e.store,crop);
  // With enough to fill everyone, new food replaces some of the meal instead of
  // adding to it, so it only helps as far as it is richer than what it replaces.
  const full=meal&&meal.energy>=req.energy*.95,gain=(f,k)=>full?Math.max(0,f[k+'Kg']-f.kcal*meal[k]/meal.energy):f[k+'Kg'];
  const start=stockValue(stock,req,days),max=stockValue({energy:Infinity,protein:Infinity,fat:Infinity},req,days);
  if(room<=1e-8||start>=max-1e-9)return null;
  let best=null,fishBest=null,farEnough=Infinity;const power=powerIn(world);
  const known=new Set(e.knownPatches),efficiency=landEfficiencyToday(world,h),home=travelToCamp(world,h),capacity=workCapacity(world,h),reserve=reserveOf(world);
  // What an extra unit of each nutrient is worth at most: the first is worth the most.
  const worth=(k,w)=>w*((stock[k]<req[k]?8/Math.max(1e-9,req[k]):0)+(stock[k]<req[k]*days?1/Math.max(1e-9,req[k]*days):0));
  const perKg=Object.fromEntries(foragingKinds.map(k=>{const f=FOOD_TYPES[k];return [k,(full?0:f.kcal*worth('energy',1))+gain(f,'protein')*worth('protein',.18)+gain(f,'fat')*worth('fat',.38)];}));
  // Well fed on this diet: nothing gathered would improve it, wherever it grows.
  const helps=foragingKinds.some(k=>perKg[k]>0);
  // No trip can score more than `most` reached at the fastest possible rate.
  const cannotWin=(most,perHour,travel)=>(most+1e-9)/Math.pow(Math.max(.25,travel+most/perHour),.45)<best.score*(1-1e-9);
  const tools={seed:toolFactor(world,'seed'),root:toolFactor(world,'root')},meatRate=gatheringRate(world,h,null,'meat',1);
  for(const p of e.patches){
    if(!known.has(p.id))continue;
    const travel=home+fromCamp(world,p),free=capacity-s.workHours-s.travelHours-travel-home;
    if(free<=1e-8)continue;
    if(world.regionalSettlement&&p.q===0&&ageYears(h,world.tick)>=12){
      const r=reachForPatch(e,p),seen=e.settlement.fishSeen[r.id];
      if(seen&&e.day-seen.day<=30){
        const f=FOOD_TYPES.fish,count=Math.min(Math.floor(free*fishingRate(e,h)),Math.max(0,seen.count-Math.ceil(r.areaM2*.03)),Math.floor(room/FISH_EDIBLE_DRY_KG));
        const mass=count*FISH_EDIBLE_DRY_KG,n={energy:stock.energy+(full?0:mass*f.kcal),protein:stock.protein+mass*gain(f,'protein'),fat:stock.fat+mass*gain(f,'fat')};
        const hours=count/fishingRate(e,h),benefit=stockValue(n,req,days)-start,score=benefit/power(Math.max(.25,travel+hours),.45);
        if(count>0&&score>1e-10&&(!fishBest||score>fishBest.score+1e-12))fishBest={p,jobs:[{kind:'fish',hours}],score,benefit,emergency,crisis};
      }
    }
    // Even a perfect day there cannot beat the best trip found so far: the walk alone
    // costs too much. Most distant ground is settled by this one comparison.
    if(!helps||travel>farEnough)continue;
    const here=efficiency(p),rates={seed:baseGatherRate('seed')*(here*tools.seed),root:baseGatherRate('root')*(here*tools.root),meat:meatRate};
    const perHour=best?Math.max(rates.seed*perKg.seed,rates.root*perKg.root,rates.meat*perKg.meat)*(1+1e-9)+1e-12:0;
    if(best&&cannotWin(Math.min(max-start,perHour*free),perHour,travel))continue;
    const seen=e.observed[p.id],available={seed:gatherable(p,'seed',seen,emergency,reserve,crisis),root:gatherable(p,'root',seen,emergency,reserve,crisis),meat:gatherable(p,'meat',seen,emergency,reserve,crisis)};
    if(!foragingKinds.some(k=>available[k]>1e-8))continue;
    // The same, now with what is remembered to be left there.
    if(best){
      let most=0;for(const kind of foragingKinds)most+=Math.min(available[kind],free*rates[kind],room)*perKg[kind];
      if(cannotWin(Math.min(max-start,perHour*free,most),perHour,travel))continue;
    }
    for(const order of orders){
      const n={energy:stock.energy,protein:stock.protein,fat:stock.fat},jobs=[];let time=free,space=room;
      for(const kind of order){
        const f=FOOD_TYPES[kind],rate=rates[kind];
        // Meat is highly perishable: at most a day's modeled energy in stock,
        // while seeds and roots can build a reserve. No forced nutrient exchange.
        const cap=kind==='meat'?Math.max(0,req.energy/f.kcal-e.store.meat):Infinity;
        const protein=gain(f,'protein'),fat=gain(f,'fat'),wants=(k,v)=>v>1e-9?(req[k]*days-n[k])/v:0;
        const need=Math.max((req.energy*days-n.energy)/f.kcal,wants('protein',protein),wants('fat',fat),0);
        let mass=Math.min(need,cap,space,available[kind],time*rate);
        if(kind==='meat')mass=Math.floor(mass/SMALL_ANIMAL_EDIBLE_DRY_KG+1e-9)*SMALL_ANIMAL_EDIBLE_DRY_KG;
        if(mass<=1e-8)continue;
        const hours=mass/rate;jobs.push({kind,hours});time-=hours;space-=mass;
        n.energy+=full?0:mass*f.kcal;n.protein+=mass*protein;n.fat+=mass*fat;
      }
      if(!jobs.length)continue;
      const benefit=stockValue(n,req,days)-start,cost=Math.max(.25,travel+free-time);
      if(best&&benefit<=best.benefit&&cost>=best.cost)continue; // no better meal for no less time
      // The engine's own power is close enough to rule a trip out, and much quicker.
      if(best&&benefit/Math.pow(cost,.45)<best.score*(1-1e-9))continue;
      const score=benefit/power(cost,.45);
      if(score>1e-10&&(!best||score>best.score+1e-12)){best={p,jobs,score,benefit,cost,emergency,crisis};farEnough=Math.max(.25,power((max-start)/score,1/.45)*(1+1e-9));}
    }
  }
  // A tiny efficient catch must not displace a substantial meal: compare both
  // the marginal nutritional benefit and the benefit per paid excursion.
  return fishBest&&(!best||fishBest.benefit>=best.benefit&&fishBest.score>best.score)?fishBest:best;
}
// Everyone receives the same meal composition, apportioned by energy need.
// Use the highest modeled nutrient-per-energy ratio of recipients so a mixed
// group (e.g. pregnancy) is not declared short merely by averaging demands.
function sharedRequirements(people,requirements){
  let energy=0,proteinRatio=0,fatRatio=0;
  for(const h of people){const r=requirements.get(h.id);energy+=r.energyKcal;proteinRatio=Math.max(proteinRatio,r.proteinKg/r.energyKcal);fatRatio=Math.max(fatRatio,r.fatKg/r.energyKcal);}
  return {energy,protein:energy*proteinRatio,fat:energy*fatRatio};
}
function refinedGathering(world,everyone,requirements){
  const e=world.ecology,req=sharedRequirements(everyone,requirements),people=world.regionalPsychology?byReadiness(world,everyone):everyone;
  if(!req.energy)return;
  const days=world.regionalDemography?reserveDays(world,people):e.farming.bins?7:3;
  const active=world.strategy&&people.some(h=>policyFor(world,h));
  const forecast=active?seasonalOutlook(world,people):null;
  // For an accepted plan, finish today's urgent collection first across all
  // available people; only then spend remaining work on a future reserve.
  let meal=null; // the best meal the store allows, worked out again only after food came in
  for(const phase of active?['urgent','reserve']:['both'])for(const h of people){
    if(storeRoom(e)<=1e-8)break;
    if(h.needs.intent!=='auto'||workCapacity(world,h)<=0)continue;
    // First seek today's diverse food; available remaining time can build
    // multi-day reserves. Actual meal and emergency seed release remain later.
    if(phase!=='reserve'&&e.day%7===1&&h===people[0]){if(!scout(world,h))refreshKnown(world,h);}
    for(let trip=0;trip<2;trip++){
      if(world.regionalLearning)meal??=mealToday(e,req);
      const today=meal??nutrientStock(e.store,plannedCropKg(e));
      const urgent=today.energy<req.energy-1e-7||today.protein<req.protein-1e-7||today.fat<req.fat-1e-7;
      if(phase==='urgent'&&!urgent||phase==='reserve'&&urgent)break;
      const crisis=urgent&&huntsReserve(world,h),tryPlan=emergency=>mixedPlan(world,h,req,1,emergency,crisis,meal);
      if(!urgent&&withdrawn(world,h))break;
      const policy=policyFor(world,h),baseDays=policy==='reserve'?days+2:policy==='immediate'?Math.max(1,days-1):days,targetDays=active?strategicReserveDays(world,h,baseDays,forecast):baseDays;
      let plan=urgent?tryPlan(false):mixedPlan(world,h,req,targetDays);
      if(!plan&&urgent)plan=tryPlan(true);
      // G2 memories are rough, so a place already worked can seem to hold a last
      // handful. Hungry people look at new ground before walking for less than one
      // person's food.
      if(world.regionalLearning&&urgent&&plan&&plan.jobs.reduce((n,j)=>n+j.hours*(j.kind==='fish'?fishingRate(e,h)*FISH_EDIBLE_DRY_KG:baseGatherRate(j.kind))*FOOD_TYPES[j.kind].kcal,0)<req.energy/people.length&&scout(world,h))plan=tryPlan(false)||plan;
      if(!plan&&urgent&&(refreshKnown(world,h)||scout(world,h)))plan=tryPlan(false)||tryPlan(true);
      if(!plan)break;
      meal=null;
      const outcome=plan.jobs[0].kind==='fish'?fishAt(world,h,plan.p,plan.jobs[0].hours):gatherMixed(world,h,plan.p,plan.jobs,{emergency:plan.emergency,crisis:plan.crisis});
      if(!urgent&&(policy==='reserve'||policy==='immediate'||active&&seasonalPolicy(world,h))&&outcome.ok)e.governance.discretionaryTrips++;
      if(!urgent&&outcome.ok&&outcome.harvestedKg>0)enactedPolicy(world,h,'food');
    }
  }
  const actual=nutrientStock(e.store,e.store.crop);
  if(actual.energy<req.energy)releasePlantingSeed(e,req.energy-actual.energy);
}
/** Pure menu for game nutrient accounting. Consume perishable food first,
 * spread stored crop until the next harvest, then swap calories of low-density
 * food for available dense food when modeled nutrients are insufficient. */
export function balancedMeal(e,req){
  const allocation={seed:0,root:0,meat:0,crop:0,...(e.settlement?{fish:0,driedFish:0,driedMeat:0}:{})};
  let remaining=req.energyKcal;
  const add=(kind,cap=e.store[kind])=>{
    const kg=Math.max(0,Math.min(cap,e.store[kind]-allocation[kind],remaining/FOOD_TYPES[kind].kcal));
    allocation[kind]+=kg;remaining-=kg*FOOD_TYPES[kind].kcal;
  };
  add('meat');if(e.settlement){add('fish');add('driedMeat');add('driedFish');}add('crop',plannedCropKg(e));add('root');add('seed');add('crop');
  const nutrients=()=>nutrientStock(allocation,allocation.crop);
  for(const [key,need] of [['fat',req.fatKg],['protein',req.proteinKg]]){
    for(const to of ['meat','seed','crop',...(e.settlement?['fish','driedFish','driedMeat']:[])])for(const from of ['root','crop','seed',...(e.settlement?['fish','driedFish','driedMeat']:[])]){
      if(to===from)continue;
      const a=FOOD_TYPES[to],b=FOOD_TYPES[from],delta=a[key+'Kg']/a.kcal-b[key+'Kg']/b.kcal;
      if(delta<=0)continue;
      // Protein correction must not undo a previously supplied fat target.
      const n=nutrients(),fatDelta=a.fatKg/a.kcal-b.fatKg/b.kcal;
      const fatLimit=key==='protein'&&fatDelta<0?Math.max(0,n.fat-req.fatKg)/-fatDelta:Infinity;
      const swap=Math.max(0,Math.min((need-n[key])/delta,allocation[from]*b.kcal,(e.store[to]-allocation[to])*a.kcal,fatLimit));
      allocation[from]-=swap/b.kcal;allocation[to]+=swap/a.kcal;
    }
  }
  return allocation;
}
function consumeBalanced(e,req){
  const allocation=balancedMeal(e,req),n=nutrientStock(allocation,allocation.crop);
  for(const [k,kg] of Object.entries(allocation)){e.store[k]=Math.max(0,e.store[k]-kg);e.ledger.consumedKg+=kg;}
  return {energyKcal:n.energy,proteinKg:n.protein,fatKg:n.fat};
}
function consume(e,h,requirements){
  let remaining=requirements.energyKcal;
  const meal={energyKcal:0,proteinKg:0,fatKg:0};
  function eat(key,kcal){
    const type=FOOD_TYPES[key],mass=Math.min(e.store[key],Math.max(0,kcal)/type.kcal);
    e.store[key]-=mass;e.ledger.consumedKg+=mass;
    meal.energyKcal+=mass*type.kcal;meal.proteinKg+=mass*type.proteinKg;meal.fatKg+=mass*type.fatKg;remaining-=mass*type.kcal;
  }
  if(e.farming){
    // Prioritize the existing nutrient-dense food groups; crop substitutes for
    // roots rather than displacing the modeled fat/protein contribution.
    eat('seed',requirements.energyKcal*.60);eat('meat',Math.min(remaining,requirements.energyKcal*.20));
    eat('crop',Math.min(remaining,requirements.energyKcal*.40,plannedCropKg(e)*FOOD_TYPES.crop.kcal));eat('root',remaining);
  }else{
    eat('crop',requirements.energyKcal*.20);eat('meat',requirements.energyKcal*.20);
    eat('seed',Math.min(remaining,requirements.energyKcal*.60));eat('root',Math.min(remaining,requirements.energyKcal*.40));
  }
  for(const k of ['meat','crop','seed','root'])eat(k,remaining);
  Object.assign(h.subsistence,meal);return meal;
}
function waterForDay(world,people,requirements){
  const source=world.cells.find(c=>c.river);
  if(!source)return;
  if(world.ecology.hydrology){
    const eligible=people.filter(h=>!h.target&&h.subsistence.travelHours+travelToCamp(world,h)+.10<=WORK_H+1e-9);
    const demand=eligible.reduce((n,h)=>n+requirements.get(h.id).waterL,0);
    if(world.regionalResilience&&eligible.length)observeSource(world,eligible[0]);
    const fraction=demand?Math.min(1,waterAvailableAtCamp(world.ecology)/demand):0;
    for(const h of eligible){h.subsistence.waterL=drinkFromWatershed(world,requirements.get(h.id).waterL*fraction);h.subsistence.travelHours+=travelToCamp(world,h)+.10;}
    if(world.regionalResilience&&fraction<1){downstreamWater(world,eligible,requirements);if(world.regionalNeighbours)digSoak(world,eligible,requirements);}
    refillCampBuffer(world);return;
  }
  const river=source.river,inflow=river.inflowLPerMinute*1440;
  let available=source.supplies.drinkingWaterL+inflow;
  // Aggregate a day of continuous, time-distributed withdrawals from one reachable
  // upstream-fed point. No water teleport: charge a round-trip collection time.
  for(const h of people){
    const time=travelToCamp(world,h)+.10;
    if(h.target||h.subsistence.workHours+h.subsistence.travelHours+time>WORK_H+1e-9)continue;
    const amount=Math.min(available,requirements.get(h.id).waterL);
    h.subsistence.waterL=amount;h.subsistence.travelHours+=time;available-=amount;river.consumedL+=amount;
  }
  const overflow=Math.max(0,available-river.capacityL);river.inflowL+=inflow;river.outflowL+=overflow;
  source.supplies.drinkingWaterL=available-overflow;
}
/** Follow the visible channel on foot. One trip per willing adult, with a
 * finite hand-carried load, and no selection from unseen physical stocks. */
function downstreamWater(w,people,requirements){
  const e=w.ecology,r=e.resilience,reachCount=e.hydrology.reaches.length;
  const deficit=()=>people.reduce((n,h)=>n+Math.max(0,requirements.get(h.id).waterL-h.subsistence.waterL),0);
  for(const h of people){
    const need=deficit();
    if(need<=1e-8)break;
    if(ageYears(h,w.tick)<18||h.needs.intent!=='auto'||h.target)continue;
    const vessel=w.regionalInstitutions?waterVessel(w):null,thirst=o=>Math.max(0,requirements.get(o.id).waterL-o.subsistence.waterL);
    // v0.20.0: with nothing to carry water in, take thirsty children along to drink.
    const along=w.regionalNeighbours&&!vessel?people.filter(o=>ageYears(o,w.tick)<18&&thirst(o)>1e-8).slice(0,WATER_RULES.childrenAlong):[];
    const ownNeed=thirst(h)+along.reduce((n,o)=>n+thirst(o),0);
    if(w.regionalInstitutions&&!vessel&&ownNeed<=1e-8)continue;
    // Prefer fresh positive sightings. Otherwise walk to the first unobserved
    // or stale reach. Cost is charged before seeing whether water remains.
    const travel=i=>travelToCamp(w,h)+2*i*e.hydrology.reaches[0].lengthM/WALK_M_H+.10;
    const options=Array.from({length:reachCount-1},(_,i)=>i+1).filter(i=>h.subsistence.travelHours+h.subsistence.workHours+travel(i)+travelToCamp(w,h)<=workCapacity(w,h)+1e-9);
    const fresh=i=>r.reaches[i]&&e.day-r.reaches[i].day<WATER_RULES.lookDays;
    const found=options.find(i=>fresh(i)&&r.reaches[i].litres>0);
    const i=found??options.find(i=>!fresh(i));
    if(i===undefined)continue;
    h.subsistence.travelHours+=travel(i);r.collectionTrips++;
    const litres=collectReachWater(w,i,Math.min(need,w.regionalInstitutions?vessel?vesselCapacity(vessel):ownNeed:WATER_RULES.carryL));r.carriedL+=litres;
    r.reaches[i]=waterSight(w,h,e,i);
    if(w.regionalInstitutions&&litres>0){h.technology.waterTrips++;if(vessel)useWaterVessel(w,h,vessel,travel(i));else if(along.length){for(const o of [h,...along])o.subsistence.waterL+=litres*thirst(o)/ownNeed;continue;}else{h.subsistence.waterL+=litres;continue;}}
    // Redistribute actual carried water to all recipients in proportion to deficits.
    for(const o of people)o.subsistence.waterL+=litres*Math.max(0,requirements.get(o.id).waterL-o.subsistence.waterL)/need;
  }
}
/** v0.20.0. The stream can be dry while the sand under it is still wet. Somebody who is
 * thirsty may spend an hour digging there. Nobody can tell beforehand what will gather:
 * a first hole is poor, practice makes better ones, and all holes together only catch
 * a small part of what the falling groundwater still gives up that day. */
function digSoak(w,people,requirements){
  const e=w.ecology,r=e.resilience,R=WATER_RULES;
  const thirst=o=>Math.max(0,requirements.get(o.id).waterL-o.subsistence.waterL);
  let left=e.hydrology.groundwaterL*R.soakShare;
  for(const h of people){
    const need=people.reduce((n,o)=>n+thirst(o),0);
    if(need<=1e-8)break;
    const s=h.subsistence,hours=R.soakHours;
    if(ageYears(h,w.tick)<18||h.needs.intent!=='auto'||s.travelHours+s.workHours+travelToCamp(w,h)+hours>workCapacity(w,h)+1e-9)continue;
    s.workHours+=hours;r.soakDigs++;h.technology.soakDigs++;
    const litres=collectSoakWater(w,Math.min(need,left,R.soakL*Math.min(1,h.technology.soakDigs/R.soakPractice)));
    left-=litres;r.soakL+=litres;
    for(const o of people)o.subsistence.waterL+=litres*thirst(o)/need;
  }
}
export function dailySubsistence(world,emit,beforeGather=()=>{},journeys,afterMeals=null){
  if(!world.regionalAgriculture)prepareDependants(world);
  const e=world.ecology,people=sorted(world),requirements=new Map(people.map(h=>[h.id,needsFor(h,world.tick)]));
  for(const h of people)Object.assign(h.subsistence,{workHours:0,travelHours:journeys?.get(h.id)??0,energyKcal:0,proteinKg:0,fatKg:0,waterL:0,lastPatchId:null,...(world.regionalAgriculture?{careHours:0}:{})});
  waterForDay(world,people,requirements);
  allocateCare(world,people,h=>world.regionalDemography?careCapacity(world,h):physicalWorkCapacity(world,h),travelToCamp,h=>physicalWorkCapacity(world,h));
  beforeGather();
  const total=people.reduce((n,h)=>n+requirements.get(h.id).energyKcal,0);
  // 3-day seed/root reserve; finite gathering rate and available time.
  const reserveDays=e.farming?.bins?7:3;
  const seedTarget=total*.60*reserveDays/FOOD_TYPES.seed.kcal,rootTarget=Math.max(0,(total*.40*reserveDays-(e.farming?plannedCropKg(e)*FOOD_TYPES.crop.kcal*reserveDays:0))/FOOD_TYPES.root.kcal);
  if(world.regionalEcologyRefinement)refinedGathering(world,people,requirements);
  else if(world.regionalAgriculture){
    const kcal=()=>Object.entries(e.store).reduce((sum,[k,v])=>sum+(k==='crop'?plannedCropKg(e):v)*FOOD_TYPES[k].kcal,0);
    const actualKcal=()=>Object.entries(e.store).reduce((sum,[k,v])=>sum+v*FOOD_TYPES[k].kcal,0);
    const attempt=(h,kind,kg,maxHours=Infinity)=>{
      const want=Math.min(storeRoom(e),Math.max(0,kg));if(want<=1e-8)return false;
      return planGather(world,h,kind,want,maxHours)||((refreshKnown(world,h)||scout(world,h))&&planGather(world,h,kind,want,maxHours));
    };
    // First satisfy today's actual food needs. Limit one seed search's time so
    // a rare seed observation cannot consume every worker's day while accessible
    // roots or other foods remain. Then replenish a diversified reserve.
    for(const h of people){
      if(h.needs.intent!=='auto'||workCapacity(world,h)<=0)continue;
      if(e.day%7===1&&h===people[0]){if(!scout(world,h))refreshKnown(world,h);}
      const seedNeed=Math.max(0,(total*.60-e.store.seed*FOOD_TYPES.seed.kcal-e.store.meat*FOOD_TYPES.meat.kcal)/FOOD_TYPES.seed.kcal);
      attempt(h,'seed',seedNeed,Math.max(0,workCapacity(world,h)-h.subsistence.travelHours-h.subsistence.workHours)*.55);
      if(e.store.seed*FOOD_TYPES.seed.kcal+e.store.meat*FOOD_TYPES.meat.kcal<total*.45&&storeRoom(e)>=SMALL_ANIMAL_EDIBLE_DRY_KG)
        attempt(h,'meat',Math.max(.52,total*.15/FOOD_TYPES.meat.kcal),2);
      const energyGap=Math.max(0,total-kcal());
      if(energyGap>1e-8)attempt(h,'root',energyGap/FOOD_TYPES.root.kcal);
      if(kcal()<total)attempt(h,'meat',(total-kcal())/FOOD_TYPES.meat.kcal);
      if(kcal()<total)attempt(h,'seed',(total-kcal())/FOOD_TYPES.seed.kcal);
    }
    // Surplus time and storage, not today's meal, fund reserves.
    if(kcal()>=total-1e-8)for(const h of people){
      if(h.needs.intent!=='auto'||storeRoom(e)<=1e-8||workCapacity(world,h)<=0)continue;
      attempt(h,'seed',seedTarget-e.store.seed);
      attempt(h,'root',rootTarget-e.store.root);
    }
    if(actualKcal()<total)releasePlantingSeed(e,total-actualKcal());
  }else{
  for(const h of people){
    if(e.hydrology&&storeRoom(e)<=1e-8)break;
    if(h.needs.intent!=='auto')continue;
    if(e.day%7===1&&h===people[0]){if(!scout(world,h)&&e.hydrology)refreshKnown(world,h);}
    for(const [kind,target] of [['seed',seedTarget],['root',rootTarget]]){
      const wanted=e.hydrology?Math.min(storeRoom(e),target-e.store[kind]):target-e.store[kind];
      if(wanted>1e-8&&!planGather(world,h,kind,wanted)&&(e.hydrology?(refreshKnown(world,h)||scout(world,h)):scout(world,h)))planGather(world,h,kind,wanted);
      if(kind==='seed'&&e.store.seed*FOOD_TYPES.seed.kcal+e.store.meat*FOOD_TYPES.meat.kcal<total*.60*2){
        const desired=Math.max(0,(total*.60*2-e.store.seed*FOOD_TYPES.seed.kcal-e.store.meat*FOOD_TYPES.meat.kcal)/FOOD_TYPES.meat.kcal);
        if(desired>0&&(!e.hydrology||storeRoom(e)>=SMALL_ANIMAL_EDIBLE_DRY_KG))planGather(world,h,'meat',e.hydrology?Math.min(desired,storeRoom(e)):desired);
      }
    }
  }
  }
  // Consume one common meal, then distribute its nutrients by demand. No ID priority for a scarce stash.
  const accessible=h=>!h.target&&h.subsistence.workHours+h.subsistence.travelHours+(h.subsistence.careHours??0)+travelToCamp(world,h)<=WORK_H+1e-8;
  const recipients=e.hydrology?people.filter(accessible):[];
  const sharedDemand=recipients.reduce((n,h)=>n+requirements.get(h.id).energyKcal,0);
  const shared=world.regionalEcologyRefinement?sharedRequirements(recipients,requirements):null;
  const meal=sharedDemand?(world.regionalEcologyRefinement?consumeBalanced(e,{energyKcal:sharedDemand,proteinKg:shared.protein+1e-10,fatKg:shared.fat+1e-10}):consume(e,{subsistence:{}},{energyKcal:sharedDemand})):null;
  const shares=meal&&world.regionalDemography?strategicShares(world,recipients,requirements,mealShares(world,recipients,requirements,Math.min(1,meal.energyKcal/sharedDemand))):null;
  const start={energyDemandKcal:0,energyIntakeKcal:0,shortfalls:0};
  for(const h of people){
    const req=requirements.get(h.id),s=h.subsistence,n=h.needs,m=e.metrics;
    // Camp access is mandatory; a living actor on a movement route cannot eat remotely.
    const foodAccess=!h.target&&s.workHours+s.travelHours+(s.careHours??0)+travelToCamp(world,h)<=WORK_H+1e-8;
    if(foodAccess){s.travelHours+=travelToCamp(world,h);if(e.hydrology){if(meal)for(const k of ['energyKcal','proteinKg','fatKg'])s[k]=shares&&meal.energyKcal<sharedDemand?meal[k]*req.energyKcal*shares.get(h.id)/meal.energyKcal||0:meal[k]*req.energyKcal/sharedDemand;}else consume(e,h,req);}
    const foodFrac=s.energyKcal/req.energyKcal,waterFrac=s.waterL/req.waterL;
    n.hunger=clamp((1-foodFrac)*100);n.thirst=clamp((1-waterFrac)*100);n.energy=clamp(100-(s.workHours+s.travelHours+(s.careHours??0))*6);
    n.lastDecision=s.workHours>0?'seek-food':s.energyKcal>0?'eat':'waiting-food';
    s.deficitDays=foodFrac<.95?s.deficitDays+1:0;s.waterDeficitDays=waterFrac<.95?s.waterDeficitDays+1:0;s.nutrientDeficitDays=s.proteinKg+(world.regionalEcologyRefinement?1e-10:0)<req.proteinKg||s.fatKg+(world.regionalEcologyRefinement?1e-10:0)<req.fatKg?s.nutrientDeficitDays+1:0;
    m.personDays++;m.energyDemandKcal+=req.energyKcal;m.energyIntakeKcal+=s.energyKcal;
    if(foodFrac<.95){m.shortfallDays++;start.shortfalls++;}
    if(s.proteinKg+(world.regionalEcologyRefinement?1e-10:0)<req.proteinKg)m.proteinShortfallDays++;
    if(s.fatKg+(world.regionalEcologyRefinement?1e-10:0)<req.fatKg)m.fatShortfallDays++;
    if(waterFrac<.95)m.waterShortfallDays++;
    m.travelHours+=s.travelHours;m.labourHours+=s.workHours;
    start.energyDemandKcal+=req.energyKcal;start.energyIntakeKcal+=s.energyKcal;
    if(world.regionalBiology){
      updateRegionalBiology(world,h,{energy:foodFrac,water:waterFrac,protein:s.proteinKg/req.proteinKg,fat:s.fatKg/req.fatKg},emit);
      continue;
    }
    if(s.waterDeficitDays>=3)damageHealth(world,h,Math.max(1,Math.ceil((1-waterFrac)*12)),'dehydration',emit);
    if(isAlive(h)&&s.deficitDays>=7)damageHealth(world,h,Math.max(1,Math.ceil((1-foodFrac)*5)),'starvation',emit);
    if(isAlive(h)&&s.nutrientDeficitDays>=14)damageHealth(world,h,1,'malnutrition',emit);
    if(isAlive(h)&&!h.biology.disease&&foodFrac>=.95&&waterFrac>=.95&&s.proteinKg>=req.proteinKg&&s.fatKg>=req.fatKg)h.biology.health=Math.min(100,h.biology.health+1);
  }
  if(afterMeals||world.regionalYield){
    const prior=people.map(h=>[h.subsistence.travelHours,h.subsistence.workHours]);
    afterMeals?.();
    if(world.regionalYield)surveyYield(world,people);
    for(const [i,h] of people.entries()){
      const s=h.subsistence,[travel,work]=prior[i];
      e.metrics.travelHours+=s.travelHours-travel;e.metrics.labourHours+=s.workHours-work;
      if(s.travelHours!==travel||s.workHours!==work)h.needs.energy=clamp(100-(s.workHours+s.travelHours+(s.careHours??0))*6);
    }
  }
  updateOutlooks(world,people);
  e.lastDay=start;
}
