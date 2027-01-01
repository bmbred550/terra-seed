import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {MATERIALS,GENERATED_DESIGNS,GENERATED_IDS,TECH_IDS,TECHNOLOGIES,technologyIds,technologyReport,stoneBalance,initialTechMethod,availableTool} from '../src/core/technology-state.mjs';
import {generateDesigns,principleEvidence,designEvidence,problemHours,INVENTION_RULES as I,costlyDesign} from '../src/core/invention.mjs';
import {makeTechnology,wearTool,teachTechnology,closeTechnologyDay} from '../src/core/technology.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {isAlive} from '../src/core/biology.mjs';
const opts=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','regionalBalance','regionalContact','regionalTechnology','regionalInvention','community'].map(k=>[k,true]));
const make=(extra={})=>createLivingWorld({...opts,seed:20261230,lifeEvents:false,sensitivity:{valleys:false},...extra});
const rest=(w,h)=>{if(h.adaptation.land.day===w.ecology.day)for(const k of Object.keys(h.adaptation.land.pending))h.adaptation.land.pending[k]=0;for(const m of Object.values(h.learning.methods))if(m.practiceDay===w.ecology.day)m.pendingHours=0;Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});};
const balances=w=>{for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)]){assert.equal(stoneBalance(e.technology),0);for(const n of Object.values(ecologyBalance(e)))assert.ok(Math.abs(n)<.02,String(n));}};
const save=w=>assert.equal(serialize(deserialize(serialize(w))),serialize(w));
const sample=make();advanceDays(sample,365);
const sampleReport=technologyReport(sample);
const generated=sampleReport.methods.filter(m=>GENERATED_IDS.includes(m.id)&&m.discoveries>0);
test('G9: a compositional grammar derives physically different alternatives from material constraints, not per-design recipes',()=>{
  assert.equal(GENERATED_IDS.length,12);
  assert.deepEqual(generateDesigns(MATERIALS),GENERATED_DESIGNS);
  const weakStone=generateDesigns({...MATERIALS,stone:{...MATERIALS.stone,hardness:.1}});
  assert.ok(Object.keys(weakStone).length>0);
  assert.ok(Object.values(weakStone).every(r=>r.design.head==='point'&&r.design.purpose==='digging'));
  assert.deepEqual(generateDesigns({...MATERIALS,fibre:{...MATERIALS.fibre,flexibility:.1}}),{});
  const a=GENERATED_DESIGNS['design:cutting:edge:compact:single'],b=GENERATED_DESIGNS['design:cutting:edge:extended:double'];
  assert.equal(b.parts.filter(k=>k==='cordage').length,2);
  assert.ok(b.inputs.wood>a.inputs.wood&&b.hours>a.hours&&b.life>a.life);
  assert.ok(b.uses.seed>a.uses.seed&&b.uses.bin<a.uses.bin);
});
test('G9: no initial material technologies or principles, no ability grant by composition or elapsed time',()=>{
  const w=make(),h=w.humans[0];
  assert.deepEqual(principleEvidence(h,0),{cutting:false,shaping:false,binding:false});
  assert.equal(technologyReport(w).methods.filter(m=>m.holders||m.goods).length,0);
  rest(w,h);
  const before=serialize(w);
  assert.equal(makeTechnology(w,h,GENERATED_IDS[0]),false);
  assert.equal(teachTechnology(w,w.humans[1],h,GENERATED_IDS[0]),false);
  assert.equal(serialize(w),before);
  assert.throws(()=>make({regionalTechnology:false}));
  // A person with both prior method knowledge and actual material practice
  // still cannot propose a purpose they have not worked on.
  for(const id of ['stone-flake','digging-stick','cordage'])h.technology.methods[id]={...initialTechMethod(),source:'experiment',learnedDay:0,attempts:1,workedHours:2,practiceHours:2};
  assert.deepEqual(principleEvidence(h,1),{cutting:true,shaping:true,binding:true});
  assert.equal(designEvidence(h,GENERATED_DESIGNS[GENERATED_IDS[0]].design,10000),false);
});
test('G9: actual paid work is recorded without a tool; an unpaid or irrelevant action does not create design need',()=>{
  const w=make(),h=w.humans[0];rest(w,h);
  const before=serialize(w);wearTool(w,h,'root',2,1);assert.equal(serialize(w),before);
  // Controlled paid work fixture exercises the same hook used only after
  // actual harvest/sow/bin transactions, not an exposed player command.
  h.subsistence.workHours=2;wearTool(w,h,'root',2,.5);
  assert.equal(problemHours(h,'digging'),1);assert.equal(problemHours(h,'cutting'),0);
  assert.equal(w.ecology.technology.invention.workHours,1);
  wearTool(w,h,'fruit',1,1);assert.equal(w.ecology.technology.invention.workHours,1);
  savesAndBalances(w);
});
function savesAndBalances(w){save(w);balances(w);}
test('G9: autonomous inventions require actual components, paid experiments and productive field proof',()=>{
  assert.ok(generated.length>=2,JSON.stringify(generated.map(m=>m.id)));
  const proved=generated.filter(m=>m.fieldTestDay!==null);
  assert.ok(proved.length>=2);
  for(const m of proved){
    assert.ok(m.firstDay<m.fieldTestDay&&m.fieldHours>=I.fieldTestHours&&m.fieldBenefitHours>0);
    assert.ok(sampleReport.milestones.some(e=>e.type==='field-tested'&&e.method===m.id));
    assert.equal(m.experiments,m.failures+m.discoveries);
  }
  for(const h of sample.humans.filter(isAlive))for(const m of generated){
    const k=h.technology.methods[m.id];
    if(k?.learnedDay!=null)assert.ok(TECHNOLOGIES[m.id].requires.every(id=>h.technology.methods[id].learnedDay<k.learnedDay));
  }
  assert.ok(sample.ecology.technology.invention.effortHours>0);
  assert.ok(sample.ecology.technology.invention.effortHours<=sample.ecology.technology.hours);
  savesAndBalances(sample);
});
test('G9: design experiments require paid first-hand need and physical parts',()=>{
  const w=deserialize(serialize(sample)),h=w.humans.find(h=>isAlive(h)&&Object.values(principleEvidence(h,w.ecology.day)).every(Boolean));
  assert.ok(h);rest(w,h);h.technology.lastActionDay=null;
  // All work counters remain factual; clearing this hypothetical actor's own
  // work is a negative fixture, not a gameplay action.
  const id=GENERATED_IDS.find(id=>h.technology.methods[id]?.learnedDay==null);assert.ok(id);
  h.technology.invention.work=Object.fromEntries(Object.keys(h.technology.invention.work).map(k=>[k,0]));
  h.technology.invention.attemptAt={cutting:0,digging:0};
  const before=serialize(w);assert.equal(makeTechnology(w,h,id),false);assert.equal(serialize(w),before);
  // Learned manufacture still requires the physical parts, not knowledge only.
  const known=generated.find(m=>h.technology.methods[m.id]?.learnedDay!=null);
  if(known){const p=TECHNOLOGIES[known.id].parts[0];const t=w.ecology.technology;
    for(const g of t.goods.filter(g=>g.kind===p)){t.goods.splice(t.goods.indexOf(g),1);t.counts[p].broken++;t.stoneScrapG+=g.mass.stone;w.ecology.patches[0].detritusKg+=(g.mass.wood+g.mass.fibre)/1000;}
    const s=serialize(w);assert.equal(makeTechnology(w,h,known.id),false);assert.equal(serialize(w),s);
  }
});
test('G9: v25 remains exactly the old technology mode; generated methods and fields are rejected',()=>{
  const legacy=make({regionalInvention:false});advanceDays(legacy,60);
  const old=JSON.parse(serialize(legacy));old.schemaVersion=25;delete old.regionalInvention;
  const migrated=deserialize(JSON.stringify(old));assert.deepEqual(migrated,legacy);save(migrated);
  const h=legacy.humans[0];rest(legacy,h);const before=serialize(legacy);
  assert.deepEqual(technologyIds(legacy),TECH_IDS);assert.equal(makeTechnology(legacy,h,GENERATED_IDS[0]),false);assert.equal(serialize(legacy),before);
  legacy.humans[0].technology.methods[GENERATED_IDS[0]]=initialTechMethod();assert.throws(()=>deserialize(serialize(legacy)));
});
test('G9: save/reload and split stepping deterministic; malformed design and evidence rejected',()=>{
  const a=deserialize(serialize(sample)),b=deserialize(serialize(sample));
  advanceDays(a,60);advanceDays(b,20);advanceDays(b,40);
  assert.equal(serialize(a),serialize(b));savesAndBalances(a);
  const r=technologyReport(a),before=serialize(a);r.invention.principles.cutting=-1;if(r.history.length)r.history[0].reason='edited';assert.equal(serialize(a),before);
  for(const mutation of [
    w=>w.humans[0].technology.invention.attemptAt.digging=1e12,
    w=>w.humans[0].technology.invention.work.root=-1,
    w=>w.ecology.technology.invention.effortHours=w.ecology.technology.hours+1,
    w=>w.ecology.technology.counts[GENERATED_IDS[0]].fieldTestDay=0,
    w=>w.ecology.technology.counts[GENERATED_IDS[0]].fieldHours=1e12,
    w=>{const item=w.ecology.technology.goods[0];item.kind='design:impossible';}
  ]){const w=deserialize(serialize(sample));mutation(w);assert.throws(()=>deserialize(serialize(w)));}
});

test('G9: an actual component can be reserved for one short project, not duplicated or worn by ordinary work',()=>{
  const w=make(),h=w.humans[0],e=w.ecology,t=e.technology,p=e.patches.find(p=>t.deposits[p.id].stone>=350);
  assert.ok(p);t.deposits[p.id].stone-=350;
  const item={id:'tool:0:'+t.nextId++,kind:'stone-flake',mass:{stone:350,wood:0,fibre:0},quality:.7,remaining:11.2,createdDay:0,makerId:h.id};
  t.goods.push(item);Object.assign(t.counts['stone-flake'],{made:1,firstDay:0,firstActor:h.id,firstMadeDay:0,peakQuality:.7});
  assert.equal(availableTool(w,'seed').item.id,item.id);
  t.invention.project={id:'design:cutting:edge:compact:single',actorId:h.id,startedDay:0,reserved:[item.id]};
  assert.equal(availableTool(w,'seed'),null);savesAndBalances(w);
  const copy=deserialize(serialize(w));copy.ecology.technology.invention.project.reserved.push(item.id);assert.throws(()=>deserialize(serialize(copy)));
  // Closing a genuinely abandoned project frees its original physical part.
  h.biology.status='dead';closeTechnologyDay(w);assert.equal(t.invention.project,null);assert.equal(availableTool(w,'seed').item.id,item.id);balances(w);
});
test('G9: adoption remembers actual work costs and field evidence, not nominal design grade',()=>{
  const good={made:4,broken:3,fieldHours:60,fieldBenefitHours:20,effortHours:10};
  assert.equal(costlyDesign(good),false);
  assert.equal(costlyDesign({...good,effortHours:30}),true);
  assert.equal(costlyDesign({...good,made:1,effortHours:30}),false);
  assert.equal(costlyDesign({...good,fieldHours:0,effortHours:30}),false);
});
