import {traceTechnology} from './technology-state.mjs';
/** Phase G2 physical experiments and upkeep: close sowing, lined root pits and
 * tending wild food plants.
 * Every step spends real seed, fiber and hours from the shared daily budget. An
 * experiment ends only on a visit its own experimenter pays for, and is judged on
 * what that person saw. It can work, show no benefit, stay unclear or mislead. */
import {CRAFT_RULES as C} from './methods.mjs';
import {EXPERIMENTS,runningExperiment,knowsMethod,studyReady,skillFactor,beliefIn,changeBelief,experimentEvidence,verdictFor} from './knowledge-state.mjs';
import {perceive,lookSpread,noteFieldYield,fieldMemory} from './observation.mjs';
import {localExperimenter,actualLearningActor,learnFromCompletedExperiment,remainingHours,chargeWork,cultivationAccess,sow} from './agriculture.mjs';
import {FOOD_TYPES,patchDistance} from './ecology.mjs';
import {FARM_RULES,sowSeason,harvestSeason} from './farm-state.mjs';
import {isAlive} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {landFamiliarity} from './adaptation.mjs';
import {travelToCamp,travelToPatch,needsFor,knownWildFood,noticePatch} from './subsistence.mjs';

const home=world=>world.ecology.patches[0];
/** Someone really here, well enough and free to act, who can judge what they see. */
const capable=(world,h)=>!!world.regionalLearning&&actualLearningActor(world,h)&&localExperimenter(world,h)&&!isSymptomatic(h);
const waited=(world,id)=>{
  const last=world.knowledge.craftTrials[id].last,wait=last?.verdict==='no-benefit'?C.retryFailedDays:last?.verdict==='inconclusive'?C.retryUnclearDays:0;
  return !last||world.ecology.day-last.day>=wait;
};
const able=(world,h,id)=>capable(world,h)&&!runningExperiment(world,id)&&waited(world,id)&&studyReady(world,h,id);
const spreadAt=(world,h,p,hours=C.lookHours)=>lookSpread(hours,landFamiliarity(world,h,p));
/** Pay for a visit, or do nothing at all. */
function payVisit(world,h,hours,travel){
  if(!capable(world,h)||!(remainingHours(world,h,travel)>=hours))return false;
  chargeWork(world,h,hours,travel);return true;
}
/** Close the books on an experiment. Knowledge follows only from evidence that
 * learnFromCompletedExperiment checks again for itself. */
function conclude(world,id,h=null,verdict='abandoned',ratio=null){
  const k=world.knowledge,count=k.craftTrials[id];
  if(verdict==='worked'&&!learnFromCompletedExperiment(world,h,id))verdict='inconclusive';
  if(h)changeBelief(world,h,id,verdict==='worked'?C.beliefTrial:verdict==='no-benefit'?-C.beliefTrial:-C.beliefUnclear);
  if(verdict!=='worked')count[verdict==='no-benefit'?'failed':verdict]++;
  traceTechnology(world,'trial-ended',id,{actor:h?.id??null,reason:verdict,ratio});count.last={day:world.ecology.day,verdict,ratio};k[EXPERIMENTS[id]]=null;
}
const judge=(world,id,h)=>{const ratio=experimentEvidence(world,h,id);conclude(world,id,h,verdictFor(id,ratio),ratio);};

/** Sow this season's field with twice the seed. The person compares grain borne per
 * m² with ordinary seasons they remember. Weather can hide or fake a gain, so one
 * good season is not enough. */
export function beginCloseSowingTrial(world,h){
  const k=world.knowledge;
  if(!able(world,h,'close-sowing')||k.trial||!sowTrialField(world,h))return false;
  k.craftTrials['close-sowing'].started++;return true;
}
function sowTrialField(world,h){
  const k=world.knowledge,f=world.ecology.farming,previous=k.sowingTrial;
  if(f.sownDay!==null||!sowSeason(world.ecology.day))return false;
  k.sowingTrial={actorId:h.id,startDay:previous?.startDay??world.ecology.day,sownDay:null,seasons:previous?.seasons??0,looks:0,lastLookDay:null,counted:false};
  const area=Math.min(cultivationAccess(world,h).accessibleM2,C.closeTrialMaxM2);
  if(!(area>=C.closeTrialMinM2)||!sow(world,h.id,area).ok){k.sowingTrial=previous;return false;}
  k.sowingTrial.sownDay=f.sownDay;return true;
}
function reviewCloseSowingTrial(world,h){
  const t=world.knowledge.sowingTrial,e=world.ecology,f=e.farming,day=e.day,travel=h?travelToPatch(world,h,home(world)):0;
  const reviewBy=Math.floor(t.sownDay/365)*365+FARM_RULES.harvestEnd+C.closeReviewDays;
  if(day-t.startDay>C.closeTrialMaxDays||!t.counted&&day>reviewBy)return conclude(world,'close-sowing',h,'inconclusive');
  if(!h)return;
  if(f.sownDay===t.sownDay&&!t.counted){
    if(t.looks<C.closeLooks&&day-(t.lastLookDay??t.sownDay)>=C.closeLookGapDays&&payVisit(world,h,C.lookHours,travel)){t.looks++;t.lastLookDay=day;}
    // Must have seen the ripe field, by harvesting in it or by going to look.
    if(harvestSeason(day)&&h.learning.field.sownDay!==t.sownDay&&home(world).cropFoodKg>0&&payVisit(world,h,C.lookHours,travel))noteFieldYield(world,h,spreadAt(world,h,home(world)));
    return;
  }
  if(!t.counted){
    if(t.looks<C.closeLooks||h.learning.field.sownDay!==t.sownDay)return conclude(world,'close-sowing',h,'inconclusive');
    if(!payVisit(world,h,C.reviewHours,travel))return; // tries again another day
    t.seasons++;t.counted=true;t.lastLookDay=day;
    const m=fieldMemory(world,h);
    if(t.seasons>=C.closeTrialSeasons)judge(world,'close-sowing',h);
    else if(m.closeMean<=m.ordinaryMean)conclude(world,'close-sowing',h,'no-benefit',m.closeMean/m.ordinaryMean);
    return;
  }
  if(sowSeason(day)&&capable(world,h))sowTrialField(world,h); // the second season
}

function digPit(world,h){
  const e=world.ecology,p=home(world),travel=travelToPatch(world,h,p),hours=C.pitHours/skillFactor(world,h,'root-pit');
  if(p.grassKg<C.pitFiberKg||!(hours<=remainingHours(world,h,travel)))return false;
  p.grassKg-=C.pitFiberKg;e.farming.pits++;chargeWork(world,h,hours,travel,false,'root-pit');return true;
}
/** Dig and line one real pit, then keep looking at what rots in it and outside it. */
export function beginRootPitTrial(world,h){
  const k=world.knowledge;
  if(!able(world,h,'root-pit')||world.ecology.farming.pits||world.ecology.store.root<1||!digPit(world,h))return false;
  k.pitTrial={actorId:h.id,dugDay:world.ecology.day,looks:0,lastLookDay:null,openSeen:0,pitSeen:0,openKgDays:0,openLostKg:0,pitKgDays:0,pitLostKg:0};
  k.craftTrials['root-pit'].started++;return true;
}
function reviewRootPitTrial(world,h){
  const t=world.knowledge.pitTrial,day=world.ecology.day;
  if(day-t.dugDay>C.pitTrialMaxDays||!world.ecology.farming.pits)return conclude(world,'root-pit',h,'inconclusive');
  // A look tells something only if both places held roots since the last one.
  if(!h||day-(t.lastLookDay??t.dugDay)<C.pitLookGapDays||t.openKgDays<C.pitLookKgDays||t.pitKgDays<C.pitLookKgDays||!payVisit(world,h,C.lookHours,travelToCamp(world,h)))return;
  const spread=lookSpread(C.lookHours);
  t.openSeen+=perceive(world,h,900002,t.openLostKg/t.openKgDays,spread);t.pitSeen+=perceive(world,h,900003,t.pitLostKg/t.pitKgDays,spread);
  Object.assign(t,{looks:t.looks+1,lastLookDay:day,openKgDays:0,openLostKg:0,pitKgDays:0,pitLostKg:0});
  if(t.looks>=C.pitLooks)judge(world,'root-pit',h);
}

const tendSeason=day=>day%365>=C.tendSeasonStart||day%365<C.tendSeasonEnd;
/** Thickest stand anyone here remembers, kg per m²: the only idea of "crowded" they have. */
export const thickestStand=world=>Math.max(0,...world.ecology.knownPatches.map(id=>world.ecology.observed[id]?.wildKg==null?0:world.ecology.observed[id].wildKg/world.ecology.patches.find(p=>p.id===id).landM2));
const rememberedExcess=(world,p,thick)=>Math.max(0,(world.ecology.observed[p.id]?.wildKg??0)-C.tendKeepFraction*thick*p.landM2);
/** People tend when the wild food they remember would not last the household long. */
export function wildFoodLooksShort(world){
  const yearly=365*world.humans.filter(isAlive).reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0);
  return knownWildFood(world).kcal<C.tendWorryYears*yearly;
}
/** One paid visit: cut growth that looks crowded to this person toward the level
 * they mean to leave. The cut mass becomes litter on the same ground. Anything
 * invalid returns false and changes nothing. */
export function tendPatch(world,h,p,maxHours=C.tendMaxHours){
  const e=world.ecology,k=world.knowledge;
  if(!world.regionalLearning||world.sensitivity?.tending===false||!Number.isFinite(maxHours)||maxHours<C.lookHours||!e.patches.includes(p)||!e.knownPatches.includes(p.id)||!tendSeason(e.day)||!capable(world,h))return false;
  const t=k.tendingTrial,testing=t?.actorId===h.id&&t.clearing&&t.patchId===p.id;
  if(!testing&&(!knowsMethod(world,h,'wild-tending')||beliefIn(world,h,'wild-tending')<=C.doubt))return false;
  const travel=travelToPatch(world,h,p),rate=C.tendKgHour*skillFactor(world,h,'wild-tending'),time=Math.min(maxHours,remainingHours(world,h,travel));
  if(!(time>=C.lookHours))return false;
  const looks=perceive(world,h,e.patches.indexOf(p)*8+4,p.wildKg,spreadAt(world,h,p));
  const excess=Math.max(0,looks-C.tendKeepFraction*thickestStand(world)*p.landM2),cut=Math.min(excess,time*rate,.9*p.wildKg);
  if(!testing&&k.tended[p.id]!==undefined)judgeByUse(world,h,p);
  p.wildKg-=cut;p.detritusKg+=cut;chargeWork(world,h,Math.max(C.lookHours,cut/rate),travel,true,'wild-tending',p);noticePatch(world,h,p);
  if(excess-cut<1e-6||cut<time*rate-1e-6)k.tended[p.id]=e.day;
  return true;
}
/** Back at a place tended before: does it carry more food than untended places
 * the camp remembers? A weak hint, so opinion moves a little. */
function judgeByUse(world,h,p){
  const e=world.ecology,k=world.knowledge,food=o=>o.seedKg+o.rootKg;let kg=0,area=0;
  for(const q of e.patches)if(q!==home(world)&&e.observed[q.id]&&k.tended[q.id]===undefined){kg+=food(e.observed[q.id]);area+=q.landM2;}
  if(area)changeBelief(world,h,'wild-tending',perceive(world,h,e.patches.indexOf(p)*8+5,food(p),spreadAt(world,h,p))/p.landM2>=kg/area?C.beliefUse:-C.beliefUse);
}
const knownByDistance=world=>{const e=world.ecology,known=new Set(e.knownPatches);return e.patches.filter(p=>known.has(p.id)&&p!==home(world)).sort((a,b)=>patchDistance(world,home(world),a)-patchDistance(world,home(world),b)||(a.id<b.id?-1:1));};
/** Clear one patch remembered as crowded and leave the most similar one nearby. */
export function beginTendingTrial(world,h){
  const e=world.ecology,k=world.knowledge;
  if(world.sensitivity?.tending===false||!tendSeason(e.day)||!able(world,h,'wild-tending')||!wildFoodLooksShort(world))return false;
  const near=knownByDistance(world).filter(p=>e.observed[p.id].wildKg!=null).slice(0,8),thick=thickestStand(world),density=p=>e.observed[p.id].wildKg/p.landM2;
  const patch=near.find(p=>rememberedExcess(world,p,thick)>=C.tendMinCutKg);if(!patch)return false;
  const control=near.filter(p=>p!==patch).sort((a,b)=>Math.abs(density(a)-density(patch))-Math.abs(density(b)-density(patch)))[0];
  if(!control)return false;
  k.tendingTrial={actorId:h.id,patchId:patch.id,controlId:control.id,startDay:e.day,year:Math.floor(e.day/365)+(e.day%365>=C.tendSeasonStart?1:0),clearing:true,lastLookDay:null,looks:0,years:0,tendedTraceKg:0,controlTraceKg:0,tendedSeen:0,controlSeen:0};
  if(!tendPatch(world,h,patch)){k.tendingTrial=null;return false;}
  if(k.tended[patch.id]===e.day)k.tendingTrial.clearing=false;
  k.craftTrials['wild-tending'].started++;return true;
}
function reviewTendingTrial(world,h){
  const k=world.knowledge,t=k.tendingTrial,e=world.ecology,day=e.day,season=day%365,growing=season>=C.tendLookStart&&season<=C.tendLookEnd;
  const unclear=()=>conclude(world,'wild-tending',h,'inconclusive');
  if(day-t.startDay>C.tendTrialMaxDays)return unclear();
  if(t.clearing){
    if(growing){if(t.years===0)return unclear();t.clearing=false;} // first cut never finished; later cuts are upkeep
    else{
      const patch=e.patches.find(p=>p.id===t.patchId);
      if(h&&tendPatch(world,h,patch)&&k.tended[patch.id]===day)t.clearing=false;
      return;
    }
  }
  if(day>t.year*365+C.tendLookEnd){ // the growing season being watched is over
    if(t.looks<C.tendLooks)return unclear();
    t.years++;t.year++;t.looks=0;t.clearing=true;return;
  }
  if(!growing||!h||t.looks>=C.tendLooks||day-(t.lastLookDay??-Infinity)<C.tendLookGapDays)return;
  const [patch,control]=[t.patchId,t.controlId].map(id=>e.patches.find(p=>p.id===id)),travel=travelToPatch(world,h,patch)+travelToPatch(world,h,control);
  if(!payVisit(world,h,2*C.lookHours,travel))return;
  // New shoots, seed heads and tubers on both grounds since the last look.
  t.tendedSeen+=perceive(world,h,900004,t.tendedTraceKg/patch.landM2,spreadAt(world,h,patch));
  t.controlSeen+=perceive(world,h,900005,t.controlTraceKg/control.landM2,spreadAt(world,h,control));
  Object.assign(t,{looks:t.looks+1,lastLookDay:day,tendedTraceKg:0,controlTraceKg:0});
  noticePatch(world,h,patch);noticePatch(world,h,control);
  if(t.looks<C.tendLooks)return;
  if(t.years>=C.tendTrialYears-1)judge(world,'wild-tending',h);
  else if(t.tendedSeen<=t.controlSeen)conclude(world,'wild-tending',h,'no-benefit',t.controlSeen>0?t.tendedSeen/t.controlSeen:null);
}
function tendWildPlants(world){
  if(world.sensitivity?.tending===false||!tendSeason(world.ecology.day))return;
  const k=world.knowledge,hands=world.humans.filter(h=>knowsMethod(world,h,'wild-tending')&&k.tendingTrial?.actorId!==h.id&&localExperimenter(world,h));
  if(!hands.length||!wildFoodLooksShort(world))return;
  const thick=thickestStand(world),due=knownByDistance(world).filter(p=>world.ecology.day-(k.tended[p.id]??-Infinity)>=C.tendEveryDays&&rememberedExcess(world,p,thick)>=C.tendMinCutKg);
  for(const h of hands){
    if(!due.length)return;
    // Nobody spends the whole day on it: gathering still has to be done.
    const hours=Math.min(C.tendMaxHours,remainingHours(world,h,travelToPatch(world,h,due[0]))/2);
    if(tendPatch(world,h,due[0],hours)&&k.tended[due[0].id]===world.ecology.day)due.shift();
  }
}
const REVIEWS={'close-sowing':reviewCloseSowingTrial,'root-pit':reviewRootPitTrial,'wild-tending':reviewTendingTrial};
export function updateCraftTrials(world,byId){
  for(const [id,review] of Object.entries(REVIEWS)){
    const t=runningExperiment(world,id);if(!t)continue;
    if(t.actorId===null)conclude(world,id);
    else{const h=byId.get(t.actorId);review(world,h&&capable(world,h)?h:null);}
  }
}
/** Only while nobody living here already knows the method. */
export function tryCraftExperiments(world,keen,holders){
  for(const [id,begin] of [['close-sowing',beginCloseSowingTrial],['root-pit',beginRootPitTrial],['wild-tending',beginTendingTrial]]){
    if(runningExperiment(world,id)||holders[id]>0||!waited(world,id))continue;
    for(const h of keen(id))if(begin(world,h)){traceTechnology(world,'trial-started',id,{actor:h.id,reason:'Existing method experiment'});break;}
  }
}
/** Ordinary pit digging by someone who knows how, when today's food is covered
 * and more roots are lying in the open than the existing pits can hold. */
export function digRootPit(world,id){
  const h=world.humans.find(h=>h.id===id);
  return {ok:!!world.regionalLearning&&localExperimenter(world,h)&&knowsMethod(world,h,'root-pit')&&digPit(world,h)};
}
export function updateCrafts(world){
  if(!world.regionalLearning)return;
  const e=world.ecology,f=e.farming;
  if(!e.lastDay||e.lastDay.energyIntakeKcal<.95*e.lastDay.energyDemandKcal)return;
  const demand=world.humans.filter(isAlive).reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0);
  if(Object.entries(e.store).reduce((n,[k,kg])=>n+kg*FOOD_TYPES[k].kcal,0)<demand)return;
  tendWildPlants(world);
  if(e.store.root<=f.pits*C.pitCapacityKg+C.pitCapacityKg/4)return;
  const digger=world.humans.filter(h=>knowsMethod(world,h,'root-pit')&&beliefIn(world,h,'root-pit')>C.doubt&&localExperimenter(world,h)).map(h=>({h,f:skillFactor(world,h,'root-pit')})).sort((a,b)=>b.f-a.f||(a.h.id<b.h.id?-1:1))[0]?.h;
  if(digger)digRootPit(world,digger.id);
}
