import {initialTechnologyPerson} from './technology-state.mjs';
import {hypot} from './dmath.mjs';
import {initialLearning} from './knowledge-state.mjs';
/** E8 exact person accounting and bounded historical retention; E9 conditional,
 * abstract, voluntary reproduction. No player command to force interactions. */
import {initialImmuneHistory} from './disease-state.mjs';
import {initialAdaptation} from './adaptation.mjs';
import {isAlive,initialBiology,initialNutrition,initialNutritionRemainder} from './biology.mjs';
import {DAY_TICKS,ageYears,nextRandom,diseaseFertilityModifier} from './life-events.mjs';
import {isMember} from './members.mjs';
import {initialNeeds} from './survival.mjs';
import {initialOutlook,childOutlook,householdProjection,householdCensus} from './household.mjs';
import {initialSubsistence,needsFor} from './subsistence.mjs';
import {initialAdvice} from './advice.mjs';
import {MIND_RULES,initialMind,bornTo,mutualConsent,inclination} from './mind.mjs';
import {tileAtPoint,tileWaypoints,validCenter,tilesWithinDistance} from './grid.mjs';
const DAY=DAY_TICKS;
const int=v=>Number.isSafeInteger(v)&&v>=0;
const sorted=hs=>[...hs].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
export const GESTATION_DAYS=280;
export function initialDemography(role='unknown',wantsChild=false,parentIds=[]){
  return {role,wantsChild,parentIds,pregnancy:null,lastBirthDay:null,lastAttemptDay:null,preferenceSet:true};
}
export function initialPopulation(world){
  return {founders:world.humans.length,births:0,deaths:0,archivedDeaths:0,arrivals:0,departures:0,
    nextHumanId:Math.max(0,...world.humans.map(h=>Number(h.id.split(':')[1])))+1,deathsByCause:{},pinnedIds:[],
    enabledReproduction:false,conceptions:0,pregnancyLosses:0};
}
export function validPopulation(world){
  const p=world.population;if(p===null)return world.ecology===null;
  if(!world.ecology||!p||!['founders','births','deaths','archivedDeaths','arrivals','departures','nextHumanId','conceptions','pregnancyLosses'].every(k=>int(p[k]))||typeof p.enabledReproduction!=='boolean'||p.archivedDeaths>p.deaths||p.arrivals!==0||p.departures!==0||p.nextHumanId!==p.founders+p.births+1||
    !p.deathsByCause||!Object.values(p.deathsByCause).every(int)||Object.values(p.deathsByCause).reduce((a,b)=>a+b,0)!==p.deaths||!Array.isArray(p.pinnedIds))return false;
  const ids=new Map(world.humans.map(h=>[h.id,h]));
  if(new Set(p.pinnedIds).size!==p.pinnedIds.length||!p.pinnedIds.every(id=>ids.has(id)))return false;
  let alive=0,dead=0,pregnant=0;
  for(const h of world.humans){
    if(!/^human:[1-9][0-9]*$/.test(h.id)||Number(h.id.split(':')[1])>=p.nextHumanId)return false;
    const d=h.demography;
    if(!d||!['unknown','gestational','sperm'].includes(d.role)||typeof d.wantsChild!=='boolean'||typeof d.preferenceSet!=='boolean'||(d.lastAttemptDay!==null&&(!int(d.lastAttemptDay)||d.lastAttemptDay>world.ecology.day))||!Array.isArray(d.parentIds)||d.parentIds.length>2||new Set(d.parentIds).size!==d.parentIds.length||
      !d.parentIds.every(id=>id!==h.id&&/^human:[1-9][0-9]*$/.test(id)&&Number(id.split(':')[1])<Number(h.id.split(':')[1]))||
      (d.lastBirthDay!==null&&(!int(d.lastBirthDay)||d.lastBirthDay>world.ecology.day)))return false;
    if(!d.parentIds.every(id=>ids.has(id)))return false;
    if(isAlive(h))alive++;else dead++;
    if(d.pregnancy!==null){
      const g=d.pregnancy;if(!isAlive(h)||d.role!=='gestational'||!ids.has(g?.partnerId)||g.partnerId===h.id||!int(g.conceivedDay)||g.conceivedDay>world.ecology.day||g.dueDay!==g.conceivedDay+GESTATION_DAYS)return false;
      pregnant++;
    }
  }
  return alive===p.founders+p.births+p.arrivals-p.departures-p.deaths&&dead+p.archivedDeaths===p.deaths&&p.conceptions===p.births+p.pregnancyLosses+pregnant;
}
/** Called exactly on a terminal transition, before retention. */
export function recordDeath(world,h,cause){
  const p=world.population;if(!p)return;
  p.deaths++;p.deathsByCause[cause]=(p.deathsByCause[cause]??0)+1;
  if(h.demography?.pregnancy){h.demography.pregnancy=null;p.pregnancyLosses++;}
}
/** Minimal spatial index for live occupancy. Derived, rebuilt at daily boundary;
 * keeps buckets independent of render and dead records. */
export function liveSpatialIndex(world,bucketM=2){
  const index=new Map(),key=(x,z)=>Math.floor(x/bucketM)+':'+Math.floor(z/bucketM);
  for(const h of world.humans)if(isAlive(h)){
    const k=key(h.position.x,h.position.z);if(!index.has(k))index.set(k,[]);index.get(k).push(h);
  }
  return {near(p,r){const found=[];
    for(let z=Math.floor((p.z-r)/bucketM);z<=Math.floor((p.z+r)/bucketM);z++)for(let x=Math.floor((p.x-r)/bucketM);x<=Math.floor((p.x+r)/bucketM);x++)
      for(const h of index.get(x+':'+z)??[])if(hypot(h.position.x-p.x,h.position.z-p.z)<=r)found.push(h);
    return sorted(found);
  }};
}
export function compactHistory(world,retentionDays=30){
  const p=world.population,referenced=new Set(p.pinnedIds);
  for(const h of world.humans)if(isAlive(h)){
    // Only active direct references, not recursive ancestry.
    for(const id of h.demography.parentIds)referenced.add(id);
    if(h.demography.pregnancy)referenced.add(h.demography.pregnancy.partnerId);
  }
  const old=world.humans.length;
  world.humans=world.humans.filter(h=>isAlive(h)||referenced.has(h.id)||world.tick-h.biology.death.tick<retentionDays*DAY);
  // People kept only as someone's parent need no private working memory. Who they
  // were, when and how they died and what they knew stays; the rest is let go.
  if(world.regionalLearning)for(const h of world.humans)if(!isAlive(h)&&world.tick-h.biology.death.tick>=retentionDays*DAY){
    if(world.regionalTechnology)h.technology=initialTechnologyPerson(world.regionalInvention,world.regionalCooperation,world.regionalInstitutions,world.regionalNeighbours);h.outlook=initialOutlook(world.seed,h.id,true);const fresh=initialLearning(world.ecology.day,true);h.learning.study=fresh.study;h.learning.field=fresh.field;h.learning.beliefs={};if(world.regionalPsychology)h.mind=initialMind(world.regionalCulture);if(world.regionalAdvice)h.advice=initialAdvice(world.seed,h.id);
  }
  // A safeguarding link matters only while both people are alive; it never
  // pins a deceased identity or forces its genealogy to be retained.
  if(world.regionalPsychology){
    const living=new Set(world.humans.filter(isAlive).map(h=>h.id));
    for(const h of world.humans)for(const id of Object.keys(h.mind.raisedWith))if(!isAlive(h)||!living.has(id))delete h.mind.raisedWith[id];
  }
  const retained=new Set(world.humans.map(h=>h.id));
  for(const h of world.humans)if(!isAlive(h))h.demography.parentIds=h.demography.parentIds.filter(id=>retained.has(id));
  p.archivedDeaths+=old-world.humans.length;
  return old-world.humans.length;
}
const healthy=h=>isAlive(h)&&h.biology.health>=75&&diseaseFertilityModifier(h)>0&&h.subsistence.deficitDays===0&&h.subsistence.waterDeficitDays===0;
export const kin=(a,b)=>a.demography.parentIds.includes(b.id)||b.demography.parentIds.includes(a.id)||a.demography.parentIds.some(id=>b.demography.parentIds.includes(id));
export function reproductiveAbility(world,a,b){
  if(!a||!b||a===b||!healthy(a)||!healthy(b)||a.demography.role!=='gestational'||b.demography.role!=='sperm'||a.demography.pregnancy||kin(a,b))return false;
  const ageA=ageYears(a,world.tick),ageB=ageYears(b,world.tick);
  return ageA>=18&&ageA<=45&&ageB>=18&&ageB<=65&&(a.demography.lastBirthDay===null||world.ecology.day-a.demography.lastBirthDay>=180)&&hypot(a.position.x-b.position.x,a.position.z-b.position.z)<=1;
}
export function willing(world,h,projection){
  const e=world.ecology,req=needsFor(h,world.tick);
  // Individual opt-in preference; food security may lower willingness but does not
  // forcibly end pregnancy, prohibit births, or override another actor's refusal.
  // Same floating-point tolerance as actual regional ration diagnostics; not
  // a lower nutrient target or an exemption from the person's own decision.
  const eps=world.regionalBalance?1e-10:0;
  return (ageYears(h,world.tick)??0)>=18&&h.demography.wantsChild&&healthy(h)&&h.subsistence.energyKcal+eps>=req.energyKcal*.95&&h.subsistence.proteinKg+eps>=req.proteinKg&&h.subsistence.fatKg+eps>=req.fatKg&&(e.store.seed+e.store.root+e.store.crop+e.store.meat+(e.store.fish??0)+(e.store.driedFish??0)+(e.store.driedMeat??0))>.2&&
    (!world.regionalDemography||childOutlook(world,h,projection).ready);
}
export function conception(world,a,b,emit,view=()=>undefined){
  if(!world.population.enabledReproduction||!isMember(world,a)||!isMember(world,b)||a.demography.lastAttemptDay===world.ecology.day||!reproductiveAbility(world,a,b)||!willing(world,a,view(a))||!willing(world,b,view(b))||world.regionalPsychology&&!mutualConsent(world,a,b))return {ok:false,reason:'Eligibility or independent willingness not satisfied'};
  // Abstract probability per offered daily attempt, not a medical estimate.
  a.demography.lastAttemptDay=world.ecology.day;
  // Up to G2 that is the average over ordinary days. In Phase H the days when both
  // said yes are known, so each counts as measured for one encounter.
  if(nextRandom(world)>=(world.regionalPsychology?MIND_RULES.conceptionPerEncounter:.012))return {ok:true,conceived:false};
  const day=world.ecology.day;a.demography.pregnancy={partnerId:b.id,conceivedDay:day,dueDay:day+GESTATION_DAYS};
  world.population.conceptions++;emit(world,'population.conceived',{entityId:a.id});return {ok:true,conceived:true};
}
function birthPosition(world,mother,radius){
  const local=tileAtPoint(world,mother.position);
  if(!local)return null;
  const tiles=tilesWithinDistance(world,mother.position,2),index=liveSpatialIndex(world);
  for(const c of tiles)for(const p of tileWaypoints(world.grid,c))if(validCenter(world,p,radius)&&index.near(p,radius+.5).every(h=>hypot(h.position.x-p.x,h.position.z-p.z)>=h.radiusM+radius))return p;
  return null;
}
export function updateDemography(world,emit){
  const p=world.population;
  if(!p.enabledReproduction)return;
  const people=sorted(world.humans.filter(isAlive)),day=world.ecology.day;
  for(const h of people){
    const g=h.demography.pregnancy;if(!g||day<g.dueDay)continue;
    // A genuine severe maternal health deficit can yield a modeled pregnancy loss;
    // no deliberate adverse interaction. Unavailable placement delays a birth.
    if(h.biology.health<25){h.demography.pregnancy=null;p.pregnancyLosses++;emit(world,'population.pregnancy-loss',{entityId:h.id});continue;}
    const position=birthPosition(world,h,.08);if(!position)continue;
    const id='human:'+p.nextHumanId++,role=nextRandom(world)<.5?'gestational':'sperm';
    const child={id,name:'Human '+id.split(':')[1],clanId:h.clanId,...(world.regionalTribes?{tribeId:h.tribeId,originTribeId:h.originTribeId,tribeSinceDay:day,tribeResidenceDay:day}:{}),...(world.valleys?{valley:h.valley}:{}),position,radiusM:.08,target:null,needs:initialNeeds(id),
      biology:{...initialBiology(),ageAtStartYears:0,ageReferenceTick:world.tick,...(world.regionalBiology?{nutrition:initialNutrition()}:{}),...(world.regionalBalance?{nutritionRemainder:initialNutritionRemainder()}:{})},subsistence:initialSubsistence(world.regionalAgriculture),...(world.regionalAdaptation?{adaptation:initialAdaptation(day)}:{}),...(world.regionalDisease?{immuneHistory:initialImmuneHistory()}:{}),...(world.regionalTechnology?{technology:initialTechnologyPerson(world.regionalInvention,world.regionalCooperation,world.regionalInstitutions,world.regionalNeighbours)}:{}),...(world.regionalKnowledge?{learning:initialLearning(day,world.regionalLearning)}:{}),...(world.regionalDemography?{outlook:initialOutlook(world.seed,id,world.regionalLearning)}:{}),...(world.regionalPsychology?{mind:initialMind(world.regionalCulture)}:{}),...(world.regionalAdvice?{advice:initialAdvice(world.seed,id)}:{}),
      demography:{...initialDemography(role,false,[h.id,g.partnerId]),preferenceSet:false}};
    world.humans.push(child);p.births++;bornTo(world,child,[h,world.humans.find(o=>o.id===g.partnerId)].filter(Boolean));h.demography.pregnancy=null;h.demography.lastBirthDay=day;
    emit(world,'human.born',{entityId:id});
  }
  for(const h of people)if(!h.demography.preferenceSet&&(ageYears(h,world.tick)??0)>=18){
    h.demography.preferenceSet=true;h.demography.wantsChild=nextRandom(world)<.65;
  }
  const index=liveSpatialIndex(world);
  // Household view is shared by its members today; a new pregnancy refreshes it.
  const projections=new Map(),census=world.regionalDemography?householdCensus(world):null;
  const view=h=>{
    if(!world.regionalDemography)return undefined;
    if(!projections.has(h.clanId))projections.set(h.clanId,householdProjection(world,h.clanId,census));
    return projections.get(h.clanId);
  };
  for(const a of people){
    if(a.demography.role!=='gestational'||a.demography.pregnancy||!willing(world,a,view(a)))continue;
    const able=index.near(a.position,1).filter(b=>reproductiveAbility(world,a,b)&&willing(world,b,view(b)));
    // Phase H: she turns to whoever she is most drawn to; both then answer for themselves.
    const b=world.regionalPsychology?able.map(b=>({b,i:inclination(world,a,b)})).filter(o=>o.i>0).sort((x,y)=>y.i-x.i||(x.b.id<y.b.id?-1:1))[0]?.b:able[0];
    // Expected births belong to one clan; other clans' views are unchanged.
    if(b&&conception(world,a,b,emit,view).conceived)projections.delete(a.clanId);
  }
}
