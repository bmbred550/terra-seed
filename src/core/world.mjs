import {validInstitutionsWorld} from './institutions.mjs';
import {aidBalanced} from './exchange.mjs';
import {GOVERNANCE_MODES,requestPolicy,updateCouncils} from './governance.mjs';
import {validExchangeWorld} from './exchange.mjs';
import {initialTribes,considerSeparation,validTribes,noteTribeBirth,noteTribeDeath,TRIBE_RULES} from './tribes.mjs';
import {initialTechnologyPerson,validTechnologyPerson,validTechnologyWorld} from './technology-state.mjs';
import {updateTechnology,closeTechnologyDay,resolveTechnologyVisits} from './technology.mjs';
import {hypot} from './dmath.mjs';
import {initialLearning,initialKnowledge,initialCraftCount,EXPERIMENTS,validLearning,validKnowledge,validLearningTotals} from './knowledge-state.mjs';
import {updateKnowledge,abandonKnowledgeTrial} from './knowledge.mjs';
import {updateCrafts} from './craft.mjs';
/** Canonical SI units: x/z horizontal metres; y up; grass surface y=0. */
import {SURVIVAL_INTERVAL,initialNeeds,initialSupplies,validNeeds,validSupplies,setIntent,updateSurvival} from './survival.mjs';
import {TILE_AREA_M2,gridDimensions,tileId,coordinate,validCenter,clearTerrainPath} from './grid.mjs';
import {geographyFor,geographyAt,validGeography} from './geography.mjs';
import {initialBiology,initialNutrition,initialNutritionRemainder,validBiology,isAlive,movementCapacity,updateBiology,resolveExternalHazard} from './biology.mjs';
import {configureRiver,updateRiver,validRiver} from './river.mjs';
import {DAY_TICKS,updateLifeEvents} from './life-events.mjs';
import {ECOLOGY_TEST_TERRITORY,ECOLOGY_LOCAL_SIDE,MAX_DENSE_CELLS,validTerritory} from './territory.mjs';
import {initialEcology,validEcology,projectEcology,advanceEnvironment,ecologyDebugWater,ecologyDebugTrim} from './ecology.mjs';
import {initialSubsistence,validSubsistence,dailySubsistence} from './subsistence.mjs';
import {initialPopulation,initialDemography,validPopulation,recordDeath,compactHistory,updateDemography,liveSpatialIndex} from './population.mjs';
import {addFounders,addTribalFounders} from './founders.mjs';
import {initialValleys,validValleys,withValley,residents,considerValleys,considerContacts,considerTechnologyContacts,considerCompactContacts,considerAidContacts,considerTribalContacts,considerStrategicContacts,updateTribalAffiliations,setOut,noteClimate} from './valleys.mjs';
import {initialAgriculture,validAgriculture,updateAgriculture,enableMethod} from './agriculture.mjs';
import {initialOutlook,validOutlook} from './household.mjs';
import {initialMind,initialMinds,validMind,validMinds,updateMinds,mourn} from './mind.mjs';
import {initialCultureCounts,validCultureCounts} from './culture.mjs';
import {initialAdvice,initialAdviceWorld,validAdvice,validAdviceWorld,updateAdvice,suggest} from './advice.mjs';
import {motionIndex} from './motion-index.mjs';
import {configureChannelCell,isStreamCoordinate,isChannelCell} from './hydrology.mjs';
import {initialAdaptation,validAdaptation,updateThermalAdaptation} from './adaptation.mjs';
import {initialImmuneHistory,validImmuneHistory} from './disease-state.mjs';
import {initialEpidemiology,validEpidemiology,recordDiseaseDeath,seedContactOutbreak,updateDisease} from './disease.mjs';
import {initialStrategy,validStrategy,updateStrategy,followCommunity,chooseMilestone} from './strategy.mjs';
export const SCHEMA_VERSION = 37;
export const TICK_SECONDS = 0.25;
export const ECOLOGY_INTERVAL = 240; // one simulated minute
export const HUMAN_RADIUS_M = 0.135; // symbolic marker, not anatomical scale
const SPEED_M_S = 0.4;
const EPS = 1e-8;
export const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const copy = value => JSON.parse(JSON.stringify(value));
const finite = n => typeof n === 'number' && Number.isFinite(n);
const pos = p => !!p && finite(p.x) && finite(p.z);
const integer = n => Number.isSafeInteger(n);
const inRange = (v,lo,hi) => finite(v) && v >= lo && v <= hi;
const distance = (a,b) => hypot(a.x-b.x,a.z-b.z);
const point = (x,z) => ({x,z});
const event = (s,type,details={}) => {
  if(type==='human.died'&&s.population){
    const h=s.humans.find(h=>h.id===details.entityId);recordDeath(s,h,details.cause);noteTribeDeath(s,h);recordDiseaseDeath(s,h,details.cause);abandonKnowledgeTrial(s,h);mourn(s,h,details.cause);
    if(s.agriculture?.cultivatorId===h.id)s.agriculture.cultivatorId=null;
    if(s.agriculture?.herderId===h.id)s.agriculture.herderId=null;
  }
  if(type==='human.born'&&s.regionalTribes)noteTribeBirth(s,s.humans.find(h=>h.id===details.entityId));
  s.events.push({id:s.nextEventId++, tick:s.tick, type, ...details});
  // Debug/event window only; canonical save has no dependence on this history.
  if (s.events.length > 200) s.events.splice(0,s.events.length-200);
};
export const cellId = (x,z) => tileId('square',x,z);
export function makeCell(q,r,kind='hex',seed=20261230) {
  const geo=geographyFor(seed,q,r,{legacy:kind==='square'});
  return {id:tileId(kind,q,r),...(kind==='hex'?{q,r}:{x:q,z:r}),surfaceY:0,soilDepthM:1,
    ...geo,organicKgM2:5.5,supplies:initialSupplies(q,r)};
}
export function createWorld({seed=20261230,width=1,length=1,topology='hex',river=false,lifeEvents=false}={}) {
  if(typeof river!=='boolean'||typeof lifeEvents!=='boolean')throw new Error('Invalid scenario options');
  if(river){if(topology!=='hex')throw new Error('River scenario requires hex topology');width=Math.max(2,width);}
  if (!['hex','square'].includes(topology)||!integer(width)||!integer(length)||width<1||length<1||width*length>MAX_DENSE_CELLS||!integer(seed)||seed<0||seed>0xffffffff) throw new RangeError('Invalid initial world dimensions or seed');
  const cells=[];
  for(let r=0;r<length;r++) for(let q=0;q<width;q++) cells.push(makeCell(q,r,topology,seed));
  if(river)configureRiver(cells[1]);
  const grid={kind:topology,columns:width,rows:length,tileAreaM2:TILE_AREA_M2};
  const positions=topology==='hex'?[[river?.36:.32,.44],[.75,.44],[.54,.84]]:[[.22,.24],[.76,.24],[.48,.76]];
  const s={schemaVersion:SCHEMA_VERSION, regionalBiology:false, regionalAdaptation:false, regionalDisease:false, regionalAgriculture:false, regionalKnowledge:false, regionalEcologyRefinement:false, regionalDemography:false, regionalLearning:false, regionalPsychology:false, regionalCulture:false, regionalAdvice:false, regionalBalance:false, regionalContact:false, regionalYield:false, regionalTechnology:false, regionalInvention:false, regionalTribes:false, regionalGeography:false, regionalExchange:false, regionalSettlement:false, regionalForestFood:false, regionalRebalance:false, regionalResilience:false, regionalAid:false, regionalCooperation:false, regionalInstitutions:false, regionalNeighbours:false, governanceMode:null, strategy:null, tribes:null, sensitivity:null, valleys:null, minds:null, culture:null, advice:null, knowledge:null, epidemiology:null, territory:null, ecology:null, population:null, agriculture:null, seed, lifeEvents,rngState:seed, tick:0, nextEventId:1, grid, dimensions:gridDimensions(topology,width,length), climate:{temperatureC:18,rainMmPerHour:0,sunlight:0.75}, cells, humans:positions.map(([x,z],i)=>({id:'human:'+(i+1),name:'Human 0'+(i+1),clanId:'clan:1',position:point(x,z),radiusM:HUMAN_RADIUS_M,target:null})), clans:[{id:'clan:1',name:'First clan'}], events:[]};
  for(const h of s.humans){h.needs=initialNeeds(h.id);h.biology=initialBiology();if(lifeEvents){h.biology.ageAtStartYears=20+(Number(h.id.split(':')[1])-1)*15;h.biology.ageReferenceTick=0;}}
  event(s,'world.created',{seed}); return s;
}
/** New browser scenario. Keep createWorld() as the original tiny fixture. */
export function createEcologyTestWorld({seed=20261230}={}){
  const world=createWorld({seed,width:ECOLOGY_LOCAL_SIDE,length:ECOLOGY_LOCAL_SIDE,river:true,lifeEvents:true});
  world.territory={...ECOLOGY_TEST_TERRITORY};
  return world;
}
/** Trial-only what-ifs, saved with the world so a run can be repeated: tending on
 * or off, how fast wild plants regrow, and how much food gatherers
 * leave standing, as a multiple of the usual reserve. Always null in the browser. */
function validSensitivity(s,regionalLearning){
  if(s===null)return true;
  return !!regionalLearning&&!!s&&typeof s==='object'&&Object.keys(s).every(k=>['tending','wildRegrowth','reserve','crisisHunting','valleys','peakShare','digLoss'].includes(k))&&['tending','crisisHunting','valleys'].every(k=>s[k]===undefined||typeof s[k]==='boolean')&&
    (s.wildRegrowth===undefined||inRange(s.wildRegrowth,.1,4))&&(s.peakShare===undefined||inRange(s.peakShare,.05,1))&&(s.digLoss===undefined||inRange(s.digLoss,0,1))&&(s.reserve===undefined||inRange(s.reserve,0,20));
}
/** Opt-in regional ecology, biology, adaptation and disease modes; legacy/E0 fixtures retain their semantics. */
export function createLivingWorld({seed=20261230,lifeEvents=true,reproduction=false,agricultureExperiment=false,refined=false,regionalBiology=false,regionalAdaptation=false,regionalDisease=false,regionalAgriculture=false,regionalKnowledge=false,regionalEcologyRefinement=false,regionalDemography=false,regionalLearning=false,regionalPsychology=false,regionalCulture=false,regionalAdvice=false,regionalBalance=false,regionalContact=false,regionalYield=false,regionalTechnology=false,regionalInvention=false,regionalTribes=false,regionalGeography=false,regionalExchange=false,regionalSettlement=false,regionalForestFood=false,regionalRebalance=false,regionalResilience=false,regionalAid=false,regionalCooperation=false,regionalInstitutions=false,regionalNeighbours=false,governanceMode=null,regionalStrategy=false,tribeCount=5,foundersPerTribe=20,outbreakExperiment=false,community=false,sensitivity=null}={}){
  if([lifeEvents,reproduction,agricultureExperiment,refined,regionalBiology,regionalAdaptation,regionalDisease,regionalAgriculture,regionalKnowledge,regionalEcologyRefinement,regionalDemography,regionalLearning,regionalPsychology,regionalCulture,regionalAdvice,regionalBalance,regionalContact,regionalYield,regionalTechnology,regionalInvention,regionalTribes,regionalGeography,regionalExchange,regionalSettlement,regionalForestFood,regionalRebalance,regionalResilience,regionalAid,regionalCooperation,regionalInstitutions,regionalNeighbours,regionalStrategy,outbreakExperiment,community].some(v=>typeof v!=='boolean')||regionalNeighbours&&!regionalInstitutions||regionalInstitutions&&!regionalCooperation||regionalCooperation&&(!regionalAid||!regionalStrategy)||regionalAid&&(!regionalResilience||!regionalExchange)||regionalResilience&&(!regionalRebalance||!regionalGeography)||regionalRebalance&&!regionalContact||regionalStrategy&&governanceMode===null||regionalForestFood&&!regionalSettlement||governanceMode!==null&&(!GOVERNANCE_MODES.includes(governanceMode)||!regionalSettlement||!regionalAdvice)||regionalSettlement&&(!regionalGeography||!regionalExchange)||(regionalGeography||regionalExchange)&&!regionalTribes||regionalTribes&&(!regionalInvention||!regionalCulture||outbreakExperiment||!integer(tribeCount)||tribeCount<1||tribeCount>TRIBE_RULES.maxFoundingTribes||!integer(foundersPerTribe)||foundersPerTribe<TRIBE_RULES.minFounders||foundersPerTribe>TRIBE_RULES.maxFounders)||regionalInvention&&!regionalTechnology||regionalTechnology&&!regionalContact||regionalYield&&!regionalBalance||regionalContact&&!regionalBalance||regionalBalance&&!regionalLearning||regionalAdvice&&!regionalCulture||regionalBiology&&!refined||regionalAdaptation&&!regionalBiology||regionalDisease&&!regionalAdaptation||regionalAgriculture&&!regionalDisease||regionalKnowledge&&!regionalAgriculture||regionalEcologyRefinement&&!regionalKnowledge||regionalDemography&&!regionalEcologyRefinement||regionalLearning&&!regionalDemography||regionalPsychology&&!regionalLearning||regionalCulture&&!regionalPsychology||regionalKnowledge&&agricultureExperiment||outbreakExperiment&&!regionalDisease||community&&!regionalDemography)throw new RangeError('Invalid scenario options');
  if(!validSensitivity(sensitivity,regionalLearning))throw new RangeError('Invalid sensitivity options');
  const world=createEcologyTestWorld({seed});world.sensitivity=sensitivity&&{...sensitivity};
  world.lifeEvents=lifeEvents;world.regionalBiology=regionalBiology;world.regionalAdaptation=regionalAdaptation;world.regionalDisease=regionalDisease;world.regionalAgriculture=regionalAgriculture;world.regionalKnowledge=regionalKnowledge;world.regionalEcologyRefinement=regionalEcologyRefinement;world.regionalDemography=regionalDemography;world.regionalLearning=regionalLearning;world.regionalPsychology=regionalPsychology;world.minds=regionalPsychology?initialMinds():null;world.regionalCulture=regionalCulture;world.culture=regionalCulture?initialCultureCounts():null;world.regionalAdvice=regionalAdvice;world.regionalBalance=regionalBalance;world.regionalContact=regionalContact;world.regionalYield=regionalYield;world.regionalTechnology=regionalTechnology;world.regionalInvention=regionalInvention;world.regionalTribes=regionalTribes;world.regionalGeography=regionalGeography;world.regionalExchange=regionalExchange;world.regionalSettlement=regionalSettlement;world.regionalForestFood=regionalForestFood;world.regionalRebalance=regionalRebalance;world.regionalResilience=regionalResilience;world.regionalAid=regionalAid;world.regionalCooperation=regionalCooperation;world.regionalInstitutions=regionalInstitutions;world.regionalNeighbours=regionalNeighbours;world.governanceMode=governanceMode;world.strategy=regionalStrategy?initialStrategy(regionalInstitutions):null;world.tribes=regionalTribes?initialTribes():null;world.advice=regionalAdvice?initialAdviceWorld():null;world.knowledge=regionalKnowledge?initialKnowledge(regionalLearning):null;
  world.climate.rainMmPerHour=.10;
  // No hidden starter food: this new scenario uses explicit regional plant pools.
  for(const c of world.cells){if(regionalGeography){const {q,r}=coordinate(c),g=geographyAt(world,q,r);Object.assign(c,g);if(c.river)Object.assign(c.geography,{landform:'riverbank',surfaceWater:'river'});}c.supplies.foodKg=0;if(!c.river)c.supplies.drinkingWaterL=0;}
  if(refined)for(const c of world.cells){const {q,r}=coordinate(c);if(isStreamCoordinate(q,r,world))configureChannelCell(c);}
  world.ecology=initialEcology(world,{refined});
  if(regionalLearning)world.valleys=initialValleys(world.climate,regionalContact,regionalSettlement);
  world.population=initialPopulation(world);
  world.epidemiology=regionalDisease?initialEpidemiology(seed):null;
  world.population.enabledReproduction=reproduction;
  world.agriculture=initialAgriculture();
  for(const [i,h] of world.humans.entries()){
    h.subsistence=initialSubsistence(regionalAgriculture);
    if(regionalBiology)h.biology.nutrition=initialNutrition();
    if(regionalBalance)h.biology.nutritionRemainder=initialNutritionRemainder();
    if(regionalAdaptation)h.adaptation=initialAdaptation();
    if(regionalDisease)h.immuneHistory=initialImmuneHistory();
    if(regionalTechnology)h.technology=initialTechnologyPerson(regionalInvention,regionalCooperation,regionalInstitutions,regionalNeighbours);
    if(regionalKnowledge)h.learning=initialLearning(0,regionalLearning);
    if(regionalDemography)h.outlook=initialOutlook(seed,h.id,regionalLearning);
    if(regionalLearning)h.valley=0;
    if(regionalPsychology)h.mind=initialMind(regionalCulture);
    if(regionalAdvice)h.advice=initialAdvice(seed,h.id);
    // Only NEW scenario founders receive explicit demographic roles/preferences.
    h.demography=initialDemography(i===0?'gestational':'sperm',i<2);
  }
  if(agricultureExperiment){enableMethod(world,'cultivation','human:1');enableMethod(world,'domestication','human:2');if(regionalAgriculture)enableMethod(world,'woven-storage','human:1');}
  if(outbreakExperiment)seedContactOutbreak(world,event);
  if(regionalTribes)addTribalFounders(world,tribeCount,foundersPerTribe);else if(community)addFounders(world); // nine unrelated adults instead of three
  projectEcology(world);
  return world;
}
function clear(s,h,p,index=null){return (index?index.candidates(p,p,h.radiusM):s.humans).every(other=>other.id===h.id||!isAlive(other)||distance(other.position,p)>=h.radiusM+other.radiusM-EPS);}
// Linear continuous movement: do not tunnel through occupied space.
function clearPath(s,h,p,index=null){
  if(!clearTerrainPath(s,h.position,p,h.radiusM))return false;
  const a=h.position,dx=p.x-a.x,dz=p.z-a.z,den=dx*dx+dz*dz;
  return (index?index.candidates(a,p,h.radiusM):s.humans).every(o=>{
    if(o.id===h.id||!isAlive(o))return true;
    const t=den?clamp(((o.position.x-a.x)*dx+(o.position.z-a.z)*dz)/den,0,1):0;
    return distance(o.position,point(a.x+t*dx,a.z+t*dz))>=h.radiusM+o.radiusM-EPS;
  });
}
/** Pure movement validation shared by planning and authoritative dispatch. */
export function validateMove(state,id,target){
  const h=state.humans.find(e=>e.id===id);
  if(!isAlive(h))return {ok:false,reason:'Unknown or deceased human.'};
  if(movementCapacity(h)<=0)return {ok:false,reason:'Too exhausted to move.'};
  if(!validCenter(state,target,h.radiusM)) return {ok:false,reason:'Target outside grassland or too close to its edge.'};
  const index=state.ecology?.hydrology?motionIndex(state.humans):null;
  if(!clear(state,h,target,index)) return {ok:false,reason:'Target occupied by another human.'};
  if(!clearPath(state,h,target,index)) return {ok:false,reason:'Path obstructed. Choose a waypoint.'};
  return {ok:true,ability:movementCapacity(h)};
}
/** Trusted domain entry point, not a player command. */
export function applyExternalHazard(world,hazard){
  if(!world.valleys?.list.length)return resolveExternalHazard(world,hazard,event);
  const n=world.humans.find(h=>h.id===hazard?.id)?.valley??0; // a death also ends what that camp was testing
  return withValley(world,n,()=>resolveExternalHazard(world,hazard,event));
}
/** All user/system actions cross the same validation boundary. Rejection changes nothing. */
export function dispatch(state,action){
  if(!action||typeof action!=='object')return {ok:false,reason:'Invalid action.'};
  if(!state.valleys)return dispatchHere(state,action);
  // People act among those in their own valley; land is named with its valley.
  const n=action.type==='world.expand'?0:String(action.type).startsWith('human.')||action.type==='advice.suggest'&&action.id!=null?state.humans.find(h=>h.id===action.id)?.valley??0:action.valley??0;
  if(!Number.isSafeInteger(n)||n!==0&&!state.valleys.list.some(v=>v.n===n))return {ok:false,reason:'Unknown valley.'};
  if(!state.valleys.list.length)return dispatchHere(state,action);
  return withValley(state,n,()=>dispatchHere(state,action));
}
// With an assistant, people decide where they walk and what they do, and nobody waters the land by hand.
const ORDERS=new Set(['human.move','human.intent','human.stop','land.water','land.trim']);
function dispatchHere(state,action){
  if(state.regionalAdvice&&ORDERS.has(action.type))return {ok:false,reason:'You can only suggest. People decide for themselves.'};
  switch(action.type){
    case 'world.expand':{
      const {columns,rows}=action;
      if(!integer(columns)||!integer(rows)||columns<state.grid.columns||rows<state.grid.rows||columns*rows>MAX_DENSE_CELLS)return {ok:false,reason:'Invalid grid expansion.'};
      expandWorld(state,columns,rows);return {ok:true};
    }
    case 'governance.milestone':return chooseMilestone(state,action.kind);
    case 'governance.follow':return followCommunity(state,action.tribe);
    case 'governance.propose':return requestPolicy(state,action.policy);
    case 'advice.suggest':{
      const {id=null,topic,side=null,about=null,method=null,tribeId=null,target}=action;
      if(topic==='walk'){const v=validateMove(state,id,target);if(!v.ok)return v;}
      const said=suggest(state,{id,topic,side,about,method,tribeId});if(!said.ok)return said;
      if(topic==='walk'&&said.yes)state.humans.find(h=>h.id===id).target=point(target.x,target.z);
      event(state,'advice.given',{topic,...(id?{entityId:id}:{}),yes:said.yes,no:said.no+said.cannot});return said;
    }
    case 'human.move': {
      const h=state.humans.find(e=>e.id===action.id);
      const validation=validateMove(state,action.id,action.target);
      if(!validation.ok)return validation;
      h.target=point(action.target.x,action.target.z); event(state,'human.move.requested',{entityId:h.id,target:{...h.target}});return {ok:true};
    }
    case 'human.intent':{
      const h=state.humans.find(e=>e.id===action.id);
      if(!isAlive(h)||state.ecology&&!['auto','observe'].includes(action.intent)||!setIntent(h,action.intent))return {ok:false,reason:'Invalid human or survival intent.'};
      event(state,'human.intent.changed',{entityId:h.id,intent:action.intent});return {ok:true};
    }
    case 'human.stop':{
      const h=state.humans.find(e=>e.id===action.id);if(!isAlive(h))return {ok:false,reason:'Unknown or deceased human.'};
      h.target=null;event(state,'human.stopped',{entityId:h.id});return {ok:true};
    }
    case 'land.water':{
      const c=state.cells.find(e=>e.id===action.id);
      if(!c||!finite(action.litres)||action.litres<=0||action.litres>250)return {ok:false,reason:'Invalid land or water amount.'};
      if(state.ecology&&isChannelCell(c))return {ok:false,reason:'River debug watering is not supported.'};
      const added=state.ecology?ecologyDebugWater(state,c,action.litres):Math.min(c.capacityL-c.waterL,action.litres); if(!state.ecology)c.waterL+=added;
      event(state,'land.watered',{cellId:c.id,addedL:added,overflowL:action.litres-added});return {ok:true,addedL:added};
    }
    case 'land.trim':{
      const c=state.cells.find(e=>e.id===action.id);
      if(!c||!inRange(action.fraction,0,1))return {ok:false,reason:'Invalid land or trim fraction.'};
      if(state.ecology&&isChannelCell(c))return {ok:false,reason:'River debug trimming is not supported.'};
      const removed=state.ecology?ecologyDebugTrim(state,c,action.fraction):c.grassKgM2*action.fraction;if(!state.ecology)c.grassKgM2-=removed;
      event(state,'land.trimmed',{cellId:c.id,removedKg:removed});return {ok:true,removedKg:removed};
    }
    default:return {ok:false,reason:'Unsupported action.'};
  }
}
/** Fixed-step runner. The caller chooses how many ticks, the renderer never changes state. */
export function step(state,count=1){
  if(!integer(count)||count<0||count>100000||!integer(state.tick+count))throw new RangeError('Invalid tick count');
  if(state.ecology?.hydrology)return stepRefined(state,count);
  for(let n=0;n<count;n++){
    if(state.ecology&&!state.humans.some(h=>isAlive(h)&&h.target)){
      // Exact jump over inactive motion ticks; the next daily boundary still runs
      // the same ordered systems as a tick-by-tick simulation.
      const jump=Math.min(count-n,DAY_TICKS-state.tick%DAY_TICKS);
      state.tick+=jump;n+=jump-1;
      if(state.tick%DAY_TICKS===0)livingDay(state);
      continue;
    }
    state.tick++;
    // Stable entity order and explicit collisions. A blocked agent stops, not teleports.
    for(const h of state.humans){
      if(!isAlive(h)||!h.target)continue;
      const capacity=movementCapacity(h);
      if(capacity<=0){h.target=null;event(state,'human.blocked',{entityId:h.id,reason:'exhaustion'});continue;}
      const d=distance(h.position,h.target);
      const t=d===0?1:Math.min(1,SPEED_M_S*capacity*TICK_SECONDS/d);
      const p=point(h.position.x+(h.target.x-h.position.x)*t,h.position.z+(h.target.z-h.position.z)*t);
      if(!validCenter(state,p,h.radiusM)||!clearPath(state,h,p)){h.target=null;event(state,'human.blocked',{entityId:h.id});continue;}
      h.position=p;
      if(t===1){h.target=null;event(state,'human.arrived',{entityId:h.id});}
    }
    if(state.ecology){if(state.tick%DAY_TICKS===0)livingDay(state);continue;}
    if(state.tick%ECOLOGY_INTERVAL===0)updateEcology(state);
    if(state.tick%SURVIVAL_INTERVAL===0){updateSurvival(state,event,dispatch,validateMove);updateBiology(state,event);}
    if(state.tick%DAY_TICKS===0)updateLifeEvents(state,event);
  }
  return state;
}
/** No inactive actor scans per motion tick; index rebuilt across day boundaries
 * because death, birth and any future daily relocation may change membership. */
const motionByValley=s=>{
  if(!s.valleys?.list.length){const all=motionIndex(s.humans);return ()=>all;}
  const camps=new Map();return h=>{let i=camps.get(h.valley);if(!i)camps.set(h.valley,i=motionIndex(residents(s,h.valley)));return i;};
};
function stepRefined(state,count){
  let active=state.humans.filter(h=>isAlive(h)&&h.target);
  let index=active.length?motionByValley(state):null;
  while(count>0){
    if(!active.length){
      const jump=Math.min(count,DAY_TICKS-state.tick%DAY_TICKS);
      state.tick+=jump;count-=jump;
    }else{
      state.tick++;count--;
      const next=[];
      for(const h of active){
        const capacity=movementCapacity(h);
        if(capacity<=0){h.target=null;event(state,'human.blocked',{entityId:h.id,reason:'exhaustion'});continue;}
        const old=h.position,d=distance(old,h.target),t=d===0?1:Math.min(1,SPEED_M_S*capacity*TICK_SECONDS/d);
        const p=point(old.x+(h.target.x-old.x)*t,old.z+(h.target.z-old.z)*t);
        if(!validCenter(state,p,h.radiusM)||!clearPath(state,h,p,index(h))){h.target=null;event(state,'human.blocked',{entityId:h.id});continue;}
        h.position=p;index(h).relocate(h,old);
        if(t===1){h.target=null;event(state,'human.arrived',{entityId:h.id});}else next.push(h);
      }
      active=next;
    }
    if(state.tick%DAY_TICKS===0){
      livingDay(state);
      active=state.humans.filter(h=>isAlive(h)&&h.target);
      index=active.length?motionByValley(state):null;
    }
  }
  return state;
}
function dayHere(s,journeys){
  const weather=advanceEnvironment(s);
  dailySubsistence(s,event,()=>{updateKnowledge(s);updateAgriculture(s);updateCrafts(s);considerValleys(s);},journeys,s.regionalContact?()=>{updateCouncils(s);considerCompactContacts(s);considerAidContacts(s);considerStrategicContacts(s);considerContacts(s);considerTribalContacts(s);if(s.regionalTechnology){considerTechnologyContacts(s);updateTechnology(s);}}:null);
  updateDisease(s,event,weather);
  updateLifeEvents(s,event,weather);
  updateThermalAdaptation(s,weather);
  updateMinds(s);
  updateAdvice(s);
  updateDemography(s,event);
  if(s.regionalTribes)updateTribalAffiliations(s);
}
function livingDay(s){
  if(!s.valleys){dayHere(s);if(s.ecology.day%30===0)compactHistory(s);projectEcology(s);return;}
  noteClimate(s);const journeys=s.valleys.moving.length?setOut(s,event):undefined;
  const day=s.ecology.day+1,camps=new Map([[0,[]],...s.valleys.list.map(v=>[v.n,[]])]);
  for(const h of s.humans)camps.get(h.valley).push(h);
  for(const [n,here] of camps)withValley(s,n,()=>{
    // One case ledger and one illness RNG for everybody; contacts stay within a camp.
    if(s.epidemiology)s.epidemiology.day=day-1;
    dayHere(s,journeys);
  },here);
  if(s.regionalTechnology){resolveTechnologyVisits(s);for(const [n,here] of camps)withValley(s,n,()=>closeTechnologyDay(s),here);}
  if(s.regionalTribes)considerSeparation(s);
  if(s.strategy)updateStrategy(s);
  if(day%30===0)compactHistory(s);
  projectEcology(s);
}
/** Batch the exact same daily boundary; movement still resolves at fixed ticks. */
export function advanceDays(state,days){
  if(!state.ecology||!integer(days)||days<1||days>366||!integer(state.tick+days*DAY_TICKS))throw new RangeError('Invalid day advancement');
  let left=days*DAY_TICKS;
  while(left){const count=Math.min(100000,left);step(state,count);left-=count;}
  return state;
}
function updateEcology(s){
  // Deliberately coarse bounded placeholder, not a calibrated ecology model.
  for(const c of s.cells){
    if(c.river){updateRiver(c);continue;}
    const rainL=s.climate.rainMmPerHour/60; // 1 mm rain over a m² = 1 L
    const evapL=Math.max(0,s.climate.temperatureC)*s.climate.sunlight*.00055;
    c.waterL=clamp(c.waterL+rainL-evapL,0,c.capacityL);
    const moisture=c.waterL/c.capacityL;
    const ideal=clamp(1-Math.abs(s.climate.temperatureC-18)/25,0,1);
    const growth=.000025*ideal*s.climate.sunlight*clamp(moisture*2,0,1)*(1-c.grassKgM2/.35);
    const decay=moisture<.1?.000045:0;
    c.grassKgM2=clamp(c.grassKgM2+growth-decay,0,.35);
  }
}
/** Expanding in +x/+z keeps old cell IDs, positions and state unchanged. */
export function expandWorld(s,columns,rows){
  const g=s.grid;
  if(!integer(columns)||!integer(rows)||columns<g.columns||rows<g.rows||columns*rows>MAX_DENSE_CELLS)throw new RangeError('Invalid expansion');
  if(columns===g.columns&&rows===g.rows)return s;
  const old=new Map(s.cells.map(c=>[c.id,c]));
  s.cells=[];
  for(let r=0;r<rows;r++)for(let q=0;q<columns;q++){const existing=old.get(tileId(g.kind,q,r)),c=existing??makeCell(q,r,g.kind,s.seed);
    if(!existing&&s.ecology){if(s.regionalGeography)Object.assign(c,geographyAt(s,q,r));c.supplies.foodKg=0;c.supplies.drinkingWaterL=0;if(s.ecology.hydrology&&isStreamCoordinate(q,r,s))configureChannelCell(c);}
    s.cells.push(c);}
  g.columns=columns;g.rows=rows;s.dimensions=gridDimensions(g.kind,columns,rows);if(s.ecology)projectEcology(s);
  event(s,'world.expanded',{columns,rows});return s;
}
export function snapshot(s){return copy(s);}
export function serialize(s){return JSON.stringify(s);}
/** v16 worlds were built on measurements nobody had made. What people know, their
 * practice and their goods carry over; tests then running are abandoned, since
 * they hold no observations to finish from. Past real hours were not recorded, so
 * only what must have been worked or taught is filled in. */
function migrateFirstLearning(s){
  if(!s.knowledge||!s.ecology?.farming||!Array.isArray(s.humans))throw new Error('Invalid v16 save');
  const k=s.knowledge,day=s.ecology.day,fresh=initialKnowledge(true);
  for(const id of Object.keys(k.craftTrials)){
    const t=k[EXPERIMENTS[id]],old=k.craftTrials[id];k.craftTrials[id]={...initialCraftCount(),started:old.started,failed:old.failed,abandoned:t?1:0};k[EXPERIMENTS[id]]=null;
  }
  delete k.lastSowingFailDay;k.history=fresh.history;
  for(const [id,x] of Object.entries(k.history))if(k.discoveries[id]>0){x.firstDay=day;if(!s.humans.some(h=>isAlive(h)&&h.learning.methods[id].learnedDay!==null)){x.lostDay=day;x.timesLost=1;}}
  for(const o of Object.values(s.ecology.observed))o.wildKg=null;
  delete s.ecology.farming.ordinaryAreaM2;delete s.ecology.farming.ordinaryGrownKg;
  for(const h of s.humans){
    const blank=initialLearning(day,true),view=initialOutlook(s.seed,h.id,true);
    Object.assign(h.learning,{taughtHours:0,field:blank.field,beliefs:{}});
    for(const m of Object.values(h.learning.methods)){m.lessonProgress=m.instructionHours;m.instructionHours=m.instructionHours/1.25;m.workedHours=m.practiceHours+m.pendingHours;}
    Object.assign(h.outlook,{seasonKcal:view.seasonKcal,seasonHours:view.seasonHours,crop:view.crop,load:0});
  }
}
/** Strict save boundary. Add explicit migrations when the schema changes. */
export function deserialize(json){
  const s=JSON.parse(json);
  if(s?.schemaVersion===1){
    // v1 had no air bounds, needs or supplies. Preserve old fields and validate the migrated state below.
    if(!s.dimensions||!Array.isArray(s.cells)||!Array.isArray(s.humans))throw new Error('Invalid v1 save');
    s.dimensions.skyHeightM=1;
    for(const c of s.cells){if(!c||!integer(c.x)||!integer(c.z))throw new Error('Invalid v1 terrain');c.supplies=initialSupplies(c.x,c.z);}
    for(const h of s.humans){if(!h||typeof h.id!=='string')throw new Error('Invalid v1 human');h.needs=initialNeeds(h.id);}
    s.schemaVersion=2;
  }
  if(s?.schemaVersion===2){
    if(!s.dimensions||!Array.isArray(s.cells))throw new Error('Invalid v2 save');
    s.grid={kind:'square',columns:s.dimensions.widthM,rows:s.dimensions.lengthM,tileAreaM2:TILE_AREA_M2};
    for(const c of s.cells){if(!c||!integer(c.x)||!integer(c.z))throw new Error('Invalid v2 terrain');c.geography=geographyFor(s.seed,c.x,c.z,{legacy:true}).geography;}
    s.schemaVersion=3;
  }
  if(s?.schemaVersion===3){
    if(!Array.isArray(s.humans))throw new Error('Invalid v3 humans');
    for(const h of s.humans){if(!h||typeof h!=='object')throw new Error('Invalid v3 human');h.biology=initialBiology();}
    s.schemaVersion=4;
  }
  if(s?.schemaVersion===4){
    if(!Array.isArray(s.humans))throw new Error('Invalid v4 humans');
    for(const h of s.humans){if(!h?.biology)throw new Error('Invalid v4 biology');Object.assign(h.biology,{ageAtStartYears:null,ageReferenceTick:null,disease:null});}
    s.lifeEvents=false;s.rngState=s.seed;s.schemaVersion=5;
  }
  if(s?.schemaVersion===5){s.territory=null;s.schemaVersion=6;}
  if(s?.schemaVersion===6){s.ecology=null;s.population=null;s.agriculture=null;s.schemaVersion=7;}
  if(s?.schemaVersion===7){if(s.ecology)s.ecology.hydrology=null;s.schemaVersion=8;}
  if(s?.schemaVersion===8){s.regionalBiology=false;s.schemaVersion=9;}
  if(s?.schemaVersion===9){s.regionalAdaptation=false;s.schemaVersion=10;}
  if(s?.schemaVersion===10){s.regionalDisease=false;s.epidemiology=null;s.schemaVersion=11;}
  if(s?.schemaVersion===11){s.regionalAgriculture=false;s.schemaVersion=12;}
  if(s?.schemaVersion===12){s.regionalKnowledge=false;s.knowledge=null;s.schemaVersion=13;}
  if(s?.schemaVersion===13){s.regionalEcologyRefinement=false;s.schemaVersion=14;}
  if(s?.schemaVersion===14){s.regionalDemography=false;s.schemaVersion=15;}
  if(s?.schemaVersion===15){s.regionalLearning=false;s.schemaVersion=16;}
  if(s?.schemaVersion===16){
    if(s.regionalLearning)migrateFirstLearning(s);
    s.sensitivity=null;s.schemaVersion=17;
  }
  // v0.4.12: animals taken from the breeding reserve in a crisis, and more valleys.
  if(s?.schemaVersion===17){if(s.regionalLearning){s.ecology.metrics.reserveHunted=0;Object.assign(s.ecology.ledger,{arrivedKg:0,departedKg:0});s.valleys=initialValleys(s.climate);for(const h of s.humans)h.valley=0;}else s.valleys=null;s.schemaVersion=18;}
  // v0.5.0: feelings, contentment and ties. Older worlds keep the rules they began with.
  if(s?.schemaVersion===18){s.regionalPsychology=false;s.minds=null;s.schemaVersion=19;}
  // v0.6.0: making up, hearsay and shared beliefs.
  if(s?.schemaVersion===19){s.regionalCulture=false;s.culture=null;s.schemaVersion=20;}
  // v0.7.0: the player as an assistant whose suggestions people weigh.
  if(s?.schemaVersion===20){s.regionalAdvice=false;s.advice=null;s.schemaVersion=21;}
  // v0.7.1: retain known childhood/caregiving restrictions independently of
  // the bounded emotional graph. Previously forgotten ties cannot be recovered.
  if(s?.schemaVersion===21){
    if(s.regionalPsychology){
      if(!Array.isArray(s.humans))throw new Error('Invalid v21 save');
      for(const h of s.humans){
        if(!h.mind?.ties||Object.hasOwn(h.mind,'raisedWith'))throw new Error('Invalid v21 mind');
        h.mind.raisedWith=Object.fromEntries(Object.entries(h.mind.ties).filter(([,t])=>t?.raised===true).map(([id])=>[id,true]));
      }
    }
    s.schemaVersion=22;
  }
  // v0.7.2: historical worlds retain their original balance and time rules.
  if(s?.schemaVersion===22){s.regionalBalance=false;s.schemaVersion=23;}
  if(s?.schemaVersion===23){s.regionalContact=false;s.regionalYield=false;s.schemaVersion=24;}
  if(s?.schemaVersion===24){s.regionalTechnology=false;s.schemaVersion=25;}
  if(s?.schemaVersion===25){s.regionalInvention=false;s.schemaVersion=26;}
  if(s?.schemaVersion===26){s.regionalTribes=false;s.tribes=null;s.schemaVersion=27;}
  if(s?.schemaVersion===27){s.regionalGeography=false;s.regionalExchange=false;s.schemaVersion=28;}
  if(s?.schemaVersion===28){s.regionalSettlement=false;s.schemaVersion=29;}
  if(s?.schemaVersion===29){s.regionalForestFood=false;s.governanceMode=null;s.schemaVersion=30;}
  if(s?.schemaVersion===30){s.strategy=null;s.schemaVersion=31;}
  // v0.15.0: earlier worlds keep the rules they were started with.
  if(s?.schemaVersion===31){s.regionalRebalance=false;s.schemaVersion=32;}
  if(s?.schemaVersion===32){s.regionalResilience=false;s.schemaVersion=33;}
  if(s?.schemaVersion===33){s.regionalAid=false;s.schemaVersion=34;}
  if(s?.schemaVersion===34){s.regionalCooperation=false;s.schemaVersion=35;}
  if(s?.schemaVersion===35){s.regionalInstitutions=false;s.schemaVersion=36;}
  if(s?.schemaVersion===36){s.regionalNeighbours=false;s.schemaVersion=37;}
  if(!s||s.schemaVersion!==SCHEMA_VERSION||typeof s.regionalNeighbours!=='boolean'||s.regionalNeighbours&&!s.regionalInstitutions||typeof s.regionalInstitutions!=='boolean'||s.regionalInstitutions&&!s.regionalCooperation||typeof s.regionalCooperation!=='boolean'||s.regionalCooperation&&(!s.regionalAid||!s.strategy)||typeof s.regionalAid!=='boolean'||s.regionalAid&&(!s.regionalResilience||!s.regionalExchange)||typeof s.regionalResilience!=='boolean'||s.regionalResilience&&(!s.regionalRebalance||!s.regionalGeography)||typeof s.regionalRebalance!=='boolean'||s.regionalRebalance&&!s.regionalContact||typeof s.regionalForestFood!=='boolean'||s.regionalForestFood&&!s.regionalSettlement||s.governanceMode!==null&&(!GOVERNANCE_MODES.includes(s.governanceMode)||!s.regionalSettlement||!s.regionalAdvice)||typeof s.regionalSettlement!=='boolean'||s.regionalSettlement&&(!s.regionalGeography||!s.regionalExchange)||typeof s.regionalGeography!=='boolean'||typeof s.regionalExchange!=='boolean'||(s.regionalGeography||s.regionalExchange)&&!s.regionalTribes||typeof s.regionalTribes!=='boolean'||s.regionalTribes&&(!s.regionalInvention||!s.regionalCulture)||typeof s.regionalInvention!=='boolean'||s.regionalInvention&&!s.regionalTechnology||typeof s.regionalTechnology!=='boolean'||s.regionalTechnology&&!s.regionalContact||typeof s.regionalYield!=='boolean'||typeof s.regionalContact!=='boolean'||s.regionalYield&&!s.regionalBalance||s.regionalContact&&!s.regionalBalance||typeof s.regionalBalance!=='boolean'||s.regionalBalance&&!s.regionalLearning||typeof s.regionalAdvice!=='boolean'||s.regionalAdvice&&!s.regionalCulture||!validSensitivity(s.sensitivity,s.regionalLearning)||typeof s.regionalCulture!=='boolean'||s.regionalCulture&&!s.regionalPsychology||typeof s.regionalPsychology!=='boolean'||s.regionalPsychology&&!s.regionalLearning||typeof s.regionalLearning!=='boolean'||s.regionalLearning&&!s.regionalDemography||typeof s.regionalDemography!=='boolean'||s.regionalDemography&&!s.regionalEcologyRefinement||typeof s.regionalEcologyRefinement!=='boolean'||s.regionalEcologyRefinement&&!s.regionalKnowledge||typeof s.regionalKnowledge!=='boolean'||s.regionalKnowledge&&!s.regionalAgriculture||typeof s.regionalAgriculture!=='boolean'||s.regionalAgriculture&&!s.regionalDisease||typeof s.regionalDisease!=='boolean'||s.regionalDisease&&!s.regionalAdaptation||typeof s.regionalAdaptation!=='boolean'||s.regionalAdaptation&&!s.regionalBiology||typeof s.regionalBiology!=='boolean'||s.regionalBiology&&!s.ecology?.hydrology||typeof s.lifeEvents!=='boolean'||!integer(s.rngState)||s.rngState<0||s.rngState>0xffffffff)throw new Error('Unsupported world schema');
  const d=s.dimensions,g=s.grid;
  if(!g||!['hex','square'].includes(g.kind)||!integer(g.columns)||!integer(g.rows)||g.columns<1||g.rows<1||g.columns*g.rows>MAX_DENSE_CELLS||g.tileAreaM2!==TILE_AREA_M2)throw new Error('Invalid grid');
  if(!validTerritory(s.territory,g))throw new Error('Invalid territory');
  const expected=gridDimensions(g.kind,g.columns,g.rows);
  if(!d||d.widthM!==expected.widthM||d.lengthM!==expected.lengthM||d.soilDepthM!==1||d.skyHeightM!==1||!integer(s.tick)||s.tick<0||!integer(s.seed)||s.seed<0||s.seed>0xffffffff||!integer(s.nextEventId)||s.nextEventId<1)throw new Error('Invalid world metadata');
  if(!s.climate||!inRange(s.climate.temperatureC,-80,80)||!inRange(s.climate.rainMmPerHour,0,1000)||!inRange(s.climate.sunlight,0,1))throw new Error('Invalid climate');
  if(!Array.isArray(s.cells)||s.cells.length!==g.columns*g.rows)throw new Error('Invalid terrain');
  const unique=new Set();
  for(const c of s.cells){
    if(!c)throw new Error('Invalid land cell');
    const {q,r}=coordinate(c),expectedGeo=s.regionalGeography?geographyAt(s,q,r):null;
    if(!integer(q)||!integer(r)||q<0||r<0||q>=g.columns||r>=g.rows||
      (g.kind==='hex'?(!integer(c.q)||!integer(c.r)||c.x!==undefined||c.z!==undefined):(!integer(c.x)||!integer(c.z)||c.q!==undefined||c.r!==undefined))||
      c.id!==tileId(g.kind,q,r)||unique.has(c.id)||c.surfaceY!==0||c.soilDepthM!==1||!validGeography(c.geography)||(s.regionalGeography?(c.geography.regionalProfile!==expectedGeo.geography.regionalProfile||c.geography.profileId!==expectedGeo.geography.profileId||c.geography.biome!==expectedGeo.geography.biome||c.capacityL!==expectedGeo.capacityL):c.geography.regionalProfile!==undefined||c.geography.biome!=='temperate-grassland')||!finite(c.capacityL)||c.capacityL<=0||!inRange(c.waterL,0,c.capacityL)||!inRange(c.grassKgM2,0,.35)||!finite(c.organicKgM2)||c.organicKgM2<0||!validSupplies(c.supplies)||!validRiver(c)||(s.ecology?.hydrology?isChannelCell(c)!==isStreamCoordinate(q,r,s)||isChannelCell(c)&&(c.waterL!==0||c.grassKgM2!==0||c.organicKgM2!==0):c.geography.surfaceWater==='stream'))throw new Error('Invalid land cell');unique.add(c.id);
  }
  if(s.cells.filter(c=>c.river).length>1)throw new Error('Multiple river sources not supported');
  if(!Array.isArray(s.clans)||!Array.isArray(s.humans)||!Array.isArray(s.events)||s.events.length>200)throw new Error('Invalid entities or events');
  const clanIds=new Set();for(const c of s.clans){if(!c||typeof c.id!=='string'||!c.id||typeof c.name!=='string'||clanIds.has(c.id))throw new Error('Invalid clan');clanIds.add(c.id);}
  const humanIds=new Set();for(const h of s.humans){if(!h||typeof h.id!=='string'||!h.id||typeof h.name!=='string'||humanIds.has(h.id)||!clanIds.has(h.clanId)||!inRange(h.radiusM,.01,d.skyHeightM/2)||!validNeeds(h.needs)||!validBiology(h.biology,s.tick,s.regionalBiology,s.regionalDisease,s.regionalBalance)||(s.regionalDisease?!validImmuneHistory(h.immuneHistory,s.ecology?.day):h.immuneHistory!==undefined)||(s.regionalAdaptation?(!validAdaptation(h.adaptation,s.ecology?.day,h.subsistence?.workHours)||isAlive(h)&&h.adaptation.thermal.day!==s.ecology.day):h.adaptation!==undefined)||(!isAlive(h)&&h.target!==null)||!validCenter(s,h.position,h.radiusM)||(h.target!==null&&!validCenter(s,h.target,h.radiusM)))throw new Error('Invalid human');humanIds.add(h.id);}
  if(!validValleys(s)||!validInstitutionsWorld(s)||!aidBalanced(s)||!validPopulation(s)||!validTribes(s)||!validStrategy(s)||!validEpidemiology(s)||s.ecology&&!s.humans.every(h=>validSubsistence(h.subsistence,s.regionalAgriculture))||!s.humans.every(h=>validTechnologyPerson(s,h))||!s.humans.every(h=>validLearning(h,s))||!s.humans.every(h=>validOutlook(h,s))||!s.humans.every(h=>validMind(h,s))||!validMinds(s)||!validCultureCounts(s)||!s.humans.every(h=>validAdvice(h,s))||!validAdviceWorld(s))throw new Error('Invalid regional simulation');
  const placeValid=()=>{
    if(!validEcology(s)||!validAgriculture(s)||!validKnowledge(s))throw new Error('Invalid regional simulation');
    if(s.ecology){
      const index=liveSpatialIndex(s);
      for(const h of s.humans)if(isAlive(h)&&index.near(h.position,h.radiusM+.5).some(o=>o!==h&&distance(o.position,h.position)<h.radiusM+o.radiusM-EPS))throw new Error('Overlapping humans');
    }else for(const h of s.humans)if(isAlive(h)&&!clear(s,h,h.position))throw new Error('Overlapping humans');
  };
  if(!s.valleys?.list.length)placeValid();
  else{
    for(const n of [0,...s.valleys.list.map(v=>v.n)])withValley(s,n,placeValid);
    if(!validLearningTotals(s,[s.knowledge,...s.valleys.list.map(v=>v.knowledge)]))throw new Error('Invalid regional simulation');
  }
  if(!validTechnologyWorld(s)||!validExchangeWorld(s))throw new Error('Invalid technology or exchange ledger');
  let last=0;for(const e of s.events){if(!e||!integer(e.id)||e.id<=last||e.id>=s.nextEventId||!integer(e.tick)||e.tick<0||e.tick>s.tick||typeof e.type!=='string')throw new Error('Invalid event');last=e.id;}
  return s;
}
