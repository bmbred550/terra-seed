import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,applyExternalHazard} from '../src/core/world.mjs';
import {collectMaterial,makeTechnology,repairTechnology,wearTool,teachTechnology,closeTechnologyDay,resolveTechnologyVisits} from '../src/core/technology.mjs';
import {TECH_IDS,TECHNOLOGIES,initialTechMethod,stoneBalance,toolFactor,technologyReport,craftKnows,traceTechnology} from '../src/core/technology-state.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {visitValley,withValley,setOut,valleyRecord} from '../src/core/valleys.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
const options=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','regionalBalance','regionalContact','regionalTechnology','community'].map(k=>[k,true]));
const make=(opts={})=>createLivingWorld({...options,seed:2,lifeEvents:false,sensitivity:{valleys:false},...opts});
const rest=(w,h)=>{if(h.adaptation.land.day===w.ecology.day)for(const k of Object.keys(h.adaptation.land.pending))h.adaptation.land.pending[k]=0;for(const m of Object.values(h.learning.methods))if(m.practiceDay===w.ecology.day)m.pendingHours=0;Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});};
const balances=w=>{for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)]){assert.equal(stoneBalance(e.technology),0);for(const n of Object.values(ecologyBalance(e)))assert.ok(Math.abs(n)<.02,String(n));}};
const save=w=>assert.equal(serialize(deserialize(serialize(w))),serialize(w));
const year=make({seed:20261230});advanceDays(year,365);
test('G3: material deposits and plant fibre are finite; no initial goods or learning',()=>{
  const w=make(),h=w.humans[0],e=w.ecology,t=e.technology,p=e.patches[0];
  assert.equal(t.goods.length,0);assert.deepEqual(h.technology.methods,{});rest(w,h);
  const before=p.grassKg;assert.ok(collectMaterial(w,h,p,'fibre',.5));assert.equal(t.stock.fibre,250);assert.ok(Math.abs(before-p.grassKg-.25)<1e-9);
  assert.ok(h.subsistence.workHours>=.5);assert.ok(h.subsistence.travelHours>0);balances(w);
  const serial=serialize(w);assert.equal(collectMaterial(w,h,p,'stone',1),false);assert.equal(serialize(w),serial);
  save(w);
});
test('G3: malformed, foreign, dead and unfunded actions fail atomically',()=>{
  const w=make(),h=w.humans[0],p=w.ecology.patches[0];rest(w,h);
  for(const fn of [()=>collectMaterial(w,h,p,'stone',NaN),()=>collectMaterial(w,h,p,'wood',Infinity),()=>collectMaterial(w,h,{...p},'stone',1),()=>collectMaterial(w,{...h},p,'stone',1),()=>collectMaterial(w,null,p,'stone',1),()=>collectMaterial(w,h,p,'gold',1),()=>makeTechnology(w,h,'bound-hoe'),()=>makeTechnology(w,h,'stone-flake'),()=>repairTechnology(w,h,{}),()=>teachTechnology(w,h,h,'stone-flake')]){
    const before=serialize(w);assert.equal(fn(),false);assert.equal(serialize(w),before);
  }
  h.subsistence.energyKcal=0;const before=serialize(w);assert.equal(collectMaterial(w,h,p,'stone',1),false);assert.equal(serialize(w),before);
});
test('G4: actual autonomous prototypes can fail, succeed, spread locally, and use real inputs',()=>{
  const w=deserialize(serialize(year)),t=w.ecology.technology;
  assert.ok(t.counts['stone-flake'].discoveries>0);assert.ok(t.counts['digging-stick'].made>0);assert.ok(Object.values(t.counts).some(c=>c.failures>0));
  assert.ok(t.counts['stone-flake'].lessons>0);assert.ok(t.assistedHours>0);assert.ok(t.estimatedSavedHours>0);
  assert.ok(t.history.some(x=>x.type==='failed')||Object.values(t.milestones).some(x=>x.type==='failed'));
  assert.ok(t.annual.length===1);assert.ok(t.sequence>=t.history.length);balances(w);save(w);
});
test('G5: no composite from calendar time, requires physical components and personal design evidence',()=>{
  const w=make(),h=w.humans[0];advanceDays(w,30);rest(w,h);
  const before=serialize(w);assert.equal(makeTechnology(w,h,'reinforced-hoe'),false);assert.equal(serialize(w),before);
  const a=deserialize(serialize(year));advanceDays(a,365);advanceDays(a,365);
  const methods=a.ecology.technology.counts;
  assert.ok(methods['bound-hoe'].made>0);assert.ok(methods['bound-hoe'].firstDay>=methods['digging-stick'].firstDay);
  for(const person of a.humans.filter(isAlive))for(const id of TECH_IDS){
    const m=person.technology.methods[id];if(m?.learnedDay!=null)for(const k of TECHNOLOGIES[id].requires)assert.ok(person.technology.methods[k].learnedDay<m.learnedDay);
  }
  balances(a);save(a);
});
test('G3/G5: service life and actual repair consume material; wearing a tool is not knowing its manufacture',()=>{
  const w=deserialize(serialize(year));for(let i=0;i<30&&!w.ecology.technology.goods.some(g=>g.kind==='stone-flake');i++)advanceDays(w,1);const t=w.ecology.technology,h=w.humans.find(h=>craftKnows(h,'stone-flake',w.ecology.day));
  assert.ok(h);const g=t.goods.find(g=>g.kind==='stone-flake');assert.ok(g);
  rest(w,h);h.technology.lastActionDay=null;g.remaining=.1;
  // Fixture moves a real 80 g from the surface to stock to isolate repair.
  t.deposits[w.ecology.patches[0].id].stone-=80;t.stock.stone+=80;
  const old=t.stoneScrapG;assert.ok(repairTechnology(w,h,g));assert.equal(t.stoneScrapG,old+80);assert.ok(g.remaining>.1);
  h.subsistence.workHours=1;for(const x of t.goods.filter(x=>x.kind==='stone-flake'))x.remaining=.1;
  const failed=t.counts['stone-flake'].broken;assert.ok(toolFactor(w,'seed')>1);
  wearTool(w,h,'seed',1);assert.equal(t.counts['stone-flake'].broken,failed+1);balances(w);save(w);
});
function occupied(){
  const w=make(),v=w.humans[0],h=w.humans[3];advanceDays(w,1);rest(w,v);assert.ok(visitValley(w,v,1));
  w.valleys.moving.push({from:0,to:1,ids:[h.id]});assert.ok(setOut(w,()=>{}).has(h.id));assert.equal(h.valley,1);
  return {w,v,h,d:valleyRecord(w,1).ecology};
}
test('G6: cross-camp lessons require a real paid encounter and a qualified living teacher; no instant mastery',()=>{
  const {w,v,h,d}=occupied();
  v.technology.methods['stone-flake']={...initialTechMethod(),leadDay:0}; // prior witnessed design motivates this learner
  // Controlled prior-skill fixture, not a normal-world grant.
  h.technology.methods['stone-flake']={...initialTechMethod(),learnedDay:0,source:'experiment',attempts:1,lastAttemptDay:0,workedHours:8,practiceHours:8,practiceDay:0};h.technology.craftHours=8;
  Object.assign(d.technology.counts['stone-flake'],{experiments:1,discoveries:1,firstDay:0,firstActor:h.id});
  rest(w,v);rest(w,h);const previous=serialize(w);resolveTechnologyVisits(w);assert.equal(serialize(w),previous);
  assert.ok(visitValley(w,v,1,{social:true}).met.includes(h));const vt=v.subsistence.workHours,ht=h.subsistence.workHours;
  resolveTechnologyVisits(w);assert.equal(v.technology.methods['stone-flake'].lessonHours,.5);assert.equal(v.technology.methods['stone-flake'].learnedDay,null);assert.equal(v.subsistence.workHours,vt+.5);assert.equal(h.subsistence.workHours,ht+.5);
  const after=serialize(w);resolveTechnologyVisits(w);assert.equal(serialize(w),after);balances(w);save(w);
});
test('G7: real visit exchanges a spare tool for raw material, conserving both camps',()=>{
  const {w,v,h,d}=occupied(),dt=d.technology,st=w.ecology.technology;
  // Controlled initial surplus: relocate the two exact stone masses from the
  // destination deposit into constructed objects. No fabricated physical mass.
  dt.deposits[d.patches[0].id].stone-=700;
  for(let i=0;i<2;i++)dt.goods.push({id:'tool:1:'+dt.nextId++,kind:'stone-flake',mass:{stone:350,wood:0,fibre:0},quality:.6,remaining:9.6,createdDay:0,makerId:h.id});
  Object.assign(dt.counts['stone-flake'],{made:2,firstDay:0,firstActor:h.id,firstMadeDay:0,peakQuality:.6});
  rest(w,v);rest(w,h);assert.ok(collectMaterial(w,v,w.ecology.patches[0],'wood',.5));const stock=st.stock.wood;
  const met=visitValley(w,v,1,{social:true});assert.ok(met.met.includes(h));
  resolveTechnologyVisits(w);
  assert.equal(st.stock.wood,stock-200);assert.equal(dt.stock.wood,200);assert.equal(st.goods.length,1);assert.equal(dt.goods.length,1);assert.equal(st.goods[0].id,'tool:1:1');
  assert.equal(st.counts['stone-flake'].imported,1);assert.equal(dt.counts['stone-flake'].exported,1);assert.equal(v.technology.methods['stone-flake'].learnedDay,null);assert.equal(v.technology.methods['stone-flake'].leadDay,w.ecology.day);
  balances(w);save(w);
});
test('G6 history: losing the final holder does not erase goods or invent an immortal teacher',()=>{
  const w=make(),h=w.humans[0],t=w.ecology.technology;
  h.technology.methods.cordage={...initialTechMethod(),learnedDay:0,source:'experiment',attempts:1,lastAttemptDay:0};Object.assign(t.counts.cordage,{experiments:1,discoveries:1,firstDay:0,firstActor:h.id});
  closeTechnologyDay(w);assert.equal(t.counts.cordage.holders,1);
  assert.ok(applyExternalHazard(w,{id:h.id,cause:'accident',damage:100}).ok);closeTechnologyDay(w);
  assert.equal(t.counts.cordage.holders,0);assert.equal(t.counts.cordage.lost,1);assert.equal(t.history.at(-1).type,'lost');
});
test('G8: history is read-only, old v24 saves migrate without material grants, replay is deterministic',()=>{
  const a=deserialize(serialize(year)),b=deserialize(serialize(year));advanceDays(a,90);for(let i=0;i<3;i++)advanceDays(b,30);
  assert.equal(serialize(a),serialize(b));const before=serialize(a);const report=technologyReport(a);if(report.history.length)report.history[0].day=-1;if(report.milestones.length)report.milestones[0].reason="edited projection";if(report.goods.length)report.goods[0].mass.stone++;assert.equal(serialize(a),before);traceTechnology(a,"trial-ended","wild-tending",{actor:null,reason:"abandoned"});save(a);balances(a);
  const legacy=make({regionalTechnology:false}),old=JSON.parse(serialize(legacy));old.schemaVersion=24;delete old.regionalTechnology;
  assert.deepEqual(deserialize(JSON.stringify(old)),legacy);assert.equal(legacy.ecology.technology,undefined);
  assert.throws(()=>make({regionalContact:false}));
});
test('G8: malformed material and personal technology states cannot be loaded',()=>{
  for(const change of [w=>w.ecology.technology.stock.stone++,w=>w.ecology.technology.goods[0].mass.wood++,w=>w.ecology.technology.goods.push({...w.ecology.technology.goods[0]}),w=>w.ecology.technology.history[0].day=w.ecology.day+1,w=>w.humans[0].technology.methods['stone-flake']={...initialTechMethod(),practiceHours:100},w=>w.ecology.technology.deposits[w.ecology.patches[0].id].wood=-1]){
    const w=deserialize(serialize(year));change(w);assert.throws(()=>deserialize(serialize(w)));
  }
});
