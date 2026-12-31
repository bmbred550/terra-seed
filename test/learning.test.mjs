import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,applyExternalHazard,dispatch} from '../src/core/world.mjs';
import {METHODS,CRAFT_RULES as C,methodIds} from '../src/core/methods.mjs';
import {LEARNING_RULES as R,skillFactor,isPractitioner,canTeach,beliefIn,verdictFor,prefersCloseSowing,methodsIn,knowsMethod,studyReady,learningView,lessonGapDays,methodInterest,methodOverview,effectiveSkillHours,sowingKgM2} from '../src/core/knowledge-state.mjs';
import {teachMethod} from '../src/core/knowledge.mjs';
import {beginCloseSowingTrial,beginRootPitTrial,digRootPit,tendPatch,wildFoodLooksShort} from '../src/core/craft.mjs';
import {cultivationAccess,sow,rememberedCropYield,learnFromCompletedExperiment,chargeWork} from '../src/core/agriculture.mjs';
import {perceive,estimate,lookSpread,fieldMemory} from '../src/core/observation.mjs';
import {addFounders} from '../scripts/founders-fixture.mjs';
import {advanceEnvironment,ecologyBalance,validEcology} from '../src/core/ecology.mjs';
import {storageCapacity} from '../src/core/farm-state.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,lifeEvents:false};
const make=(extra={})=>createLivingWorld({...options,...extra});
const to=(w,day)=>{while(w.ecology.day<day)advanceDays(w,Math.min(365,day-w.ecology.day));return w;};
const save=w=>assert.deepEqual(deserialize(serialize(w)),w);
const balance=w=>{for(const v of Object.values(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005);};
const know=(w,h,id,hours=0)=>Object.assign(h.learning.methods[id],{learnedDay:Math.max(0,w.ecology.day-1),source:'experiment',practiceHours:hours,workedHours:hours,practiceDay:w.ecology.day});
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
test('G2: root pit is learned from a real pit only on the last of several paid looks',()=>{
  const w=make();while(!w.knowledge.pitTrial)to(w,w.ecology.day+1);
  const h=w.humans.find(h=>h.id===w.knowledge.pitTrial.actorId),dug=w.knowledge.pitTrial.dugDay;let looks=0;
  assert.equal(w.ecology.farming.pits,1);assert.ok(knowsMethod(w,h,'woven-storage'));assert.equal(knowsMethod(w,h,'root-pit'),false);save(w);
  while(w.knowledge.pitTrial){
    to(w,w.ecology.day+1);const t=w.knowledge.pitTrial;
    if(!t||t.looks>looks){looks++;assert.ok(h.subsistence.workHours>=C.lookHours);if(t){assert.equal(t.lastLookDay,w.ecology.day);assert.equal(w.knowledge.discoveries['root-pit'],0);}}
  }
  assert.equal(looks,C.pitLooks);assert.ok(w.ecology.day-dug>=C.pitLooks*C.pitLookGapDays);
  assert.equal(w.knowledge.discoveries['root-pit'],1);assert.equal(h.learning.methods['root-pit'].source,'experiment');assert.ok(beliefIn(w,h,'root-pit')>0);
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
test('G2: close sowing takes two seasons the person saw themselves; poor memories of it end the test',()=>{
  const w=make();while(!w.knowledge.sowingTrial)to(w,w.ecology.day+1);
  const h=w.humans.find(h=>h.id===w.knowledge.sowingTrial.actorId),first=w.knowledge.sowingTrial.sownDay;save(w);
  assert.equal(w.ecology.farming.closelySown,true);assert.ok(fieldMemory(w,h).ordinaryN>=C.closeOwnSeasons);
  // Same field, but this person remembers far better ordinary years.
  const poor=deserialize(serialize(w)),q=poor.humans.find(x=>x.id===h.id);q.learning.field.ordinaryMean=.5;if(q.learning.field.seen!==null)q.learning.field.seen=.5;
  // Someone who never gets to look at the field cannot conclude anything.
  const unseen=deserialize(serialize(w));dispatch(unseen,{type:'human.intent',id:h.id,intent:'observe'});
  for(const x of [w,poor,unseen])while(x.knowledge.sowingTrial&&x.ecology.day<first+3*365)to(x,x.ecology.day+1);
  assert.ok(w.ecology.day-first>365);assert.equal(w.knowledge.discoveries['close-sowing'],1);assert.equal(h.learning.methods['close-sowing'].source,'experiment');
  const failed=poor.knowledge.craftTrials['close-sowing'];assert.equal(poor.knowledge.discoveries['close-sowing'],0);assert.equal(failed.failed,1);assert.ok(poor.ecology.day-first<365);
  assert.ok(beliefIn(poor,q,'close-sowing')<C.doubt);assert.equal(studyReady(poor,q,'close-sowing'),false);assert.match(learningView(poor,q,'close-sowing').reason,/Doubts/);
  assert.equal(unseen.knowledge.craftTrials['close-sowing'].inconclusive,1);assert.equal(unseen.knowledge.discoveries['close-sowing'],0);
  for(const x of [w,poor,unseen]){save(x);balance(x);}
});
test('G2: death abandons both kinds of experiment without passing the method on',()=>{
  for(const [key,id] of [['pitTrial','root-pit'],['sowingTrial','close-sowing']]){
    const w=make();while(!w.knowledge[key])to(w,w.ecology.day+1);
    assert.ok(applyExternalHazard(w,{id:w.knowledge[key].actorId,cause:'accident',damage:100}).ok);assert.equal(w.knowledge[key].actorId,null);save(w);
    while(w.knowledge[key])to(w,w.ecology.day+1);
    assert.equal(w.knowledge.craftTrials[id].abandoned,1);assert.equal(w.knowledge.discoveries[id],0);save(w);balance(w);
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
    Object.assign(x.learning.methods.cultivation,{learnedDay:null,instructionHours:0});x.learning.beliefs={};
    assert.equal(learningView(w,x,'cultivation',C.safeHolders).willing,false);assert.equal(learningView(w,x,'cultivation',C.safeHolders-1).willing,true);
    x.learning.methods.cultivation.instructionHours=3;assert.equal(learningView(w,x,'cultivation',9).willing,true);
  }
  assert.ok(found);assert.equal(lessonGapDays(1),1);assert.equal(lessonGapDays(0),5);
});
test('G2: explaining well comes from teaching, not from mastery; real hours and progress are kept apart',()=>{
  const lesson=(skill,taught)=>{
    const w=idle(world(31)),[a,b]=w.humans;know(w,a,'woven-storage',skill);a.learning.taughtHours=taught;a.learning.lastLessonDay=b.learning.lastLessonDay=null;
    Object.assign(b.learning.methods['woven-storage'],{learnedDay:null,source:null,teacherId:null,instructionHours:0,lessonProgress:0});
    assert.ok(teachMethod(w,a,b,'woven-storage'));const m=b.learning.methods['woven-storage'];
    assert.equal(b.subsistence.workHours,R.lessonHours);assert.equal(m.instructionHours,R.lessonHours);assert.equal(a.learning.taughtHours,taught+R.lessonHours);
    assert.equal(effectiveSkillHours(w,b,'woven-storage'),0);return m.lessonProgress;
  };
  assert.equal(lesson(2400,0),lesson(10,0));assert.ok(lesson(10,200)>lesson(2400,0));
  assert.ok(lesson(10,0)>=C.clarityMin&&lesson(10,1e6)<=C.clarityMin+C.clarityAptitude+C.clarityExperience);
});
test('G2: a practised hand is not at once a teacher, and new crafts start slow',()=>{
  const w=world(900),h=w.humans[0];
  for(const [hours,practised,teaches] of [[0,false,false],[C.practitionerHours+1,true,false],[C.craftTeacherHours+1,true,true]]){
    know(w,h,'wild-tending',hours);assert.equal(isPractitioner(w,h,'wild-tending'),practised);assert.equal(canTeach(w,h,'wild-tending'),teaches);
    const row=methodOverview(w,()=>false).find(r=>r.id==='wild-tending');assert.deepEqual([row.holders,row.practitioners,row.teachers,row.availableTeachers],[1,+practised,+teaches,0]);
  }
  know(w,h,'wild-tending',0);assert.equal(skillFactor(w,h,'wild-tending'),C.noviceFactor);know(w,h,'wild-tending',R.skillCapHours);assert.ok(skillFactor(w,h,'wild-tending')>1);
});
test('G2: tending costs real hours, moves crowded growth to litter and adds nothing by itself',()=>{
  const w=idle(world(900)),h=w.humans[0],e=w.ecology;w.ecology.day=365*3-10;
  for(const x of w.humans)Object.assign(x.learning.methods['wild-tending'],{learnedDay:null});
  const p=e.patches.find(p=>p.id===e.knownPatches[3]);p.detritusKg-=50;p.wildKg+=50;
  const before=[p.wildKg,p.detritusKg,p.seedKg,p.rootKg],same=(f,x=w)=>{const s=serialize(x);assert.equal(f(),false);assert.equal(serialize(x),s);};
  same(()=>tendPatch(w,h,p)); // does not know how
  h.learning.methods['wild-tending'].learnedDay=1;const summer=structuredClone(w);summer.ecology.day=365*2+180;
  same(()=>tendPatch(summer,summer.humans[0],summer.ecology.patches.find(x=>x.id===p.id)),summer);
  // Copies of the place or the person, unknown places and impossible hours all change nothing.
  for(const f of [()=>tendPatch(w,h,structuredClone(p)),()=>tendPatch(w,structuredClone(h),p),()=>tendPatch(w,h,undefined),()=>tendPatch(w,h,e.patches.find(x=>!e.knownPatches.includes(x.id))),
    ...[NaN,Infinity,-1,0,'2',null].map(v=>()=>tendPatch(w,h,p,v))])same(f);
  const bad=structuredClone(w);bad.humans[0].subsistence.workHours=NaN;const stock=bad.ecology.patches.map(x=>x.wildKg);
  assert.equal(tendPatch(bad,bad.humans[0],bad.ecology.patches.find(x=>x.id===p.id)),false);assert.deepEqual(bad.ecology.patches.map(x=>x.wildKg),stock);
  assert.throws(()=>chargeWork(w,h,NaN,0),RangeError);assert.throws(()=>chargeWork(w,h,1,-1),RangeError);
  assert.ok(tendPatch(w,h,p,2));const cut=before[0]-p.wildKg;
  assert.ok(cut>0&&cut<=2*C.tendKgHour*1.15+1e-9);assert.ok(Math.abs(p.detritusKg-before[1]-cut)<1e-9);assert.deepEqual([p.seedKg,p.rootKg],before.slice(2));
  assert.ok(h.subsistence.workHours>=C.lookHours&&h.subsistence.travelHours>0);balance(w);
});
// One pressed community, stopped on the day somebody starts testing tending.
const pressed=createLivingWorld({...options,seed:1});addFounders(pressed,[19,22,24,27,30,33]);
while(!pressed.knowledge.tendingTrial&&pressed.ecology.day<1500)advanceDays(pressed,1);
const testing=()=>deserialize(serialize(pressed)),finish=w=>{while(w.knowledge.tendingTrial)advanceDays(w,1);return w.knowledge.craftTrials['wild-tending'];};
test('G2: people with plenty do not tend; pressure leads to a two-year test judged on a paid look',()=>{
  const calm=world(2200);assert.equal(wildFoodLooksShort(calm),false);assert.equal(calm.knowledge.craftTrials['wild-tending'].started,0);
  const w=testing(),t=w.knowledge.tendingTrial,start=t.startDay,h=w.humans.find(h=>h.id===t.actorId);
  assert.notEqual(t.patchId,t.controlId);assert.equal(wildFoodLooksShort(w),true);save(w);
  t.tendedSeen=1; // had already seen much more on tended ground: a third more growth is easily missed
  while(w.knowledge.tendingTrial){const before={...w.knowledge.tendingTrial};advanceDays(w,1);const now=w.knowledge.tendingTrial;if(now?.looks>before.looks)assert.ok(h.subsistence.workHours>=2*C.lookHours&&h.subsistence.travelHours>0);}
  assert.ok(w.ecology.day-start>365+C.tendLookStart);assert.equal(w.knowledge.discoveries['wild-tending'],1);assert.ok(h.subsistence.workHours>=2*C.lookHours);save(w);balance(w);
});
test('G2: time alone teaches nothing: an experimenter who never looks learns nothing',()=>{
  const w=testing(),id=w.knowledge.tendingTrial.actorId;dispatch(w,{type:'human.intent',id,intent:'observe'});
  const n=finish(w);assert.deepEqual([n.failed,n.inconclusive,n.abandoned],[0,1,0]);assert.equal(w.knowledge.discoveries['wild-tending'],0);
  assert.equal(w.humans.find(h=>h.id===id).learning.methods['wild-tending'].learnedDay,null);save(w);balance(w);
});
test('G2: a test can show no benefit or stay unclear, and that shapes opinion and the wait before another',()=>{
  const none=testing(),h=none.humans.find(h=>h.id===none.knowledge.tendingTrial.actorId);
  none.knowledge.tendingTrial.controlSeen=1; // had already seen much more on untouched ground
  let n=finish(none);assert.deepEqual([n.failed,n.last.verdict],[1,'no-benefit']);assert.ok(beliefIn(none,h,'wild-tending')<C.doubt);const day=none.ecology.day;
  while(none.ecology.day<day+400)advanceDays(none,1);assert.equal(none.knowledge.tendingTrial,null);save(none);
  assert.deepEqual(['root-pit','root-pit','root-pit','close-sowing','close-sowing','close-sowing','wild-tending','wild-tending'].map((id,i)=>verdictFor(id,[.4,.7,1,1.3,1.1,.9,1.1,NaN][i])),
    ['worked','inconclusive','no-benefit','worked','inconclusive','no-benefit','inconclusive','inconclusive']);
});
test('G2: a claim without a genuine finished experiment teaches nothing and changes nothing',()=>{
  const w=testing(),t=w.knowledge.tendingTrial,h=w.humans.find(h=>h.id===t.actorId),refuse=(x,p,id)=>{const s=serialize(x);assert.equal(learnFromCompletedExperiment(x,p,id),false);assert.equal(serialize(x),s);};
  for(const p of [...w.humans,structuredClone(h)])for(const id of methodsIn(w))refuse(w,p,id);
  // Every ready person, no experiment on record: neither evidence nor eligibility is enough.
  const ready=world(1100);for(const p of ready.humans){p.learning.methods['woven-storage'].learnedDay=null;p.subsistence.workHours=1;for(const id of methodsIn(ready))if(!knowsMethod(ready,p,id))refuse(ready,p,id);}
  // A complete record still needs today's own paid look by the person who ran it.
  const full=testing(),q=full.humans.find(x=>x.id===h.id);full.knowledge.tendingTrial.tendedSeen=1;while(!(full.knowledge.tendingTrial.years===1&&full.knowledge.tendingTrial.looks===2))advanceDays(full,1);advanceDays(full,1);
  Object.assign(full.knowledge.tendingTrial,{looks:3});q.subsistence.workHours=1;refuse(full,q,'wild-tending');
  full.knowledge.tendingTrial.lastLookDay=full.ecology.day;for(const p of full.humans)if(p!==q){p.subsistence.workHours=1;refuse(full,p,'wild-tending');}
  q.subsistence.workHours=0;refuse(full,q,'wild-tending');q.subsistence.workHours=1;assert.equal(learnFromCompletedExperiment(full,q,'wild-tending'),true);
});
test('G2: looks are estimates that differ by person and day, and what the camp remembers is not the real stock',()=>{
  const w=world(900),[a,b]=w.humans,e=w.ecology;
  assert.notEqual(perceive(w,a,1,10),perceive(w,b,1,10));assert.equal(perceive(w,a,1,10),perceive(w,a,1,10));
  let sum=0;for(let d=0;d<4000;d++){const v=estimate(7,'human:1',d,3,1,.3);assert.ok(v>=.7&&v<=1.3);sum+=v;}assert.ok(Math.abs(sum/4000-1)<.01);
  assert.ok(lookSpread(4,1)<lookSpread(.5,0));assert.throws(()=>estimate(1,'human:1',1,1,NaN));
  const p=e.patches.find(p=>e.observed[p.id]?.day===e.day)??e.patches[0];assert.notEqual(e.observed[p.id].wildKg,p.wildKg);
  const s=serialize(w);wildFoodLooksShort(w);methodOverview(w);assert.equal(serialize(w),s);
});
test('G2: yields are planned from farmers\' own memory, which goes when they go',()=>{
  const w=world(2200),farmers=w.humans.filter(h=>fieldMemory(w,h).ordinaryN||fieldMemory(w,h).closeN);assert.ok(farmers.length);
  const seen=rememberedCropYield(w,farmers);assert.ok(seen>=.015&&seen<=.12);w.ecology.farming.completedHarvestKg*=3;assert.equal(rememberedCropYield(w,farmers),seen);
  assert.equal(rememberedCropYield(w,[]),.03);
});
test('G2: a farmer whose own close-sown seasons did no better goes back to ordinary sowing',()=>{
  const w=world(2200),h=w.humans[0];know(w,h,'close-sowing',30);h.learning.beliefs={};
  h.learning.field={sownDay:null,close:false,seen:null,ordinaryN:3,ordinaryMean:.03,closeN:3,closeMean:.05};assert.equal(prefersCloseSowing(w,h),true);
  h.learning.field.closeMean=.03;assert.equal(prefersCloseSowing(w,h),false);assert.equal(knowsMethod(w,h,'close-sowing'),true);
});
test('G2: a method dies with its last holder, is recorded as lost and can only be found again by experiment',()=>{
  const w=world(900),id='root-pit',knows=w.humans.filter(h=>h.learning.methods[id].learnedDay!==null);assert.ok(knows.length&&knows.length<w.humans.length||knows.length===3);
  for(const h of w.humans.slice(1))applyExternalHazard(w,{id:h.id,cause:'accident',damage:100});
  Object.assign(w.humans[0].learning.methods[id],{learnedDay:null,source:null,teacherId:null,instructionHours:0,lessonProgress:0,practiceHours:0,pendingHours:0});
  to(w,901);const row=methodOverview(w).find(r=>r.id===id);assert.deepEqual([row.holders,row.known,row.history.lostDay,row.history.timesLost],[0,true,901,1]);save(w);
});
test('G2: replay from any save matches; damaged records are rejected; newborns start empty',()=>{
  const a=world(900),b=world(1200);to(a,1200);assert.deepEqual(a,b);
  for(const edit of [
    x=>x.humans[0].learning.methods['root-pit'].pendingHours=9,x=>x.knowledge.tended={nowhere:1},x=>delete x.knowledge.tendingTrial,x=>delete x.humans[0].learning.methods['root-pit'],
    x=>x.knowledge.craftTrials['root-pit'].started++,x=>x.ecology.farming.pits=-1,x=>x.ecology.farming.binWear=1,x=>x.humans[0].learning.field.ordinaryN=-1,x=>x.humans[0].learning.methods['root-pit'].lessonProgress=99,x=>x.humans[0].learning.beliefs={cultivation:{view:1,day:1}},x=>x.humans[0].outlook.load=2,
    x=>x.knowledge.history['root-pit'].lostDay=x.ecology.day+1,x=>x.sensitivity={tending:1},x=>x.regionalDemography=false,x=>x.regionalLearning=false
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
