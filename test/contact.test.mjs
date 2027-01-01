import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {visitValley,withValley,setOut,VALLEY_RULES as R,valleyRecord} from '../src/core/valleys.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {initialYieldEvidence,rememberYield,recordYield,recurringYield} from '../src/core/food-forecast.mjs';
import {householdCensus,householdProjection} from '../src/core/household.mjs';
const options=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','regionalBalance','regionalContact','community','reproduction'].map(k=>[k,true]));
const make=opts=>createLivingWorld({...options,seed:2,lifeEvents:false,...opts});
const rest=(w,h)=>Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});
const quiet=()=>{},hours=2*R.widthM/R.walkMetresHour;
const saved=w=>assert.equal(serialize(deserialize(serialize(w))),serialize(w));
const balance=w=>{for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)])for(const n of Object.values(ecologyBalance(e)))assert.ok(Math.abs(n)<.02,String(n));};
test('contact: an unobserved or stale intermediate route and an unfed or exhausted scout cannot make a long visit',()=>{
  const w=make(),h=w.humans[0];rest(w,h);
  let before=serialize(w);assert.equal(visitValley(w,h,2,{social:true}),null);assert.equal(serialize(w),before);
  assert.ok(visitValley(w,h,1));rest(w,h);
  before=serialize(w);assert.equal(visitValley(w,h,2),null);assert.equal(serialize(w),before);
  h.subsistence.energyKcal=0;before=serialize(w);assert.equal(visitValley(w,h,2,{social:true}),null);assert.equal(serialize(w),before);
  rest(w,h);h.subsistence.travelHours=7;before=serialize(w);assert.equal(visitValley(w,h,2,{social:true}),null);assert.equal(serialize(w),before);
  rest(w,h);assert.equal(visitValley(w,h,2,{social:true}).people,0);
  assert.equal(h.subsistence.travelHours,2*hours);assert.equal(h.subsistence.workHours,R.lookHours);assert.equal(w.valleys.longVisits,1);assert.equal(w.valleys.visits,2);
  assert.equal(valleyRecord(w,2).foundedDay,null);balance(w);saved(w);
  const bad=JSON.parse(serialize(w));delete bad.valleys.news[0][1];assert.throws(()=>deserialize(JSON.stringify(bad)));
  w.valleys.news[0][1].day=-R.forgetDays-1;rest(w,h);before=serialize(w);assert.equal(visitValley(w,h,2,{social:true}),null);assert.equal(serialize(w),before);
});
function remoteCamp(){
  const w=make(),h=w.humans[0];rest(w,h);visitValley(w,h,1);rest(w,h);visitValley(w,h,2,{social:true});
  // Found the remote camp through two real adjacent departures, rather than
  // inventing a population or resources. The destination was known to source.
  const ids=w.humans.slice(3,6).map(h=>h.id);
  w.valleys.moving.push({from:0,to:1,ids});setOut(w,quiet);
  withValley(w,1,()=>{const a=w.humans[0];rest(w,a);assert.ok(visitValley(w,a,2));});
  w.valleys.moving.push({from:1,to:2,ids});setOut(w,quiet);
  assert.equal(w.humans.filter(h=>h.valley===2).length,3);
  rest(w,h);assert.equal(visitValley(w,h,2,{social:true}).people,3);
  return w;
}
test('contact: actual occupied camp, distance-scaled departure, matched stock ledger and reverse route; replay is exact',()=>{
  const w=remoteCamp(),h=w.humans[0],from=w.ecology,to=valleyRecord(w,2).ecology;
  w.valleys.moving.push({from:0,to:2,ids:[h.id]});saved(w);
  const replay=deserialize(serialize(w)),journeys=setOut(w,quiet);
  assert.equal(h.valley,2);assert.equal(journeys.get(h.id),hours);assert.equal(w.valleys.longMoves,1);
  assert.ok(w.valleys.news[2][1]);assert.equal(w.valleys.news[2][0].day,w.ecology.day);
  assert.ok(Math.abs(from.ledger.departedKg-to.ledger.arrivedKg-valleyRecord(w,1).ecology.ledger.arrivedKg+valleyRecord(w,1).ecology.ledger.departedKg)<1e-8);
  setOut(replay,quiet);assert.equal(serialize(w),serialize(replay));advanceDays(w,3);advanceDays(replay,3);assert.equal(serialize(w),serialize(replay));balance(w);saved(w);
});
test('contact: departure into an empty camp or by an ill adult is cancelled without partial transfer',()=>{
  for(const change of [w=>{for(const h of w.humans.filter(h=>h.valley===2))h.valley=1;},w=>{w.humans[0].biology.health=20;}]){
    const w=remoteCamp(),h=w.humans[0];change(w);w.valleys.moving.push({from:0,to:2,ids:[h.id]});const before=structuredClone(w.ecology.store);
    assert.equal(setOut(w,quiet).size,0);assert.equal(h.valley,0);assert.deepEqual(w.ecology.store,before);assert.equal(w.valleys.longMoves,0);
  }
});
test('contact: v23 migration leaves prior rules off; invalid counters and incompatible flags are rejected',()=>{
  const w=make({regionalContact:false});advanceDays(w,2);const old=JSON.parse(serialize(w));
  old.schemaVersion=23;delete old.regionalContact;delete old.regionalYield;
  assert.deepEqual(deserialize(JSON.stringify(old)),w);
  assert.throws(()=>make({regionalBalance:false}));assert.throws(()=>make({regionalBalance:false,regionalContact:false,regionalYield:true}));
  const x=make();x.valleys.longMoves=1;assert.throws(()=>deserialize(serialize(x)));
});
test('yield: two season-matched windows use delivered harvest and observed change, not a true stock oracle',()=>{
  const w=make({regionalYield:true}),e=w.ecology,id=e.patches[0].id,y=e.yieldEvidence,report=(day,kcal)=>({areaM2:100,patches:[{id,day,kcal,areaM2:100}]});
  const project=(day,kcal)=>{e.day=day;rememberYield(w,report(day,kcal),true);};
  project(1,100);assert.equal(recurringYield(w),null);
  for(let year=0;year<2;year++){
    for(let d=2+year*365;d<=366+year*365;d++){recordYield(w,10);project(d,d===366?130:d===731?110:100);}
    assert.ok(y.last);assert.equal(y.last.kcal,year===0?3680:3630);
  }
  assert.equal(recurringYield(w),3630/365);
  // Known crop/wild stock is allocated once across households, not once per clan.
  const census=householdCensus(w),projections=[...census.clans.keys()].map(id=>householdProjection(w,id,census));
  assert.ok(Math.abs(projections.reduce((n,p)=>n+p.yieldShare,0)-1)<1e-9);
  assert.ok(Math.abs(projections.reduce((n,p)=>n+p.recurring,0)-recurringYield(w))<1e-9);
  rememberYield(w,report(e.day,110),false);assert.deepEqual(e.yieldEvidence,initialYieldEvidence());
});
test('yield: small real-world run preserves ledgers and evidence state; invalid evidence is rejected',()=>{
  const w=make({regionalYield:true,sensitivity:{valleys:false}});advanceDays(w,30);assert.ok(w.ecology.yieldEvidence.harvestKcal>0);saved(w);balance(w);
  const bad=JSON.parse(serialize(w));bad.ecology.yieldEvidence.elapsed=366;assert.throws(()=>deserialize(JSON.stringify(bad)));
});
test('yield: seasonal surveys cost actual daily time and do not occur in old-mode worlds',()=>{
  const w=make({regionalYield:true,sensitivity:{valleys:false}});advanceDays(w,275);
  const before=w.ecology.metrics.yieldSurveyVisits;
  let paid=false;
  for(let day=0;day<90;day++){
    const old={...w.ecology.metrics};advanceDays(w,1);
    const living=w.humans.filter(isAlive),m=w.ecology.metrics;
    if(m.yieldSurveyVisits>old.yieldSurveyVisits){
      paid=true;assert.equal(m.yieldSurveyVisits-old.yieldSurveyVisits,1);
      assert.ok(Math.abs(m.travelHours-old.travelHours-living.reduce((n,h)=>n+h.subsistence.travelHours,0))<1e-7);
      assert.ok(Math.abs(m.labourHours-old.labourHours-living.reduce((n,h)=>n+h.subsistence.workHours,0))<1e-7);
    }
  }
  assert.ok(paid&&w.ecology.metrics.yieldSurveyVisits>before);saved(w);balance(w);
  const old=make({regionalContact:false});assert.equal(old.ecology.metrics.yieldSurveyVisits,undefined);
});
test('contact and yield: silent assistant has no simulation effect',()=>{
  const a=make({regionalYield:true}),b=make({regionalYield:true,regionalAdvice:false});
  advanceDays(a,365);advanceDays(b,365);
  const x=JSON.parse(serialize(a)),y=JSON.parse(serialize(b));
  for(const w of [x,y]){delete w.advice;delete w.regionalAdvice;for(const h of w.humans)delete h.advice;}
  assert.deepEqual(x,y);
});
