import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,step,serialize,deserialize,snapshot,expandWorld,applyExternalHazard} from '../src/core/world.mjs';
import {observeHuman} from '../src/core/survival.mjs';
import {DAY_TICKS,YEAR_TICKS,ageYears,diseaseRisk,ageingRisk,diseaseFertilityModifier} from '../src/core/life-events.mjs';
import {movementCapacity} from '../src/core/biology.mjs';
import {landMesh} from '../src/view/renderer.mjs';
const minute=240;
const scenario=()=>createWorld({river:true,lifeEvents:true});
test('river scenario adds exactly one adjacent source, retains 1m² hex and three humans',()=>{
 const s=scenario(),r=s.cells[1];assert.equal(s.cells.length,2);assert.equal(r.id,'hex:1:0');assert.equal(r.geography.surfaceWater,'river');assert.equal(s.grid.tileAreaM2,1);assert.equal(s.humans.length,3);
 assert.ok(s.humans.every(h=>observeHuman(s,h.id).cells.some(c=>c.id===r.id&&c.waterAccessible)));
 assert.ok(landMesh(s).data.every(Number.isFinite));
 expandWorld(s,3,2);assert.equal(s.cells.filter(c=>c.river).length,1);assert.equal(s.cells[1],r);assert.deepEqual(deserialize(serialize(s)),s);
});
test('river supplies real water to adjacent bank and balances upstream, outflow and consumption',()=>{
 const s=scenario(),r=s.cells[1];s.cells[0].supplies.drinkingWaterL=0;
 for(const h of s.humans){h.needs.intent='drink';h.needs.thirst=90;}
 step(s,minute);assert.ok(Math.abs(r.river.consumedL-.45)<1e-8);
 assert.ok(s.humans.every(h=>h.needs.thirst<90));
 step(s,minute);assert.ok(Math.abs(r.river.capacityL+r.river.inflowL-r.river.outflowL-r.river.consumedL-r.supplies.drinkingWaterL)<1e-8);
 assert.deepEqual(deserialize(serialize(s)),s);
 const bad=snapshot(s);bad.cells[1].river.consumedL+=1;assert.throws(()=>deserialize(serialize(bad)));
});
test('river scenario prevents dehydration in first day, food remains finite',()=>{
 const s=scenario();for(let i=0;i<24;i++)step(s,minute*60);
 assert.ok(s.humans.every(h=>h.biology.death?.cause!=='dehydration'));assert.equal(s.cells[0].supplies.foodKg,0);assert.ok(s.cells[1].river.consumedL>0);
});
test('age derived from elapsed simulation and frozen at death; risks increase with age',()=>{
 const s=scenario(),h=s.humans[0];assert.equal(ageYears(h,0),20);assert.equal(ageYears(h,YEAR_TICKS),21);assert.ok(diseaseRisk(90)>diseaseRisk(20));assert.ok(ageingRisk(100)>ageingRisk(60));
 applyExternalHazard(s,{id:h.id,cause:'accident',damage:100});assert.equal(ageYears(h,YEAR_TICKS),20);
});
test('illness reduces ability and fertility modifier, damages health and can cause death',()=>{
 const s=scenario(),h=s.humans[0];h.biology.disease={kind:'generic-illness',daysRemaining:3};h.biology.health=25;h.needs.energy=100;
 assert.equal(diseaseFertilityModifier(h),0);assert.ok(Math.abs(movementCapacity(h)-.25*.65)<1e-9);
 s.tick=DAY_TICKS-1;step(s);assert.equal(h.biology.health,5);assert.equal(h.biology.disease.daysRemaining,2);
 s.tick=DAY_TICKS*2-1;step(s);assert.equal(h.biology.death.cause,'disease');assert.deepEqual(deserialize(serialize(s)),s);
});
const draw=s=>(Math.imul(s,1664525)+1013904223)>>>0;
function findSeed(predicate){for(let seed=0;seed<1000000;seed++){const a=draw(seed),b=draw(a),c=draw(b);if(predicate(a/2**32,b/2**32,c/2**32))return seed;}throw Error('No seed');}
test('daily scheduled seeded events reproduce after reload; ageing and accidents can kill',()=>{
 for(const cause of ['ageing','external:accident']){
  const s=scenario(),h=s.humans[0];s.humans=[h];h.biology.ageAtStartYears=100;
  if(cause==='ageing')s.rngState=findSeed((a,b)=>a>=diseaseRisk(100)&&b<ageingRisk(100));
  else {s.rngState=findSeed((a,b,c)=>a>=diseaseRisk(100)&&b>=ageingRisk(100)&&c<.003);h.biology.health=1;h.needs.hunger=80;h.needs.intent='observe';}
  s.tick=DAY_TICKS-1;const clone=deserialize(serialize(s));step(s);step(clone);assert.deepEqual(s,clone);assert.equal(h.biology.death.cause,cause);
 }
});
test('v4 legacy state migrates without new geography or invented demographic history',()=>{
 const s=createWorld(),old=snapshot(s);old.schemaVersion=4;delete old.lifeEvents;delete old.rngState;for(const h of old.humans){delete h.biology.ageAtStartYears;delete h.biology.ageReferenceTick;delete h.biology.disease;}
 assert.deepEqual(deserialize(JSON.stringify(old)),s);
});
test('seeded illness acquisition and recovery are deterministic with sufficient health',()=>{
 const s=scenario(),h=s.humans[0];s.humans=[h];s.rngState=findSeed((a,b,c)=>a<diseaseRisk(20)&&c>=.003);s.tick=DAY_TICKS-1;
 step(s);assert.equal(h.biology.disease.kind,'generic-illness');assert.equal(diseaseFertilityModifier(h),0);
 for(let day=2;day<=4;day++){s.tick=DAY_TICKS*day-1;s.rngState=42;h.needs.hunger=0;h.needs.thirst=0;h.needs.energy=100;step(s);}
 assert.equal(h.biology.disease,null);assert.equal(h.biology.health,40);assert.equal(diseaseFertilityModifier(h),1);
});
