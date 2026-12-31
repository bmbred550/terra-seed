/** More than one camp (v0.4.12). Each camp has a valley of its own: 1 km² of land,
 * a stream, stores, a field, tests under way and what is remembered there. Valleys
 * lie side by side, numbered from the founding one (0) to either side. Everything
 * else in the model keeps working on "the world here"; withValley() makes one
 * valley the world here for the length of a call. Cost grows with the number of
 * camps and their people, never with pairs of people across camps.
 *
 * Nobody is told what lies next door and nobody is sent anywhere. Someone who
 * expects too little from the land here may pay for a trip to look; what they
 * think they saw is an estimate; each adult then decides alone. */
import {hypot} from './dmath.mjs';
import {geographyFor,VALLEY_SPAN} from './geography.mjs';
import {HEX_WIDTH_M,validCenter,coordinate} from './grid.mjs';
import {isStreamCoordinate} from './hydrology.mjs';
import {initialEcology,advanceEnvironment,projectEcology,storeRoom} from './ecology.mjs';
import {isAlive} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {ageYears} from './life-events.mjs';
import {initialKnowledge} from './knowledge-state.mjs';
import {abandonKnowledgeTrial} from './knowledge.mjs';
import {initialAgriculture} from './agriculture.mjs';
import {fieldMemory,patchImpression,lookSpread} from './observation.mjs';
import {childOutlook,householdCensus,householdProjection} from './household.mjs';
import {workCapacity,physicalWorkCapacity,travelToCamp} from './subsistence.mjs';
import {kin} from './population.mjs';
import {visited} from './culture.mjs';
import {adviceMargin,moveFloor,planOf,looked} from './advice.mjs';
import {liking,exchangeNews,inclination,noteMove,meet,misses,pullToStay} from './mind.mjs';

export const VALLEY_RULES=Object.freeze({
  widthM:VALLEY_SPAN*HEX_WIDTH_M,walkMetresHour:1400,lookHours:2,lookPatches:3,
  considerEveryDays:30,partnerEveryDays:180,staleDays:365,forgetDays:730,
  setOutFirst:60,setOutLast:200, // people know when the lean season is
  baseMargin:.25,cautionMargin:2,minPioneers:3,carryKg:8,minHealth:60,dueSoonDays:60,
  spinUpDays:3650
});
const R=VALLEY_RULES,byId=(a,b)=>Number(a.id.split(':')[1])-Number(b.id.split(':')[1]);
const int=v=>Number.isSafeInteger(v),age=(world,h)=>ageYears(h,world.tick)??30;
const tripHours=2*R.widthM/R.walkMetresHour;
export const initialValleys=climate=>({here:0,list:[],moving:[],news:{},climates:[{day:0,...climate}],visits:0,moves:0});
export const valleyRecord=(world,n)=>world.valleys?.list.find(v=>v.n===n)??null;
export const residents=(world,n)=>world.valleys?world.humans.filter(h=>h.valley===n):world.humans;
const people=(world,n)=>residents(world,n).filter(isAlive).length;

// The detailed ground of a valley follows from its position and its ecology, so it
// is rebuilt when needed and never saved. Only the stream source has its own state.
const ground=new WeakMap();
function cellsOf(world,v){
  const home=world.cells,known=ground.get(v);if(known?.length===home.length)return known;
  const cells=home.map(c=>{
    const {q,r}=coordinate(c),g=geographyFor(world.seed,q+v.n*VALLEY_SPAN,r),stream=isStreamCoordinate(q,r);
    if(c.river)return {...c,geography:{...g.geography,landform:'riverbank',surfaceWater:'river'},capacityL:g.capacityL,...v.source};
    return {...c,...g,geography:stream?{...g.geography,landform:'stream-channel',surfaceWater:'stream'}:g.geography,...(stream?{waterL:0,grassKgM2:0,organicKgM2:0}:{}),supplies:{...c.supplies}};
  });
  ground.set(v,cells);return cells;
}
/** Make valley n the world here while fn runs. Births stay with the people list. */
export function withValley(world,n,fn,here=residents(world,n)){
  const s=world.valleys;if(s.here!==0||s.entered)throw new Error('Valleys do not nest');
  const v=n===0?null:valleyRecord(world,n);if(n!==0&&!v)throw new RangeError('Unknown valley');
  const kept={humans:world.humans,cells:world.cells,ecology:world.ecology,agriculture:world.agriculture,knowledge:world.knowledge},others=n===0&&here.length===kept.humans.length,before=here.length;
  s.here=n;Object.defineProperty(s,'entered',{value:kept,configurable:true,enumerable:false});
  try{
    if(!others)world.humans=here;
    if(v){world.cells=cellsOf(world,v);world.ecology=v.ecology;world.agriculture=v.agriculture;world.knowledge=v.knowledge;}
    return fn();
  }finally{
    const now=world.humans;if(v){Object.assign(v,{ecology:world.ecology,agriculture:world.agriculture,knowledge:world.knowledge});Object.assign(world,{cells:kept.cells,ecology:kept.ecology,agriculture:kept.agriculture,knowledge:kept.knowledge});}
    if(!others){world.humans=kept.humans;for(const h of now.slice(before))world.humans.push(h);} // born during the call
    s.here=0;delete s.entered;
  }
}
/** Read-only picture of one valley for the interface; never pass it to the simulation. */
export function viewValley(world,n){
  if(!world.valleys?.list.length)return world;
  const v=valleyRecord(world,n),view={...world,humans:residents(world,v?n:0),valleys:{...world.valleys,here:v?n:0}};
  if(v){Object.assign(view,{cells:cellsOf(world,v),ecology:v.ecology,agriculture:v.agriculture,knowledge:v.knowledge});projectEcology(view);}
  return view;
}
/** Land nobody has seen is not simulated. When someone first gets there it is given
 * the past it must have had: same weather, no people. */
function reach(world,n,scout){
  const s=world.valleys,known=valleyRecord(world,n);if(known)return known;
  const today=world.ecology.day,from=Math.max(0,today-R.spinUpDays),home=world.cells.find(c=>c.river);
  const v={n,firstSeenDay:today,foundedDay:null,source:{river:{...home.river,inflowL:0,outflowL:0,consumedL:0},supplies:{...home.supplies,drinkingWaterL:1}},ecology:null,agriculture:initialAgriculture(),knowledge:{...initialKnowledge(true),day:today}};
  const kept={ecology:world.ecology,knowledge:world.knowledge,cells:world.cells,climate:world.climate,humans:world.humans,here:s.here};
  const log=s.climates;let at=0;
  try{
    s.here=n;world.humans=[scout];world.ecology=null;world.ecology=v.ecology=initialEcology(world,{refined:true});world.knowledge=v.knowledge;
    const e=v.ecology;e.day=from;
    while(e.day<today){while(at+1<log.length&&log[at+1].day<=e.day+1)at++;const {day,...climate}=log[at];world.climate=climate;advanceEnvironment(world);}
    e.lastDay={energyDemandKcal:0,energyIntakeKcal:0,shortfalls:0};
    e.observed[e.patches[0].id]=patchImpression(world.seed,scout.id,today,e.patches[0],0,lookSpread(R.lookHours));
  }finally{s.here=kept.here;Object.assign(world,{ecology:kept.ecology,knowledge:kept.knowledge,cells:kept.cells,climate:kept.climate,humans:kept.humans});}
  s.list.push(v);s.list.sort((a,b)=>a.n-b.n);return v;
}
// Everybody, also while one valley is the world here.
const livingAt=(world,n)=>(world.valleys.entered?.humans??world.humans).filter(h=>h.valley===n&&isAlive(h));

const spare=(world,h)=>workCapacity(world,h)-h.subsistence.workHours-h.subsistence.travelHours-2*travelToCamp(world,h);
/** Grown, well and not close to giving birth: could make the trip some day soon. */
export const fitToTravel=(world,h)=>isAlive(h)&&age(world,h)>=18&&h.biology.health>=R.minHealth&&!isSymptomatic(h)&&!(h.demography.pregnancy&&h.demography.pregnancy.dueDay-world.ecology.day<R.dueSoonDays);
const canGo=(world,h)=>!h.target&&h.needs.intent==='auto'&&fitToTravel(world,h);
const hasTime=(world,h)=>spare(world,h)>=tripHours+R.lookHours;
/** One paid day trip. The visitor walks a few places near the stream and brings
 * back an estimate and a head count, which the whole camp then talks about. */
export function visitValley(world,h,n){
  const s=world.valleys,here=s?.here;
  if(!s||!world.humans.includes(h)||Math.abs(n-here)!==1||!canGo(world,h)||!hasTime(world,h))return null;
  h.subsistence.travelHours+=tripHours;h.subsistence.workHours+=R.lookHours;s.visits++;
  const e=n===0?s.entered?.ecology??world.ecology:reach(world,n,h).ecology,day=world.ecology.day;
  let plants=0,area=0;
  for(const [i,p] of e.patches.slice(0,R.lookPatches).entries()){plants+=patchImpression(world.seed,h.id,day,p,500+i,lookSpread(R.lookHours/R.lookPatches)).wildKg;area+=p.landM2;}
  const met=livingAt(world,n);
  if(world.regionalPsychology){
    exchangeNews(world,here,n,s.entered?.humans??world.humans);
    const close=o=>h.mind.ties[o.id]?.attachment??0;for(const o of [...met].sort((a,b)=>close(b)-close(a)||byId(a,b)).slice(0,3)){const q=world.minds.quarrels;meet(world,h,o);const quarrel=world.minds.quarrels>q;visited(world,h,o,quarrel,liking(world,h,o)>0);visited(world,o,h,quarrel,liking(world,o,h)>0);}
    for(const o of met)if(h.mind.ties[o.id])h.mind.ties[o.id].at=n;
    for(const o of met)if(o.mind.ties[h.id])o.mind.ties[h.id].at=here;
  }
  const seen={day,plantsM2:plants/area,people:met.length};
  (s.news[here]??={})[n]=seen;return {...seen,met};
}
/** A person with the children who depend on them and whoever shares those children. */
function household(world,h){
  const young=world.humans.filter(c=>isAlive(c)&&age(world,c)<18),unit=new Set([h]),queue=[h];
  while(queue.length){
    const p=queue.pop();
    for(const c of young){
      if(!unit.has(c)&&c.demography.parentIds.includes(p.id)){unit.add(c);for(const id of c.demography.parentIds){const o=world.humans.find(x=>x.id===id&&isAlive(x));if(o&&!unit.has(o)){unit.add(o);queue.push(o);}}}
    }
  }
  return [...unit].sort(byId);
}
const leaving=world=>new Set(world.valleys.moving.flatMap(m=>m.ids));
/** Called once a day in each valley, before gathering. Mostly does nothing. */
export function considerValleys(world){
  const s=world.valleys;if(!s||world.sensitivity?.valleys===false)return;
  const e=world.ecology,here=s.here,day=e.day,sides=[here-1,here+1],news=s.news[here]??{};
  const usual=e.lastDay&&e.lastDay.energyDemandKcal>0;if(!usual)return;
  const adults=world.humans.filter(h=>canGo(world,h)).sort(byId);
  let doubters=[];
  // Phase I: someone who took the assistant's advice to look goes when they have a free day.
  if(world.regionalAdvice)for(const h of adults){const p=planOf(world,h,'scout');if(p&&sides.includes(p.to)&&hasTime(world,h)&&visitValley(world,h,p.to))looked(world,h,prospect(world,p.to)>1);}
  // Nobody looks past the valley's edge while there is still ground here unseen.
  if(day%R.considerEveryDays===0&&adults.length&&e.knownPatches.length===e.patches.length){
    const census=householdCensus(world),projections=new Map(),view=h=>{if(!projections.has(h.clanId))projections.set(h.clanId,householdProjection(world,h.clanId,census));return childOutlook(world,h,projections.get(h.clanId));};
    // Only people who have seen a whole year here and doubt that this land can carry them look elsewhere.
    doubters=adults.filter(h=>{const o=view(h);return h.outlook.land.last!==null&&o.landSecurity!==null&&o.landSecurity<o.needed;}).sort((a,b)=>a.outlook.caution-b.outlook.caution||byId(a,b));
    if(doubters.length){
      const unseen=sides.filter(n=>!news[n]||day-news[n].day>=R.staleDays).sort((a,b)=>(news[a]?.day??-1)-(news[b]?.day??-1)||Math.abs(a)-Math.abs(b)||b-a)[0];
      if(unseen!==undefined){const scout=doubters.find(h=>hasTime(world,h));if(scout)visitValley(world,scout,unseen);}
      if(day%365>=R.setOutFirst&&day%365<=R.setOutLast)chooseToMove(world,doubters);
    }
  }
  if(world.regionalAdvice&&day%R.considerEveryDays===0&&day%365>=R.setOutFirst&&day%365<=R.setOutLast)for(const n of sides){
    const movers=adults.filter(h=>planOf(world,h,'move')?.to===n);if(movers.length)chooseToMove(world,[...new Set([...movers,...doubters])],n);
  }
  // The last grown person in a camp goes to live with people they know next door.
  if(day%R.considerEveryDays===0&&adults.length===1&&world.humans.filter(h=>isAlive(h)&&age(world,h)>=18).length===1&&!s.moving.some(m=>m.from===here)){
    const n=sides.filter(n=>news[n]?.people>0).sort((a,b)=>news[b].people-news[a].people||b-a)[0],h=adults[0];
    if(n!==undefined&&visitValley(world,h,n)?.met.length)s.moving.push({from:here,to:n,ids:household(world,h).map(x=>x.id)});
  }
  // Phase H: someone lonely goes to see the person they miss, and may stay with them.
  if(world.regionalPsychology)for(const h of adults)if(day%R.partnerEveryDays===Number(h.id.split(':')[1])%R.partnerEveryDays&&!leaving(world).has(h.id)&&household(world,h).length===1){
    const who=misses(world,h);if(who&&visitValley(world,h,who.at)?.met.some(o=>o.id===who.id)){s.moving.push({from:here,to:who.at,ids:[h.id]});world.minds.reunions++;}
  }
  if(!world.population.enabledReproduction)return;
  const going=leaving(world);
  for(const h of adults)if(day%R.partnerEveryDays===Number(h.id.split(':')[1])%R.partnerEveryDays&&!going.has(h.id)&&seeksPartner(world,h)){
    const n=sides.filter(n=>s.news[here]?.[n]?.people>0).sort((a,b)=>s.news[here][b].people-s.news[here][a].people||b-a)[0];
    if(n===undefined)continue;
    const visit=visitValley(world,h,n);if(visit?.met.some(o=>couldPair(world,h,o)))s.moving.push({from:here,to:n,ids:[h.id]});
  }
}
const couldPair=(world,a,b)=>{
  const ok=h=>{const y=age(world,h);return y>=18&&h.demography.wantsChild&&y<=(h.demography.role==='gestational'?45:65);};
  return a!==b&&ok(a)&&ok(b)&&a.demography.role!==b.demography.role&&!kin(a,b)&&(!world.regionalPsychology||inclination(world,a,b)>0&&inclination(world,b,a)>0);
};
const seeksPartner=(world,h)=>h.demography.wantsChild&&age(world,h)<=(h.demography.role==='gestational'?45:65)&&!h.demography.pregnancy&&!world.humans.some(o=>isAlive(o)&&couldPair(world,h,o))&&household(world,h).length===1;
/** Food plants per m² as this camp remembers its own valley. People judge land by
 * what grows on it, not by the ripe food left standing: a place just picked over
 * fills again, and anyone who lives by gathering knows that. */
function rememberedPlants(world){
  const e=world.ecology;let kg=0,area=0;
  for(const p of e.patches){const seen=e.observed[p.id];if(seen&&seen.wildKg!==null){kg+=seen.wildKg;area+=p.landM2;}}
  return area?kg/area:0;
}
/** What moving next door would mean for one more person's share of the plants, against
 * staying, as far as this camp knows; null if nobody has looked. */
export function prospect(world,n){
  const seen=world.valleys.news[world.valleys.here]?.[n],plants=rememberedPlants(world);if(!seen||!(plants>0))return null;
  return seen.plantsM2/(seen.people+1)/(plants/Math.max(1,world.humans.filter(isAlive).length));
}
/** Every adult weighs their own likely share there against their share here, given
 * who has already said they will go. The first to go make staying better for the
 * rest, so a camp divides rather than emptying. Parents of a child under 18 go
 * together or not at all. */
function chooseToMove(world,doubters,only=null){
  const s=world.valleys,here=s.here,day=world.ecology.day,news=s.news[here]??{},plantsHere=rememberedPlants(world),living=world.humans.filter(isAlive).length;
  const choices=(only===null?[here-1,here+1]:[only]).filter(n=>news[n]&&day-news[n].day<=R.forgetDays).sort((a,b)=>news[b].plantsM2/(news[b].people+1)-news[a].plantsM2/(news[a].people+1)||b-a);
  if(!choices.length||!(plantsHere>0))return;
  const n=choices[0],there=news[n].plantsM2,going=leaving(world),party=new Set(),willing=new Set(doubters);
  let adults=0;
  for(const h of doubters){
    if(party.has(h)||going.has(h.id))continue;
    const unit=household(world,h),grown=unit.filter(x=>age(world,x)>=18);
    if(unit.some(x=>going.has(x.id)||party.has(x))||!grown.every(x=>willing.has(x)))continue;
    const share=there/(news[n].people+party.size+unit.length),now=plantsHere/Math.max(1,living-party.size);
    if(!grown.every(x=>share>now*(1+Math.max(moveFloor(world,x,n),adviceMargin(world,x,n)+R.baseMargin+R.cautionMargin*x.outlook.caution+pullToStay(world,x,(id,t)=>t.at===n||going.has(id)||[...party,...unit].some(p=>p.id===id),news[n].people>0)))))continue;
    for(const x of unit)party.add(x);adults+=grown.length;
  }
  if(adults>=(news[n].people>0?1:R.minPioneers))s.moving.push({from:here,to:n,ids:[...party].sort(byId).map(h=>h.id)});
}
/** Free ground by the camp, nearest first, on a fixed search lattice. */
function placesFor(world,there,count){
  const spots=[],places=[];
  for(let i=0;i<40;i++)for(let j=0;j<40;j++)spots.push({x:i*.3,z:j*.3});
  spots.sort((a,b)=>hypot(a.x-.6,a.z-.6)-hypot(b.x-.6,b.z-.6)||a.x-b.x||a.z-b.z);
  const near=there.filter(isAlive).map(h=>h.position);
  for(const p of spots){if(places.length>=count)break;if([...near,...places].every(o=>hypot(o.x-p.x,o.z-p.z)>=.28)&&validCenter(world,p,.135))places.push(p);}
  return places.length===count?places:null;
}
/** What a camp knew about its valley goes when the last person who lived there goes.
 * Whoever settles the place next starts from the ground around the stream. */
function forgetPlace(world,n,first){
  withValley(world,n,()=>{
    const e=world.ecology,k=world.knowledge,p=e.patches[0];
    e.knownPatches=[p.id];e.observed={[p.id]:patchImpression(world.seed,first.id,e.day,p,0,lookSpread(R.lookHours))};
    if(k.tendingTrial){k.tendingTrial=null;k.craftTrials['wild-tending'].abandoned++;}
    k.tended={};delete world.valleys.news[n];
  });
}
/** Morning after the decision: the party walks over with what it can carry. Food is
 * taken from the old store and put in the new one, kilogram for kilogram. */
export function setOut(world,emit){
  const s=world.valleys,moves=s.moving,journeys=new Map();s.moving=[];
  for(const m of moves){
    const party=m.ids.map(id=>world.humans.find(h=>h.id===id)).filter(h=>h&&isAlive(h)&&h.valley===m.from),adults=party.filter(h=>age(world,h)>=18);
    if(!adults.length||!m.ids.every(id=>party.some(h=>h.id===id)))continue; // someone died overnight: they stay and think again
    const to=valleyRecord(world,m.to)?.ecology??(m.to===0?world.ecology:null),from=valleyRecord(world,m.from)?.ecology??world.ecology;if(!to)continue;
    // Eligibility may have changed since yesterday's choice (illness, a birth,
    // another commitment). Do not take food or move anyone until the whole party
    // and household are revalidated in their source valley.
    const ids=new Set(m.ids),left=residents(world,m.from).filter(isAlive),there=residents(world,m.to);
    const ready=withValley(world,m.from,()=>{
      if(!adults.every(h=>canGo(world,h)&&physicalWorkCapacity(world,h)>=tripHours/2))return false;
      const required=new Set(adults.flatMap(h=>household(world,h).map(x=>x.id)));
      return required.size===party.length&&[...required].every(id=>ids.has(id));
    });
    if(!ready)continue;
    const places=placesFor(world,there,party.length);if(!places)continue;
    withValley(world,m.from,()=>{for(const h of party){abandonKnowledgeTrial(world,h);const f=h.learning.field;h.learning.field=f.sownDay===null||f.sownDay===world.ecology.farming.sownDay?{...f,sownDay:null,close:false,seen:null}:fieldMemory(world,h);}});
    if(!there.some(isAlive))forgetPlace(world,m.to,adults[0]);
    const stock=Object.values(from.store).reduce((a,b)=>a+b,0),take=Math.min(R.carryKg*adults.length,stock*party.length/left.length,storeRoom(to));
    if(stock>0&&take>0){for(const k of Object.keys(from.store)){const kg=from.store[k]*take/stock;from.store[k]=Math.max(0,from.store[k]-kg);to.store[k]+=kg;from.ledger.departedKg+=kg;to.ledger.arrivedKg+=kg;}}
    party.forEach((h,i)=>{
      if(world.regionalBalance)journeys.set(h.id,tripHours/2);
      h.valley=m.to;h.position={...places[i]};h.target=null;h.subsistence.lastPatchId=null;
      h.outlook.land={elapsed:0,visits:0,sum:0,last:null,trend:null};h.outlook.crop={today:0,now:0,last:0,previous:0}; // the old field stays behind
    });
    noteMove(world,party,m.from,m.to);
    const day=world.ecology.day,v=valleyRecord(world,m.to),plants=n=>withValley(world,n,()=>rememberedPlants(world));
    const founded=v&&v.foundedDay===null;if(founded)v.foundedDay=day;
    (s.news[m.to]??={})[m.from]={day,plantsM2:plants(m.from),people:people(world,m.from)};
    (s.news[m.from]??={})[m.to]={day,plantsM2:s.news[m.from]?.[m.to]?.plantsM2??0,people:people(world,m.to)};
    s.moves+=party.length;emit(world,founded?'camp.founded':'camp.joined',{valley:m.to,from:m.from,people:party.length});
  }
  return journeys;
}
/** Remember climate changes, so land reached later has had the same weather. */
export function noteClimate(world){
  const log=world.valleys.climates,last=log.at(-1),c=world.climate;
  if(Object.keys(c).some(k=>c[k]!==last[k]))log.push({day:world.ecology.day+1,...c});
}
export function validValleys(world){
  const s=world.valleys;if(!world.regionalLearning)return s===null&&world.humans.every(h=>h.valley===undefined);
  if(!s||s.here!==0||!Array.isArray(s.list)||!Array.isArray(s.moving)||!s.news||!Array.isArray(s.climates)||!s.climates.length||!int(s.visits)||s.visits<0||!int(s.moves)||s.moves<0)return false;
  const day=world.ecology.day,numbers=new Set([0]),nn=v=>Number.isFinite(v)&&v>=0;
  for(const [i,v] of s.list.entries()){
    if(!int(v.n)||v.n===0||numbers.has(v.n)||i&&s.list[i-1].n>=v.n||!int(v.firstSeenDay)||v.firstSeenDay<0||v.firstSeenDay>day||!(v.foundedDay===null||int(v.foundedDay)&&v.foundedDay>=v.firstSeenDay&&v.foundedDay<=day)||!v.source?.river||!v.source.supplies||!v.ecology||!v.agriculture||!v.knowledge)return false;
    numbers.add(v.n);
  }
  let last=-1;for(const c of s.climates){if(!int(c.day)||c.day<=last||!['temperatureC','rainMmPerHour','sunlight'].every(k=>Number.isFinite(c[k])))return false;last=c.day;}
  if(!world.humans.every(h=>numbers.has(h.valley)&&(h.valley===0||valleyRecord(world,h.valley).foundedDay!==null)))return false;
  if(!Object.entries(s.news).every(([a,b])=>numbers.has(Number(a))&&Object.entries(b).every(([n,x])=>numbers.has(Number(n))&&Math.abs(n-a)===1&&int(x.day)&&x.day<=day&&nn(x.plantsM2)&&int(x.people)&&x.people>=0)))return false;
  const ids=new Set(world.humans.map(h=>h.id)),used=new Set();
  return s.moving.every(m=>numbers.has(m.from)&&numbers.has(m.to)&&Math.abs(m.from-m.to)===1&&Array.isArray(m.ids)&&m.ids.length>0&&m.ids.every(id=>ids.has(id)&&!used.has(id)&&used.add(id)));
}
/** One line per camp for the interface. */
export function campOverview(world){
  if(!world.valleys)return [];
  return [{n:0,foundedDay:0},...world.valleys.list].map(v=>({n:v.n,foundedDay:v.foundedDay,firstSeenDay:v.firstSeenDay??0,people:people(world,v.n),foodKg:Object.values((v.n===0?world:v).ecology.store).reduce((a,b)=>a+b,0)}));
}
export const valleyName=n=>n===0?'Founding valley':(n>0?'Valley '+n+' east':'Valley '+-n+' west');
