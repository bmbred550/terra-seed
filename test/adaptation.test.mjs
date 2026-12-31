import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,createWorld,advanceDays,step,dispatch,serialize,deserialize,applyExternalHazard,expandWorld,validateMove} from '../src/core/world.mjs';
import {ADAPTATION_RULES,initialAdaptation,thermalExposure,nextThermalFamiliarity,updateThermalAdaptation,seasonalIllnessMultiplier,substrateWeights,effectiveLandHours,practiceFamiliarity,landFamiliarity,landEfficiency,recordLandPractice} from '../src/core/adaptation.mjs';
import {regionalLifeRisks,DAY_TICKS} from '../src/core/life-events.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {gather} from '../src/core/subsistence.mjs';
import {sow,enableMethod,cultivationAccess} from '../src/core/agriculture.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {tileCenter, getTile} from '../src/core/grid.mjs';
const world=options=>createLivingWorld({refined:true,regionalBiology:true,regionalAdaptation:true,lifeEvents:false,...options});
const total=o=>Object.values(o).reduce((a,b)=>a+b,0);
const approx=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
const balance=w=>{for(const [k,v] of Object.entries(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005,k+': '+v);};
test('C: full thermal exposure increases gradually, half after 60 days and halves after 180 unexposed days',()=>{
  approx(nextThermalFamiliarity(0,1),1-2**(-1/60));
  let n=0;for(let i=0;i<7;i++)n=nextThermalFamiliarity(n,1);
  assert.ok(n<.08);for(let i=7;i<60;i++)n=nextThermalFamiliarity(n,1);approx(n,.5);
  for(let i=0;i<180;i++)n=nextThermalFamiliarity(n,0);approx(n,.25);
  assert.deepEqual(thermalExposure(19),{cool:0,warm:0});
  assert.deepEqual(thermalExposure(14),{cool:.5,warm:0});
  assert.deepEqual(thermalExposure(24),{cool:0,warm:.5});
});
test('C: time, not seam crossings, controls exposure; a duplicate daily call is inert',()=>{
  const w=world(),h=w.humans[1],before=structuredClone(h.adaptation);
  const start=structuredClone(h.position);
  const target=w.cells.slice(2,64).map(c=>tileCenter(w.grid,c)).find(p=>validateMove(w,h.id,p).ok);
  assert.ok(target);assert.ok(dispatch(w,{type:'human.move',id:h.id,target}).ok);
  step(w,1000);assert.notDeepEqual(h.position,start);assert.deepEqual(h.position,target);assert.deepEqual(h.adaptation,before);
  advanceDays(w,1);assert.equal(h.adaptation.thermal.day,1);assert.ok(h.adaptation.thermal.cool<=nextThermalFamiliarity(0,1)+1e-12);
  const after=structuredClone(h.adaptation);updateThermalAdaptation(w,{temperatureC:40});assert.deepEqual(h.adaptation,after);
});
test('C: familiar cold season does not protect against unrelated warm exposure or remove baseline illness',()=>{
  const w=world(),a=w.humans[0],b=w.humans[1];
  a.adaptation.thermal.cool=.8;
  assert.ok(seasonalIllnessMultiplier(a,{temperatureC:10})<seasonalIllnessMultiplier(b,{temperatureC:10}));
  assert.equal(seasonalIllnessMultiplier(a,{temperatureC:28}),seasonalIllnessMultiplier(b,{temperatureC:28}));
  assert.equal(seasonalIllnessMultiplier(a,{temperatureC:19}),1);
  a.adaptation.thermal.cool=1;
  assert.equal(regionalLifeRisks(30,a,{temperatureC:10}).illness,regionalLifeRisks(30,a).illness);
  assert.ok(regionalLifeRisks(30,a).illness>0);
  assert.equal(regionalLifeRisks(30,a,{temperatureC:28}).ageing,regionalLifeRisks(30,b,{temperatureC:28}).ageing);
});
test('C: substrate weights derive from stable sampled geography, conserve hours, and differ across patches',()=>{
  const w=world(),p=w.ecology.patches[0],first=substrateWeights(w,p);
  approx(total(first),1);assert.ok(w.ecology.patches.some(p=>JSON.stringify(substrateWeights(w,p))!==JSON.stringify(first)));
  const old=structuredClone(first);expandWorld(w,40,40);assert.deepEqual(substrateWeights(w,p),old);
  const loaded=deserialize(serialize(w));assert.deepEqual(substrateWeights(loaded,loaded.ecology.patches[0]),old);
  const [a,b]=w.humans; a.adaptation.land.hours.loam=480;b.adaptation.land.hours.sand=480;
  const x=w.ecology.patches.find(p=>substrateWeights(w,p).loam!==substrateWeights(w,p).sand);
  approx(landFamiliarity(w,a,x),substrateWeights(w,x).loam*.5);
  approx(landFamiliarity(w,b,x),substrateWeights(w,x).sand*.5);
  assert.notEqual(landFamiliarity(w,a,x),landFamiliarity(w,b,x));
});
test('C: actual charged plant work credits only matching soil exposure; no same-day bonus or speculative credit',()=>{
  const w=world(),h=w.humans[0],p=w.ecology.patches[0],before=serialize(w);
  assert.equal(recordLandPractice(w,h,p,1),0);assert.equal(serialize(w),before);
  assert.equal(gather(w,h,p,'seed',100).ok,false);assert.equal(serialize(w),before);
  const g=gather(w,h,p,'seed',2);assert.ok(g.ok);approx(g.harvestedKg,.5);
  approx(total(h.adaptation.land.pending),2);for(const [k,v] of Object.entries(substrateWeights(w,p)))approx(h.adaptation.land.pending[k],2*v);
  assert.equal(landFamiliarity(w,h,p),0);assert.equal(recordLandPractice(w,h,p,2),0);
  // More valid work consumes more time and credits at most the shared daily budget.
  assert.ok(gather(w,h,p,'root',2).ok);approx(total(h.adaptation.land.pending),4);
  assert.ok(total(h.adaptation.land.pending)<=h.subsistence.workHours);
  assert.equal(landEfficiency(w,h,p),1);balance(w);
  advanceDays(w,1);assert.ok(landEfficiency(w,h,p)>1&&landEfficiency(w,h,p)<1.002);
  balance(w);assert.deepEqual(deserialize(serialize(w)),w);
});
test('C: practical gain requires hundreds of paid hours; no practice forgets slowly with no action',()=>{
  approx(practiceFamiliarity(480),.5);approx(practiceFamiliarity(960),.75);
  assert.ok(practiceFamiliarity(8)<.012);
  const w=world(),h=w.humans[0];h.adaptation.land.hours.loam=960;
  const day=w.ecology.day;w.ecology.day=day+1825;const result=effectiveLandHours(w,h);approx(result.loam,480);
  assert.equal(h.adaptation.land.hours.loam,960);assert.equal(result.sand,0);
});
test('C: adaptation affects real harvest rate and cultivated area but does not create stocks or methods',()=>{
  const w=world(),[a,b,c]=w.humans,p=w.ecology.patches[0];
  for(const k of Object.keys(a.adaptation.land.hours))a.adaptation.land.hours[k]=960;
  const factor=landEfficiency(w,a,p);approx(factor,1.09);
  const first=gather(w,a,p,'seed',1),second=gather(w,b,p,'seed',1);
  approx(first.harvestedKg,.25*factor);approx(second.harvestedKg,.25);
  assert.equal(cultivationAccess(w,c).accessibleM2,0);
  assert.ok(gather(w,b,p,'seed',5).ok);assert.ok(gather(w,a,p,'seed',4).ok);
  assert.ok(enableMethod(w,'cultivation',c.id).ok);
  const base=cultivationAccess(w,c);assert.ok(base.accessibleM2>0);
  for(const k of Object.keys(c.adaptation.land.hours))c.adaptation.land.hours[k]=960;
  const experienced=cultivationAccess(w,c);assert.ok(experienced.laborLimitedM2>base.laborLimitedM2);assert.ok(experienced.accessibleM2>base.accessibleM2);
  const before=serialize(w);assert.equal(sow(w,c.id,experienced.accessibleM2+1).ok,false);assert.equal(serialize(w),before);
  const planted=base.accessibleM2+1;assert.ok(sow(w,c.id,planted).ok);approx(p.farmM2,planted);
  assert.ok(total(c.adaptation.land.pending)>0);balance(w);assert.deepEqual(deserialize(serialize(w)),w);
});
test('C: observation intent cannot earn land practice; dead state freezes, another actor still learns',()=>{
  const w=world(),[a,b]=w.humans;dispatch(w,{type:'human.intent',id:a.id,intent:'observe'});advanceDays(w,5);
  approx(total(effectiveLandHours(w,a)),0);assert.ok(total(effectiveLandHours(w,b))>0);
  assert.ok(applyExternalHazard(w,{id:b.id,cause:'accident',damage:100}).ok);const before=structuredClone(b.adaptation),hours=effectiveLandHours(w,b);
  advanceDays(w,3);assert.deepEqual(b.adaptation,before);assert.deepEqual(effectiveLandHours(w,b),hours);assert.equal(recordLandPractice(w,b,w.ecology.patches[0],1),0);assert.deepEqual(deserialize(serialize(w)),w);
});
test('C: migration keeps Phase B outcomes; invalid state, high credit and mode mismatch are rejected',()=>{
  const b=createLivingWorld({refined:true,regionalBiology:true,lifeEvents:true});advanceDays(b,10);
  const old=structuredClone(b);old.schemaVersion=9;delete old.regionalAdaptation;
  const migrated=deserialize(serialize(old));assert.deepEqual(migrated,b);advanceDays(migrated,10);advanceDays(b,10);assert.deepEqual(migrated,b);
  assert.throws(()=>createLivingWorld({refined:true,regionalAdaptation:true}));
  for(const mutate of [w=>delete w.regionalAdaptation,w=>delete w.humans[0].adaptation,w=>w.humans[0].adaptation.thermal.cool=1.1,
    w=>w.humans[0].adaptation.land.pending.loam=9,w=>w.humans[0].adaptation.land.pending.loam=1,w=>{w.humans[0].adaptation.land.pending.loam=5;w.humans[0].adaptation.land.pending.sand=5;},w=>w.humans[0].adaptation.land.hours.sand=2401,w=>w.humans[0].adaptation.land.day=1,w=>w.regionalAdaptation=false]){
    const w=world();mutate(w);assert.throws(()=>deserialize(serialize(w)));
  }
});
test('C: newborn starts at zero; seeded daily replay is independent of reload and tick subdivision',()=>{
  const w=world({reproduction:true,lifeEvents:true});let child;
  for(let i=0;i<365&&!child;i++){advanceDays(w,1);child=w.humans.find(h=>h.biology.ageAtStartYears===0);}
  assert.ok(child);assert.deepEqual(child.adaptation,initialAdaptation(w.ecology.day));
  const reload=deserialize(serialize(w));advanceDays(w,2);
  for(let n=2*DAY_TICKS;n>0;){const k=Math.min(87311,n);step(reload,k);n-=k;}
  assert.deepEqual(reload,w);balance(w);
});
test('C: one-year supplied control retains founders, bounded gains and conserved resources',()=>{
  const w=world();advanceDays(w,365);assert.equal(w.humans.filter(isAlive).length,3);
  assert.equal(w.ecology.metrics.shortfallDays,0);assert.equal(w.ecology.metrics.waterShortfallDays,0);
  for(const h of w.humans){assert.ok(total(effectiveLandHours(w,h))<=365*8);assert.ok(h.adaptation.thermal.cool<1&&h.adaptation.thermal.warm<1);}
  balance(w);assert.deepEqual(deserialize(serialize(w)),w);
});
