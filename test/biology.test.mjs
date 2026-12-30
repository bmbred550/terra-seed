import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,dispatch,step,serialize,deserialize,snapshot,applyExternalHazard,validateMove,SCHEMA_VERSION} from '../src/core/world.mjs';
import {BIOLOGY_RULES,isAlive,initialBiology,movementCapacity} from '../src/core/biology.mjs';
import {observeHuman,inspectDecision} from '../src/core/survival.mjs';
const minute=240;
const advance=(s,n)=>{for(let i=0;i<n;i++)step(s,minute);};
function isolated(){
  const s=createWorld({topology:'square',width:2}),h=s.humans[0];
  s.humans=[h];h.needs={hunger:0,thirst:0,energy:100,intent:'observe',lastDecision:'observe'};
  s.cells[0].supplies={foodKg:0,drinkingWaterL:0};return [s,h];
}
for(const [key,cause] of [['food','starvation'],['water','dehydration'],['energy','exhaustion']]){
 test(key+' deprivation has a grace period and causes terminal death',()=>{
  const [s,h]=isolated();const rule=BIOLOGY_RULES[key];
  const meter={food:'hunger',water:'thirst',energy:'energy'}[key];
  h.needs[meter]=key==='energy'?0:100;
  // Suppress unrelated deprivation; supply each other need in the controlled test.
  const tick=()=>{for(const k of ['hunger','thirst','energy'])if(k!==meter)h.needs[k]=k==='energy'?100:0;step(s,minute);};
  for(let i=0;i<rule.graceMinutes;i++)tick();
  assert.equal(h.biology.health,100);assert.equal(h.biology.deprivationMinutes[key],rule.graceMinutes);
  tick();assert.equal(h.biology.health,100-rule.damagePerMinute);
  while(isAlive(h))tick();
  assert.equal(h.biology.death.cause,cause);assert.equal(h.biology.health,0);
  assert.equal(s.events.filter(e=>e.type==='human.died').length,1);
  const terminal=snapshot(h);advance(s,5);assert.deepEqual(h,terminal);
 });
}
test('supplied control stays healthy and resource consumption is finite',()=>{
  const [s,h]=isolated();h.needs.intent='auto';s.cells[0].supplies={foodKg:20,drinkingWaterL:20};
  advance(s,1000);assert.equal(h.biology.health,100);assert.ok(isAlive(h));assert.ok(s.cells[0].supplies.foodKg<20&&s.cells[0].supplies.drinkingWaterL<20);
});
test('drinking and rest at the boundary avert damage; recovery is bounded',()=>{
 const [s,h]=isolated();h.needs.thirst=100;advance(s,BIOLOGY_RULES.water.graceMinutes+1);
 assert.equal(h.biology.health,96);h.needs.intent='drink';s.cells[0].supplies.drinkingWaterL=.15;
 step(s,minute);assert.equal(h.biology.deprivationMinutes.water,0);assert.equal(h.biology.health,96);
 assert.equal(s.cells[0].supplies.drinkingWaterL,0);
 h.needs.thirst=10;h.needs.hunger=10;h.needs.energy=0;h.needs.intent='observe';
 advance(s,BIOLOGY_RULES.energy.graceMinutes);h.needs.intent='rest';const health=h.biology.health;
 step(s,minute);assert.ok(h.needs.energy>0);assert.equal(h.biology.deprivationMinutes.energy,0);assert.equal(h.biology.health,health);
 h.needs.energy=80;h.needs.intent='observe';advance(s,20);assert.equal(h.biology.health,100);
});
test('external hazard API validates, damages and kills once; player dispatch cannot invoke it',()=>{
 const s=createWorld(),h=s.humans[0];const before=serialize(s);
 for(const hazard of [{id:h.id,cause:'magic',damage:10},{id:h.id,cause:'accident',damage:-1},{id:'missing',cause:'accident',damage:10},{id:h.id,cause:'accident',damage:NaN}])assert.equal(applyExternalHazard(s,hazard).ok,false);
 assert.equal(dispatch(s,{type:'human.hazard',id:h.id,cause:'accident',damage:100}).ok,false);assert.equal(serialize(s),before);
 assert.equal(applyExternalHazard(s,{id:h.id,cause:'accident',damage:30}).ok,true);assert.equal(h.biology.health,70);
 assert.equal(applyExternalHazard(s,{id:h.id,cause:'disaster',damage:70}).ok,true);assert.equal(h.biology.death.cause,'external:disaster');
 const dead=serialize(s);assert.equal(applyExternalHazard(s,{id:h.id,cause:'disaster',damage:1}).ok,false);assert.equal(serialize(s),dead);
});
test('death cancels movement, removes occupancy and observation, preserves identity and rejects all commands',()=>{
 const s=createWorld({topology:'square',width:2}),[h,b]=s.humans;
 h.position={x:.4,z:.3};b.position={x:.9,z:.3};s.humans[2].position={x:1.55,z:.7};
 assert.equal(dispatch(s,{type:'human.move',id:h.id,target:{x:.4,z:.7}}).ok,true);
 applyExternalHazard(s,{id:h.id,cause:'accident',damage:100});assert.equal(h.target,null);
 assert.equal(observeHuman(s,h.id),null);assert.ok(!observeHuman(s,b.id).humans.some(x=>x.id===h.id));
 assert.equal(inspectDecision(s,h.id,validateMove).activity,'dead');
 const before=serialize(s);
 for(const command of [{type:'human.intent',intent:'eat'},{type:'human.stop'},{type:'human.move',target:{x:.4,z:.7}}])assert.equal(dispatch(s,{...command,id:h.id}).ok,false);
 assert.equal(serialize(s),before);assert.equal(dispatch(s,{type:'human.move',id:b.id,target:h.position}).ok,true);
 step(s,20);assert.deepEqual(b.position,h.position);assert.equal(s.humans.length,3);assert.deepEqual(deserialize(serialize(s)),s);
});
test('exhaustion blocks motion, health grades ability and movement speed',()=>{
 const [s,h]=isolated();h.needs.energy=0;assert.equal(validateMove(s,h.id,{x:.6,z:.4}).ok,false);
 h.needs.energy=50;applyExternalHazard(s,{id:h.id,cause:'accident',damage:50});assert.equal(movementCapacity(h),.5);
 const target={x:h.position.x,z:h.position.z+.3};assert.equal(validateMove(s,h.id,target).ability,.5);
 dispatch(s,{type:'human.move',id:h.id,target});const z=h.position.z;step(s);assert.ok(Math.abs(h.position.z-z-.05)<1e-8);
});
test('v3 migration preserves prior state and does not invent prior injury or demographics; v4 strictness',()=>{
 const s=createWorld();step(s,minute);const legacy=snapshot(s);legacy.schemaVersion=3;for(const h of legacy.humans)delete h.biology;
 const result=deserialize(JSON.stringify(legacy));assert.equal(result.schemaVersion,SCHEMA_VERSION);assert.deepEqual(result,s);
 for(const modify of [b=>b.health=0,b=>b.health=101,b=>b.deprivationMinutes.water=-1,b=>{b.status='dead';b.health=0;b.death={tick:9999,cause:'dehydration'}},b=>b.death={tick:0,cause:'dehydration'}]){
  const bad=snapshot(s);modify(bad.humans[0].biology);assert.throws(()=>deserialize(serialize(bad)));
 }
 assert.deepEqual(result.humans[0].biology,initialBiology());
});
test('save/reload at deprivation boundary and batched ticks preserve mortality deterministically',()=>{
 const [s,h]=isolated();h.needs.thirst=100;advance(s,BIOLOGY_RULES.water.graceMinutes);
 const clone=deserialize(serialize(s));step(s,minute*30);advance(clone,30);
 assert.deepEqual(s,clone);assert.equal(h.biology.death.cause,'dehydration');
});
test('the untouched founding fixture eventually fails without replenishment and retains all three records',()=>{
 const s=createWorld();for(let hour=0;hour<24&&s.humans.some(isAlive);hour++)step(s,minute*60);
 assert.equal(s.humans.filter(isAlive).length,0);assert.equal(s.humans.length,3);
 assert.deepEqual(s.humans.map(h=>h.id),['human:1','human:2','human:3']);assert.deepEqual(deserialize(serialize(s)),s);
 const records=snapshot(s.humans);step(s,minute*60);assert.deepEqual(s.humans,records);
});
