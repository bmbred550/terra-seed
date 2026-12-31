import {recordPlantStudy} from './knowledge-state.mjs';
/** E4 daily camp excursion, finite production transaction and nutrition.
 * Times and nutrient targets are game hypotheses; not dietary recommendations. */
import {allocateCare} from './care.mjs';
import {releasePlantingSeed,plannedCropKg} from './farm-state.mjs';
import {diseaseWorkFactor} from './disease-state.mjs';
import {landEfficiency,recordLandPractice} from './adaptation.mjs';
import {waterAvailableAtCamp,drinkFromWatershed,refillCampBuffer} from './hydrology.mjs';
import {isAlive,damageHealth,nutritionCapacity,updateRegionalBiology} from './biology.mjs';
import {ageYears} from './life-events.mjs';
import {tileCenter} from './grid.mjs';
import {FOOD_TYPES,patchDistance,storeRoom,SMALL_ANIMAL_BODY_DRY_KG,SMALL_ANIMAL_EDIBLE_DRY_KG} from './ecology.mjs';
import {productionAction,createActionRegistry} from './decision/registry.mjs';
import {evaluatePlans} from './decision/engine.mjs';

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
  return 2*Math.hypot(h.position.x-camp.x,h.position.z-camp.z)/WALK_M_H;
}
export function travelToPatch(world,h,p){
  // Round trip from current position through founding camp; aggregate excursion,
  // not a renderer teleport. Camp is the only supported storage/return location.
  const camp=tileCenter(world.grid,{q:0,r:0}),center=tileCenter(world.grid,{q:p.q+(p.columns-1)/2,r:p.r+(p.rows-1)/2});
  return travelToCamp(world,h)+2*Math.hypot(center.x-camp.x,center.z-camp.z)/WALK_M_H;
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
  if(!isAlive(h)||age<18||h.target)return 0;
  return WORK_H*h.biology.health/100*nutritionCapacity(h)*diseaseWorkFactor(h);
}
export function workCapacity(world,h){
  const capacity=physicalWorkCapacity(world,h);
  if(world.regionalAgriculture)return Math.max(0,capacity-h.subsistence.careHours);
  if(!capacity)return 0;
  const cached=dependentCache.get(world);
  const dependants=cached?.day===world.ecology.day?(cached.counts.get(h.id)??0):world.humans.filter(c=>isAlive(c)&&ageYears(c,world.tick)<6&&c.demography?.parentIds.includes(h.id)).length;
  return Math.max(0,capacity-Math.min(4,dependants*1.5));
}
function observed(e,p){e.observed[p.id]={seedKg:p.seedKg,rootKg:p.rootKg,herbivores:p.herbivores,...(e.hydrology?{day:e.day}:{})};}
const baseGatherRate=kind=>kind==='seed'?.25:kind==='root'?.45:SMALL_ANIMAL_EDIBLE_DRY_KG/2;
const gatheringRate=(world,h,p,kind)=>baseGatherRate(kind)*(kind==='meat'?1:landEfficiency(world,h,p));
function feasible(world,h,p,hours){
  const travel=travelToPatch(world,h,p),s=h.subsistence;
  return isAlive(h)&&!h.target&&Number.isFinite(hours)&&hours>0&&s.workHours+s.travelHours+travel+hours+travelToCamp(world,h)<=workCapacity(world,h)+1e-9;
}
/** Trusted domain transaction. It charges travel + labor, rechecks live stock and
 * transfers dry mass exactly once. No direct unchecked command in world.dispatch. */
export function gather(world,h,p,kind,hours,{reserveCount=0}={}){
  const e=world.ecology;
  if(!e||!world.humans.includes(h)||!e.patches.includes(p)||!e.knownPatches.includes(p.id)||!['seed','root','meat'].includes(kind)||!Number.isSafeInteger(reserveCount)||reserveCount<0||!feasible(world,h,p,hours))return {ok:false,reason:'Invalid actor, site, method or time budget'};
  const key=kind+'Kg',rate=gatheringRate(world,h,p,kind);
  // Actual arrival observes depletion; a failed search still consumes travel/time.
  let got;
  if(kind==='meat'){
    const taken=Math.min(Math.max(0,p.herbivores-reserveCount),Math.floor(hours/2+1e-8),Math.floor(storeRoom(e)/SMALL_ANIMAL_EDIBLE_DRY_KG+1e-8));p.herbivores-=taken;got=taken*SMALL_ANIMAL_EDIBLE_DRY_KG;p.detritusKg+=taken*(SMALL_ANIMAL_BODY_DRY_KG-SMALL_ANIMAL_EDIBLE_DRY_KG);
    if(!p.herbivores){p.detritusKg+=p.herbivoreRecruitment*.8;p.herbivoreRecruitment=0;}
  }else{got=Math.min(p[key],hours*rate,storeRoom(e));p[key]-=got;}
  h.subsistence.workHours+=hours;h.subsistence.travelHours+=travelToPatch(world,h,p);h.subsistence.lastPatchId=p.id;
  if(kind!=='meat'){recordLandPractice(world,h,p,hours);recordPlantStudy(world,h,kind,hours,got);}
  e.store[kind]+=got;e.ledger.harvestedKg+=got;e.metrics.harvestKg+=got;observed(e,p);
  return {ok:true,harvestedKg:got};
}
function scout(world,h){
  const e=world.ecology,home=e.patches[0],known=new Set(e.knownPatches);
  if(known.size===e.patches.length)return false;
  const target=e.patches.filter(p=>!known.has(p.id)&&e.patches.some(k=>known.has(k.id)&&Math.abs(k.q-p.q)+Math.abs(k.r-p.r)===p.columns))
    .sort((a,b)=>patchDistance(world,home,a)-patchDistance(world,home,b)||a.id.localeCompare(b.id,'en'))[0];
  if(!target||!feasible(world,h,target,.5))return false;
  h.subsistence.workHours+=.5;h.subsistence.travelHours+=travelToPatch(world,h,target);
  h.subsistence.lastPatchId=target.id;recordLandPractice(world,h,target,.5);e.knownPatches.push(target.id);observed(e,target);return true;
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
  h.subsistence.lastPatchId=target.id;recordLandPractice(world,h,target,.25);observed(e,target);return true;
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
    const eligible=people.filter(h=>!h.target&&travelToCamp(world,h)+.10<=WORK_H+1e-9);
    const demand=eligible.reduce((n,h)=>n+requirements.get(h.id).waterL,0);
    const fraction=demand?Math.min(1,waterAvailableAtCamp(world.ecology)/demand):0;
    for(const h of eligible){h.subsistence.waterL=drinkFromWatershed(world,requirements.get(h.id).waterL*fraction);h.subsistence.travelHours+=travelToCamp(world,h)+.10;}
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
export function dailySubsistence(world,emit,beforeGather=()=>{}){
  if(!world.regionalAgriculture)prepareDependants(world);
  const e=world.ecology,people=sorted(world),requirements=new Map(people.map(h=>[h.id,needsFor(h,world.tick)]));
  for(const h of people)Object.assign(h.subsistence,{workHours:0,travelHours:0,energyKcal:0,proteinKg:0,fatKg:0,waterL:0,lastPatchId:null,...(world.regionalAgriculture?{careHours:0}:{})});
  waterForDay(world,people,requirements);
  allocateCare(world,people,h=>physicalWorkCapacity(world,h),travelToCamp);
  beforeGather();
  const total=people.reduce((n,h)=>n+requirements.get(h.id).energyKcal,0);
  // 3-day seed/root reserve; finite gathering rate and available time.
  const reserveDays=e.farming?.bins?7:3;
  const seedTarget=total*.60*reserveDays/FOOD_TYPES.seed.kcal,rootTarget=Math.max(0,(total*.40*reserveDays-(e.farming?plannedCropKg(e)*FOOD_TYPES.crop.kcal*reserveDays:0))/FOOD_TYPES.root.kcal);
  if(world.regionalAgriculture){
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
  const meal=sharedDemand?consume(e,{subsistence:{}},{energyKcal:sharedDemand}):null;
  const start={energyDemandKcal:0,energyIntakeKcal:0,shortfalls:0};
  for(const h of people){
    const req=requirements.get(h.id),s=h.subsistence,n=h.needs,m=e.metrics;
    // Camp access is mandatory; a living actor on a movement route cannot eat remotely.
    const foodAccess=!h.target&&s.workHours+s.travelHours+(s.careHours??0)+travelToCamp(world,h)<=WORK_H+1e-8;
    if(foodAccess){s.travelHours+=travelToCamp(world,h);if(e.hydrology){if(meal)for(const k of ['energyKcal','proteinKg','fatKg'])s[k]=meal[k]*req.energyKcal/sharedDemand;}else consume(e,h,req);}
    const foodFrac=s.energyKcal/req.energyKcal,waterFrac=s.waterL/req.waterL;
    n.hunger=clamp((1-foodFrac)*100);n.thirst=clamp((1-waterFrac)*100);n.energy=clamp(100-(s.workHours+s.travelHours+(s.careHours??0))*6);
    n.lastDecision=s.workHours>0?'seek-food':s.energyKcal>0?'eat':'waiting-food';
    s.deficitDays=foodFrac<.95?s.deficitDays+1:0;s.waterDeficitDays=waterFrac<.95?s.waterDeficitDays+1:0;s.nutrientDeficitDays=s.proteinKg<req.proteinKg||s.fatKg<req.fatKg?s.nutrientDeficitDays+1:0;
    m.personDays++;m.energyDemandKcal+=req.energyKcal;m.energyIntakeKcal+=s.energyKcal;
    if(foodFrac<.95){m.shortfallDays++;start.shortfalls++;}
    if(s.proteinKg<req.proteinKg)m.proteinShortfallDays++;
    if(s.fatKg<req.fatKg)m.fatShortfallDays++;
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
  e.lastDay=start;
}
