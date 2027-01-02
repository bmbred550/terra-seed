import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {withValley,considerStrategicContacts} from '../src/core/valleys.mjs';
import {seasonalOutlook,strategicReserveDays,strategicShares,continuityOptions,strategyReport,updateStrategy,rationExperience} from '../src/core/strategy.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {noteTribeMove} from '../src/core/tribes.mjs';
import {change,tieTo} from '../src/core/mind.mjs';
import {updateCouncils,policyFor} from '../src/core/governance.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {stoneBalance,initialTechMethod} from '../src/core/technology-state.mjs';
import {updateTechnology} from '../src/core/technology.mjs';
import {exchangeQuote} from '../src/core/exchange.mjs';
const flags=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalBalance','regionalContact','regionalTechnology','regionalInvention','regionalTribes','regionalGeography','regionalExchange','regionalSettlement','regionalAdvice','regionalForestFood'].map(k=>[k,true]));
const make=(opts={})=>createLivingWorld({...flags,seed:2,tribeCount:3,foundersPerTribe:9,lifeEvents:false,regionalStrategy:true,governanceMode:'player',...opts});
const local=w=>w.humans.filter(h=>isAlive(h)&&h.valley===0);
const rest=(w,h)=>Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});
function plan(w,policy,members){
  const g=w.ecology.governance,leader=members[0],day=w.ecology.day,ids=members.map(h=>h.id);
  Object.assign(g,{plan:{policy,tribe:leader.tribeId,leader:leader.id,members:ids,day},lastDay:day,lastResult:{day,tribe:leader.tribeId,policy,yes:ids.length,no:0,agreed:true},meetings:1,accepted:1,hours:ids.length*.25});
}
const balances=w=>{for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)]){for(const v of Object.values(ecologyBalance(e)))assert.ok(Math.abs(v)<.03,String(v));assert.equal(stoneBalance(e.technology),0);}};
test('P1: incomplete seasonal observations remain provisional; actual remembered lean season changes a signed target',()=>{
  const w=make(),hs=local(w),h=hs[0];
  assert.equal(seasonalOutlook(w).provisional,true);
  plan(w,'seasonal',hs.slice(0,3));
  h.outlook.seasonHours=[100,100,0,0];h.outlook.seasonKcal=[100000,25000,0,0];
  const f=seasonalOutlook(w,hs);assert.equal(f.nextRisk,.75);assert.equal(f.targetDays,18);
  assert.equal(strategicReserveDays(w,h,3,f),18);assert.equal(strategicReserveDays(w,hs[5],3,f),3);
  w.ecology.patches[20].seedKg+=100;assert.deepEqual(seasonalOutlook(w,hs),f);
});
test('P2: preparation is an actual volunteered skilled craft, consuming wood, fibre and hours',()=>{
  const w=make({tribeCount:1});advanceDays(w,1);const hs=local(w),h=hs[0],e=w.ecology,p=e.patches[0],t=e.technology;
  for(const o of hs)rest(w,o);plan(w,'seasonal',hs.slice(0,3));
  // Controlled fixture: learned cordage and transferred actual material and food.
  h.technology.methods.cordage={...initialTechMethod(),learnedDay:0,source:'experiment',attempts:1,lastAttemptDay:0};
  Object.assign(t.counts.cordage,{experiments:1,discoveries:1,firstDay:0,firstActor:h.id});
  t.deposits[p.id].wood-=1000;t.stock.wood+=1000;p.grassKg-=.2;t.stock.fibre+=200;
  for(const patch of e.patches.slice(0,3)){patch.rootKg-=3;e.store.root+=3;}
  p.herbivores--;p.detritusKg+=.6;e.store.meat+=.2; // real small surplus, below ordinary rack threshold
  assert.ok(seasonalOutlook(w).reserveDays>=1);
  updateTechnology(w);assert.equal(e.settlement.racks,1);assert.equal(t.stock.wood,0);assert.equal(t.stock.fibre,0);
  assert.ok(h.subsistence.workHours>=2);assert.equal(e.governance.preserveActions,1);assert.equal(w.strategy.enacted.food,1);balances(w);
});
test('P3: supplementary protection moves only willing donor shares, exactly conserves total energy and records lived fairness',()=>{
  const w=make({tribeCount:1}),hs=local(w),[leader,donor,recipient,outsider]=hs;
  recipient.biology.health=40;plan(w,'share',[leader,donor]);
  const req=new Map(hs.map(h=>[h.id,needsFor(h,w.tick)])),shares=new Map(hs.map(h=>[h.id,.6]));
  const total=()=>hs.reduce((n,h)=>n+req.get(h.id).energyKcal*shares.get(h.id),0),before=total();
  strategicShares(w,hs,req,shares);
  assert.ok(shares.get(recipient.id)>.6);assert.ok(shares.get(donor.id)<.6);assert.equal(shares.get(outsider.id),.6);assert.ok(Math.abs(total()-before)<1e-8);assert.equal(w.strategy.enacted.allocation,1);
  change(w,donor,leader.id,{trust:.5});donor.subsistence.energyKcal=req.get(donor.id).energyKcal*.4;leader.subsistence.energyKcal=req.get(leader.id).energyKcal*.8;
  const trust=tieTo(w,donor,leader.id).trust;assert.ok(rationExperience(w,donor,new Map(hs.map(h=>[h.id,h])))<.7);assert.ok(tieTo(w,donor,leader.id).trust<trust);
});
test('P4: explicit splinter continuity; unrelated tribes cannot be selected; no automatic change',()=>{
  const w=make(),hs=local(w),before=serialize(w);
  assert.equal(dispatch(w,{type:'governance.follow',tribe:'tribe:2'}).ok,false);assert.equal(serialize(w),before);
  noteTribeMove(w,hs.slice(0,3),1,true);
  const child=w.tribes.groups.at(-1).id;
  assert.equal(strategyReport(w).tribe,'tribe:1');assert.deepEqual(continuityOptions(w),[child]);
  assert.equal(dispatch(w,{type:'governance.follow',tribe:child}).ok,true);assert.equal(w.strategy.tribe,child);assert.equal(w.strategy.secureYears,0);
  assert.equal(dispatch(w,{type:'governance.follow',tribe:'tribe:1'}).ok,false);
  assert.equal(dispatch(w,{type:'governance.propose',policy:'seasonal'}).ok,true);assert.equal(w.ecology.governance.request.tribe,child);
});
test('P5: a signed outreach policy funds real exploration, forbidden travel cannot act; quotes protect more stock',()=>{
  const w=make({tribeCount:1}),hs=local(w),h=hs[0];plan(w,'outreach',hs.slice(0,3));
  for(const o of hs)rest(w,o);
  const before=w.valleys.visits;considerStrategicContacts(w);assert.equal(w.valleys.visits,before+1);assert.equal(w.strategy.enacted.outreach,1);
  assert.ok(h.subsistence.workHours>0&&h.subsistence.travelHours>0);balances(w);
  for(const o of hs){o.needs.intent='observe';rest(w,o);}
  considerStrategicContacts(w);assert.equal(w.valleys.visits,before+1);
  assert.ok(exchangeQuote(w,w.ecology,hs).wants.length>0);
});
test('P6: bare survival does not win; strategy progress and migration preserve exact replay',()=>{
  const w=make({governanceMode:'observer',tribeCount:1}),old=make({regionalStrategy:false,governanceMode:'observer',tribeCount:1});
  const raw=JSON.parse(serialize(old));raw.schemaVersion=30;delete raw.strategy;assert.deepEqual(deserialize(JSON.stringify(raw)),old);
  const a=deserialize(serialize(w));advanceDays(w,60);advanceDays(a,30);const b=deserialize(serialize(a));advanceDays(b,30);assert.equal(serialize(w),serialize(b));
  assert.equal(w.strategy.window.days,60);assert.equal(strategyReport(w).victoryDay,null);balances(w);
  const invalid=JSON.parse(serialize(w));invalid.strategy.window.food=1e15;assert.throws(()=>deserialize(JSON.stringify(invalid)));
  // In the observer mode telemetry cannot affect physical outcomes.
  advanceDays(old,60);const copy=JSON.parse(serialize(w));copy.strategy=null;assert.deepEqual(copy,old);
});
test('Strategic council request is a paid voluntary meeting, not an instruction',()=>{
  const w=make({tribeCount:1}),hs=local(w),leader=hs[0];
  assert.ok(dispatch(w,{type:'governance.propose',policy:'seasonal'}).ok);
  for(const h of hs){rest(w,h);if(h!==leader)change(w,h,leader.id,{trust:1,respect:1});}
  updateCouncils(w);const g=w.ecology.governance;assert.equal(g.meetings,1);assert.ok(g.hours>=.5);
  if(g.plan)for(const h of hs)assert.equal(policyFor(w,h),g.plan.members.includes(h.id)?'seasonal':null);
  assert.equal(serialize(deserialize(serialize(w))),serialize(w));
});
test('P6: a complete objective requires consecutive secure years, living next generation, knowledge and actual exchange history',()=>{
  const w=make({tribeCount:2}),hs=local(w),[a,b]=hs;
  // Controlled diagnostic fixture: annual windows are inputs to the scoring
  // rule, not grants made by ordinary governance or a survival outcome.
  const year=1095;w.ecology.day=year;w.tick=year*345600;
  a.technology.methods.cordage={...initialTechMethod(),learnedDay:1};
  b.technology.methods['stone-flake']={...initialTechMethod(),learnedDay:2};
  hs[2].biology.ageAtStartYears=0;hs[2].biology.ageReferenceTick=w.tick-345600*365;
  for(const h of hs)rest(w,h);
  w.strategy.secureYears=2;const window={days:364,personDays:3000,food:3000,macro:3000,water:3000,fairness:2900,reserve:2800};
  w.strategy.window={...window};updateStrategy(w);assert.equal(w.strategy.secureYears,3);assert.equal(w.strategy.victoryDay,null);
  // The recorded bilateral deal remains necessary; no global trade is credited.
  w.strategy.window={...window};w.ecology.day+=365;w.tick+=365*345600;
  w.tribes.relations['tribe:2>tribe:1']={from:'tribe:2',to:'tribe:1',trades:1};updateStrategy(w);assert.equal(w.strategy.victoryDay,null);
  w.strategy.window={...window};w.ecology.day+=365;w.tick+=365*345600;
  w.tribes.relations['tribe:1>tribe:2']={from:'tribe:1',to:'tribe:2',trades:1};updateStrategy(w);assert.equal(w.strategy.victoryDay,null);
  // Even a prosperous passive tribe with trade cannot win the governance
  // objective. Actual signed reserve and outreach transactions are required.
  w.strategy.enacted.food=7;w.strategy.window={...window};w.ecology.day+=365;w.tick+=365*345600;
  updateStrategy(w);assert.equal(w.strategy.victoryDay,null);
  w.strategy.enacted.outreach=2;w.strategy.window={...window};w.ecology.day+=365;w.tick+=365*345600;
  updateStrategy(w);assert.equal(w.strategy.victoryDay,w.ecology.day);
});
