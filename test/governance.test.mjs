import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {withValley} from '../src/core/valleys.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {change} from '../src/core/mind.mjs';
import {updateCouncils,policyFor} from '../src/core/governance.mjs';

const flags=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalBalance','regionalContact','regionalTechnology','regionalInvention','regionalTribes','regionalGeography','regionalExchange','regionalSettlement','regionalAdvice'].map(k=>[k,true]));
const make=(opts={})=>createLivingWorld({...flags,seed:2,tribeCount:3,foundersPerTribe:9,regionalForestFood:true,governanceMode:'player',...opts});
test('society: v29 migration preserves the old physical and decision state',()=>{
  const old=make({regionalForestFood:false,governanceMode:null});
  const raw=JSON.parse(serialize(old));raw.schemaVersion=29;delete raw.regionalForestFood;delete raw.governanceMode;
  assert.deepEqual(deserialize(JSON.stringify(raw)),old);
});
test('society: distinct woodland producers remain bounded and conserve mass',()=>{
  const w=make(),control=make({regionalForestFood:false});
  const forest=w.ecology.patches.filter(p=>p.woodlandM2>0);
  assert.ok(forest.length>0);
  assert.ok(forest.every(p=>p.forestPlantKg===p.woodlandM2*.005));
  assert.ok(w.ecology.patches.some((p,i)=>p.seedKg>control.ecology.patches[i].seedKg));
  advanceDays(w,60);
  for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)]){
    assert.ok(e.patches.every(p=>p.forestPlantKg>=0&&p.forestPlantKg<=p.woodlandM2*.018+1e-8));
    assert.ok(Object.values(ecologyBalance(e)).every(x=>Math.abs(x)<.03));
  }
  assert.equal(serialize(deserialize(serialize(w))),serialize(w));
  const raw=JSON.parse(serialize(w));raw.ecology.patches[0].forestPlantKg=-1;
  assert.throws(()=>deserialize(JSON.stringify(raw)));
});
test('society: requests are local, validated and do not assign plans or resources',()=>{
  const w=make(),before=serialize(w);
  assert.equal(dispatch(w,{type:'governance.propose',valley:1,policy:'reserve'}).ok,false);
  assert.equal(dispatch(w,{type:'governance.propose',valley:0,policy:'unlimited food'}).ok,false);
  assert.equal(serialize(w),before);
  const store={...w.ecology.store};
  assert.equal(dispatch(w,{type:'governance.propose',valley:0,policy:'reserve'}).ok,true);
  assert.equal(w.ecology.governance.plan,null);assert.deepEqual(w.ecology.store,store);
  const pending=serialize(w);
  assert.equal(dispatch(w,{type:'governance.propose',valley:0,policy:'immediate'}).ok,false);
  assert.equal(serialize(w),pending);
});
test('society: paid local meetings, voluntary consent and expiration',()=>{
  const w=make();
  assert.ok(dispatch(w,{type:"governance.propose",policy:"reserve"}).ok);
  withValley(w,0,()=>{
    const people=w.humans.filter(h=>h.tribeId==='tribe:1'&&h.biology.ageAtStartYears>=18),leader=people[0];
    assert.ok(people.length>=3);
    for(const h of people){
      const n=needsFor(h,w.tick);Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...n});
      if(h!==leader)change(w,h,leader.id,{trust:1,respect:1});
    }
    updateCouncils(w);
    const g=w.ecology.governance;
    assert.equal(g.meetings,1);assert.equal(g.accepted+g.rejected,1);
    assert.ok(g.hours>=.5);assert.equal(g.hours,people.reduce((n,h)=>n+h.subsistence.workHours,0));
    assert.equal(g.request,null);assert.ok(g.lastResult);
    if(g.plan){for(const h of people)assert.equal(policyFor(w,h),g.plan.members.includes(h.id)?'reserve':null);}
    const copy=JSON.stringify(g);updateCouncils(w);assert.equal(JSON.stringify(g),copy);
  });
  const save=serialize(w);assert.equal(serialize(deserialize(save)),save);
  advanceDays(w,31);assert.equal(w.ecology.governance.plan,null);
});
test('society: governance is deterministic on reload and disabled for observer',()=>{
  const a=make({governanceMode:'adaptive'}),b=deserialize(serialize(a)),o=make({governanceMode:'observer'});
  advanceDays(a,90);advanceDays(b,30);const c=deserialize(serialize(b));advanceDays(c,60);advanceDays(o,90);
  assert.equal(serialize(a),serialize(c));assert.equal(o.ecology.governance.meetings,0);
});
