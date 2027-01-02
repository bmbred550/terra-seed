import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,SCHEMA_VERSION} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {dailySubsistence,needsFor} from '../src/core/subsistence.mjs';
import {withValley,considerWater} from '../src/core/valleys.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {initialResilience,waterOutlook,droughtFactor} from '../src/core/resilience.mjs';
import {isAlive} from '../src/core/biology.mjs';
const make=(extra={})=>createLivingWorld({...SCENARIOS.resilience,seed:7,...extra});
test('Q2: regional droughts are seeded, bounded, and locally different',()=>{
  const a=Array.from({length:3650},(_,i)=>droughtFactor(1,0,i+1));
  const b=Array.from({length:3650},(_,i)=>droughtFactor(1,2,i+1));
  assert.ok(a.includes(.25));assert.ok(a.includes(1));assert.notDeepEqual(a,b);
  assert.deepEqual(a,Array.from({length:3650},(_,i)=>droughtFactor(1,0,i+1)));
});
test('Q2: no panic from a rapid drop in an otherwise ample source',()=>{
  const e={day:7,resilience:initialResilience()};e.resilience.source=[{day:1,litres:18000},{day:2,litres:15000},{day:3,litres:13000},{day:4,litres:11000},{day:5,litres:9000},{day:6,litres:7000},{day:7,litres:5000}];
  assert.equal(waterOutlook(e,45).warning,false);
  e.resilience.source=e.resilience.source.map(x=>({...x,litres:x.litres/100}));assert.equal(waterOutlook(e,45).warning,true);
});
test('Q2: paid downstream collection transfers water and nitrogen without creating either',()=>{
  const w=make();advanceDays(w,1);
  withValley(w,0,()=>{
    const e=w.ecology,h=e.hydrology,r=h.reaches[0],next=h.reaches[1];
    // Move the source water and its N to the aquifer, not outside the ledger.
    h.groundwaterL+=r.waterL;h.groundwaterNkg+=r.dissolvedNkg;r.waterL=r.dissolvedNkg=0;
    assert.ok(next.waterL>100);
    const previous=e.ledger.drinkingL,old=e.resilience.carriedL,need=w.humans.filter(isAlive).reduce((n,h)=>n+needsFor(h,w.tick).waterL,0);
    dailySubsistence(w,()=>{});
    assert.ok(e.resilience.carriedL>old);assert.ok(e.resilience.collectionTrips>0);
    assert.ok(Math.abs(e.ledger.drinkingL-previous-need)<1e-7);
    assert.ok(w.humans.filter(isAlive).every(h=>h.subsistence.waterL>=.99*needsFor(h,w.tick).waterL));
    const b=ecologyBalance(e);assert.ok(Math.abs(b.waterL)<.01);assert.ok(Math.abs(b.nitrogenKg)<.001);
  });
});
test('Q2: local water pressure motivates paid scouts; no intention to go means no forced migration',()=>{
  const w=make();advanceDays(w,3);
  withValley(w,0,()=>{
    const e=w.ecology,s=w.valleys;e.resilience.source=[{day:e.day,litres:0}];for(const h of w.humans)Object.assign(h.subsistence,{waterL:0,travelHours:0,workHours:0,careHours:0});
    s.news[0]={};for(const h of w.humans)h.needs.intent='stay';
    const visits=s.visits;considerWater(w);assert.equal(s.visits,visits);assert.ok(!s.moving.some(m=>m.from===0&&m.water));
    for(const h of w.humans)h.needs.intent='auto';
    considerWater(w);assert.ok(s.visits>visits);
    assert.ok(Object.values(s.news[0]).some(n=>n.water&&n.water.day<=e.day));
    assert.ok(s.moving.some(m=>m.from===0&&m.water));
  });
});
test('Q2: save migration, invalid observation rejection, deterministic replay',()=>{
  assert.equal(SCHEMA_VERSION,33);
  const old=make({regionalResilience:false}),x=JSON.parse(serialize(old));x.schemaVersion=32;delete x.regionalResilience;
  assert.deepEqual(deserialize(JSON.stringify(x)),old);
  const a=make(),b=deserialize(serialize(a));advanceDays(a,60);advanceDays(b,30);advanceDays(b,30);assert.equal(serialize(a),serialize(b));
  const bad=JSON.parse(serialize(a));bad.ecology.resilience.source=[{day:99999,litres:0}];assert.throws(()=>deserialize(JSON.stringify(bad)));
  assert.throws(()=>createLivingWorld({regionalResilience:true}));
});
