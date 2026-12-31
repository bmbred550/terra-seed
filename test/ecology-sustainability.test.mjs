import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {gatherMixed,balancedMeal,travelToPatch} from '../src/core/subsistence.mjs';
import {FOOD_TYPES,ecologyBalance,updatePatchDay} from '../src/core/ecology.mjs';
import {expectedCropYield} from '../src/core/agriculture.mjs';
import {knowledgeReport} from '../src/core/knowledge-state.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,lifeEvents:false};
const make=(extra={})=>createLivingWorld({...options,...extra});
const balance=w=>{for(const v of Object.values(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005);};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('E-R: mixed visit pays one trip and actual separate labor and stock transfers',()=>{
  const w=make(),e=w.ecology,p=e.patches[0],h=w.humans[0],before=[p.seedKg,p.rootKg],travel=travelToPatch(w,h,p);
  const out=gatherMixed(w,h,p,[{kind:'seed',hours:1},{kind:'root',hours:1}]);assert.equal(out.ok,true);
  close(h.subsistence.travelHours,travel);close(h.subsistence.workHours,2);
  close(before[0]-p.seedKg,e.store.seed);close(before[1]-p.rootKg,e.store.root);
  close(out.harvestedKg,e.store.seed+e.store.root);close(e.ledger.harvestedKg,out.harvestedKg);
  assert.ok(h.learning.study.seedHours>0);assert.ok(h.adaptation.land.pending.loam>0);balance(w);
  const snap=serialize(w);
  for(const jobs of [[{kind:'seed',hours:8}],[{kind:'seed',hours:1},{kind:'seed',hours:1}],[{kind:'meat',hours:1}],[{kind:'root',hours:NaN}],[null]])assert.equal(gatherMixed(w,h,p,jobs).ok,false);
  assert.equal(gatherMixed(w,h,e.patches[1],[{kind:'root',hours:1}]).ok,false);
  assert.equal(serialize(w),snap);
});
test('E-R: routine seed bank is finite and emergency harvest may consume it; failed search still costs time',()=>{
  const w=make(),e=w.ecology,p=e.patches[0],h=w.humans[0],bank=p.landM2*.0001;
  p.detritusKg+=p.seedKg-bank;p.seedKg=bank;
  let r=gatherMixed(w,h,p,[{kind:'seed',hours:1}]);assert.equal(r.ok,true);close(r.harvestedKg,0);close(p.seedKg,bank);
  close(h.subsistence.workHours,1);assert.ok(h.subsistence.travelHours>0);
  r=gatherMixed(w,h,p,[{kind:'seed',hours:1}],{emergency:true});assert.ok(r.harvestedKg>0);assert.ok(p.seedKg<bank);balance(w);
});
test('E-R: mixed hunt requires whole prey, protects the modeled recruitment reserve and obeys storage',()=>{
  const w=make(),e=w.ecology,p=e.patches[0],h=w.humans[0],prey=p.herbivores;
  const r=gatherMixed(w,h,p,[{kind:'meat',hours:2},{kind:'root',hours:1}]);
  assert.ok(r.ok);assert.equal(p.herbivores,prey-1);close(e.store.meat,.52);assert.ok(e.store.root>0);balance(w);
});
test('E-R: finite food menu swaps actual lower-density food for available nutrients without extra energy or stock',()=>{
  const w=make(),e=w.ecology;e.store={seed:2,root:4,meat:0,crop:1};
  const snapshot=structuredClone(e.store),a=balancedMeal(e,{energyKcal:2400,proteinKg:.05,fatKg:.05});
  assert.deepEqual(e.store,snapshot);
  const totals=Object.entries(a).reduce((n,[k,kg])=>{assert.ok(kg>=-1e-12&&kg<=e.store[k]+1e-12);n.e+=kg*FOOD_TYPES[k].kcal;n.p+=kg*FOOD_TYPES[k].proteinKg;n.f+=kg*FOOD_TYPES[k].fatKg;return n;},{e:0,p:0,f:0});
  close(totals.e,2400);assert.ok(totals.p>=.05-1e-10&&totals.f>=.05-1e-10);assert.ok(a.seed>0&&a.root>0);
  e.store={seed:0,root:.1,meat:0,crop:0};const scarce=balancedMeal(e,{energyKcal:2400,proteinKg:.05,fatKg:.05});close(scarce.root,.1);close(scarce.seed,0);
});
test('E-R: root-supported regrowth transfers existing plant mass rather than generating new biomass',()=>{
  const w=make(),a=w.ecology,b=structuredClone(a),p=a.patches[0],q=b.patches[0];
  p.detritusKg+=p.wildKg-.1;p.wildKg=.1;q.detritusKg+=q.wildKg-.1;q.wildKg=.1;
  const weather={temperatureC:18,sunlight:.75,rainMm:0};
  updatePatchDay(a,p,weather,1,true);updatePatchDay(b,q,weather,1,false);
  assert.ok(p.wildKg>q.wildKg);close(p.wildKg-q.wildKg,q.rootKg-p.rootKg);close(a.ledger.growthKg,b.ledger.growthKg);
});
test('E-R: no knowledge grant, observed completed-year yield, deterministic replay, validated ledger',()=>{
  const w=make();assert.deepEqual(knowledgeReport(w).holders,{cultivation:0,'woven-storage':0});assert.throws(()=>createLivingWorld({regionalEcologyRefinement:true}));
  advanceDays(w,365);advanceDays(w,365);advanceDays(w,120);
  const e=w.ecology;assert.ok(w.knowledge.discoveries.cultivation>=1);assert.ok(e.farming.completedAreaM2>0);assert.ok(e.farming.completedHarvestKg>0);assert.ok(expectedCropYield(e)>=.015);
  const saved=deserialize(serialize(w));advanceDays(w,60);advanceDays(saved,30);advanceDays(saved,30);assert.deepEqual(saved,w);balance(w);
  const bad=structuredClone(w);bad.ecology.farming.seasonHarvestKg+=1;assert.throws(()=>deserialize(serialize(bad)));
});
test('E-R: schema v13 save migrates without changing G1 rules or gifting refinery state',()=>{
  const g=make({regionalEcologyRefinement:false});advanceDays(g,31);const old=structuredClone(g);old.schemaVersion=13;delete old.regionalEcologyRefinement;
  const loaded=deserialize(serialize(old));assert.deepEqual(loaded,g);advanceDays(g,30);advanceDays(loaded,30);assert.deepEqual(loaded,g);
});
test('E-R: refusal remains effective; time alone cannot grant a method or food',()=>{
  const w=make();for(const h of w.humans)dispatch(w,{type:'human.intent',id:h.id,intent:'observe'});
  advanceDays(w,120);assert.equal(w.ecology.ledger.harvestedKg,0);assert.equal(w.knowledge.trialsStarted,0);assert.deepEqual(w.knowledge.discoveries,{cultivation:0,'woven-storage':0});balance(w);
});
