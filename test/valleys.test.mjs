import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch,step,applyExternalHazard} from '../src/core/world.mjs';
import {VALLEY_RULES as R,visitValley,setOut,withValley,viewValley,residents,campOverview,valleyRecord,validValleys} from '../src/core/valleys.mjs';
import {ecologyBalance,validEcology} from '../src/core/ecology.mjs';
import {knowsMethod} from '../src/core/knowledge-state.mjs';
import {isAlive} from '../src/core/biology.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,reproduction:true,community:true,lifeEvents:false};
const base=createLivingWorld({...options,seed:2,sensitivity:{valleys:false}});advanceDays(base,300);const start=serialize(base);
const world=()=>{const w=deserialize(start);w.sensitivity=null;return w;},save=w=>assert.deepEqual(deserialize(serialize(w)),w),quiet=()=>{};
const rest=h=>Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0});
const balanced=w=>{for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)])for(const v of Object.values(ecologyBalance(e)))assert.ok(Math.abs(v)<.02,String(v));};
/** Somebody has looked next door and these people have said they will go. */
function settled(ids=['human:1','human:2','human:4','human:5'],to=1){
  const w=world(),h=w.humans[0];rest(h);assert.ok(visitValley(w,h,to));w.valleys.moving.push({from:0,to,ids});return w;
}
test('valleys: a look next door costs a real day trip, gives an estimate, and only a neighbour can be reached',()=>{
  const w=world(),h=w.humans[0],s=()=>serialize(w);let before=s();
  for(const n of [0,2,-3])assert.equal(visitValley(w,h,n),null);h.subsistence.workHours=8;before=s();assert.equal(visitValley(w,h,1),null);assert.equal(s(),before);
  rest(h);const seen=visitValley(w,h,1);assert.ok(h.subsistence.travelHours>1&&h.subsistence.workHours===R.lookHours);assert.equal(w.valleys.visits,1);assert.equal(seen.people,0);
  const v=valleyRecord(w,1);assert.equal(v.foundedDay,null);assert.equal(v.ecology.day,w.ecology.day);assert.notDeepEqual(v.ecology.patches[3].fertility,w.ecology.patches[3].fertility);balanced(w);
  const again=world();rest(again.humans[0]);visitValley(again,again.humans[0],1);assert.equal(serialize(again),serialize(w)); // replay
});
test('valleys: land reached later has had the weather it would have had, dry years included',()=>{
  const make=dry=>{const w=createLivingWorld({...options,seed:3,sensitivity:{valleys:false}});if(dry)w.climate.rainMmPerHour*=.25;advanceDays(w,365);if(dry)w.climate.rainMmPerHour*=4;advanceDays(w,1);w.sensitivity=null;const h=w.humans[0];rest(h);visitValley(w,h,1);return w;};
  const wild=w=>valleyRecord(w,1).ecology.patches.reduce((n,p)=>n+p.wildKg,0);const dry=make(true);assert.equal(dry.valleys.climates.length,3);assert.ok(wild(dry)<.9*wild(make(false)));
});
test('valleys: a party founds a camp, food moves kilogram for kilogram, and people keep what they know',()=>{
  const w=settled(),h=w.humans[0],m=h.learning.methods.cultivation;Object.assign(m,{learnedDay:1,source:'experiment'});w.knowledge.discoveries.cultivation++;w.knowledge.trialsStarted++;
  const total=()=>[w.ecology,...w.valleys.list.map(v=>v.ecology)].reduce((n,e)=>n+Object.values(e.store).reduce((a,b)=>a+b,0),0),kg=total();
  setOut(w,quiet);const v=valleyRecord(w,1);assert.equal(v.foundedDay,w.ecology.day);assert.equal(residents(w,1).length,4);assert.ok(Math.abs(total()-kg)<1e-9);
  assert.ok(v.ecology.ledger.arrivedKg>0&&v.ecology.ledger.arrivedKg<=4*R.carryKg);assert.equal(v.ecology.ledger.arrivedKg,w.ecology.ledger.departedKg);balanced(w);
  assert.equal(withValley(w,1,()=>knowsMethod(w,w.humans.find(x=>x.id===h.id),'cultivation')),true);assert.equal(h.outlook.land.last,null);
  advanceDays(w,40);save(w);balanced(w);assert.equal(w.valleys.here,0);
  const e=v.ecology,far=e.knownPatches.length;assert.ok(far>1&&w.ecology.knownPatches.length>far); // the new valley has to be explored again
});
test('valleys: an adult who dies overnight stops the party, and nobody goes twice',()=>{
  const w=settled();w.humans[0].biology.status='dead';w.humans[0].biology.death={tick:w.tick,cause:'test'};setOut(w,quiet);assert.equal(residents(w,1).length,0);assert.equal(w.valleys.moving.length,0);
  const x=settled();x.valleys.moving.push({from:0,to:1,ids:['human:1']});assert.equal(validValleys(x),false);
});
test('valleys: two camps do not crowd, infect or teach each other, and both are controlled in their own place',()=>{
  const w=settled();advanceDays(w,1);const there=residents(w,1),b=there[0],a=residents(w,0).find(a=>isAlive(a)&&there.every(o=>o===b||Math.hypot(o.position.x-a.position.x,o.position.z-a.position.z)>.35));
  b.position={...a.position};assert.doesNotThrow(()=>deserialize(serialize(w)));
  assert.equal(dispatch(w,{type:'human.move',id:b.id,target:{x:a.position.x+.02,z:a.position.z}}).ok,true);step(w,40);assert.equal(b.target,null);
  assert.equal(dispatch(w,{type:'land.water',id:w.cells[0].id,litres:10,valley:1}).ok,true);assert.ok(valleyRecord(w,1).ecology.ledger.debugWaterL>0&&w.ecology.ledger.debugWaterL===0);
  assert.equal(dispatch(w,{type:'land.water',id:w.cells[0].id,litres:10,valley:7}).ok,false);
});
test('valleys: an accident in another valley ends the experiment running there',()=>{
  const w=settled();advanceDays(w,1);const v=valleyRecord(w,1),h=residents(w,1)[0];v.knowledge.pitTrial={actorId:h.id};
  assert.ok(applyExternalHazard(w,{id:h.id,cause:'accident',damage:100}).ok);assert.equal(isAlive(h),false);assert.equal(v.knowledge.pitTrial.actorId,null);
});
test('valleys: the view shows one camp and changes nothing; overview counts everybody once',()=>{
  const w=settled();advanceDays(w,2);const s=serialize(w),view=viewValley(w,1);assert.equal(view.humans.length,4);assert.equal(view.ecology,valleyRecord(w,1).ecology);assert.notEqual(view.cells[40].geography.profileId+view.cells[41].geography.profileId+view.cells[42].geography.profileId+view.cells[43].geography.profileId,w.cells.slice(40,44).map(c=>c.geography.profileId).join(''));
  assert.equal(viewValley(w,9).humans.length,w.humans.length-4);assert.equal(campOverview(w).reduce((n,c)=>n+c.people,0),w.humans.filter(isAlive).length);assert.equal(serialize(w),s);
});
test('valleys: left alone, people spread by themselves; saving halfway changes nothing',()=>{
  const w=createLivingWorld({...options,seed:2,lifeEvents:true});advanceDays(w,365);advanceDays(w,365);const half=deserialize(serialize(w));
  for(const x of [w,half])for(let y=0;y<3;y++)advanceDays(x,365);
  assert.equal(serialize(w),serialize(half));assert.ok(w.valleys.list.some(v=>v.foundedDay!==null));assert.ok(w.valleys.list.every(v=>v.foundedDay===null||v.foundedDay>365));balanced(w);
  withValley(w,w.valleys.list[0].n,()=>assert.ok(validEcology(w)));
});
test('valleys: older rule sets have none; bad records are refused',()=>{
  const old=createLivingWorld({...options,regionalLearning:false});assert.equal(old.valleys,null);assert.equal(old.humans[0].valley,undefined);advanceDays(old,3);assert.equal(old.valleys,null);
  const w=settled();advanceDays(w,1);
  for(const bad of [x=>x.humans[0].valley=5,x=>x.valleys.here=1,x=>x.valleys.list[0].n=0,x=>x.valleys.list[0].ecology.store.root+=5,x=>x.valleys.news[0][1].plantsM2=-1,x=>x.valleys.list[0].foundedDay=null,x=>x.valleys.moving=[{from:0,to:3,ids:['human:2']}]]){const x=JSON.parse(serialize(w));bad(x);assert.throws(()=>deserialize(JSON.stringify(x)),undefined,bad.toString());}
  assert.throws(()=>withValley(w,0,()=>withValley(w,1,()=>0)));assert.equal(w.valleys.here,0);save(w);
});
