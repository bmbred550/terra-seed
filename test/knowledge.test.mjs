import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch,applyExternalHazard,step} from '../src/core/world.mjs';
import {LEARNING_RULES as R,knowledgeReport,knowsMethod,studyReady,effectiveSkillHours,skillFactor,skillProficiency} from '../src/core/knowledge-state.mjs';
import {beginCultivationTrial,observeCultivationTrial,harvestCultivationTrial,weaveStorageTrial,enableMethod,sow,buildFoodBin,cultivationAccess} from '../src/core/agriculture.mjs';
import {teachMethod,updateKnowledge} from '../src/core/knowledge.mjs';
import {ecologyBalance,ecologyTotals} from '../src/core/ecology.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {tileCenter} from '../src/core/grid.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,lifeEvents:false};
const newWorld=extra=>createLivingWorld({...options,...extra});
const to=(w,day)=>{while(w.ecology.day<day)advanceDays(w,Math.min(365,day-w.ecology.day));};
const save=w=>assert.deepEqual(deserialize(serialize(w)),w);
const balance=w=>{for(const v of Object.values(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005);};
test('G: no normal-world grant, unknown method blocks production and trial needs evidence',()=>{
  const w=newWorld(),h=w.humans[0],before=serialize(w);
  assert.equal(knowsMethod(w,h,'cultivation'),false);assert.equal(cultivationAccess(w,h).accessibleM2,0);
  assert.equal(enableMethod(w,'cultivation',h.id).ok,false);assert.equal(sow(w,h.id,50).ok,false);assert.equal(buildFoodBin(w,h.id).ok,false);
  assert.equal(beginCultivationTrial(w,h),false);assert.equal(weaveStorageTrial(w,h),false);assert.equal(teachMethod(w,h,w.humans[1],'cultivation'),false);assert.equal(serialize(w),before);
  assert.throws(()=>createLivingWorld({...options,agricultureExperiment:true}));assert.throws(()=>createLivingWorld({regionalKnowledge:true}));save(w);
});
test('G: elapsed time or observation intent alone does not grant plant evidence or methods',()=>{
  const w=newWorld();for(const h of w.humans)dispatch(w,{type:'human.intent',id:h.id,intent:'observe'});
  to(w,150);assert.equal(w.knowledge.trialsStarted,0);assert.deepEqual(w.knowledge.discoveries,{cultivation:0,'woven-storage':0});
  for(const h of w.humans){assert.equal(h.learning.study.plantHours,0);assert.equal(h.learning.study.plantDays,0);}save(w);balance(w);
});
test('G: real fiber prototype grants a method but not instant skill; learning effective next day',()=>{
  const w=newWorld(),h=w.humans[0];to(w,30);
  assert.equal(w.ecology.farming.bins,0);assert.equal(h.learning.methods['woven-storage'].learnedDay,null);
  to(w,31);assert.equal(w.ecology.farming.bins,1);assert.equal(h.learning.methods['woven-storage'].source,'experiment');
  assert.equal(knowsMethod(w,h,'woven-storage'),false);assert.equal(effectiveSkillHours(w,h,'woven-storage'),0);
  assert.equal(h.learning.methods['woven-storage'].pendingHours,R.weavingTrialHours);
  assert.equal(buildFoodBin(w,h.id).ok,false);assert.equal(w.agriculture.knownMethods.length,0);balance(w);save(w);
  to(w,32);assert.equal(knowsMethod(w,h,'woven-storage'),true);assert.ok(skillProficiency(w,h,'woven-storage')<.01);assert.ok(skillFactor(w,h,'woven-storage')<1.002);
});
test('G: cultivation discovery requires actual planting, two paid growth observations and actual harvest',()=>{
  const w=newWorld(),h=w.humans[0],p=w.ecology.patches[0];to(w,365);assert.equal(studyReady(w,h,'cultivation'),true);assert.equal(w.knowledge.trial,null);
  to(w,430);assert.equal(w.knowledge.trial.plantedKg,.2);assert.equal(p.farmM2,50);assert.equal(p.cropKg,.2);assert.equal(cultivationAccess(w,h).accessibleM2,0);
  assert.equal(observeCultivationTrial(w,h),false);assert.equal(harvestCultivationTrial(w,h),false);
  to(w,451);assert.equal(w.knowledge.trial.observations,1);assert.ok(w.knowledge.trial.maxBiomassKg>.2);to(w,472);assert.equal(w.knowledge.trial.observations,2);assert.equal(knowsMethod(w,h,'cultivation'),false);
  to(w,575);assert.equal(w.knowledge.trial,null);assert.equal(w.knowledge.discoveries.cultivation,1);assert.ok(w.agriculture.harvestedKg>=.25);assert.equal(h.learning.methods.cultivation.source,'experiment');
  assert.equal(knowsMethod(w,h,'cultivation'),false);to(w,576);assert.equal(knowsMethod(w,h,'cultivation'),true);balance(w);save(w);
});
test('G: instruction costs both parties real time, teaching does not grant practice, no same-day propagation',()=>{
  const w=newWorld(),[a,b,c]=w.humans;to(w,593);
  assert.equal(b.learning.methods['woven-storage'].instructionHours,15);
  assert.equal(b.learning.methods['woven-storage'].learnedDay,null);
  assert.equal(teachMethod(w,a,b,'woven-storage'),false); // already had a lesson this day
  to(w,594);assert.equal(b.learning.methods['woven-storage'].instructionHours,16);
  assert.equal(b.learning.methods['woven-storage'].source,'instruction');assert.equal(b.learning.methods['woven-storage'].teacherId,a.id);assert.equal(knowsMethod(w,b,'woven-storage'),false);
  assert.equal(a.learning.lastLessonDay,594);assert.equal(b.learning.lastLessonDay,594);
  assert.ok(a.subsistence.workHours>=1&&b.subsistence.workHours>=1);
  assert.equal(effectiveSkillHours(w,b,'woven-storage'),0);assert.equal(teachMethod(w,b,c,'woven-storage'),false);
  to(w,595);assert.equal(knowsMethod(w,b,'woven-storage'),true);assert.equal(teachMethod(w,b,c,'woven-storage'),false); // novice lacks experience
  save(w);balance(w);
});
test('G: unwilling, remote, fake and deceased actors cannot teach or learn',()=>{
  const w=newWorld(),[a,b,c]=w.humans;to(w,593);
  dispatch(w,{type:'human.intent',id:b.id,intent:'observe'});const state=serialize(w);assert.equal(teachMethod(w,a,b,'woven-storage'),false);assert.equal(serialize(w),state);
  c.position=tileCenter(w.grid,{q:30,r:30});assert.equal(teachMethod(w,a,c,'woven-storage'),false);
  assert.equal(teachMethod(w,a,structuredClone(c),'woven-storage'),false);
  assert.ok(applyExternalHazard(w,{id:a.id,cause:'accident',damage:100}).ok);assert.equal(teachMethod(w,a,b,'woven-storage'),false);save(w);
});
test('G: completed knowledge survives inventor death via taught people, not a clan-wide unlock',()=>{
  const w=newWorld();to(w,1095);const r=knowledgeReport(w);assert.equal(r.holders.cultivation,3);assert.equal(r.transmissions.cultivation,2);
  const inventor=w.humans.find(h=>h.learning.methods.cultivation.source==='experiment'),harvest=w.agriculture.harvestedKg;
  assert.ok(applyExternalHazard(w,{id:inventor.id,cause:'accident',damage:100}).ok);assert.equal(knowledgeReport(w).holders.cultivation,2);
  to(w,1460);assert.ok(w.agriculture.harvestedKg>harvest);assert.equal(knowledgeReport(w).holders.cultivation,2);balance(w);save(w);
});
test('G: death before proof abandons actual trial, no grant from abandoned crop; future experiment possible',()=>{
  const w=newWorld();to(w,450);const id=w.knowledge.trial.actorId;assert.ok(applyExternalHazard(w,{id,cause:'accident',damage:100}).ok);assert.equal(w.knowledge.trial.actorId,null);
  to(w,641);assert.equal(w.knowledge.trial,null);assert.equal(w.knowledge.trialsFailed,1);assert.equal(w.knowledge.discoveries.cultivation,0);
  to(w,1080);assert.ok(w.knowledge.trialsStarted>=2);assert.ok(w.knowledge.discoveries.cultivation>=1);balance(w);save(w);
});
test('G: children start without a copied method or skill',()=>{
  const w=newWorld({reproduction:true});to(w,730);const children=w.humans.filter(h=>Number(h.id.split(':')[1])>3);assert.ok(children.length);
  for(const h of children){assert.equal(h.learning.methods.cultivation.learnedDay,null);assert.equal(h.learning.methods['woven-storage'].learnedDay,null);assert.equal(h.learning.study.plantDays,0);assert.equal(effectiveSkillHours(w,h,'cultivation'),0);}save(w);
});
test('G: no unsupported crop production in drought, deterministic replay, invalid ledger/state rejected',()=>{
  const a=newWorld(),b=deserialize(serialize(a));to(a,840);to(b,451);const resumed=deserialize(serialize(b));to(resumed,840);assert.deepEqual(resumed,a);
  const before=serialize(a);updateKnowledge(a);assert.equal(serialize(a),before);balance(a);
  for(const edit of [
    x=>x.knowledge.trialsStarted++,x=>x.knowledge.day++,x=>x.knowledge.instructionHours=0,
    x=>x.humans[0].learning.methods.cultivation.pendingHours=9,x=>x.humans[0].learning.methods.cultivation.learnedDay=x.ecology.day+1,
    x=>x.humans[1].learning.methods.cultivation.teacherId=x.humans[1].id,x=>x.agriculture.knownMethods=['cultivation'],x=>x.regionalAgriculture=false
  ]){const bad=structuredClone(a);edit(bad);assert.throws(()=>deserialize(serialize(bad)));}
  const d=newWorld({seed:1});d.climate.rainMmPerHour=0;to(d,1095);assert.equal(d.knowledge.discoveries.cultivation,0);balance(d);save(d);
});
test('G: schema v12 migration preserves the experimental farm rules and existing saves',()=>{
  const old=createLivingWorld({...options,regionalKnowledge:false,agricultureExperiment:true});to(old,200);const legacy=structuredClone(old);legacy.schemaVersion=12;delete legacy.regionalKnowledge;delete legacy.knowledge;
  const loaded=deserialize(serialize(legacy));assert.deepEqual(loaded,old);to(loaded,365);to(old,365);assert.deepEqual(loaded,old);
});
