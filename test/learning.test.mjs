import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,applyExternalHazard,dispatch} from '../src/core/world.mjs';
import {METHODS,CRAFT_RULES as C,methodIds} from '../src/core/methods.mjs';
import {LEARNING_RULES as R,methodsIn,knowsMethod,studyReady,learningView,lessonGapDays,methodInterest,methodOverview,effectiveSkillHours,sowingKgM2} from '../src/core/knowledge-state.mjs';
import {teachMethod} from '../src/core/knowledge.mjs';
import {beginCloseSowingTrial,beginRootPitTrial,digRootPit,tendPatch,wildFoodLooksShort} from '../src/core/craft.mjs';
import {cultivationAccess,sow,expectedCropYield} from '../src/core/agriculture.mjs';
import {addFounders} from '../scripts/founders-fixture.mjs';
import {advanceEnvironment,ecologyBalance,validEcology} from '../src/core/ecology.mjs';
import {storageCapacity} from '../src/core/farm-state.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,lifeEvents:false};
const make=(extra={})=>createLivingWorld({...options,...extra});
const to=(w,day)=>{while(w.ecology.day<day)advanceDays(w,Math.min(365,day-w.ecology.day));return w;};
const save=w=>assert.deepEqual(deserialize(serialize(w)),w);
const balance=w=>{for(const v of Object.values(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005);};
const know=(w,h,id,hours=0)=>Object.assign(h.learning.methods[id],{learnedDay:Math.max(0,w.ecology.day-1),source:'experiment',practiceHours:hours,practiceDay:w.ecology.day});
// One shared run; each test takes its own copy at a checkpoint.
const at={},base=make();for(const d of [31,120,900,1100,1200,2200]){to(base,d);at[d]=serialize(base);}
const world=d=>deserialize(at[d]);
const idle=w=>{for(const h of w.humans)Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0});return w;};

test('G2: registry prerequisites exist, are acyclic, and older worlds keep two methods',()=>{
  for(const [id,m] of Object.entries(METHODS)){const seen=new Set([id]);const walk=ids=>{for(const k of ids){assert.ok(METHODS[k]);assert.ok(!seen.has(k));walk(METHODS[k].requires);}};walk(m.requires);}
  const old=createLivingWorld({...options,regionalLearning:false});
  assert.deepEqual(methodsIn(old),['cultivation','woven-storage']);
  assert.deepEqual(methodsIn(make()),methodIds(true));
  assert.throws(()=>createLivingWorld({...options,regionalDemography:false}));
});
test('G2: nothing is granted at the start and evidence alone never teaches',()=>{
  const w=make(),h=w.humans[0],before=serialize(w);
  for(const id of methodsIn(w)){assert.equal(knowsMethod(w,h,id),false);assert.equal(studyReady(w,h,id),false);}
  assert.equal(beginCloseSowingTrial(w,h),false);assert.equal(beginRootPitTrial(w,h),false);assert.equal(digRootPit(w,h.id).ok,false);assert.equal(serialize(w),before);
  for(const h of w.humans)dispatch(w,{type:'human.intent',id:h.id,intent:'observe'});
  to(w,60);assert.deepEqual(Object.values(w.knowledge.discoveries),[0,0,0,0,0]);save(w);
});
test('G2: a prerequisite method is needed to experiment or to take lessons',()=>{
  const w=idle(world(1100)),[a,b]=w.humans;
  for(const id of ['close-sowing','cultivation'])know(w,a,id,50);
  Object.assign(b.learning.methods.cultivation,{learnedDay:null,source:null,teacherId:null,instructionHours:0,practiceHours:5000});
  Object.assign(b.learning.methods['close-sowing'],{learnedDay:null,source:null,teacherId:null,instructionHours:0});
  assert.equal(studyReady(w,b,'close-sowing'),false);assert.match(learningView(w,b,'close-sowing').reason,/Needs cultivation first/);
  b.learning.lastLessonDay=a.learning.lastLessonDay=null;assert.equal(teachMethod(w,a,b,'close-sowing'),false);
});
test('G2: root pit is learned from a real pit after comparing real losses',()=>{
  const w=make();while(!w.knowledge.pitTrial)to(w,w.ecology.day+1);
  const t=w.knowledge.pitTrial,h=w.humans.find(h=>h.id===t.actorId),dug=t.dugDay;
  assert.equal(w.ecology.farming.pits,1);assert.ok(knowsMethod(w,h,'woven-storage'));assert.equal(knowsMethod(w,h,'root-pit'),false);save(w);
  while(w.knowledge.pitTrial)to(w,w.ecology.day+1);
  assert.ok(w.ecology.day-dug>=C.pitTrialMinDays);assert.equal(w.knowledge.discoveries['root-pit'],1);assert.equal(h.learning.methods['root-pit'].source,'experiment');
  assert.equal(knowsMethod(w,h,'root-pit'),false);to(w,w.ecology.day+1);assert.equal(knowsMethod(w,h,'root-pit'),true);save(w);balance(w);
});
test('G2: pits slow root loss but hold only so much and add no storage space',()=>{
  const a=world(120),b=structuredClone(a);
  for(const w of [a,b]){w.ecology.store.root=12;w.ecology.farming.pits=0;}b.ecology.farming.pits=1;
  assert.equal(storageCapacity(a.ecology),storageCapacity(b.ecology));
  for(const w of [a,b])advanceEnvironment(w);
  assert.ok(Math.abs(12-a.ecology.store.root-12*.012)<1e-9);assert.ok(Math.abs(12-b.ecology.store.root-(8*.004+4*.012))<1e-9);
});
test('G2: close sowing uses twice the real seed and gives no yield bonus of its own',()=>{
  const w=idle(world(1200)),h=w.humans[0],e=w.ecology;
  const spring=structuredClone(w);spring.ecology.day=365*3+70;
  for(const h of spring.humans)for(const id of ['cultivation','close-sowing'])Object.assign(h.learning.methods[id],{learnedDay:null});
  const [p,q]=[structuredClone(spring),structuredClone(spring)];
  for(const x of [p,q]){Object.assign(x.ecology.farming,{sownDay:null,seedReserveKg:10,closelySown:false});Object.assign(x.ecology.patches[0],{farmM2:0,cropKg:0,cropFoodKg:0});x.knowledge.sowingTrial=null;x.knowledge.trial=null;x.humans[0].learning.methods.cultivation.learnedDay=1;}
  q.humans[0].learning.methods['close-sowing'].learnedDay=1;
  assert.equal(sowingKgM2(p,p.humans[0]),.004);assert.equal(sowingKgM2(q,q.humans[0]),C.closeSeedKgM2);
  assert.ok(cultivationAccess(q,q.humans[0]).hoursPerM2>cultivationAccess(p,p.humans[0]).hoursPerM2);
  for(const x of [p,q])assert.ok(sow(x,h.id,100).ok);
  assert.ok(Math.abs(p.ecology.patches[0].cropKg-.4)<1e-9);assert.ok(Math.abs(q.ecology.patches[0].cropKg-.8)<1e-9);
  assert.equal(p.ecology.farming.closelySown,false);assert.equal(q.ecology.farming.closelySown,true);assert.ok(e);
});
test('G2: close sowing is learned only from a finished season that beat ordinary ones; it can fail',()=>{
  const w=make();while(!w.knowledge.sowingTrial)to(w,w.ecology.day+1);
  const actor=w.knowledge.sowingTrial.actorId;save(w);
  assert.equal(w.ecology.farming.closelySown,true);assert.equal(w.knowledge.discoveries['close-sowing'],0);
  const poor=deserialize(serialize(w));poor.ecology.farming.ordinaryGrownKg=(poor.ecology.farming.completedHarvestKg+poor.ecology.farming.cropLostKg);poor.ecology.farming.ordinaryAreaM2=500; // remembered seasons were far better
  poor.ecology.farming.ordinaryGrownKg=Math.max(poor.ecology.farming.ordinaryGrownKg,60);
  for(const x of [w,poor])while(x.knowledge.sowingTrial)to(x,x.ecology.day+1);
  assert.ok(w.ecology.day%365>275);assert.equal(w.knowledge.discoveries['close-sowing'],1);assert.equal(w.humans.find(h=>h.id===actor).learning.methods['close-sowing'].source,'experiment');
  assert.equal(poor.knowledge.discoveries['close-sowing'],0);assert.equal(poor.knowledge.craftTrials['close-sowing'].failed,1);
  assert.equal(poor.humans.some(h=>studyReady(poor,h,'close-sowing')),false); // waits before risking seed again
  save(w);balance(w);
});
test('G2: death abandons both kinds of experiment without passing the method on',()=>{
  for(const [key,id] of [['pitTrial','root-pit'],['sowingTrial','close-sowing']]){
    const w=make();while(!w.knowledge[key])to(w,w.ecology.day+1);
    assert.ok(applyExternalHazard(w,{id:w.knowledge[key].actorId,cause:'accident',damage:100}).ok);assert.equal(w.knowledge[key].actorId,null);save(w);
    while(w.knowledge[key])to(w,w.ecology.day+1);
    assert.equal(w.knowledge.craftTrials[id].failed,1);assert.equal(w.knowledge.discoveries[id],0);save(w);balance(w);
  }
});
test('G2: woven goods wear out into litter and food that no longer fits is lost, with mass conserved',()=>{
  const w=world(900),f=w.ecology.farming,e=w.ecology;f.binWear=.9999;const bins=f.bins;
  const room=storageCapacity(e)-Object.values(e.store).reduce((a,b)=>a+b,0)-f.seedReserveKg,p=e.patches[0];
  const moved=Math.min(room,p.detritusKg);p.detritusKg-=moved;e.store.crop+=moved; // fill every bin from existing mass
  const spoiled=e.ledger.spoiledKg;advanceEnvironment(w);
  assert.equal(f.bins,bins-1);assert.equal(f.binsWornOut,JSON.parse(at[900]).ecology.farming.binsWornOut+1);
  assert.ok(Object.values(e.store).reduce((a,b)=>a+b,0)+f.seedReserveKg<=storageCapacity(e)+1e-8);assert.ok(e.ledger.spoiledKg-spoiled>9);balance(w);
});
test('G2: upkeep keeps a practised weaver, where v0.4.8 rules lose every possible teacher',()=>{
  const now=world(2200),old=to(createLivingWorld({...options,regionalLearning:false}),365*17);to(now,365*17);
  const row=w=>methodOverview(w).find(r=>r.id==='woven-storage');
  assert.ok(row(old).holders>0);assert.equal(row(old).teachers,0);assert.ok(row(now).teachers>0);save(now);balance(now);
});
test('G2: interest is stable and personal; the uninterested learn only what few people know',()=>{
  const w=world(900),h=w.humans[0];
  assert.equal(methodInterest(w,h,'root-pit'),methodInterest(make(),make().humans[0],'root-pit'));
  assert.equal(new Set(w.humans.flatMap(h=>methodsIn(w).map(id=>methodInterest(w,h,id)))).size,15);
  let found=false;
  for(let n=1;n<60&&!found;n++){
    const x={...structuredClone(h),id:'human:'+n};if(methodInterest(w,x,'cultivation')>=C.interestThreshold)continue;found=true;
    Object.assign(x.learning.methods.cultivation,{learnedDay:null,instructionHours:0});
    assert.equal(learningView(w,x,'cultivation',C.safeHolders).willing,false);assert.equal(learningView(w,x,'cultivation',C.safeHolders-1).willing,true);
    x.learning.methods.cultivation.instructionHours=3;assert.equal(learningView(w,x,'cultivation',9).willing,true);
  }
  assert.ok(found);assert.equal(lessonGapDays(1),1);assert.equal(lessonGapDays(0),5);
});
test('G2: a practised teacher gets more across in the same paid hour; practice is still not taught',()=>{
  const progress=hours=>{
    const w=idle(world(31)),[a,b]=w.humans;know(w,a,'woven-storage',hours);a.learning.lastLessonDay=b.learning.lastLessonDay=null;
    Object.assign(b.learning.methods['woven-storage'],{learnedDay:null,source:null,teacherId:null,instructionHours:0});
    assert.ok(teachMethod(w,a,b,'woven-storage'));assert.equal(b.subsistence.workHours,R.lessonHours);assert.equal(a.subsistence.workHours,R.lessonHours);
    assert.equal(effectiveSkillHours(w,b,'woven-storage'),0);return b.learning.methods['woven-storage'].instructionHours;
  };
  assert.ok(progress(1200)>progress(10));assert.ok(progress(2400)<=1+C.teacherBonus);
});
test('G2: tending costs real hours, moves crowded growth to litter and adds nothing by itself',()=>{
  const w=idle(world(900)),h=w.humans[0],e=w.ecology;w.ecology.day=365*3-10;h.position={...h.position};
  for(const x of w.humans)Object.assign(x.learning.methods['wild-tending'],{learnedDay:null});
  const p=e.patches.find(p=>p.id===e.knownPatches[3]);p.detritusKg-=50;p.wildKg+=50;
  const before=[p.wildKg,p.detritusKg,p.seedKg,p.rootKg],unknown=serialize(w);
  assert.equal(tendPatch(w,h,p),false);assert.equal(serialize(w),unknown);
  h.learning.methods['wild-tending'].learnedDay=1;const summer=structuredClone(w);summer.ecology.day=365*2+180;
  assert.equal(tendPatch(summer,summer.humans[0],summer.ecology.patches.find(x=>x.id===p.id)),false);
  assert.ok(tendPatch(w,h,p,2));const cut=before[0]-p.wildKg;
  assert.ok(cut>0&&cut<=2*C.tendKgHour*1.15+1e-9);assert.ok(Math.abs(p.detritusKg-before[1]-cut)<1e-9);assert.deepEqual([p.seedKg,p.rootKg],before.slice(2));
  assert.ok(h.subsistence.workHours>=C.tendVisitHours&&h.subsistence.travelHours>0);
});
test('G2: people with plenty of wild food do not tend; pressure leads one of them to test it against untouched ground',()=>{
  const calm=world(2200);assert.equal(wildFoodLooksShort(calm),false);assert.equal(calm.knowledge.craftTrials['wild-tending'].started,0);
  const w=createLivingWorld({...options,seed:1});addFounders(w,[19,22,24,27,30,33]);
  while(!w.knowledge.tendingTrial&&w.ecology.day<1500)advanceDays(w,1);
  const t=w.knowledge.tendingTrial;assert.ok(t);assert.notEqual(t.patchId,t.controlId);assert.equal(wildFoodLooksShort(w),true);save(w);
  const none=deserialize(serialize(w)),start=t.startDay;none.knowledge.tendingTrial.controlKg=1e6; // the untouched ground did far better
  for(const x of [w,none])while(x.knowledge.tendingTrial)advanceDays(x,1);
  assert.ok(w.ecology.day-start>=C.tendTrialDays);assert.equal(w.knowledge.discoveries['wild-tending'],1);save(w);balance(w);
  assert.equal(none.knowledge.discoveries['wild-tending'],0);assert.equal(none.knowledge.craftTrials['wild-tending'].failed,1);
});
test('G2: a small store does not teach people that the field bears little',()=>{
  const w=world(2200),e=structuredClone(w.ecology),before=expectedCropYield(e);e.farming.cropLostKg+=20;assert.ok(expectedCropYield(e)>before);
  const old=structuredClone(e);delete old.farming.pits;assert.ok(expectedCropYield(old)<expectedCropYield(e));
});
test('G2: replay from any save matches; damaged records are rejected; newborns start empty',()=>{
  const a=world(900),b=world(1200);to(a,1200);assert.deepEqual(a,b);
  for(const edit of [
    x=>x.humans[0].learning.methods['root-pit'].pendingHours=9,x=>x.knowledge.tended={nowhere:1},x=>delete x.knowledge.tendingTrial,x=>delete x.humans[0].learning.methods['root-pit'],
    x=>x.knowledge.craftTrials['root-pit'].started++,x=>x.ecology.farming.pits=-1,x=>x.ecology.farming.binWear=1,x=>x.ecology.farming.ordinaryAreaM2+=1e6,
    x=>x.knowledge.lastSowingFailDay=x.ecology.day+1,x=>x.regionalDemography=false,x=>x.regionalLearning=false
  ]){const bad=structuredClone(b);edit(bad);assert.throws(()=>deserialize(serialize(bad)));}
  const g=to(make({reproduction:true}),1500),born=g.humans.filter(h=>h.demography.parentIds.length);assert.ok(born.length);
  for(const h of born)for(const id of methodsIn(g))assert.equal(effectiveSkillHours(g,h,id),0);save(g);
});
test('G2: a schema v15 save migrates and keeps its own rules',()=>{
  const g=createLivingWorld({...options,regionalLearning:false,reproduction:true});to(g,200);const old=structuredClone(g);old.schemaVersion=15;delete old.regionalLearning;
  const loaded=deserialize(serialize(old));assert.deepEqual(loaded,g);to(loaded,420);to(g,420);assert.deepEqual(loaded,g);assert.equal(loaded.ecology.farming.pits,undefined);
});
test('ecology: rounding that builds up over decades does not block an old save, but a young world stays strict',()=>{
  const w=world(31),e=w.ecology,drift=e.ledger.initial.waterL*1.5e-10;assert.ok(validEcology(w));
  e.ledger.rainL+=drift;assert.equal(validEcology(w),false);
  e.day=16182;w.tick=e.day*345600;assert.equal(validEcology(w),true);
  e.ledger.rainL+=drift*10;assert.equal(validEcology(w),false);
});
