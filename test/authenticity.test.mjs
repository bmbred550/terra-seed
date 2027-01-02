/** v0.4.10: portable arithmetic, household view, migration and bounded memory. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createLivingWorld,advanceDays,serialize,deserialize,applyExternalHazard} from '../src/core/world.mjs';
import * as D from '../src/core/dmath.mjs';
import {childOutlook,initialOutlook} from '../src/core/household.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {compactHistory} from '../src/core/population.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {knowledgeCensus,methodsIn} from '../src/core/knowledge-state.mjs';
import {addFounders} from '../scripts/founders-fixture.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,lifeEvents:true,reproduction:true};
const GOLDEN_MATH=3587500931,GOLDEN_WORLD='cf416dc2f123';
const digest=s=>createHash('sha1').update(s).digest('hex').slice(0,12);
const grown=(days,extra={},ages=[19,22,24,27,30,33])=>{const w=createLivingWorld({...options,seed:1,...extra});addFounders(w,ages);while(w.ecology.day<days)advanceDays(w,Math.min(365,days-w.ecology.day));return w;};
const base=serialize(grown(1200)),world=()=>deserialize(base);

test('portable arithmetic gives the same bits on every engine and stays within a rounding step of Math',()=>{
  const f=new Float64Array(1),u=new Uint32Array(f.buffer);let r=1,h=2166136261;
  const rnd=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296;};
  const mix=x=>{f[0]=x;for(const v of u)h=Math.imul(h^v,16777619)>>>0;return x;};
  const near=(a,b)=>assert.ok(Math.abs(a-b)<=4.5e-16*Math.max(Math.abs(a),Math.abs(b),1e-300),a+' '+b);
  for(let i=0;i<20000;i++){
    const a=rnd(),b=rnd();
    near(mix(D.pow(2,-a*20)),Math.pow(2,-a*20));near(mix(D.pow(.3+a*9,b*4-2)),Math.pow(.3+a*9,b*4-2));
    near(mix(D.log1p(a*1.9-.95)),Math.log1p(a*1.9-.95));near(mix(D.expm1(a-.5)),Math.expm1(a-.5));near(mix(D.hypot(a*50,b)),Math.hypot(a*50,b));
    assert.ok(Math.abs(mix(D.sin(a*12-6))-Math.sin(a*12-6))<2.3e-16);
  }
  assert.equal(h,GOLDEN_MATH);
  assert.deepEqual([D.pow(0,2),D.pow(3,0),D.pow(4,.5),D.pow(1.5,2)],[0,1,2,2.25]);assert.throws(()=>D.pow(-1,.5));assert.throws(()=>D.pow(NaN,1));
});
test('a G2 world reaches the recorded state, whatever the runtime',()=>{
  // Phase H added three fields that say nothing for a G2 world; the rest is as recorded in v0.4.12.
  const then=JSON.parse(base);assert.equal(then.regionalPsychology,false);assert.equal(then.minds,null);assert.equal(then.regionalCulture,false);assert.equal(then.culture,null);delete then.regionalCulture;delete then.culture;assert.equal(then.regionalAdvice,false);assert.equal(then.advice,null);delete then.regionalAdvice;delete then.advice;delete then.regionalPsychology;delete then.minds;assert.equal(then.regionalBalance,false);delete then.regionalBalance;assert.equal(then.regionalContact,false);delete then.regionalContact;assert.equal(then.regionalYield,false);delete then.regionalYield;assert.equal(then.regionalTechnology,false);delete then.regionalTechnology;assert.equal(then.regionalInvention,false);delete then.regionalInvention;assert.equal(then.regionalTribes,false);assert.equal(then.tribes,null);delete then.regionalTribes;delete then.tribes;assert.equal(then.regionalGeography,false);assert.equal(then.regionalExchange,false);delete then.regionalGeography;delete then.regionalExchange;delete then.regionalSettlement;delete then.regionalForestFood;delete then.governanceMode;assert.equal(then.strategy,null);delete then.strategy;then.schemaVersion=18;
  assert.equal(then.regionalRebalance,false);delete then.regionalRebalance;assert.equal(then.regionalResilience,false);delete then.regionalResilience;assert.equal(then.regionalAid,false);delete then.regionalAid;assert.equal(then.regionalCooperation,false);delete then.regionalCooperation;assert.equal(then.regionalInstitutions,false);delete then.regionalInstitutions;assert.equal(then.regionalNeighbours,false);delete then.regionalNeighbours;
  assert.equal(digest(JSON.stringify(then)),GOLDEN_WORLD);
});
test('household: someone who weaves and teaches is not read as unproductive',()=>{
  const w=world(),people=w.humans.filter(h=>isAlive(h)&&ageYears(h,w.tick)>=18),[a,b]=people;
  // Move all food one adult brought in to a housemate; the hours stay where they were worked.
  for(let q=0;q<4;q++){b.outlook.seasonKcal[q]+=a.outlook.seasonKcal[q];a.outlook.seasonKcal[q]=0;}
  for(const k of ['now','last','previous']){b.outlook.crop[k]+=a.outlook.crop[k];a.outlook.crop[k]=0;}
  const before=childOutlook(world(),world().humans.find(h=>h.id===a.id)),after=childOutlook(w,a);
  for(const k of ['workSecurity','leanSecurity'])assert.ok(Math.abs(before[k]-after[k])<1e-9*before[k]);
  // Under Phase F rules the same person would expect nothing from their own work.
  const old=structuredClone(w);old.regionalLearning=false;const o=old.humans.find(h=>h.id===a.id);o.outlook.returnKcal=0;o.outlook.returnHours=400;assert.equal(childOutlook(old,o).workSecurity,0);
});
test('household: grain counts once, and only what two harvests in a row have shown',()=>{
  const w=world(),h=w.humans.find(isAlive);for(const x of w.humans)x.outlook.crop={today:0,now:5e6,last:9e5,previous:0};
  const none=childOutlook(w,h).workSecurity;for(const x of w.humans)x.outlook.crop.last=0;assert.equal(childOutlook(w,h).workSecurity,none);
  for(const x of w.humans)Object.assign(x.outlook.crop,{last:9e5,previous:3e5});const both=childOutlook(w,h).workSecurity;assert.ok(both>none);
  for(const x of w.humans)x.outlook.crop.last=3e5;assert.equal(childOutlook(w,h).workSecurity,both);
});
test('household: workload, poor health, hunger and thin experience each ask for more margin; old age is weighed',()=>{
  const need=edit=>{const w=world(),h=w.humans.find(h=>isAlive(h)&&ageYears(h,w.tick)<40);Object.assign(h.outlook,{load:.3,shortage:0,careStrain:0});h.biology.health=100;edit?.(h,w);return childOutlook(w,h);};
  const plain=need().needed;assert.ok(plain>1);
  assert.ok(need(h=>h.outlook.load=.95).needed>plain);assert.ok(need(h=>h.biology.health=60).needed>plain);assert.ok(need(h=>h.outlook.shortage=.2).needed>plain);
  assert.ok(need((h,w)=>{for(const x of w.humans)x.outlook.seasonHours=x.outlook.seasonHours.map(v=>v*.02);}).needed>plain);
  assert.match(need(h=>{h.biology.ageAtStartYears+=35;h.outlook.spacingDays=0;}).reason,/another child/);
  const w=world(),views=w.humans.filter(isAlive).map(h=>childOutlook(w,h).needed);assert.ok(new Set(views).size>1);
});
test('v0.4.9 saves (schema v16) load: knowledge and goods carry over, unobserved tests are abandoned',()=>{
  const w=grown(1100,{sensitivity:{valleys:false}}),old=JSON.parse(serialize(w));old.schemaVersion=16;delete old.sensitivity;
  const k=old.knowledge;delete k.history;k.lastSowingFailDay=null;
  k.tendingTrial={actorId:old.humans.find(isAlive).id,patchId:old.ecology.knownPatches[1],controlId:old.ecology.knownPatches[2],startDay:1100,visits:1,lastVisitDay:1160,tendedKg:3,controlKg:2};
  for(const [id,key] of [['close-sowing','sowingTrial'],['root-pit','pitTrial'],['wild-tending','tendingTrial']]){if(id!=='wild-tending')k[key]=null;k.craftTrials[id]={started:k.discoveries[id]+(k[key]?1:0),failed:0};}
  Object.assign(old.ecology.farming,{ordinaryAreaM2:10,ordinaryGrownKg:1});for(const o of Object.values(old.ecology.observed))delete o.wildKg;
  for(const h of old.humans){for(const p of ['taughtHours','field','beliefs'])delete h.learning[p];for(const m of Object.values(h.learning.methods)){m.instructionHours=m.lessonProgress;delete m.lessonProgress;delete m.workedHours;}for(const p of ['seasonKcal','seasonHours','crop','load'])delete h.outlook[p];}
  const x=deserialize(JSON.stringify(old));assert.equal(x.knowledge.tendingTrial,null);assert.equal(x.knowledge.craftTrials['wild-tending'].abandoned,1);assert.equal(x.sensitivity,null);
  for(const h of x.humans)for(const id of methodsIn(x))assert.equal(h.learning.methods[id].learnedDay,w.humans.find(o=>o.id===h.id).learning.methods[id].learnedDay);
  advanceDays(x,200);assert.deepEqual(deserialize(serialize(x)),x);
  const plain=createLivingWorld({...options,regionalLearning:false});assert.throws(()=>createLivingWorld({...options,regionalLearning:false,sensitivity:{tending:false}}));assert.equal(plain.sensitivity,null);
});
test('memory: the dead are kept only while someone living needs them, without private working memory',()=>{
  const w=world(),child=w.humans.find(h=>h.demography.parentIds.length);assert.ok(child);const [parent]=child.demography.parentIds,knew=w.humans.find(h=>h.id===parent).learning.methods['woven-storage'].learnedDay;
  assert.ok(applyExternalHazard(w,{id:parent,cause:'accident',damage:100}).ok);advanceDays(w,61);
  const kept=w.humans.find(h=>h.id===parent);assert.ok(kept);assert.equal(kept.learning.methods['woven-storage'].learnedDay,knew);assert.deepEqual(kept.outlook,initialOutlook(w.seed,parent,true));assert.equal(kept.learning.study.plantDays,0);
  assert.deepEqual(deserialize(serialize(w)),w);const {births,deaths,founders}=w.population;
  assert.ok(applyExternalHazard(w,{id:child.id,cause:'accident',damage:100}).ok);advanceDays(w,61);
  assert.equal(w.humans.some(h=>h.id===child.id),false);compactHistory(w);assert.equal(w.population.births>=births,true);assert.ok(w.population.deaths>=deaths+1);assert.equal(w.population.founders,founders);
});
test('sensitivity switches are saved, change only what they name and conserve everything',()=>{
  const w=grown(1100,{sensitivity:{tending:false,wildRegrowth:.5,reserve:3}});assert.equal(w.knowledge.craftTrials['wild-tending'].started,0);assert.deepEqual(w.knowledge.tended,{});
  assert.deepEqual(deserialize(serialize(w)),w);for(const v of Object.values(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005);
  assert.equal(serialize(grown(400,{sensitivity:{tending:true,wildRegrowth:1,reserve:1}})).replace(/"sensitivity":\{[^}]*\}/,''),serialize(grown(400)).replace('"sensitivity":null',''));
  for(const bad of [{wildRegrowth:0},{other:1},{reserve:-1},7])assert.throws(()=>createLivingWorld({...options,sensitivity:bad}));
});
test('knowledge passes to children born here and the census matches the people',()=>{
  const w=grown(365*22,{seed:20261230}),born=w.humans.filter(h=>isAlive(h)&&h.demography.parentIds.length&&ageYears(h,w.tick)>=12);assert.ok(born.length);
  assert.ok(born.some(h=>methodsIn(w).some(id=>h.learning.methods[id].source==='instruction')));
  const c=knowledgeCensus(w);for(const id of methodsIn(w))assert.equal(c.holders[id],w.humans.filter(h=>isAlive(h)&&h.learning.methods[id].learnedDay!==null).length);
  assert.deepEqual(deserialize(serialize(w)),w);
});
