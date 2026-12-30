import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,createEcologyTestWorld,createWorld,advanceDays,step,dispatch,serialize,deserialize,applyExternalHazard} from '../src/core/world.mjs';
import {ecologyTotals,ecologyBalance,patchForCell,FOOD_KEYS,STORE_CAPACITY_KG} from '../src/core/ecology.mjs';
import {initialSubsistence,gather} from '../src/core/subsistence.mjs';
import {compactHistory,liveSpatialIndex,reproductiveAbility,conception} from '../src/core/population.mjs';
import {enableMethod,sow,capture} from '../src/core/agriculture.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {DAY_TICKS} from '../src/core/life-events.mjs';
const conserved=(w)=>{
  const b=ecologyBalance(w.ecology);assert.ok(Math.abs(b.dryKg)<.01,JSON.stringify(b));assert.ok(Math.abs(b.nitrogenKg)<.001);assert.ok(Math.abs(b.waterL)<.1);
  assert.ok(w.ecology.patches.every(p=>p.waterL>=0&&p.soilNkg>=0&&p.seedKg>=0&&p.rootKg>=0&&p.grassKg>=0&&p.farmM2+p.pastureM2<=p.landM2));
};
const alive=w=>w.humans.filter(isAlive).length;
test('E1 patch stocks uniquely own area and local detailed expansion never creates biomass or water',()=>{
  const w=createLivingWorld({lifeEvents:false}),before=ecologyTotals(w.ecology),first=w.cells[0];
  assert.equal(w.ecology.patches.length,100);assert.equal(w.ecology.patches.reduce((n,p)=>n+p.areaM2,0),1e6);
  assert.equal(w.ecology.patches.reduce((n,p)=>n+p.landM2,0),999999);
  assert.equal(w.ecology.aquatic.areaM2,.5);
  assert.equal(w.cells.reduce((n,c)=>n+c.supplies.foodKg,0),0);
  assert.equal(patchForCell(w,first),w.ecology.patches[0]);
  assert.equal(dispatch(w,{type:'world.expand',columns:33,rows:33}).ok,true);
  assert.deepEqual(ecologyTotals(w.ecology),before);assert.equal(w.cells[0],first);conserved(w);
  assert.deepEqual(deserialize(serialize(w)),w);
});
test('E1 v6 and older fixtures remain legacy; do not generate ecology or founders on migration',()=>{
  for(const w of [createWorld(),createEcologyTestWorld()]){
    const old=structuredClone(w);old.schemaVersion=6;delete old.ecology;delete old.population;delete old.agriculture;
    assert.deepEqual(deserialize(serialize(old)),w);
  }
  for(const change of [w=>w.ecology.patches[0].waterL=-1,w=>w.ecology.patches[0].seedKg+=10,w=>w.ecology.patches[0].areaM2=1,w=>w.population.nextHumanId=1,w=>w.ecology.store.seed=100,w=>w.ecology.aquatic.consumers=-1]){
    const bad=createLivingWorld();change(bad);assert.throws(()=>deserialize(serialize(bad)));
  }
});
test('E2 rainfall, evaporation, nutrient leaching and debug boundary inputs/sinks reconcile',()=>{
  const w=createLivingWorld({lifeEvents:false}),p=w.ecology.patches[0],before=p.waterL;
  assert.equal(dispatch(w,{type:'land.water',id:w.cells[0].id,litres:10}).ok,true);
  assert.equal(p.waterL,before+10);
  assert.equal(dispatch(w,{type:'land.trim',id:w.cells[0].id,fraction:.4}).ok,true);
  advanceDays(w,30);conserved(w);
  const l=w.ecology.ledger;assert.ok(l.rainL>0&&l.evaporationL>0&&l.transpirationL>0&&l.drainageL>0&&l.leachedNkg>0&&l.debugTrimKg>0);
});
test('E3–E5 finite gather validates labor, availability and stock transfer; depletion does not create food',()=>{
  const w=createLivingWorld({lifeEvents:false}),h=w.humans[0],p=w.ecology.patches[0];
  const before=serialize(w);assert.equal(gather(w,h,p,'seed',100).ok,false);assert.equal(serialize(w),before);
  const initial=p.seedKg;const result=gather(w,h,p,'seed',1);assert.equal(result.ok,true);assert.equal(result.harvestedKg,.25);
  assert.equal(p.seedKg,initial-.25);assert.equal(w.ecology.store.seed,.25);conserved(w);
  assert.ok(h.subsistence.workHours+h.subsistence.travelHours<=8);
  assert.equal(FOOD_KEYS.reduce((a,k)=>a+w.ecology.store[k],0)<=STORE_CAPACITY_KG,true);
  // Remove plant and seed stocks into detritus in a controlled sterile patch;
  // no producer can reappear from a geography label.
  p.detritusKg+=p.wildKg+p.seedKg+p.rootKg;p.wildKg=p.seedKg=p.rootKg=0;
  for(const a of w.humans)a.needs.intent='observe';
  advanceDays(w,30);assert.equal(p.wildKg,0);assert.equal(p.seedKg,0);assert.equal(p.rootKg,0);conserved(w);
});
test('E5 multi-year sustainability control passes modeled intake and balances across seasonal cycles',()=>{
  const w=createLivingWorld({lifeEvents:false});const initial=ecologyTotals(w.ecology);
  for(let i=0;i<3;i++){advanceDays(w,365);conserved(w);}
  const m=w.ecology.metrics;
  assert.equal(alive(w),3);assert.equal(m.personDays,3285);assert.equal(m.shortfallDays,0);assert.equal(m.fatShortfallDays,0);assert.equal(m.proteinShortfallDays,0);assert.equal(m.waterShortfallDays,0);
  assert.equal(m.energyDemandKcal,7884000);assert.ok(Math.abs(m.energyDemandKcal-m.energyIntakeKcal)<1e-6);
  assert.ok(m.harvestKg>1800&&m.travelHours>0&&m.labourHours>0);
  assert.ok(ecologyTotals(w.ecology).nitrogenKg<initial.nitrogenKg);conserved(w);
});
test('E5 drought exposes genuine failure and mortality rather than scripted carrying cap',()=>{
  const w=createLivingWorld({lifeEvents:false});w.climate.rainMmPerHour=0;
  for(let y=0;y<4;y++)advanceDays(w,365);
  assert.equal(alive(w),0);assert.equal(w.population.deaths,3);assert.equal(w.population.archivedDeaths,3);
  assert.ok(w.ecology.metrics.shortfallDays>0);conserved(w);assert.deepEqual(deserialize(serialize(w)),w);
});
test('E6 terrestrial cohorts and tiny river algae/invertebrate web conserve biomass; capture does not spawn',()=>{
  const w=createLivingWorld({lifeEvents:false}),a=w.ecology.aquatic,p=w.ecology.patches[0],herb=p.herbivores;const algae=a.algaeKg;
  advanceDays(w,180);assert.notEqual(p.herbivores,herb);assert.notEqual(a.algaeKg,algae);conserved(w);
  const h=w.humans[1];h.subsistence=initialSubsistence();assert.equal(enableMethod(w,'domestication',h.id).ok,true);
  const wild=p.herbivores,domestic=p.domestic;assert.ok(wild>0);assert.equal(capture(w,h.id,1).ok,true);
  assert.equal(p.herbivores,wild-1);assert.equal(p.domestic,domestic+1);assert.equal(p.pastureM2,105);conserved(w);
});
test('E7 save/resume and batch advancement give identical state without skipping daily boundaries',()=>{
  const a=createLivingWorld({seed:44,lifeEvents:false}),b=createLivingWorld({seed:44,lifeEvents:false});
  advanceDays(a,40);advanceDays(b,20);const resumed=deserialize(serialize(b));advanceDays(resumed,20);
  assert.deepEqual(resumed,a);
  const one=createLivingWorld({lifeEvents:false}),two=createLivingWorld({lifeEvents:false});
  advanceDays(one,1);for(let n=DAY_TICKS;n>0;n-=Math.min(n,100000))step(two,Math.min(n,100000));
  assert.deepEqual(one,two);
});
test('E8 population accounting and selective archive preserve pinned/active references and never reuse IDs',()=>{
  const w=createLivingWorld({lifeEvents:false});
  assert.equal(applyExternalHazard(w,{id:'human:3',cause:'accident',damage:100}).ok,true);
  assert.equal(w.population.deaths,1);assert.equal(w.population.deathsByCause['external:accident'],1);
  w.population.pinnedIds=['human:3'];advanceDays(w,31);assert.equal(w.humans.length,3);
  w.population.pinnedIds=[];assert.equal(compactHistory(w),1);assert.equal(w.population.archivedDeaths,1);
  assert.equal(w.population.nextHumanId,4);assert.equal(alive(w),2);assert.deepEqual(deserialize(serialize(w)),w);
});
test('E8 indexed local people query matches brute force, excludes dead, and avoids scanning global list per query',()=>{
  const humans=Array.from({length:1000},(_,i)=>({id:'human:'+(i+1),position:{x:i%100,z:Math.floor(i/100)},biology:{status:i%13===0?'dead':'alive'}}));
  const index=liveSpatialIndex({humans});
  for(const position of [{x:0,z:0},{x:2,z:5},{x:99,z:9},{x:50,z:5}]){
    const expected=humans.filter(h=>isAlive(h)&&Math.hypot(position.x-h.position.x,position.z-h.position.z)<=2.2).map(h=>h.id).sort();
    assert.deepEqual(index.near(position,2.2).map(h=>h.id),expected);
  }
});
test('E9 voluntary reproduction respects refusal, adulthood and disease, then produces one accounted birth',()=>{
  let w=createLivingWorld({lifeEvents:false,reproduction:true});advanceDays(w,1);
  const [a,b]=w.humans;b.demography.wantsChild=false;const before=serialize(w);
  assert.equal(conception(w,a,b,()=>{}).ok,false);assert.equal(serialize(w),before);
  b.demography.wantsChild=true;b.biology.ageAtStartYears=12;assert.equal(reproductiveAbility(w,a,b),false);
  b.biology.ageAtStartYears=35;b.biology.disease={kind:'generic-illness',daysRemaining:3};assert.equal(reproductiveAbility(w,a,b),false);
  w=createLivingWorld({lifeEvents:false,reproduction:true});advanceDays(w,365);
  assert.equal(w.population.births,1);assert.equal(alive(w),4);assert.equal(w.population.nextHumanId,5);
  const child=w.humans.find(h=>h.id==='human:4');assert.deepEqual(child.demography.parentIds,['human:1','human:2']);assert.equal(child.demography.wantsChild,false);assert.equal(reproductiveAbility(w,child,w.humans[1]),false);
  assert.ok(w.ecology.metrics.personDays>1095);conserved(w);assert.deepEqual(deserialize(serialize(w)),w);
});
test('E10 cultivation needs capability, seed, land and labor; explicit trial produces crops and domestic stock',()=>{
  let w=createLivingWorld({lifeEvents:false});const h=w.humans[0],before=serialize(w);
  assert.equal(sow(w,h.id,50).ok,false);assert.equal(serialize(w),before);
  enableMethod(w,'cultivation',h.id);assert.equal(sow(w,h.id,50).ok,false); // no seed yet
  w=createLivingWorld({lifeEvents:false,agricultureExperiment:true});advanceDays(w,365);
  assert.equal(w.ecology.patches[0].farmM2,50);assert.equal(w.ecology.patches[0].pastureM2,105);
  assert.ok(w.agriculture.harvestedKg>0);assert.equal(w.agriculture.captured,1);assert.ok(w.ecology.patches[0].domestic>=1);
  assert.equal(alive(w),3);conserved(w);assert.deepEqual(deserialize(serialize(w)),w);
});

test('E7 disturbed wild producer recovers only through existing biomass, resources and time',()=>{
  const control=createLivingWorld({lifeEvents:false}),disturbed=createLivingWorld({lifeEvents:false});
  for(const w of [control,disturbed])for(const h of w.humans)h.needs.intent='observe';
  const p=disturbed.ecology.patches[0],initial=p.wildKg;
  const removed=p.wildKg*.9;p.wildKg-=removed;p.detritusKg+=removed;
  advanceDays(control,365);advanceDays(disturbed,365);
  assert.ok(p.wildKg>initial*.1);assert.ok(p.wildKg<control.ecology.patches[0].wildKg);
  conserved(control);conserved(disturbed);
});
