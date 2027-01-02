import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,serialize,deserialize,advanceDays,dispatch} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {visitValley,foundValley,valleyRecord,considerAidContacts,withValley} from '../src/core/valleys.mjs';
import {aidBalanced,aidDelegation} from '../src/core/exchange.mjs';
import {resolveTechnologyVisits,makeTechnology,wearTool} from '../src/core/technology.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {change,tieTo} from '../src/core/mind.mjs';
import {policyFor,policyRelevance} from '../src/core/governance.mjs';
import {initialTechMethod,availableTool,technologyIds} from '../src/core/technology-state.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
const make=(extra={})=>createLivingWorld({...SCENARIOS.cooperation,seed:2,tribeCount:1,foundersPerTribe:9,lifeEvents:false,...extra});
const rest=(w,h)=>Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});
function food(e,kg){let left=kg;for(const p of e.patches){const n=Math.min(left,p.seedKg);p.seedKg-=n;e.store.meat+=n;left-=n;}assert.ok(left<1e-8);}
const bond=(w,a,b)=>{const t=change(w,a,b.id,{trust:.9,familiarity:.9,respect:.9});t.at=b.valley;};
function split(extra={}){
  const w=make(extra),visitor=w.humans[0],hosts=w.humans.slice(-2),camp=foundValley(w,1,hosts[0]);
  for(const h of hosts)h.valley=1;food(camp.ecology,12);for(const h of w.humans)rest(w,h);
  return {w,visitor,hosts,source:w.ecology,dest:camp.ecology};
}
test('Q3: proactive visit requires personal pressure plus remembered food offer or trusted contact; consumes time and cannot repeat immediately',()=>{
  const {w,visitor,hosts,source,dest}=split(),v=w.valleys.visits;
  visitor.outlook.shortage=.4;
  assert.equal(considerAidContacts(w),false);assert.equal(w.valleys.visits,v);
  assert.ok(visitValley(w,visitor,1));rest(w,visitor);
  bond(w,visitor,hosts[0]);const before=w.valleys.visits;
  assert.equal(considerAidContacts(w),true);assert.ok(visitor.subsistence.travelHours>0);assert.equal(source.aid.requests,1);assert.equal(w.valleys.visits,before+1);
  assert.equal(considerAidContacts(w),false);resolveTechnologyVisits(w);
  assert.equal(dest.aid.sentG,250);assert.equal(visitor.technology.carriedAidG,250);assert.ok(aidBalanced(w));
  assert.equal(serialize(deserialize(serialize(w))),serialize(w));
});
test('Q4: policy willingness depends on conditions and a living local leader; actual refusal ends participation',()=>{
  const w=make(),[leader,h]=w.humans,e=w.ecology;
  e.governance.plan={policy:'share',tribe:leader.tribeId,leader:leader.id,day:0,members:[leader.id,h.id]};
  assert.equal(policyFor(w,h),'share');
  assert.ok(policyRelevance(w,h,'reserve')>policyRelevance(w,h,'preserve'));
  change(w,h,leader.id,{fear:1});assert.equal(policyFor(w,h),null);
  change(w,h,leader.id,{fear:-1});assert.equal(policyFor(w,h),'share');
  leader.valley=1;assert.equal(policyFor(w,h),null);
});
function foreign(){
  const w=make({tribeCount:2}),visitor=w.humans[0],hosts=w.humans.filter(h=>h.valley===2),dest=valleyRecord(w,2).ecology,source=w.ecology;
  food(dest,24);for(const h of w.humans)rest(w,h);
  assert.ok(visitValley(w,visitor,1));rest(w,visitor);
  return {w,visitor,hosts,source,dest};
}
test('Q5: no intertribal aid for unknown or distrusted parties; local donor endorsement plus mutual trust permits real aid',()=>{
  for(const allow of [false,true]){
    const {w,visitor,hosts,source,dest}=foreign();
    if(allow){for(const h of hosts){bond(w,h,visitor);bond(w,visitor,h);for(const other of hosts)if(h!==other)bond(w,h,other);}}
    assert.equal(aidDelegation(w,hosts,hosts[0],visitor),allow);
    assert.ok(visitValley(w,visitor,2,{social:true}));
    resolveTechnologyVisits(w);
    assert.equal(source.aid.crossReceivedG,allow?250:0);assert.equal(dest.aid.crossSentG,allow?250:0);
    assert.equal(source.exchange.transactions,0);assert.ok(aidBalanced(w));
    if(allow){assert.equal(w.tribes.relations['tribe:2>tribe:1'].aidSentG,250);assert.equal(w.tribes.relations['tribe:1>tribe:2'].aidReceivedG,250);assert.ok(w.tribes.events.some(e=>e.type==='aid'));assert.equal(visitor.technology.carriedAidG,250);assert.ok(hosts.some(h=>tieTo(w,visitor,h.id).trust>.9));}
    for(const e of [source,dest])assert.ok(Math.abs(ecologyBalance(e).dryKg)<1e-5);
    assert.equal(serialize(deserialize(serialize(w))),serialize(w));
  }
});
test('Q6: carrying basket needs prior binding, paid carrying experience and physical components; successful basket wears in use',()=>{
  for(const seed of [2,4]){const {w,visitor,source}=split({seed}),t=source.technology;
  // Material/evidence fixture, not an autonomous invention trial. The method
  // itself must commit real inputs and labor (success or failure).
  advanceDays(w,1);rest(w,visitor);visitor.technology.lastActionDay=null;
  visitor.learning.study.plantHours=50;
  visitor.technology.methods.cordage={...initialTechMethod(),learnedDay:0,source:'experiment',attempts:1,lastAttemptDay:0,workedHours:2,practiceHours:2};
  visitor.technology.craftHours+=2;
  t.goods.push({id:'tool:0:'+t.nextId++,kind:'cordage',mass:{stone:0,wood:0,fibre:180},quality:.95,remaining:0,createdDay:0,makerId:visitor.id});t.counts.cordage.made++;
  let fibre=580,wood=180;for(const p of source.patches){const f=Math.min(fibre,Math.floor(p.grassKg*1000)),g=Math.min(wood,t.deposits[p.id].wood);p.grassKg-=f/1000;t.deposits[p.id].wood-=g;fibre-=f;wood-=g;}assert.equal(fibre+wood,0);t.stock.fibre+=400;t.stock.wood+=180;
  const before=t.stock.fibre;assert.equal(makeTechnology(w,visitor,'carrying-basket'),false);assert.equal(t.stock.fibre,before);
  visitor.technology.carriedAidG=750;
  assert.equal(makeTechnology(w,visitor,'carrying-basket'),true);assert.equal(t.stock.fibre,before-400);
  assert.equal(t.counts['carrying-basket'].experiments,1);
  assert.ok(t.history.some(x=>x.method==='carrying-basket'));
  const item=t.goods.find(g=>g.kind==='carrying-basket');
  if(seed===4){assert.ok(item);assert.ok(availableTool(w,'aid-carry').bonus>0);const life=item.remaining;wearTool(w,visitor,'aid-carry',.02);assert.ok(item.remaining<life);}else{assert.equal(item,undefined);assert.equal(t.counts['carrying-basket'].failures,1);}
  assert.ok(Math.abs(ecologyBalance(source).dryKg)<1e-5);}
  const old=make({regionalCooperation:false});assert.ok(!technologyIds(old).includes('carrying-basket'));
});
test('Q7: scenario opt-in, schema 34 migrates off, and cooperation replay is deterministic',()=>{
  const old=make({regionalCooperation:false});assert.equal(dispatch(old,{type:'governance.propose',policy:'seek-aid'}).ok,false);const x=JSON.parse(serialize(old));x.schemaVersion=34;delete x.regionalCooperation;
  assert.deepEqual(deserialize(JSON.stringify(x)),old);
  const player=make();assert.ok(dispatch(player,{type:'governance.propose',policy:'seek-aid'}).ok);assert.equal(player.ecology.governance.request.policy,'seek-aid');assert.equal(player.strategy.enacted.outreach,0);
  const a=make({tribeCount:2}),b=deserialize(serialize(a));advanceDays(a,60);advanceDays(b,30);advanceDays(b,30);assert.equal(serialize(a),serialize(b));
  const bad=JSON.parse(serialize(a));bad.ecology.aid.crossSentG=250;assert.throws(()=>deserialize(JSON.stringify(bad)));
});

test('Q7: merely accepting a seek-aid plan does not advance the collective objective; actual transfer does',()=>{
  const {w,visitor,hosts,source}=split();
  source.governance.plan={policy:'seek-aid',tribe:visitor.tribeId,leader:visitor.id,day:0,members:[visitor.id,w.humans[1].id]};
  assert.equal(w.strategy.enacted.outreach,0);
  assert.ok(visitValley(w,visitor,1,{social:true}));resolveTechnologyVisits(w);
  assert.equal(source.aid.receivedG,250);assert.equal(w.strategy.enacted.outreach,1);
});
