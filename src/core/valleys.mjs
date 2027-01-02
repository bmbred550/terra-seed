import {activeCompact,closeMandate,INSTITUTION_RULES,openOutreach} from './institutions.mjs';
import {WATER_RULES,waterSight,waterOutlook,validWaterSight} from './resilience.mjs';
import {exchangeQuote,matchExchange,freshQuote,EXCHANGE_RULES,needsAid} from './exchange.mjs';
import {noteTribeMove,coordinationMargin,curiousToVisit,considerAffiliations,TRIBE_RULES} from './tribes.mjs';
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
import {noteTechnologyVisit} from './technology.mjs';
import {initialYieldEvidence} from './food-forecast.mjs';
import {hypot} from './dmath.mjs';
import {geographyAt,VALLEY_SPAN,regionalProfile} from './geography.mjs';
import {HEX_WIDTH_M,validCenter,coordinate} from './grid.mjs';
import {isStreamCoordinate} from './hydrology.mjs';
import {initialEcology,advanceEnvironment,projectEcology,storeRoom,FOOD_TYPES,SMALL_ANIMAL_EDIBLE_DRY_KG} from './ecology.mjs';
import {isAlive,NUTRITION_RULES} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {ageYears} from './life-events.mjs';
import {initialKnowledge} from './knowledge-state.mjs';
import {abandonKnowledgeTrial} from './knowledge.mjs';
import {initialAgriculture} from './agriculture.mjs';
import {fieldMemory,patchImpression,lookSpread} from './observation.mjs';
import {childOutlook,householdCensus,householdProjection} from './household.mjs';
import {workCapacity,physicalWorkCapacity,travelToCamp,needsFor,knownWildFood,wholeMeals} from './subsistence.mjs';
import {kin} from './population.mjs';
import {visited} from './culture.mjs';
import {adviceMargin,moveFloor,planOf,looked} from './advice.mjs';
import {tieTo,liking,exchangeNews,inclination,noteMove,meet,misses,pullToStay,hosted,knownIn} from './mind.mjs';
import {policyFor} from './governance.mjs';
import {seasonalOutlook,enactedPolicy} from './strategy.mjs';

export const VALLEY_RULES=Object.freeze({
  widthM:VALLEY_SPAN*HEX_WIDTH_M,walkMetresHour:1400,lookHours:2,lookPatches:3,
  contactRange:2,considerEveryDays:30,partnerEveryDays:180,staleDays:365,forgetDays:730,
  setOutFirst:60,setOutLast:200, // people know when the lean season is
  baseMargin:.25,cautionMargin:2,minPioneers:3,carryKg:8,minHealth:60,dueSoonDays:60,
  spinUpDays:3650,
  // v0.15.0: leaving because food runs out. Days of food still seen around, how often a
  // worried camp weighs it, how fresh a look must be, and how well a person must be.
  lowFoodDays:45,hungerEveryDays:5,hungerNewsDays:60,hungerLookDays:20,hungryHealth:25,hungerMargin:.25
});
const range=w=>w.regionalSettlement?3:w.regionalContact?2:1;
const R=VALLEY_RULES,byId=(a,b)=>Number(a.id.split(':')[1])-Number(b.id.split(':')[1]);
const int=v=>Number.isSafeInteger(v),age=(world,h)=>ageYears(h,world.tick)??30;
const tripHours=2*R.widthM/R.walkMetresHour;
export const initialValleys=(climate,contact=false,settlement=false)=>({here:0,list:[],moving:[],news:{},climates:[{day:0,...climate}],visits:0,moves:0,...(contact?{longVisits:0,longMoves:0}:{}),...(settlement?{threeValleyVisits:0}:{})});
export const valleyRecord=(world,n)=>world.valleys?.list.find(v=>v.n===n)??null;
export const residents=(world,n)=>world.valleys?world.humans.filter(h=>h.valley===n):world.humans;
const people=(world,n)=>residents(world,n).filter(isAlive).length;

// The detailed ground of a valley follows from its position and its ecology, so it
// is rebuilt when needed and never saved. Only the stream source has its own state.
const ground=new WeakMap();
function cellsOf(world,v){
  const home=world.cells,known=ground.get(v);if(known?.length===home.length)return known;
  const cells=home.map(c=>{
    const {q,r}=coordinate(c),g=geographyAt(world,q,r,v.n),stream=isStreamCoordinate(q,r,world,v.n);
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
    e.lastDay=today>0?{energyDemandKcal:0,energyIntakeKcal:0,shortfalls:0}:null;
    e.observed[e.patches[0].id]=patchImpression(world.seed,scout.id,today,e.patches[0],0,lookSpread(R.lookHours));
  }finally{s.here=kept.here;Object.assign(world,{ecology:kept.ecology,knowledge:kept.knowledge,cells:kept.cells,climate:kept.climate,humans:kept.humans});}
  s.list.push(v);s.list.sort((a,b)=>a.n-b.n);return v;
}
/** A founding population occupies its own actual ground from day zero.
 * No route or other camp memory is created for any resident. */
export function foundValley(world,n,founder){
  if(world.tick!==0||!world.regionalTribes||!Number.isSafeInteger(n)||n===0||valleyRecord(world,n))throw new RangeError('Invalid founding valley');
  const v=reach(world,n,founder);v.foundedDay=0;return v;
}
// Everybody, also while one valley is the world here.
const livingAt=(world,n)=>(world.valleys.entered?.humans??world.humans).filter(h=>h.valley===n&&isAlive(h));

const spare=(world,h)=>workCapacity(world,h)-h.subsistence.workHours-h.subsistence.travelHours-2*travelToCamp(world,h);
/** Grown, well and not close to giving birth: could make the trip some day soon. */
export const fitToTravel=(world,h)=>isAlive(h)&&age(world,h)>=18&&h.biology.health>=R.minHealth&&!isSymptomatic(h)&&!(h.demography.pregnancy&&h.demography.pregnancy.dueDay-world.ecology.day<R.dueSoonDays);
const canGo=(world,h)=>!h.target&&h.needs.intent==='auto'&&fitToTravel(world,h);
/** Hunger weakens people before it kills them. Someone too unwell for an ordinary
 * trip may still get up and walk an hour to the next valley to eat. */
const canFlee=(world,h)=>!h.target&&h.needs.intent==='auto'&&isAlive(h)&&age(world,h)>=18&&h.biology.health>=R.hungryHealth;
const richKcal=p=>p.seedKg*FOOD_TYPES.seed.kcal+p.herbivores*SMALL_ANIMAL_EDIBLE_DRY_KG*FOOD_TYPES.meat.kcal;
const knownMeals=world=>{const k=knownWildFood(world);return {areaM2:k.areaM2,kcal:wholeMeals(k.rootKcal,k.kcal-k.rootKcal)};};
const hasTime=(world,h,distance=1)=>spare(world,h)>=distance*tripHours+R.lookHours;
const fresh=(record,day)=>record&&day-record.day<=R.forgetDays;
/** A two-step journey requires a remembered intermediate valley, not a global map. */
function routeKnown(world,from,to,day=world.ecology.day){
  const distance=Math.abs(to-from);
  return int(from)&&int(to)&&distance>0&&distance<=range(world)&&
    (distance===1||Array.from({length:distance-1},(_,i)=>from+(i+1)*Math.sign(to-from)).every(n=>fresh(world.valleys.news[from]?.[n],day)));
}
function fedForVisit(world,h){
  const req=needsFor(h,world.tick),s=h.subsistence;
  return s.energyKcal>=.95*req.energyKcal&&s.waterL>=.95*req.waterL;
}
/** One paid day trip; social visits follow the day's actual food and water. */
export function visitValley(world,h,n,{social=false,seekId=null,fleeing=false,purpose=null}={}){
  const s=world.valleys,here=s?.here,distance=Math.abs(n-here);
  if(!s||!world.humans.includes(h)||world.regionalContact&&h.valley!==here||!routeKnown(world,here,n)||distance>1&&!social||!(fleeing&&world.regionalRebalance?canFlee:canGo)(world,h)||!hasTime(world,h,distance)||world.regionalContact&&social&&!fedForVisit(world,h))return null;
  if(world.regionalNeighbours&&social&&!seekId)seekId=knownIn(world,h,n);
  h.subsistence.travelHours+=distance*tripHours;h.subsistence.workHours+=R.lookHours;s.visits++;
  if(distance>1)s.longVisits++;if(distance===3)s.threeValleyVisits++;
  const e=n===0?s.entered?.ecology??world.ecology:reach(world,n,h).ecology,day=world.ecology.day;
  let plants=0,roots=0,rich=0,area=0;
  for(const [i,p] of e.patches.slice(0,R.lookPatches).entries()){const look=patchImpression(world.seed,h.id,day,p,500+i,lookSpread(R.lookHours/R.lookPatches));plants+=look.wildKg;roots+=look.rootKg*FOOD_TYPES.root.kcal;rich+=richKcal(look);area+=p.landM2;}
  const present=livingAt(world,n),close=o=>h.mind?.ties[o.id]?.attachment??0;
  let met=present;
  if(world.regionalContact){
    // Rotate encounter opportunities; a known person explicitly sought comes first.
    const sorted=[...present].sort(byId),offset=sorted.length?(Math.floor(day/R.partnerEveryDays)+Number(h.id.split(':')[1]))%sorted.length:0;
    met=[...sorted.slice(offset),...sorted.slice(0,offset)].sort((a,b)=>Number(b.id===seekId)-Number(a.id===seekId)).slice(0,3);
  }
  if(world.regionalTribes&&!social)met=[]; // paid distant sighting, not a conversation
  if(world.regionalPsychology&&(!world.regionalTribes||met.length)){
    exchangeNews(world,here,n,s.entered?.humans??world.humans);
    const conversations=world.regionalContact?met:[...met].sort((a,b)=>close(b)-close(a)||byId(a,b)).slice(0,3);
    for(const o of conversations){const q=world.minds.quarrels;meet(world,h,o);const quarrel=world.minds.quarrels>q;visited(world,h,o,quarrel,liking(world,h,o)>0);visited(world,o,h,quarrel,liking(world,o,h)>0);if(!quarrel)hosted(world,h,o);}
    for(const o of met)if(h.mind.ties[o.id])h.mind.ties[o.id].at=n;
    for(const o of met)if(o.mind.ties[h.id])o.mind.ties[h.id].at=here;
  }
  if(world.regionalTechnology&&social)for(const o of met)noteTechnologyVisit(world,h,o,here,n,purpose);
  const seen={day,plantsM2:plants/area,people:present.length,...(world.regionalRebalance?{foodM2:wholeMeals(roots,rich)/area}:{}),...(world.regionalResilience?{water:waterSight(world,h,e)}:{})};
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
  if(world.regionalResilience)considerWater(world);
  if(world.regionalRebalance)considerHunger(world);
  let doubters=[];
  if(world.strategy&&day%R.considerEveryDays===0){
    const outlook=seasonalOutlook(world),volunteers=adults.filter(h=>policyFor(world,h)==='relocate');
    if(volunteers.length&&outlook.reserveDays<outlook.targetDays&&day%365>=R.setOutFirst&&day%365<=R.setOutLast){
      const found=sides.filter(n=>news[n]&&day-news[n].day<=90).sort((a,b)=>news[b].plantsM2/(news[b].people+1)-news[a].plantsM2/(news[a].people+1)||a-b)[0];
      if(found!==undefined)chooseToMove(world,volunteers,found);
    }
  }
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
  if(world.regionalContact)return;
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
/** Social travel is discretionary, bounded to one trip per actor on a scheduled day.
 * Discovering a new camp is not equivalent to knowing or consenting to a partner. */
export function considerContacts(world){
  const s=world.valleys;if(!world.regionalContact||!s||world.sensitivity?.valleys===false)return;
  const here=s.here,day=world.ecology.day,news=s.news[here]??{},adults=world.humans.filter(h=>isAlive(h)&&age(world,h)>=18).sort(byId),going=leaving(world);
  const rank=n=>fresh(news[n],day)&&news[n].people>0&&day-news[n].day>=R.partnerEveryDays?0:!news[n]?1:day-news[n].day>=R.staleDays?2:news[n].people>0?3:4;
  for(const h of adults){
    const last=adults.length===1&&day%R.considerEveryDays===0;
    if(going.has(h.id)||!canGo(world,h)||!fedForVisit(world,h)||!last&&day%R.partnerEveryDays!==Number(h.id.split(':')[1])%R.partnerEveryDays)continue;
    const unit=household(world,h),who=unit.length===1?misses(world,h):null,partner=world.population.enabledReproduction&&seeksPartner(world,h);
    if(!last&&!who&&!partner)continue;
    const candidates=Array.from({length:2*range(world)+1},(_,i)=>here+i-range(world)).filter(n=>routeKnown(world,here,n)&&hasTime(world,h,Math.abs(n-here)));
    candidates.sort((a,b)=>Number(b===who?.at)-Number(a===who?.at)||rank(a)-rank(b)||Math.abs(a-here)-Math.abs(b-here)||(news[a]?.day??-1)-(news[b]?.day??-1)||b-a);
    const n=candidates[0];if(n===undefined)continue;
    const visit=visitValley(world,h,n,{social:true,seekId:who?.id});if(!visit)continue;
    const reunion=who&&visit.met.some(o=>o.id===who.id);
    if(Math.abs(n-here)<=2&&visit.met.length&&(last||reunion||partner&&visit.met.some(o=>couldPair(world,h,o)))){
      s.moving.push({from:here,to:n,ids:unit.map(x=>x.id)});
      for(const o of unit)going.add(o.id);
      if(reunion)world.minds.reunions++;
    }
  }
}
/** A craft-oriented visit may be chosen when local tools or expertise are
 * scarce and a previously observed inhabited camp is within the paid route.
 * No destination inventory or skill is consulted before travel. */
export function considerTechnologyContacts(world){
  const s=world.valleys;if(!world.regionalTechnology||world.sensitivity?.valleys===false)return;
  const day=world.ecology.day,here=s.here,t=world.ecology.technology;
  const cadence=world.regionalExchange?EXCHANGE_RULES.visitEveryDays:90;
  if(day%cadence!==((Math.abs(here)*13)%cadence))return;
  const quote=world.regionalExchange?exchangeQuote(world,world.ecology,world.humans):null;
  const exchangeInterest=quote&&Object.keys(world.ecology.exchange.quotes).some(n=>{
    const other=freshQuote(world.ecology,Number(n),day);return other&&matchExchange(quote,other);
  });
  const missing=Object.entries(t.counts).some(([id,c])=>!id.startsWith('design:')&&!c.holders)||t.goods.length<3||Object.values(t.stock).some(g=>g<200);
  if(!exchangeInterest&&(!missing||day%90!==((Math.abs(here)*13)%90)))return;
  const news=s.news[here]??{},matches=n=>{const o=quote&&freshQuote(world.ecology,n,day);return !!o&&!!matchExchange(quote,o);};
  const craftDay=missing&&day%90===((Math.abs(here)*13)%90);
  const dest=Object.keys(news).map(Number).filter(n=>n!==here&&news[n].people>0&&fresh(news[n],day)&&routeKnown(world,here,n)&&(craftDay||matches(n))).sort((a,b)=>Number(matches(b))-Number(matches(a))||Math.abs(a-here)-Math.abs(b-here)||news[a].day-news[b].day||a-b);
  if(!dest.length)return;
  const going=leaving(world);
  // Select one skilled or potentially interested adult, who can decline by
  // intent, health, food, a prior travel commitment, or scarce free hours.
  const people=world.humans.filter(h=>canGo(world,h)&&fedForVisit(world,h)&&!going.has(h.id)&&h.subsistence.travelHours<1&&(exchangeInterest||h.learning.study.plantHours>=30)).sort((a,b)=>b.technology.craftHours-a.technology.craftHours||byId(a,b));
  for(const h of people)for(const n of dest)if(hasTime(world,h,Math.abs(here-n))&&visitValley(world,h,n,{social:true}))return;
}

/** An earned social visit can also be motivated by curiosity and existing
 * contacts, not just a search for a partner. One candidate trip per camp slot. */
/** Seek a real conversation before a reserve crisis. No remote inventory
 * lookup: only previous paid quotes, sightings and one's living social ties. */
export function considerCompactContacts(w){
  if(!w.regionalInstitutions||w.sensitivity?.valleys===false)return false;
  const e=w.ecology,i=e.institution,here=w.valleys.here,day=e.day;
  if(day%7!==Math.abs(here)%7)return false;
  for(const [key,p] of Object.entries(i.pacts)){
    const n=Number(key);if(!activeCompact(p,day)||day-p.lastTradeDay<INSTITUTION_RULES.visitDays||p.lastVisitDay!==null&&day-p.lastVisitDay<INSTITUTION_RULES.visitDays||!routeKnown(w,here,n))continue;
    const h=w.humans.find(h=>h.id===p.delegate&&h.tribeId===p.tribe&&canGo(w,h)&&fedForVisit(w,h)&&!leaving(w).has(h.id));
    if(!h||!hasTime(w,h,Math.abs(n-here)))continue;
    const t=tieTo(w,h,p.other);if(!t||t.died!==null||t.trust<.2||t.fear>.5||t.resentment>.5)continue;
    const visit=visitValley(w,h,n,{social:true,seekId:p.other,purpose:'compact'});if(visit){p.lastVisitDay=day;i.visits++;openOutreach(w,'compact',h,n,visit.met);return true;}
  }
  return false;
}
export function considerAidContacts(w){
  if(!w.regionalCooperation||w.sensitivity?.valleys===false)return false;
  const e=w.ecology,s=w.valleys,here=s.here,day=e.day;
  const residents=w.humans.filter(isAlive),a=e.aid,news=s.news[here]??{};
  if(!residents.length||day%7!==Math.abs(here)%7||a.lastRequestDay!==null&&day-a.lastRequestDay<14||!needsAid(w,e,residents))return false;
  // A poor store alone is normal in foraging economies. First-hand shortage
  // or a signed outreach plan is also necessary before spending extra time.
  const pressure=residents.some(h=>h.outlook.shortage>.02||['outreach','seek-aid'].includes(policyFor(w,h)));
  if(!pressure)return false;
  const going=leaving(w);
  for(const h of residents.filter(h=>canGo(w,h)&&fedForVisit(w,h)&&!going.has(h.id)).sort((a,b)=>Number(policyFor(w,b)==='seek-aid')-Number(policyFor(w,a)==='seek-aid')||byId(a,b))){
    const candidates=Object.entries(news).map(([n,x])=>({n:Number(n),x})).filter(({n,x})=>x.people>0&&day-x.day<=90&&routeKnown(w,here,n)&&hasTime(w,h,Math.abs(n-here))).map(({n,x})=>{
      const quote=freshQuote(e,n,day),offer=!!quote?.offers.some(o=>o.key.startsWith('food:'));
      const contact=Object.entries(h.mind.ties).map(([id,t])=>({id,t:tieTo(w,h,id)})).filter(({t})=>t.at===n&&t.died===null&&t.trust>=.2&&t.fear<.5&&t.resentment<.5).sort((a,b)=>b.t.trust-a.t.trust||a.id.localeCompare(b.id,'en'))[0];
      return {n,offer,contact};
    }).filter(x=>x.offer||x.contact).sort((a,b)=>Number(b.offer)-Number(a.offer)||Math.abs(a.n-here)-Math.abs(b.n-here)||a.n-b.n);
    for(const c of candidates){const visit=visitValley(w,h,c.n,{social:true,seekId:c.contact?.id??null,purpose:w.regionalInstitutions?'aid':null});if(visit){
      a.requests++;a.lastRequestDay=day;openOutreach(w,'aid',h,c.n,visit.met);return true;
    }}
  }
  return false;
}
export function considerTribalContacts(world){
  if(!world.regionalTribes||world.sensitivity?.valleys===false)return;
  const s=world.valleys,here=s.here,day=world.ecology.day;
  if(day%TRIBE_RULES.contactEveryDays!==Math.abs(here*17)%TRIBE_RULES.contactEveryDays)return;
  const news=s.news[here]??{},going=leaving(world);
  const candidates=[here-1,here+1,here-2,here+2,...(world.regionalSettlement?[here-3,here+3]:[])].filter(n=>routeKnown(world,here,n)&&(!news[n]||day-news[n].day>=TRIBE_RULES.contactEveryDays&&(news[n].people>0||day-news[n].day>=R.staleDays)));
  candidates.sort((a,b)=>(news[a]?.day??-1)-(news[b]?.day??-1)||Math.abs(a-here)-Math.abs(b-here)||a-b);
  const adults=world.humans.filter(h=>canGo(world,h)&&fedForVisit(world,h)&&!going.has(h.id)&&h.subsistence.travelHours<1).sort(byId);
  // Somebody who knows a person there is the likelier one to go and see them.
  const first=n=>!world.regionalNeighbours?adults:[...adults].sort((a,b)=>Number(!!knownIn(world,b,n))-Number(!!knownIn(world,a,n))||byId(a,b));
  for(const n of candidates)for(const h of first(n))if(hasTime(world,h,Math.abs(n-here))&&curiousToVisit(world,h,n)&&visitValley(world,h,n,{social:true}))return;
}
/** Planned visits happen only after meals; ordinary visit/quote resolver
 * charges time, meets real people, and may fail or refuse trade. */
export function considerStrategicContacts(w){
  if(!w.strategy||w.sensitivity?.valleys===false)return;
  const s=w.valleys,e=w.ecology,here=s.here,day=e.day,news=s.news[here]??{};
  if(day%14!==Math.abs(here)%14)return;
  const outlook=seasonalOutlook(w),going=leaving(w);
  const candidates=w.humans.filter(h=>canGo(w,h)&&fedForVisit(w,h)&&!going.has(h.id)&&['outreach','relocate'].includes(policyFor(w,h))).sort(byId);
  for(const h of candidates){
    const policy=policyFor(w,h),localQuote=exchangeQuote(w,e,w.humans);
    const destinations=policy==='relocate'?[here-1,here+1]:Array.from({length:6},(_,i)=>here+(i<3?i-3:i-2)).filter(n=>routeKnown(w,here,n));
    const matched=n=>{const q=freshQuote(e,n,day);return q&&matchExchange(localQuote,q);};
    const ordered=destinations.filter(n=>routeKnown(w,here,n)&&hasTime(w,h,Math.abs(n-here))&&(policy==='relocate'?outlook.reserveDays<outlook.targetDays&&(!news[n]||day-news[n].day>=30):!!matched(n)||!news[n]||news[n].people>0&&day-news[n].day>=30))
      .sort((a,b)=>Number(!!matched(b))-Number(!!matched(a))||(news[a]?.day??-1)-(news[b]?.day??-1)||Math.abs(a-here)-Math.abs(b-here)||a-b);
    for(const n of ordered)if(visitValley(w,h,n,{social:true})){if(!w.regionalInstitutions||policy==='relocate')enactedPolicy(w,h,'outreach');return;}
  }
}
export function updateTribalAffiliations(world){considerAffiliations(world,household);}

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
  const choices=(only===null?[here-1,here+1]:[only]).filter(n=>news[n]&&day-news[n].day<=R.forgetDays&&(!world.regionalResilience||!news[n].water||day-news[n].water.day>WATER_RULES.newsDays||news[n].water.litres>=3*(news[n].people+1))).sort((a,b)=>news[b].plantsM2/(news[b].people+1)-news[a].plantsM2/(news[a].people+1)||b-a);
  if(!choices.length||!(plantsHere>0))return;
  const n=choices[0],there=news[n].plantsM2,going=leaving(world),party=new Set(),willing=new Set(doubters);
  let adults=0;
  for(const h of doubters){
    if(party.has(h)||going.has(h.id))continue;
    const unit=household(world,h),grown=unit.filter(x=>age(world,x)>=18);
    if(unit.some(x=>going.has(x.id)||party.has(x))||!grown.every(x=>willing.has(x)))continue;
    const share=there/(news[n].people+party.size+unit.length),now=plantsHere/Math.max(1,living-party.size);
    if(!grown.every(x=>share>now*(1+Math.max(moveFloor(world,x,n),adviceMargin(world,x,n)+coordinationMargin(world,x,party)+R.baseMargin+R.cautionMargin*x.outlook.caution+pullToStay(world,x,(id,t)=>t.at===n||going.has(id)||[...party,...unit].some(p=>p.id===id),news[n].people>0)))))continue;
    for(const x of unit)party.add(x);adults+=grown.length;
  }
  if(adults>=(news[n].people>0?1:R.minPioneers))s.moving.push({from:here,to:n,ids:[...party].sort(byId).map(h=>h.id)});
}
/** A declining local drinking source or unmet actual water need motivates
 * paid adjacent reconnaissance. The whole household compares recent news;
 * it cannot know remote supplies without a visitor. */
export function considerWater(world){
  const s=world.valleys,e=world.ecology,here=s.here,day=e.day;
  const going=leaving(world),living=world.humans.filter(h=>isAlive(h)&&!going.has(h.id));
  const demand=living.reduce((n,h)=>n+needsFor(h,world.tick).waterL,0);
  const outlook=waterOutlook(e,demand);
  const thirsty=h=>h.subsistence.waterL<.95*needsFor(h,world.tick).waterL;
  const urgent=living.some(thirsty);
  if(!demand||!outlook||!urgent&&!outlook.warning)return;
  const adults=living.filter(h=>urgent?canFlee(world,h):canGo(world,h)).sort(byId);
  if(!adults.length)return;
  const sides=[here-1,here+1],news=s.news[here]??{};
  // A visit is a real round trip and survey; at most one new water look/day.
  const stale=sides.filter(n=>!news[n]?.water||day-news[n].water.day>=WATER_RULES.lookDays).sort((a,b)=>(news[a]?.water?.day??-1)-(news[b]?.water?.day??-1)||a-b);
  if(stale.length){const h=adults.find(h=>hasTime(world,h));if(h)visitValley(world,h,stale[0],{fleeing:urgent});}
  const seen=s.news[here]??{},best=sides.filter(n=>seen[n]?.water&&day-seen[n].water.day<=WATER_RULES.newsDays&&seen[n].foodM2>0).sort((a,b)=>seen[b].water.litres/(seen[b].people+1)-seen[a].water.litres/(seen[a].people+1)||a-b)[0];
  if(best===undefined)return;
  const party=new Set(),willing=new Set(adults),water=seen[best].water.litres;
  for(const h of adults){
    if(party.has(h))continue;
    const unit=household(world,h),grown=unit.filter(x=>age(world,x)>=18);
    if(unit.some(x=>going.has(x.id)||party.has(x))||!grown.every(x=>willing.has(x)))continue;
    const unitDemand=unit.reduce((n,x)=>n+needsFor(x,world.tick).waterL,0);
    const partyDemand=[...party].reduce((n,x)=>n+needsFor(x,world.tick).waterL,0);
    const there=water/Math.max(1,3*seen[best].people+partyDemand+unitDemand);
    const now=outlook.expectedL/Math.max(1,demand-partyDemand);
    if(there<1||!grown.every(x=>there>now*(1+Math.max(0,WATER_RULES.margin+x.outlook.caution*.5+adviceMargin(world,x,best)+coordinationMargin(world,x,party)))))continue;
    for(const x of unit)party.add(x);
  }
  if(party.size)s.moving.push({from:here,to:best,ids:[...party].sort(byId).map(h=>h.id),water:true,...(urgent?{hunger:true}:{})});
}
/** v0.15.0. Long before a year has passed, anyone can see that the seeds, roots and
 * animals around the camp will not last. Someone who expects that, or is already
 * going hungry, looks over the ridge and may take their household there, at any time
 * of year. They compare the food they remember here with what somebody saw there,
 * each adult for themself; cautious people wait longer and some never go. Nothing is
 * known about a valley nobody from this camp has looked at. */
function considerHunger(world){
  const s=world.valleys,here=s.here,e=world.ecology,day=e.day;
  if(day%R.hungerEveryDays!==Math.abs(here)%R.hungerEveryDays)return;
  const going=leaving(world),living=world.humans.filter(h=>isAlive(h)&&!going.has(h.id)),demand=living.reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0);
  if(!demand)return;
  const all=knownWildFood(world),kept=k=>e.store[k]*FOOD_TYPES[k].kcal,roots=all.rootKcal+kept('root'),meals=wholeMeals(roots,all.kcal-all.rootKcal+Object.keys(e.store).reduce((n,k)=>n+(k==='root'?0:kept(k)),0)),days=meals/demand;
  const hungry=h=>{const n=h.biology.nutrition;return h.subsistence.energyKcal<.9*needsFor(h,world.tick).energyKcal&&n.energy>=1||Math.max(n.fat,n.protein)>=NUTRITION_RULES.fat.grace;};
  const worried=living.filter(h=>canFlee(world,h)&&(hungry(h)||days<R.lowFoodDays*(1.3-h.outlook.caution))).sort(byId);
  if(!worried.length)return;
  // While parts of this valley are unseen, an extra pair of eyes here comes first.
  const starving=worried.some(hungry);if(!starving&&e.knownPatches.length<e.patches.length)return;
  const news=s.news[here]??{},sides=[here-1,here+1],old=sides.filter(n=>!news[n]||news[n].foodM2===undefined||day-news[n].day>=R.hungerLookDays||world.regionalResilience&&(!news[n].water||day-news[n].water.day>=WATER_RULES.lookDays)).sort((a,b)=>(news[a]?.day??-1)-(news[b]?.day??-1)||b-a);
  for(const n of old){const scout=worried.find(h=>hasTime(world,h)&&visitValley(world,h,n,{fleeing:true}));if(!scout)break;}
  const around=meals/Math.max(1,all.areaM2),seen=s.news[here]??{};
  const best=sides.filter(n=>seen[n]?.foodM2!==undefined&&day-seen[n].day<=R.hungerNewsDays&&(!world.regionalResilience||seen[n].water&&day-seen[n].water.day<=WATER_RULES.newsDays&&seen[n].water.litres>=3*(seen[n].people+1))).sort((a,b)=>seen[b].foodM2/(seen[b].people+1)-seen[a].foodM2/(seen[a].people+1)||b-a)[0];
  if(best===undefined)return;
  const party=new Set(),willing=new Set(worried);
  for(const h of worried){
    if(party.has(h))continue;
    const unit=household(world,h),grown=unit.filter(x=>age(world,x)>=18);
    if(unit.some(x=>going.has(x.id)||party.has(x))||!grown.every(x=>willing.has(x)))continue;
    const there=seen[best].foodM2/(seen[best].people+party.size+unit.length),now=around/Math.max(1,living.length-party.size);
    if(world.regionalResilience&&seen[best].water.litres<3*(seen[best].people+party.size+unit.length))continue;
    if(grown.every(x=>there>now*(1+R.hungerMargin+R.cautionMargin*.5*x.outlook.caution+adviceMargin(world,x,best)+coordinationMargin(world,x,party))))for(const x of unit)party.add(x);
  }
  if(party.size)s.moving.push({from:here,to:best,ids:[...party].sort(byId).map(h=>h.id),hunger:true});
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
    k.tended={};if(world.regionalResilience){e.resilience.source=[];e.resilience.reaches={};}
    if(world.regionalRebalance&&e.exchange)e.exchange.quotes={}; // what strangers were told here is not ours
    if(world.regionalTechnology)e.technology.observed={};if(e.settlement){e.settlement.fishSeen={};e.settlement.roles={};}if(e.governance){closeMandate(world);e.governance.plan=null;e.governance.request=null;}if(world.regionalYield)e.yieldEvidence=initialYieldEvidence();delete world.valleys.news[n];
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
    const distance=Math.abs(m.to-m.from);
    if(m.water&&(!world.regionalResilience||distance!==1||!s.news[m.from]?.[m.to]?.water||world.ecology.day-s.news[m.from][m.to].water.day>WATER_RULES.newsDays))continue;
    if(distance>2||world.regionalContact&&(!routeKnown(world,m.from,m.to)||distance>1&&(!fresh(s.news[m.from]?.[m.to],world.ecology.day)||!livingAt(world,m.to).length)))continue;
    const ids=new Set(m.ids),left=residents(world,m.from).filter(isAlive),there=residents(world,m.to),wasEmpty=!there.some(isAlive);
    const ready=withValley(world,m.from,()=>{
      if(!adults.every(h=>(m.hunger?canFlee:canGo)(world,h)&&physicalWorkCapacity(world,h)>=distance*tripHours/2))return false;
      const required=new Set(adults.flatMap(h=>household(world,h).map(x=>x.id)));
      return required.size===party.length&&[...required].every(id=>ids.has(id));
    });
    if(!ready)continue;
    const places=placesFor(world,there,party.length);if(!places)continue;
    withValley(world,m.from,()=>{for(const h of party){abandonKnowledgeTrial(world,h);const f=h.learning.field;h.learning.field=f.sownDay===null||f.sownDay===world.ecology.farming.sownDay?{...f,sownDay:null,close:false,seen:null}:fieldMemory(world,h);}});
    if(world.strategy)withValley(world,m.from,()=>{const actor=adults.find(h=>policyFor(world,h)==='relocate'&&h.tribeId===world.strategy.tribe);if(actor)enactedPolicy(world,actor,'migration');});
    if(m.water)from.resilience.waterDepartures+=party.length;
    if(wasEmpty)forgetPlace(world,m.to,adults[0]);
    const stock=Object.values(from.store).reduce((a,b)=>a+b,0),take=Math.min(R.carryKg*adults.length,stock*party.length/left.length,storeRoom(to));
    if(stock>0&&take>0){for(const k of Object.keys(from.store)){const kg=from.store[k]*take/stock;from.store[k]=Math.max(0,from.store[k]-kg);to.store[k]+=kg;from.ledger.departedKg+=kg;to.ledger.arrivedKg+=kg;}}
    party.forEach((h,i)=>{
      if(world.regionalBalance)journeys.set(h.id,distance*tripHours/2);
      h.valley=m.to;if(world.regionalTribes)h.tribeResidenceDay=world.ecology.day;h.position={...places[i]};h.target=null;h.subsistence.lastPatchId=null;
      h.outlook.land={elapsed:0,visits:0,sum:0,last:null,trend:null};h.outlook.crop={today:0,now:0,last:0,previous:0}; // the old field stays behind
    });
    noteMove(world,party,m.from,m.to);noteTribeMove(world,party,m.to,wasEmpty);
    const day=world.ecology.day,v=valleyRecord(world,m.to),plants=n=>withValley(world,n,()=>rememberedPlants(world));
    const founded=v&&v.foundedDay===null;if(founded)v.foundedDay=day;
    if(distance>1){
      const mid=m.from+Math.sign(m.to-m.from),memory=s.news[m.from][mid];
      const reverse=s.news[m.to]??={};if(!reverse[mid]||reverse[mid].day<memory.day)reverse[mid]={...memory};
      s.longMoves+=party.length;
    }
    const priorWater=s.news[m.to]?.[m.from]?.water,originWater=from.resilience?.source.at(-1);
    const ripe=n=>world.regionalRebalance?{foodM2:withValley(world,n,()=>{const k=knownMeals(world);return k.areaM2?k.kcal/k.areaM2:0;})}:{};
    (s.news[m.to]??={})[m.from]={day,plantsM2:plants(m.from),people:people(world,m.from),...ripe(m.from),...(world.regionalResilience&&(originWater||priorWater)?{water:{...(originWater??priorWater)}}:{})};
    const before=s.news[m.from]?.[m.to];(s.news[m.from]??={})[m.to]={day,plantsM2:before?.plantsM2??0,people:people(world,m.to),...(world.regionalRebalance&&before?.foodM2!==undefined?{foodM2:before.foodM2}:{}),...(world.regionalResilience&&before?.water?{water:{...before.water}}:{})};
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
  if(world.regionalContact?(!int(s.longVisits)||s.longVisits<0||s.longVisits>s.visits||!int(s.longMoves)||s.longMoves<0||s.longMoves>s.moves):s.longVisits!==undefined||s.longMoves!==undefined)return false;
  if(world.regionalSettlement?(!int(s.threeValleyVisits)||s.threeValleyVisits<0||s.threeValleyVisits>s.longVisits):s.threeValleyVisits!==undefined)return false;
  const day=world.ecology.day,numbers=new Set([0]),nn=v=>Number.isFinite(v)&&v>=0;
  for(const [i,v] of s.list.entries()){
    if(!int(v.n)||v.n===0||numbers.has(v.n)||i&&s.list[i-1].n>=v.n||!int(v.firstSeenDay)||v.firstSeenDay<0||v.firstSeenDay>day||!(v.foundedDay===null||int(v.foundedDay)&&v.foundedDay>=v.firstSeenDay&&v.foundedDay<=day)||!v.source?.river||!v.source.supplies||!v.ecology||!v.agriculture||!v.knowledge)return false;
    numbers.add(v.n);
  }
  let last=-1;for(const c of s.climates){if(!int(c.day)||c.day<=last||!['temperatureC','rainMmPerHour','sunlight'].every(k=>Number.isFinite(c[k])))return false;last=c.day;}
  if(!world.humans.every(h=>numbers.has(h.valley)&&(h.valley===0||valleyRecord(world,h.valley).foundedDay!==null)))return false;
  const validRoute=(a,n)=>int(a)&&int(n)&&Math.abs(n-a)>0&&Math.abs(n-a)<=range(world)&&(Math.abs(n-a)===1||Array.from({length:Math.abs(n-a)-1},(_,i)=>a+(i+1)*Math.sign(n-a)).every(mid=>!!s.news[a]?.[mid]));
  if(!Object.entries(s.news).every(([a,b])=>numbers.has(Number(a))&&Object.entries(b).every(([n,x])=>numbers.has(Number(n))&&validRoute(Number(a),Number(n))&&int(x.day)&&x.day>=0&&x.day<=day&&nn(x.plantsM2)&&(x.foodM2===undefined||world.regionalRebalance&&nn(x.foodM2))&&(x.water===undefined||world.regionalResilience&&validWaterSight(x.water,day))&&int(x.people)&&x.people>=0)))return false;
  const ids=new Set(world.humans.map(h=>h.id)),used=new Set();
  return s.moving.every(m=>(m.water===undefined||world.regionalResilience&&m.water===true&&Math.abs(m.from-m.to)===1)&&(m.hunger===undefined||world.regionalRebalance&&m.hunger===true)&&numbers.has(m.from)&&numbers.has(m.to)&&Math.abs(m.to-m.from)<=2&&validRoute(m.from,m.to)&&Array.isArray(m.ids)&&m.ids.length>0&&m.ids.every(id=>ids.has(id)&&!used.has(id)&&used.add(id)));
}
/** One line per camp for the interface. */
export function campOverview(world){
  if(!world.valleys)return [];
  return [{n:0,foundedDay:0},...world.valleys.list].map(v=>({n:v.n,...(world.regionalGeography?{profile:regionalProfile(world,v.n).label}:{}),foundedDay:v.foundedDay,firstSeenDay:v.firstSeenDay??0,people:people(world,v.n),foodKg:Object.values((v.n===0?world:v).ecology.store).reduce((a,b)=>a+b,0),...(world.regionalResilience?{water:(v.n===0?world:v).ecology.resilience.source.at(-1)??null,downstreamL:(v.n===0?world:v).ecology.resilience.carriedL,waterDepartures:(v.n===0?world:v).ecology.resilience.waterDepartures,...(world.regionalNeighbours?{soakL:(v.n===0?world:v).ecology.resilience.soakL}:{})}:{}),...(world.regionalAid?{aid:(v.n===0?world:v).ecology.aid}:{})}));
}
export const valleyName=n=>n===0?'Founding valley':(n>0?'Valley '+n+' east':'Valley '+-n+' west');
