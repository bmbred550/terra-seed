import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,dispatch,serialize,deserialize,applyExternalHazard,SCHEMA_VERSION} from '../src/core/world.mjs';
import {FEELINGS,MIND_RULES,cared,change,inclination} from '../src/core/mind.mjs';
import {tryToMakeUp} from '../src/core/culture.mjs';
import {hearOfAdvice,wantsToLearn} from '../src/core/advice.mjs';
import {learningView,methodInterest,canTeach} from '../src/core/knowledge-state.mjs';
import {teachMethod} from '../src/core/knowledge.mjs';
import {visitValley,setOut,valleyRecord} from '../src/core/valleys.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {compactHistory} from '../src/core/population.mjs';
import {unit} from '../src/core/environment.mjs';

const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,regionalPsychology:true,regionalCulture:true,regionalAdvice:true,community:true,seed:2,lifeEvents:false};
const base=createLivingWorld(options);advanceDays(base,60);const start=serialize(base);
const world=()=>deserialize(start),rest=h=>Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0});
const tie=(w,v=0,row=null,raised=false)=>({...Object.fromEntries(FEELINGS.map(k=>[k,v])),day:w.ecology.day,at:0,raised,died:null,row});
const plan=(w,topic,extra={})=>({day:w.ecology.day,until:w.ecology.day+180,base:.5,at:0,to:null,id:null,method:null,...extra});
const say=(w,action)=>dispatch(w,{type:'advice.suggest',...action});

test('consolidation: reconciliation survives eviction of a new reciprocal tie',()=>{
  const w=world(),[a,b,c]=w.humans,present=new Map(w.humans.map(h=>[h.id,h]));
  a.mind.ties={[b.id]:tie(w,.9,w.ecology.day-1),[c.id]:tie(w,1)};
  b.mind.ties={[c.id]:tie(w,1)};
  for(let i=100;i<100+MIND_RULES.tieLimit-1;i++)b.mind.ties['human:'+i]=tie(w,1);
  a.advice.plans.peace=plan(w,'peace',{id:b.id});
  const day=w.ecology.day;
  let agreed=false;
  for(let d=day;d<day+300;d++){
    w.ecology.day=d;
    const r=tryToMakeUp(w,a,present);
    if(r?.yes){agreed=true;break;}
  }
  assert.ok(agreed,'the mediator should enable a reconciliation');
  assert.equal(b.mind.ties[a.id],undefined,'the reciprocal tie was evicted');
  assert.equal(a.mind.ties[b.id].row,null);
  assert.equal(Object.keys(b.mind.ties).length,MIND_RULES.tieLimit);
});

test('consolidation: caregiving restriction survives tie eviction, save and old-save migration',()=>{
  const w=world(),[a,b]=w.humans;
  b.biology.ageAtStartYears=10;b.biology.ageReferenceTick=w.tick;
  a.mind.ties={};b.mind.ties={};cared(w,a,b,3);
  assert.ok(a.mind.raisedWith[b.id]&&b.mind.raisedWith[a.id]);
  // Fill the bounded emotional graph and make the old pair its weakest ties.
  for(const [x,y] of [[a,b],[b,a]]){
    for(let i=100;i<100+MIND_RULES.tieLimit;i++)change(w,x,'human:'+i,Object.fromEntries(FEELINGS.map(k=>[k,1])));
    assert.equal(x.mind.ties[y.id],undefined);
    // Synthetic IDs inflated the graph for this unit test; remove them before saving.
    x.mind.ties={};
  }
  b.biology.ageAtStartYears=30;
  assert.equal(inclination(w,a,b),0);assert.equal(inclination(w,b,a),0);
  const up=deserialize(serialize(w));assert.equal(inclination(up,up.humans[0],up.humans[1]),0);
  const old=JSON.parse(serialize(w));old.schemaVersion=21;
  for(const h of old.humans)delete h.mind.raisedWith;
  old.humans[0].mind.ties[b.id]=tie(w,.1,null,true);
  const migrated=deserialize(JSON.stringify(old));assert.equal(migrated.schemaVersion,SCHEMA_VERSION);
  assert.equal(migrated.humans[0].mind.raisedWith[b.id],true);
  delete migrated.humans[0].mind.ties[b.id];
  assert.equal(inclination(migrated,migrated.humans[0],migrated.humans[1]),0);
  const bad=JSON.parse(serialize(w));bad.humans[0].mind.raisedWith[a.id]=true;
  assert.throws(()=>deserialize(JSON.stringify(bad)));
  assert.ok(applyExternalHazard(w,{id:b.id,cause:'accident',damage:100}).ok);
  compactHistory(w);assert.equal(a.mind.raisedWith[b.id],undefined);
});

test('consolidation: accepted learning advice reaches the paid teaching executor',()=>{
  const w=world(),id='woven-storage',h=w.humans.find(x=>methodInterest(w,x,id)<.35),day=w.ecology.day;
  for(const x of w.humans){
    rest(x);x.learning.lastLessonDay=null;x.mind.ties={};x.learning.beliefs={};
    Object.assign(x.learning.methods[id],{learnedDay:x===h?null:day-1,source:x===h?null:'experiment',practiceHours:x===h?0:50,workedHours:x===h?0:50,instructionHours:0,lessonProgress:0,teacherId:null,practiceDay:day});
  }
  const teacher=w.humans.find(x=>x!==h&&canTeach(w,x,id));
  assert.equal(learningView(w,h,id).reason,'Leaves it to others');
  assert.equal(teachMethod(w,teacher,h,id),false);
  h.advice.plans.learn=plan(w,'learn',{method:id});assert.ok(wantsToLearn(w,h,id));
  // Advice must not override the teacher's refusal.
  teacher.mind.ties[h.id]={...tie(w),resentment:1};
  assert.equal(teachMethod(w,teacher,h,id),false);delete teacher.mind.ties[h.id];
  assert.equal(teachMethod(w,teacher,h,id),true);
  assert.ok(teacher.subsistence.workHours>0&&h.subsistence.workHours>0);
  assert.ok(h.learning.methods[id].instructionHours>0);
  assert.equal(h.learning.methods[id].learnedDay,null);
});

test('consolidation: unrecognized camp targets never consume an advice slot',()=>{
  const w=createLivingWorld(options),before=serialize(w);
  for(const valley of [9,-1,'0',1.5])assert.equal(say(w,{topic:'store',valley}).ok,false);
  assert.equal(serialize(w),before);
  assert.ok(say(w,{topic:'store',valley:0}).ok);
});

test('consolidation: plans cannot be transmitted on or after expiry',()=>{
  const w=world(),[a,b]=w.humans,day=w.ecology.day;
  // Pick a deterministic day that would otherwise transmit.
  const n=id=>Number(id.split(':')[1]);
  let d=day;
  while(unit(w.seed,n(a.id)*131,n(b.id),1100000+d)>=.02)d++;
  w.ecology.day=d;a.advice.plans.store=plan(w,'store',{day:d-180,until:d});a.advice.trust=1;
  const count=w.advice.counts.passedOn;
  hearOfAdvice(w,b,a,1);assert.equal(w.advice.counts.passedOn,count);assert.equal(b.advice.plans.store,undefined);
  a.advice.plans.store.until=d-1;hearOfAdvice(w,b,a,1);assert.equal(w.advice.counts.passedOn,count);
  a.advice.plans.store.until=d+1;hearOfAdvice(w,b,a,1);assert.equal(w.advice.counts.passedOn,count+1);
});

test('consolidation: a migration party rechecks illness, availability and newly dependent children',()=>{
  const prepared=()=>{const w=world();rest(w.humans[0]);assert.ok(visitValley(w,w.humans[0],1));w.valleys.moving.push({from:0,to:1,ids:['human:1','human:2','human:3']});return w;};
  for(const change of [
    w=>{w.humans[0].biology.health=1;},
    w=>{w.humans[0].target={...w.humans[0].position};},
    w=>{const child=w.humans[8];child.biology.ageAtStartYears=0;child.biology.ageReferenceTick=w.tick;child.demography.parentIds=['human:1','human:2'];}
  ]){
    const w=prepared();change(w);const before=serialize(w),expected=JSON.parse(before);expected.valleys.moving=[];
    setOut(w,()=>assert.fail('a cancelled move must not emit a migration event'));
    assert.deepEqual(w,expected);
  }
  const w=prepared();setOut(w,()=>{});assert.equal(w.humans.filter(h=>h.valley===1).length,3);
  for(const e of [w.ecology,valleyRecord(w,1).ecology])for(const x of Object.values(ecologyBalance(e)))assert.ok(Math.abs(x)<.02);
  assert.equal(serialize(deserialize(serialize(w))),serialize(w));
});
