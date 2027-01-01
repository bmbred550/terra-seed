import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch,applyExternalHazard,SCHEMA_VERSION} from '../src/core/world.mjs';
import {visitValley,setOut,withValley,valleyRecord,updateTribalAffiliations,VALLEY_RULES} from '../src/core/valleys.mjs';
import {tribeReport,coordinationMargin,localInfluence} from '../src/core/tribes.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {change} from '../src/core/mind.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {stoneBalance,initialTechMethod} from '../src/core/technology-state.mjs';
import {collectMaterial,resolveTechnologyVisits} from '../src/core/technology.mjs';
const opts=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','regionalBalance','regionalContact','regionalTechnology','regionalInvention','regionalTribes'].map(k=>[k,true]));
const make=(o={})=>createLivingWorld({...opts,seed:2,foundersPerTribe:9,tribeCount:2,lifeEvents:false,...o});
const rest=(w,h)=>Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});
const save=w=>assert.equal(serialize(deserialize(serialize(w))),serialize(w));
const ledger=w=>{for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)]){for(const n of Object.values(ecologyBalance(e)))assert.ok(Math.abs(n)<.03,String(n));assert.equal(stoneBalance(e.technology),0);}};
const quiet=()=>{};
test('H1/H2: five independent populations occupy actual valleys, no common memory or free knowledge',()=>{
  const w=make({tribeCount:5,foundersPerTribe:20});
  assert.equal(w.humans.length,100);assert.equal(w.population.founders,100);assert.equal(new Set(w.humans.map(h=>h.id)).size,100);
  assert.equal(tribeReport(w).active,5);assert.deepEqual(w.valleys.list.map(v=>v.n),[-4,-2,2,4]);assert.deepEqual(w.valleys.news,{});
  for(const g of tribeReport(w).groups){assert.equal(g.people,20);assert.equal(g.valleys.length,1);assert.deepEqual(g.methods,[]);assert.deepEqual(g.influence,[]);}
  assert.deepEqual(w.tribes.relations,{});assert.ok(w.humans.every(h=>h.tribeId===h.originTribeId&&h.demography.parentIds.length===0));
  assert.ok([w.ecology,...w.valleys.list.map(v=>v.ecology)].every(e=>e.technology.goods.length===0&&Object.values(e.store).every(v=>v===0)&&e.knownPatches.length===1));
  ledger(w);save(w);
  for(const bad of [{tribeCount:0},{tribeCount:16},{foundersPerTribe:8},{regionalCulture:false},{regionalInvention:false},{outbreakExperiment:true}])assert.throws(()=>make(bad));
});
test('H5/H6: paid sighting is not first contact; a social visit creates directional evidence and consumes hours',()=>{
  const w=make(),h=w.humans[0];rest(w,h);
  const before=serialize(w);assert.equal(visitValley(w,h,2,{social:true}),null);assert.equal(serialize(w),before);
  assert.ok(visitValley(w,h,1));rest(w,h);
  // A long route requires an actual prior paid look. Adjacent scout sees headcount,
  // but not individual affiliation, until someone talks.
  const visitor=w.humans[3];w.valleys.moving.push({from:0,to:1,ids:[visitor.id]});setOut(w,quiet);
  const r=withValley(w,1,()=>{rest(w,visitor);return visitValley(w,visitor,2);});
  assert.equal(r.people,9);assert.equal(r.met.length,0);assert.deepEqual(w.tribes.relations,{});
  rest(w,h);const meeting=visitValley(w,h,2,{social:true});assert.equal(meeting.met.length,3);assert.ok(h.subsistence.travelHours>0);
  const rel=tribeReport(w).relations;assert.equal(rel.length,2);assert.equal(rel[0].encounters,3);assert.equal(rel[1].encounters,3);
  assert.ok(rel.every(e=>e.samples<=e.encounters));assert.equal(w.tribes.events.filter(e=>e.type==='contact').length,2);
  resolveTechnologyVisits(w);ledger(w);save(w);
});
test('H4/H9: migration conserves population and founding a daughter tribe preserves cultural origin',()=>{
  const w=make({tribeCount:1}),h=w.humans[0];rest(w,h);visitValley(w,h,1);
  const party=w.humans.slice(3,6),ids=party.map(h=>h.id);
  w.valleys.moving.push({from:0,to:1,ids});const trip=setOut(w,quiet);assert.equal(trip.size,3);
  assert.equal(w.tribes.groups.length,2);assert.equal(w.tribes.groups[1].parent,'tribe:1');
  assert.ok(party.every(h=>h.tribeId==='tribe:2'&&h.originTribeId==='tribe:1'&&h.clanId==='clan:1'&&h.valley===1));assert.equal(w.population.founders,9);
  assert.deepEqual(tribeReport(w).groups.map(g=>g.people),[6,3]);
  // Whole daughter population relocating keeps its tribe even in another camp.
  withValley(w,1,()=>{rest(w,party[0]);assert.ok(visitValley(w,party[0],2));});
  w.valleys.moving.push({from:1,to:2,ids});setOut(w,quiet);assert.equal(w.tribes.groups.length,2);
  assert.ok(party.every(h=>h.valley===2&&h.tribeId==='tribe:2'));ledger(w);save(w);
});
test('H9: a co-resident community does not merge without individually willing adults; built ties permit integration',()=>{
  const w=make({tribeCount:1,sensitivity:{valleys:false}}),h=w.humans[0];rest(w,h);visitValley(w,h,1);
  const party=w.humans.slice(3,6);w.valleys.moving.push({from:0,to:1,ids:party.map(h=>h.id)});setOut(w,quiet);
  withValley(w,1,()=>{rest(w,party[0]);visitValley(w,party[0],0);});
  w.valleys.moving.push({from:1,to:0,ids:party.map(h=>h.id)});setOut(w,quiet);
  assert.equal(w.tribes.groups.length,2);assert.ok(party.every(o=>o.tribeId==='tribe:2'));
  // Controlled time and tie fixture, not generated evidence of spontaneous merger.
  advanceDays(w,179);for(const o of w.humans)o.mind.ties={};advanceDays(w,1);assert.ok(party.every(o=>o.tribeId==='tribe:2'));
  const hosts=w.humans.filter(o=>isAlive(o)&&o.tribeId==='tribe:1').slice(0,2);
  for(const o of party){o.mind.ties={};for(const host of hosts)change(w,o,host.id,{trust:1,respect:1,attachment:1,familiarity:1});}
  updateTribalAffiliations(w);
  assert.ok(party.every(o=>o.tribeId==='tribe:1'&&o.originTribeId==='tribe:1'));
  const g=w.tribes.groups[1];assert.equal(g.successor,'tribe:1');assert.equal(g.endedDay,180);
  assert.equal(tribeReport(w).active,1);ledger(w);save(w);
});
test('H8: no preassigned leader; genuine directed respect can influence a voluntary choice only',()=>{
  const w=make({tribeCount:1}),[a,b,c]=w.humans;
  assert.deepEqual(localInfluence(w,w.humans),[]);assert.equal(coordinationMargin(w,b,new Set([a])),0);
  change(w,b,a.id,{trust:.8,respect:.8});change(w,c,a.id,{trust:.8,respect:.8});
  assert.deepEqual(localInfluence(w,w.humans).map(o=>[o.id,o.support]),[[a.id,2]]);
  assert.ok(coordinationMargin(w,b,new Set([a]))<0);assert.equal(coordinationMargin(w,a,new Set([b])),0);
  assert.equal(w.valleys.moving.length,0);save(w);
});
test('H7: controlled real cross-tribe material encounter transfers paid goods and records history',()=>{
  const w=make(),v=w.humans[0],hosts=w.humans.filter(h=>h.valley===2),d=valleyRecord(w,2).ecology,dt=d.technology,st=w.ecology.technology;
  // Controlled material fixture moves exact deposits into two physical goods.
  const maker=hosts[0];dt.deposits[d.patches[0].id].stone-=700;
  for(let i=0;i<2;i++)dt.goods.push({id:'tool:2:'+dt.nextId++,kind:'stone-flake',mass:{stone:350,wood:0,fibre:0},quality:.6,remaining:9.6,createdDay:0,makerId:maker.id});
  Object.assign(dt.counts['stone-flake'],{made:2,firstDay:0,firstActor:maker.id,firstMadeDay:0,peakQuality:.6});
  rest(w,v);visitValley(w,v,1);rest(w,v);for(const h of hosts)rest(w,h);
  assert.ok(collectMaterial(w,v,w.ecology.patches[0],'wood',.5));const stock=st.stock.wood;
  assert.ok(visitValley(w,v,2,{social:true}));resolveTechnologyVisits(w);
  assert.equal(st.stock.wood,stock-200);assert.equal(dt.stock.wood,200);assert.equal(st.goods.length,1);assert.equal(v.technology.methods['stone-flake'].learnedDay,null);
  assert.equal(tribeReport(w).relations.reduce((n,e)=>n+e.trades,0),2);ledger(w);save(w);
});
test('H1/H9/H10: death and extinction reconcile; invalid state rejected; tribe report is read-only',()=>{
  const w=make({tribeCount:1});
  for(const h of w.humans)assert.ok(applyExternalHazard(w,{id:h.id,cause:'accident',damage:100}).ok);
  assert.equal(tribeReport(w).active,0);assert.equal(w.tribes.groups[0].endedDay,0);assert.equal(w.tribes.groups[0].deaths,9);
  const original=serialize(w),r=tribeReport(w);r.groups[0].deaths=0;r.events[0].day=-1;assert.equal(serialize(w),original);save(w);
  for(const edit of [x=>x.tribes.groups[0].deaths--,x=>x.humans[0].tribeId='tribe:99',x=>x.tribes.events[0].day=-1,x=>x.tribes.nextId++]){const x=JSON.parse(original);edit(x);assert.throws(()=>deserialize(JSON.stringify(x)));}
});
test('H10: advice is local and independently accepted; silent assistant and split-step replay are exact; v26 remains off',()=>{
  const a=make(),b=deserialize(serialize(a)),silent=make({regionalAdvice:false});advanceDays(a,90);for(let i=0;i<3;i++)advanceDays(b,30);advanceDays(silent,90);assert.equal(serialize(a),serialize(b));ledger(a);save(a);
  const withoutAdvice=JSON.parse(serialize(a));withoutAdvice.regionalAdvice=false;withoutAdvice.advice=null;for(const h of withoutAdvice.humans)delete h.advice;assert.deepEqual(withoutAdvice,silent);
  const old=make({regionalTribes:false}),x=JSON.parse(serialize(old));x.schemaVersion=26;delete x.tribes;delete x.regionalTribes;assert.equal(SCHEMA_VERSION,29);assert.deepEqual(deserialize(JSON.stringify(x)),old);
  const w=make(),before=serialize(w);assert.equal(dispatch(w,{type:'advice.suggest',valley:0,tribeId:'tribe:2',topic:'store'}).ok,false);assert.equal(serialize(w),before);
  const result=dispatch(w,{type:'advice.suggest',valley:0,tribeId:'tribe:1',topic:'store'});assert.ok(result.ok);assert.equal(result.answers.length,9);assert.ok(result.no>0);
  assert.ok(result.answers.every(a=>w.humans.find(h=>h.id===a.id).tribeId==='tribe:1'));save(w);
});
