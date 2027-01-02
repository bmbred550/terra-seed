import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,serialize,deserialize,advanceDays,dispatch} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {withValley,visitValley,valleyRecord,considerAidContacts,foundValley} from '../src/core/valleys.mjs';
import {negotiateExchange,validExchangeWorld} from '../src/core/exchange.mjs';
import {openMandate,closeMandate,validInstitutionsWorld,activeCompact} from '../src/core/institutions.mjs';
import {resolveTechnologyVisits,makeTechnology} from '../src/core/technology.mjs';
import {initialTechMethod,waterVessel,vesselCapacity,stoneBalance} from '../src/core/technology-state.mjs';
import {needsFor,dailySubsistence} from '../src/core/subsistence.mjs';
import {change} from '../src/core/mind.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {enactedPolicy,recordMilestone,updateStrategy,milestoneQualified} from '../src/core/strategy.mjs';
import {isAlive} from '../src/core/biology.mjs';
const make=(extra={})=>createLivingWorld({...SCENARIOS.institutions,seed:4,tribeCount:2,foundersPerTribe:9,lifeEvents:false,...extra});
const rest=(w,h)=>{if(h.adaptation.land.day===w.ecology.day)for(const k of Object.keys(h.adaptation.land.pending))h.adaptation.land.pending[k]=0;for(const m of Object.values(h.learning.methods))if(m.practiceDay===w.ecology.day)m.pendingHours=0;Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});};
function stock(e,k,g){let left=g;for(const p of e.patches){const d=e.technology.deposits[p.id],n=Math.min(left,d[k]);d[k]-=n;e.technology.stock[k]+=n;left-=n;}assert.equal(left,0);}
function tradeFixture(extra={}){
  const w=make(extra),v=w.humans[0],hosts=w.humans.filter(h=>h.valley===2),a=w.ecology,b=valleyRecord(w,2).ecology;
  stock(a,'stone',1200);stock(b,'wood',600);for(const h of w.humans)rest(w,h);
  return {w,v,hosts,a,b};
}
const bond=(w,a,b)=>{const t=change(w,a,b.id,{trust:.99,familiarity:.99,respect:.99});t.at=b.valley;};
function meet(w,v){assert.ok(visitValley(w,v,1));rest(w,v);assert.ok(visitValley(w,v,2,{social:true}));resolveTechnologyVisits(w);}
test('Q3: independently valued barter chooses real bundle quantities, not a universal equal exchange rate',()=>{
  const {w,v,hosts,a,b}=tradeFixture(),locals=w.humans.filter(h=>h.valley===0);
  b.patches[0].detritusKg+=b.technology.stock.wood/1000;b.technology.stock.wood=0;
  let left=8;for(const p of b.patches){const n=Math.min(left,p.seedKg);p.seedKg-=n;b.store.meat+=n;left-=n;}assert.ok(left<1e-9);
  const deal=negotiateExchange(w,a,b,locals,hosts);
  assert.ok(deal);assert.equal(deal.give.key,'raw:stone');assert.equal(deal.take.key,'food:meat');
  assert.ok(deal.give.grams>200);
  meet(w,v);
  assert.equal(a.technology.stock.stone,1200-deal.give.grams);assert.equal(b.store.meat,8-deal.take.grams/1000);
  assert.equal(a.exchange.transactions,1);assert.equal(a.exchange.sentG['raw:stone'],deal.give.grams);
  assert.ok(validExchangeWorld(w));for(const e of [a,b])assert.equal(stoneBalance(e.technology),0);
  assert.equal(serialize(deserialize(serialize(w))),serialize(w));
});
test('Q4: signed accountable mandates record actual action, not mere support, and retain previous outcome',()=>{
  const w=make(),[leader,member,outsider]=w.humans,e=w.ecology,g=e.governance;
  g.plan={day:0,policy:'reserve',leader:leader.id,tribe:leader.tribeId,members:[leader.id,member.id]};g.accepted=1;openMandate(w,g.plan);
  assert.equal(e.institution.acted,0);enactedPolicy(w,outsider,'food');assert.equal(e.institution.acted,0);
  enactedPolicy(w,member,'food');assert.equal(e.institution.mandate.actions.food,1);assert.equal(w.strategy.milestone.current.food,1);
  closeMandate(w);g.plan=null;assert.equal(e.institution.lastMandate.actions.food,1);assert.equal(e.institution.completed,1);
});
test('Q5: trusted delegates form a compact only after actual trade; a later real exchange fulfils it',()=>{
  const {w,v,hosts,a,b}=tradeFixture();
  const locals=w.humans.filter(h=>h.valley===0);
  for(const h of hosts){bond(w,v,h);bond(w,h,v);for(const other of hosts)if(h!==other)bond(w,h,other);}
  for(const h of locals)if(h!==v)bond(w,h,v);
  meet(w,v);
  const p=a.institution.pacts[2];assert.ok(p);assert.equal(a.institution.formed,1);assert.equal(p.fulfilled,0);assert.ok(activeCompact(p,90));assert.ok(!activeCompact(p,91));
  assert.ok(validInstitutionsWorld(w));assert.equal(serialize(deserialize(serialize(w))),serialize(w));
  // Advance actual world time, reset the controlled stock and prepare another
  // physical encounter with the recorded delegate (not a simulated promise).
  advanceDays(w,1);const partner=hosts.find(h=>h.id===p.other);assert.ok(partner);
  stock(a,'stone',600);stock(b,'wood',600);
  // Restore the demand stocks by returning unneeded received raw materials to
  // their original finite deposit (controlled fixture, not simulated production).
  for(const [e,k] of [[a,'wood'],[b,'stone']]){
    const grams=e.technology.stock[k];e.technology.stock[k]=0;
    // Real material remains in the ledger as scrap/litter.
    if(k==='stone')e.technology.stoneScrapG+=grams;else e.patches[0].detritusKg+=grams/1000;
  }
  for(const h of w.humans){rest(w,h);h.technology.lastLessonDay=null;}
  bond(w,v,partner);bond(w,partner,v);
  assert.ok(visitValley(w,v,2,{social:true,seekId:partner.id}));resolveTechnologyVisits(w);
  assert.equal(p.fulfilled,1);assert.equal(b.institution.pacts[0].fulfilled,1);assert.equal(w.strategy.milestone.current.fulfilled,1);
  assert.ok(validInstitutionsWorld(w));assert.ok(validExchangeWorld(w));assert.equal(serialize(deserialize(serialize(w))),serialize(w));
  // A subsequent actual visit encounters a personal refusal and ends the pact.
  advanceDays(w,1);for(const h of w.humans){rest(w,h);h.technology.lastLessonDay=null;}
  change(w,partner,v.id,{fear:1,resentment:1});
  assert.ok(visitValley(w,v,2,{social:true,seekId:partner.id}));resolveTechnologyVisits(w);
  assert.equal(p.endedDay,w.ecology.day);assert.equal(a.institution.cancelled,1);assert.ok(!activeCompact(p,w.ecology.day));assert.ok(validInstitutionsWorld(w));
});
test('Q6: without a vessel adults can drink downstream but cannot carry water to nontravellers; real vessel enables redistribution and wears',()=>{
  const w=make({tribeCount:1}),e=w.ecology;advanceDays(w,1);
  const h=w.humans[0];h.needs.intent='stay';
  const dry=()=>{const r=e.hydrology.reaches[0];e.hydrology.groundwaterL+=r.waterL;e.hydrology.groundwaterNkg+=r.dissolvedNkg;r.waterL=r.dissolvedNkg=0;e.hydrology.groundwaterL+=e.hydrology.bufferL;e.hydrology.groundwaterNkg+=e.hydrology.bufferNkg;e.hydrology.bufferL=e.hydrology.bufferNkg=0;};
  dry();dailySubsistence(w,()=>{});assert.equal(h.subsistence.waterL,0);assert.ok(w.humans.some(a=>a.technology.waterTrips>0));
  // Controlled physical vessel fixture: withdraw existing deadwood, not new mass.
  const t=e.technology;stock(e,'wood',1200);t.stock.wood-=1200;t.goods.push({id:'tool:0:'+t.nextId++,kind:'carved-water-vessel',mass:{wood:1200,fibre:0,stone:0},quality:1,remaining:30,createdDay:e.day,makerId:h.id});t.counts['carved-water-vessel'].made++;
  const vessel=waterVessel(w);assert.equal(vesselCapacity(vessel),8);const life=vessel.remaining;dry();dailySubsistence(w,()=>{});assert.ok(h.subsistence.waterL>0);assert.ok(vessel.remaining<life);
  const bal=ecologyBalance(e);assert.ok(Math.abs(bal.waterL)<.01);assert.ok(Math.abs(bal.dryKg)<1e-5);assert.ok(Math.abs(bal.nitrogenKg)<.001);
});
test('Q6: water vessel manufacture requires paid personal evidence, prior methods, an actual cutting tool and real wood',()=>{
  const w=make({tribeCount:1}),h=w.humans[0],e=w.ecology,t=e.technology;advanceDays(w,1);rest(w,h);h.technology.lastActionDay=null;
  h.learning.study.rootHours=40;
  for(const id of ['stone-flake','digging-stick'])h.technology.methods[id]={...initialTechMethod(),learnedDay:0,source:'experiment',attempts:1,lastAttemptDay:0,workedHours:2,practiceHours:2};
  h.technology.craftHours+=4;stock(e,'wood',1200);
  h.technology.waterTrips=3;assert.equal(makeTechnology(w,h,'carved-water-vessel'),false);
  stock(e,'stone',350);t.stock.stone-=350;t.goods.push({id:'tool:0:'+t.nextId++,kind:'stone-flake',mass:{wood:0,fibre:0,stone:350},quality:1,remaining:16,createdDay:0,makerId:h.id});t.counts['stone-flake'].made++;
  h.technology.waterTrips=0;assert.equal(makeTechnology(w,h,'carved-water-vessel'),false);h.technology.waterTrips=3;
  const old=t.stock.wood;assert.ok(makeTechnology(w,h,'carved-water-vessel'));assert.equal(t.stock.wood,old-1200);assert.equal(t.counts['carved-water-vessel'].experiments,1);
  assert.ok(Math.abs(ecologyBalance(e).dryKg)<1e-5);assert.equal(stoneBalance(t),0);
});
test('Q7: milestone selectable only at year boundaries, actual counters and welfare required, legacy schema 35 migrates off',()=>{
  const w=make();assert.ok(dispatch(w,{type:'governance.milestone',kind:'craft'}).ok);assert.equal(w.strategy.milestone.current.crafts,0);assert.equal(w.strategy.milestone.completedDay,null);
  recordMilestone(w,w.humans[0],'crafts');assert.equal(w.strategy.milestone.current.crafts,1);
  advanceDays(w,1);assert.equal(dispatch(w,{type:'governance.milestone',kind:'security'}).ok,false);assert.equal(w.strategy.milestone.kind,'craft');
  const old=make({regionalInstitutions:false}),x=JSON.parse(serialize(old));delete x.regionalInstitutions;x.schemaVersion=35;assert.deepEqual(deserialize(JSON.stringify(x)),old);
  const a=make(),b=deserialize(serialize(a));advanceDays(a,60);advanceDays(b,30);advanceDays(b,30);assert.equal(serialize(a),serialize(b));
});

test('Q7: each annual objective requires both actual activities and shared welfare',()=>{
  const q={food:1,macro:1,water:1,fairness:1,reserve:1},x={food:7,exchanges:2,fulfilled:1,crafts:2,serviceHours:4};
  for(const kind of ['security','diplomacy','craft']){
    assert.ok(milestoneQualified(kind,x,q,2));assert.equal(milestoneQualified(kind,x,{...q,food:.49},2),false);assert.equal(milestoneQualified(kind,x,q,1),false);
  }
  assert.equal(milestoneQualified('diplomacy',{...x,fulfilled:0},q,2),false);
  assert.equal(milestoneQualified('craft',{...x,serviceHours:0},q,2),false);
  assert.equal(milestoneQualified('security',{...x,food:0},q,2),false);
});

test('Q3/Q5: paid aid requests record an actual recipient outcome rather than mere contact',()=>{
  const w=make({seed:2,tribeCount:1}),v=w.humans[0],hosts=w.humans.slice(-2),a=w.ecology,b=foundValley(w,1,hosts[0]).ecology;
  for(const h of hosts)h.valley=1;
  let left=12;for(const p of b.patches){const n=Math.min(left,p.seedKg);p.seedKg-=n;b.store.meat+=n;left-=n;}assert.ok(left<1e-8);
  for(const h of w.humans)rest(w,h);
  v.outlook.shortage=.4;assert.equal(considerAidContacts(w),false);assert.equal(a.institution.outreach.aid,null);
  assert.ok(visitValley(w,v,1));rest(w,v);bond(w,v,hosts[0]);
  assert.ok(considerAidContacts(w));assert.equal(a.institution.outreach.aid.result,'pending');
  resolveTechnologyVisits(w);assert.equal(a.institution.outreach.aid.result,'aid-received');assert.equal(b.aid.sentG,250);
  assert.equal(serialize(deserialize(serialize(w))),serialize(w));
});
