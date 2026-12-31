import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,createWorld,advanceDays,step,dispatch,serialize,deserialize,SCHEMA_VERSION} from '../src/core/world.mjs';
import {initialNutrition,updateRegionalBiology,nutritionCapacity,movementCapacity,isAlive} from '../src/core/biology.mjs';
import {workCapacity} from '../src/core/subsistence.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {DAY_TICKS} from '../src/core/life-events.mjs';

const world=options=>createLivingWorld({refined:true,regionalBiology:true,lifeEvents:false,...options});
const full={water:1,energy:1,protein:1,fat:1};
const flow=(w,h,partial={})=>updateRegionalBiology(w,h,{...full,...partial},()=>{});
const balance=w=>{for(const [k,v] of Object.entries(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005,k+': '+v);};
test('B: intermittent energy deficits accumulate; adequate meals repay debt before health recovery',()=>{
  const w=world(),h=w.humans[0];
  for(let i=0;i<8;i++){flow(w,h,{energy:0});flow(w,h);}
  assert.equal(h.biology.nutrition.energy,4);
  assert.ok(h.biology.health<100);const health=h.biology.health;
  for(let i=0;i<7;i++)flow(w,h);
  assert.equal(h.biology.nutrition.energy,.5);assert.equal(h.biology.health,health);
  flow(w,h);assert.deepEqual(h.biology.nutrition,initialNutrition());assert.equal(h.biology.health,health+1);
});
test('B: macro-specific deficits do not double-count one malnutrition cause',()=>{
  const a=world(),b=world(),c=world();const h=a.humans[0],j=b.humans[0],k=c.humans[0];
  for(let i=0;i<10;i++){flow(a,h,{protein:0});flow(b,j,{protein:0,fat:0});flow(c,k,{fat:0});}
  assert.equal(h.biology.nutrition.protein,10);assert.equal(h.biology.nutrition.fat,0);
  assert.equal(j.biology.nutrition.fat,10);assert.equal(k.biology.nutrition.protein,0);
  assert.equal(h.biology.health,j.biology.health);assert.equal(h.biology.health,k.biology.health);
});
test('B: nutritional stress reduces ability before damage; recovery restores capacity',()=>{
  const w=world(),h=w.humans[0],work=workCapacity(w,h),move=movementCapacity(h);
  flow(w,h,{water:0});assert.equal(h.biology.health,100);
  assert.ok(nutritionCapacity(h)<1);assert.ok(workCapacity(w,h)<work);assert.ok(movementCapacity(h)<move);
  flow(w,h);assert.equal(workCapacity(w,h),work);assert.equal(movementCapacity(h),move);
});
test('B: sufficient regional intake leaves nutrition stress at zero and conserves ecology',()=>{
  const w=world();advanceDays(w,365);
  for(const h of w.humans){assert.equal(h.biology.health,100);assert.deepEqual(h.biology.nutrition,initialNutrition());}
  assert.equal(w.ecology.metrics.shortfallDays,0);assert.equal(w.ecology.metrics.waterShortfallDays,0);
  balance(w);assert.deepEqual(deserialize(serialize(w)),w);
});
test('B: no gathering, no starter food yields real starvation and exact ledger; dead are never updated',()=>{
  const w=world();for(const h of w.humans)assert.ok(dispatch(w,{type:'human.intent',id:h.id,intent:'observe'}).ok);
  advanceDays(w,30);assert.equal(w.population.deaths,3);assert.equal(w.population.deathsByCause.starvation,3);
  assert.equal(w.ecology.ledger.consumedKg,0);assert.equal(w.humans.filter(isAlive).length,0);
  const snapshots=w.humans.map(h=>structuredClone(h.biology)),days=w.ecology.metrics.personDays;
  advanceDays(w,1);assert.deepEqual(w.humans.map(h=>h.biology),snapshots);assert.equal(w.ecology.metrics.personDays,days);
  assert.equal(w.events.filter(e=>e.type==='human.died').length,3);balance(w);assert.deepEqual(deserialize(serialize(w)),w);
});
test('B: water stress is counted on actual drought, with conservation and terminal accounting',()=>{
  const w=world({seed:1});w.climate.rainMmPerHour=0;advanceDays(w,366);advanceDays(w,366);
  advanceDays(w,365);assert.equal(w.population.deaths,3);assert.equal(w.humans.filter(isAlive).length,0);
  assert.ok(w.ecology.metrics.waterShortfallDays>0);assert.equal(w.population.deathsByCause.dehydration,3);
  balance(w);assert.deepEqual(deserialize(serialize(w)),w);
});
test('B: v8 watershed save migration preserves exact old outcomes; v9 rejects invalid modes/stress',()=>{
  const original=createLivingWorld({refined:true,lifeEvents:false});advanceDays(original,5);
  const old=structuredClone(original);old.schemaVersion=8;delete old.regionalBiology;
  const migrated=deserialize(serialize(old));assert.equal(migrated.schemaVersion,SCHEMA_VERSION);assert.deepEqual(migrated,original);
  advanceDays(migrated,5);advanceDays(original,5);assert.deepEqual(migrated,original);
  assert.throws(()=>createLivingWorld({regionalBiology:true}));
  for(const mutate of [w=>delete w.regionalBiology,w=>delete w.humans[0].biology.nutrition,w=>w.humans[0].biology.nutrition.water=5,w=>w.humans[0].biology.nutrition.fat=-1,w=>w.regionalBiology=false]){
    const w=world();mutate(w);assert.throws(()=>deserialize(serialize(w)));
  }
  const fixture=createWorld();fixture.regionalBiology=true;assert.throws(()=>deserialize(serialize(fixture)));
});
test('B: save/resume with active nutritional stress and fixed tick subdivisions is deterministic',()=>{
  const w=world();for(const h of w.humans)dispatch(w,{type:'human.intent',id:h.id,intent:'observe'});advanceDays(w,3);
  assert.ok(w.humans[0].biology.nutrition.energy>0);const reloaded=deserialize(serialize(w));
  advanceDays(w,2);for(let n=2*DAY_TICKS;n>0;){const k=Math.min(99731,n);step(reloaded,k);n-=k;}assert.deepEqual(reloaded,w);
});
test('B: newborns start with independent valid stress; existing voluntary birth accounting intact',()=>{
  const w=world({reproduction:true});advanceDays(w,365);
  assert.ok(w.population.births>=1);const children=w.humans.filter(h=>h.biology.ageAtStartYears===0);assert.ok(children.length>=1);
  for(const child of children){assert.deepEqual(child.biology.nutrition,initialNutrition());assert.notEqual(child.biology.nutrition,w.humans[0].biology.nutrition);}
  assert.equal(w.humans.filter(isAlive).length,w.population.founders+w.population.births-w.population.deaths);
  balance(w);assert.deepEqual(deserialize(serialize(w)),w);
});
test('B: annual game-event chances map to daily cadence, nutrition and age increase illness risk',async()=>{
  const {regionalLifeRisks,dailyFromAnnual}=await import('../src/core/life-events.mjs');
  assert.ok(Math.abs(1-(1-dailyFromAnnual(.4))**365-.4)<1e-12);
  const w=world(),h=w.humans[0],risk=regionalLifeRisks(20,h);
  assert.ok(regionalLifeRisks(90,h).illness>risk.illness);
  assert.equal(risk.ageing,0);assert.ok(regionalLifeRisks(90,h).ageing>risk.ageing);
  flow(w,h,{energy:0});assert.ok(regionalLifeRisks(20,h).illness>risk.illness);
});
test('B: active generic disease with year-scale parameters reduces productivity and recovers under supplies',()=>{
  const w=world({lifeEvents:true}),h=w.humans[0];h.biology.disease={kind:'generic-illness',daysRemaining:3};
  assert.equal(workCapacity(w,h),0);advanceDays(w,1);
  assert.equal(h.biology.health,92);assert.equal(h.biology.disease.daysRemaining,2);
  advanceDays(w,2);assert.equal(h.biology.disease,null);assert.equal(h.biology.health,76);
  assert.ok(workCapacity(w,h)>0);const resumed=deserialize(serialize(w));advanceDays(w,10);advanceDays(resumed,10);assert.deepEqual(resumed,w);
  assert.ok(h.biology.health>76);
});
test('B: life events and births coexist in a supplied year-scale seeded fixture',()=>{
  const w=world({lifeEvents:true,reproduction:true});advanceDays(w,365);
  assert.ok(w.humans.filter(isAlive).length>=3);assert.ok(w.population.births>=1);
  assert.equal(w.humans.filter(isAlive).length,w.population.founders+w.population.births-w.population.deaths);
  balance(w);assert.deepEqual(deserialize(serialize(w)),w);
});
