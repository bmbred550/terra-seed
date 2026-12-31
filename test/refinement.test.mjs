import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,dispatch,step,serialize,deserialize,expandWorld} from '../src/core/world.mjs';
import {ecologyBalance,ecologyTotals,regionalFoodReport,patchForCell} from '../src/core/ecology.mjs';
import {territoryGeographyAt} from '../src/core/territory.mjs';
import {refinedWeather} from '../src/core/environment.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {getTile,tileCenter} from '../src/core/grid.mjs';
import {encodeChunks,decodeChunks,saveWorldChunked,loadWorldChunked,saveWorld} from '../src/core/storage.mjs';
import {motionIndex} from '../src/core/motion-index.mjs';

const world=options=>createLivingWorld({seed:1,refined:true,lifeEvents:false,...options});
const assertBalance=w=>{for(const [k,x] of Object.entries(ecologyBalance(w.ecology)))assert.ok(Math.abs(x)<.005,k+': '+x);};
test('v7 regional saves preserve their old ecology and exact continuation',()=>{
  const original=createLivingWorld({lifeEvents:false});advanceDays(original,20);
  const old=JSON.parse(serialize(original));old.schemaVersion=7;delete old.ecology.hydrology;
  const migrated=deserialize(JSON.stringify(old));assert.deepEqual(migrated,original);
  advanceDays(migrated,30);advanceDays(original,30);assert.deepEqual(migrated,original);
});
test('watershed corridor has one authoritative area, stable reserved geography and safe expansion',()=>{
  const w=world(),e=w.ecology,prior=ecologyTotals(e);
  assert.deepEqual(e.patches.reduce((n,p)=>n+p.landM2,0)+e.hydrology.reaches.reduce((n,r)=>n+r.areaM2,0),1e6);
  assert.equal(e.hydrology.reaches.length,10);assert.equal(w.cells.filter(c=>c.river).length,1);
  assert.equal(territoryGeographyAt(w,1,35).geography.surfaceWater,'stream');
  expandWorld(w,36,36);assert.equal(getTile(w,1,35).geography.surfaceWater,'stream');
  assert.equal(getTile(w,1,35).waterL,0);assert.equal(getTile(w,1,35).supplies.foodKg,0);
  assert.deepEqual(ecologyTotals(e),prior);
  const before=serialize(w);assert.equal(dispatch(w,{type:'land.water',id:'hex:1:35',litres:5}).ok,false);assert.equal(serialize(w),before);
  assert.deepEqual(deserialize(before),w);
});
test('refined patch water thresholds and weather vary deterministically by seed and patch',()=>{
  const a=world(),b=world({seed:2}),c=world();
  assert.deepEqual(a,c);
  assert.notDeepEqual(a.ecology.patches.map(p=>p.fieldCapacityL),b.ecology.patches.map(p=>p.fieldCapacityL));
  assert.ok(new Set(a.ecology.patches.map(p=>p.fieldCapacityL/p.landM2)).size>3);
  assert.ok(a.ecology.patches.every(p=>0<p.wiltL&&p.wiltL<p.fieldCapacityL&&p.fieldCapacityL<p.capacityL));
  const rain=Array.from({length:50},(_,i)=>refinedWeather(a.seed,i+1,a.climate).rainMm);
  assert.ok(rain.some(v=>v===0)&&rain.some(v=>v>0));assert.notDeepEqual(rain,Array.from({length:50},(_,i)=>refinedWeather(b.seed,i+1,b.climate).rainMm));
});
test('five-year wet controls conserve water, biomass and nitrogen and retain fish',()=>{
  for(const seed of [1,2,20261230]){
    const w=world({seed});for(let i=0;i<5;i++){advanceDays(w,365);assertBalance(w);}
    assert.equal(w.humans.filter(isAlive).length,3);assert.equal(w.ecology.metrics.shortfallDays,0);assert.equal(w.ecology.metrics.waterShortfallDays,0);
    assert.ok(regionalFoodReport(w).fishCount>0);assert.ok(w.ecology.hydrology.reaches.every(r=>r.invertebrates>0));
    assert.ok(w.ecology.ledger.riverDischargeL>0&&w.ecology.ledger.drinkingL>0);assert.deepEqual(deserialize(serialize(w)),w);
  }
});
test('persistent drought depletes actual catchment and causes habitat and human failure',()=>{
  const w=world();w.climate.rainMmPerHour=0;
  for(let i=0;i<3;i++)advanceDays(w,365);assertBalance(w);
  assert.equal(w.ecology.hydrology.reaches[0].waterL,0);assert.equal(regionalFoodReport(w).fishCount,0);
  assert.ok(w.ecology.metrics.waterShortfallDays>0);assert.equal(w.humans.filter(isAlive).length,0);
});
test('scarce food and water are shared proportionally among eligible humans',()=>{
  const w=world();
  // Debit altered stocks from explicit boundary ledgers; test deliberately near-empty catchment.
  const h=w.ecology.hydrology;w.climate.rainMmPerHour=0;
  w.ecology.ledger.riverDischargeL+=h.groundwaterL;h.groundwaterL=0;
  w.ecology.ledger.riverNOutKg+=h.groundwaterNkg;h.groundwaterNkg=0;
  for(const r of h.reaches){w.ecology.ledger.riverDischargeL+=r.waterL;r.waterL=0;}
  h.reaches[0].waterL=6;w.ecology.ledger.riverDischargeL-=6;
  for(const p of w.ecology.patches){w.ecology.ledger.drainageL+=p.waterL;p.waterL=0;}
  // Camp stash small, all actors observe (no gathering). Source buffer remains one litre.
  const p=patchForCell(w,w.cells[0]);p.seedKg-=.3;w.ecology.store.seed=.3;
  for(const person of w.humans)person.needs.intent='observe';
  advanceDays(w,1);assertBalance(w);
  const [a,b,c]=w.humans.map(h=>h.subsistence);
  assert.ok(a.energyKcal>0&&a.energyKcal<2400&&a.waterL<3);
  assert.ok(Math.abs(a.energyKcal-b.energyKcal)<1e-9&&Math.abs(a.energyKcal-c.energyKcal)<1e-9);
  assert.ok(Math.abs(a.waterL-b.waterL)<1e-9&&Math.abs(a.waterL-c.waterL)<1e-9);
});
test('motion broad phase returns all possible swept collisions and updates moved actors',()=>{
  const w=world(),index=motionIndex(w.humans),a={x:0,z:0},b={x:1,z:1};
  assert.ok(w.humans.every(h=>index.candidates(a,b,.135).includes(h)));
  const h=w.humans[0],old=h.position;h.position={x:9,z:9};index.relocate(h,old);
  assert.ok(!index.candidates(a,b,.135).includes(h));assert.ok(index.candidates(h.position,h.position,.135).includes(h));
});
test('indexed regional motion matches legacy swept motion and tick batching',()=>{
  const a=world(),b=createLivingWorld({seed:1,lifeEvents:false}),c=world();
  for(const w of [a,b,c])for(const [i,h] of w.humans.entries())h.position=tileCenter(w.grid,getTile(w,i===0?3:8,3+i));
  const target=tileCenter(a.grid,getTile(a,3,8)),command={type:'human.move',id:'human:1',target};
  for(const w of [a,b,c])assert.ok(dispatch(w,command).ok);
  step(a,100);step(b,100);for(let i=0;i<100;i++)step(c);
  assert.deepEqual(a.humans,b.humans);assert.deepEqual(a,c);
});
test('watershed save validation rejects missing hydrology, impossible channel and stock edits',()=>{
  const w=world();for(const mutate of [s=>delete s.ecology.hydrology,s=>s.ecology.hydrology.reaches[0].waterL+=99,s=>s.ecology.hydrology.bufferL=2,s=>getTile(s,1,2).grassKgM2=.1]){
    const s=JSON.parse(serialize(w));mutate(s);assert.throws(()=>deserialize(JSON.stringify(s)));
  }
});
test('chunk codec restores Unicode across boundaries, checks missing and corrupted data',()=>{
  const json=serialize(world()),{manifest,chunks}=encodeChunks(json,511);
  assert.equal(decodeChunks(manifest,chunks),json);
  const unicode='test😀á世';const x=encodeChunks(unicode,5);assert.equal(decodeChunks(x.manifest,x.chunks),unicode);
  assert.throws(()=>decodeChunks(manifest,chunks.slice(1)));const corrupt=[...chunks];corrupt[0]='x'+corrupt[0].slice(1);assert.throws(()=>decodeChunks(manifest,corrupt));
});
test('a stale depleted-site observation can be corrected by a paid revisit',()=>{
  const w=world(),e=w.ecology,id=e.patches[0].id;
  e.knownPatches=e.patches.map(p=>p.id);e.observed=Object.fromEntries(e.knownPatches.map(id=>[id,{seedKg:0,rootKg:0,herbivores:0,day:0}]));
  for(const person of w.humans)person.needs.intent='observe';
  advanceDays(w,7);
  for(const person of w.humans)person.needs.intent='auto';
  advanceDays(w,1);
  assert.equal(e.observed[id].day,8);
  assert.ok(e.metrics.harvestKg>0&&w.humans.some(h=>h.subsistence.workHours>=.25&&h.subsistence.travelHours>0));
  assertBalance(w);
});

function fakeDatabase(){
  let committed=new Map(),created=false,fail=false;
  const api={open(){
    const request={};
    queueMicrotask(()=>{
      request.result={
        createObjectStore(){},
        close(){},
        transaction(_name,mode){
          const working=new Map(committed);let pending=0,finished=false;
          const complete=()=>queueMicrotask(()=>{
            if(finished||pending)return;
            finished=true;if(mode==='readwrite')committed=working;tx.oncomplete?.();
          });
          const enqueue=fn=>{pending++;queueMicrotask(()=>{if(finished)return;fn();pending--;complete();});};
          const tx={
            abort(){if(finished)return;finished=true;tx.onabort?.();},
            objectStore(){return {
              clear(){enqueue(()=>working.clear());},
              put(value,key){if(fail&&key==='manifest')throw new Error('Simulated write failure');enqueue(()=>working.set(key,value));},
              get(key){const req={};enqueue(()=>{req.result=working.get(key);req.onsuccess?.();});return req;}
            };}
          };
          complete();return tx;
        }
      };
      if(!created){created=true;request.onupgradeneeded?.();}
      request.onsuccess?.();
    });
    return request;
  }};
  return {api,failNext(){fail=true;},clearFailure(){fail=false;},corrupt(){committed.delete('chunk:0');}};
}
test('chunked storage falls back to legacy, commits snapshots and preserves previous write on abort (test double)',async()=>{
  const fake=fakeDatabase(),legacy=new Map(),store={setItem:(k,v)=>legacy.set(k,v),getItem:k=>legacy.get(k)??null};
  const w=world();saveWorld(store,w);assert.deepEqual(await loadWorldChunked(fake.api,store),w);
  advanceDays(w,2);await saveWorldChunked(fake.api,w);const saved=serialize(w);
  advanceDays(w,1);fake.failNext();
  await assert.rejects(saveWorldChunked(fake.api,w));
  fake.clearFailure();assert.equal(serialize(await loadWorldChunked(fake.api,store)),saved);
  fake.corrupt();await assert.rejects(loadWorldChunked(fake.api,store));
});
