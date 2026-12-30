import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,dispatch,step,snapshot,serialize,deserialize,expandWorld} from '../src/core/world.mjs';
import {observeHuman,SURVIVAL_INTERVAL} from '../src/core/survival.mjs';
const minute=SURVIVAL_INTERVAL;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const set=(s,h,intent)=>assert.equal(dispatch(s,{type:'human.intent',id:h.id,intent}).ok,true);
const total=(s,key)=>s.cells.reduce((v,c)=>v+c.supplies[key],0);

test('the first minute produces three distinct need-led decisions and consumes only explicit supplies',()=>{
  const s=createWorld(),before=snapshot(s);
  step(s,minute-1);assert.deepEqual(s.humans,before.humans);
  step(s);assert.deepEqual(s.humans.map(h=>h.needs.lastDecision),['eat','drink','rest']);
  near(total(before,'foodKg')-total(s,'foodKg'),.1);
  near(total(before,'drinkingWaterL')-total(s,'drinkingWaterL'),.15);
  assert.ok(s.humans[0].needs.hunger<before.humans[0].needs.hunger);
  assert.ok(s.humans[1].needs.thirst<before.humans[1].needs.thirst);
  assert.ok(s.humans[2].needs.energy>before.humans[2].needs.energy);
  assert.ok(s.events.some(e=>e.type==='human.ate'&&e.foodKg===.1));
});
test('two agents contest a finite ration in stable ID order without creating food',()=>{
  const s=createWorld(),[a,b,c]=s.humans;
  for(const h of [a,b]){h.needs.hunger=80;set(s,h,'eat');}
  set(s,c,'observe');s.cells[0].supplies.foodKg=.12;
  step(s,minute);near(s.cells[0].supplies.foodKg,0);
  assert.ok(a.needs.hunger<b.needs.hunger);
  near(s.events.filter(e=>e.type==='human.ate').reduce((n,e)=>n+e.foodKg,0),.12);
  step(s,minute);assert.equal(a.needs.lastDecision,'waiting-food');assert.equal(b.needs.lastDecision,'waiting-food');
  near(total(s,'foodKg'),0);
});
test('observation has a finite radius, includes own plot, and cannot mutate state',()=>{
  const s=createWorld({width:4,length:2}),h=s.humans[0];s.humans[2].position={x:2.4,z:.7};const before=serialize(s);
  const o=observeHuman(s,h.id);
  assert.deepEqual(o.humans.map(h=>h.id),['human:2']);
  assert.ok(o.cells.some(c=>c.id==='hex:0:0'&&c.accessible));
  assert.ok(!o.cells.some(c=>c.id==='hex:3:0'));
  o.cells[0].foodKg=100;o.humans[0].position.x=5;assert.equal(serialize(s),before);
  assert.equal(observeHuman(s,'missing'),null);
});
test('a hungry agent can seek a visible adjacent ration via validated movement',()=>{
  const s=createWorld({width:2}),h=s.humans[0];h.position={x:.62,z:.25};s.humans[1].position={x:.2,z:.25};
  set(s,s.humans[1],'observe');set(s,s.humans[2],'observe');
  s.cells[0].supplies.foodKg=0;s.cells[1].supplies.foodKg=.3;set(s,h,'eat');
  step(s,minute);assert.equal(h.needs.lastDecision,'seek-food');assert.ok(h.target.x>=1);
  step(s,minute);assert.ok(h.position.x>=1);assert.equal(h.needs.lastDecision,'eat');
  near(s.cells[1].supplies.foodKg,.2);
});
test('unavailable water does not block useful food consumption or rest',()=>{
  const s=createWorld(),h=s.humans[0];
  h.needs.thirst=95;h.needs.hunger=80;h.needs.energy=25;
  for(const c of s.cells)c.supplies.drinkingWaterL=0;
  step(s,minute);assert.equal(h.needs.lastDecision,'eat');
  step(s,minute);assert.equal(h.needs.lastDecision,'rest');
});
test('survival intent is validated and cannot bypass fixed minute cadence',()=>{
  const s=createWorld(),h=s.humans[0],before=serialize(s);
  assert.equal(dispatch(s,{type:'human.intent',id:h.id,intent:'magic'}).ok,false);
  assert.equal(dispatch(s,{type:'human.intent',id:'missing',intent:'rest'}).ok,false);
  assert.equal(serialize(s),before);
  set(s,h,'rest');const energy=h.needs.energy;
  for(let i=0;i<5;i++)set(s,h,'rest');assert.equal(h.needs.energy,energy);
  step(s,minute);near(h.needs.energy,energy-.12+1.2);
});
test('survival meters saturate and empty supplies remain empty; deterministic after save and reload',()=>{
  const s=createWorld();for(const c of s.cells){c.supplies.foodKg=0;c.supplies.drinkingWaterL=0;}
  for(const h of s.humans){h.needs.hunger=99.99;h.needs.thirst=99.99;h.needs.energy=.01;set(s,h,'observe');}
  step(s,minute);for(const h of s.humans)assert.deepEqual([h.needs.hunger,h.needs.thirst,h.needs.energy],[100,100,0]);
  const b=deserialize(serialize(s));step(s,minute*10);for(let n=0;n<10;n++)step(b,minute);
  assert.deepEqual(s,b);assert.equal(total(s,'foodKg'),0);assert.equal(total(s,'drinkingWaterL'),0);
});
test('v1 save migration preserves all prior fields, adds explicit sky and initial survival state',()=>{
  const s=createWorld({width:2,topology:'square'});for(const [i,p] of [[.37,.32],[.94,.70],[1.57,.35]].entries())s.humans[i].position={x:p[0],z:p[1]};step(s,10);expandWorld(s,3,2);
  const old=snapshot(s);old.schemaVersion=1;delete old.dimensions.skyHeightM;delete old.grid;
  for(const c of old.cells){delete c.supplies;delete c.geography;}for(const h of old.humans)delete h.needs;
  const migrated=deserialize(JSON.stringify(old));assert.deepEqual(migrated,s);
  const invalid=snapshot(old);invalid.cells[0].waterL=-5;assert.throws(()=>deserialize(JSON.stringify(invalid)));
  const invalidV2=snapshot(s);invalidV2.dimensions.skyHeightM=2;assert.throws(()=>deserialize(serialize(invalidV2)));
  invalidV2.dimensions.skyHeightM=1;invalidV2.humans[0].needs.energy=101;assert.throws(()=>deserialize(serialize(invalidV2)));
  invalidV2.humans[0].needs.energy=50;invalidV2.cells[0].supplies.foodKg=-1;assert.throws(()=>deserialize(serialize(invalidV2)));
});
test('expansion never adds starter rations nor replenishes exhausted supplies and keeps sky depth',()=>{
  const s=createWorld();step(s,minute);const totals=[total(s,'foodKg'),total(s,'drinkingWaterL')];
  expandWorld(s,4,3);
  assert.deepEqual([total(s,'foodKg'),total(s,'drinkingWaterL')],totals);
  assert.equal(s.dimensions.skyHeightM,1);assert.equal(s.dimensions.soilDepthM,1);
});
