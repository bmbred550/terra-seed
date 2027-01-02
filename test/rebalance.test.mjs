import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch,SCHEMA_VERSION} from '../src/core/world.mjs';
import {SCENARIOS,DEFAULT_SCENARIO} from '../src/core/scenarios.mjs';
import {isAlive,updateRegionalBiology,nutritionCapacity} from '../src/core/biology.mjs';
import {withValley,visitValley} from '../src/core/valleys.mjs';
import {considerSeparation} from '../src/core/tribes.mjs';
import {exchangeQuote,matchExchange} from '../src/core/exchange.mjs';
import {updateCouncils} from '../src/core/governance.mjs';
import {needsFor,wholeMeals} from '../src/core/subsistence.mjs';
import {householdProjection,childOutlook} from '../src/core/household.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {readFileSync} from 'node:fs';
const make=(extra={},name='peoples')=>createLivingWorld({...SCENARIOS[name],seed:2,...extra});
const camps=w=>[w.ecology,...w.valleys.list.map(v=>v.ecology)];
const alive=w=>w.humans.filter(isAlive);
/** Move the wild food of valley 0 into dead plant matter: gone, but still accounted for. */
function strip(w,left=0){const e=w.ecology;for(const p of e.patches)for(const k of ['seedKg','rootKg']){p.detritusKg+=p[k]*(1-left);p[k]*=left;}
  for(const k of Object.keys(e.store)){e.patches[0].detritusKg+=e.store[k];e.store[k]=0;}}
test('scenarios: every world offered on the page exists, can be saved, and the recommended one is first',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/<select id="scenario"[\s\S]*?<\/select>/)[0],offered=[...html.matchAll(/value="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(offered[0],DEFAULT_SCENARIO);assert.deepEqual(offered.filter(k=>k!=='local-fixture').sort(),Object.keys(SCENARIOS).sort());
  for(const k of Object.keys(SCENARIOS)){const s=serialize(createLivingWorld(SCENARIOS[k]));assert.equal(serialize(deserialize(s)),s,k);}
});
test('hunger: a camp whose food is gone looks next door and leaves, long before a year is up',()=>{
  const w=make(),old=make({regionalRebalance:false});strip(w);strip(old);
  advanceDays(w,90);advanceDays(old,90);
  assert.ok(w.valleys.visits>0);assert.ok(alive(w).every(h=>h.valley!==0),'someone stayed');
  assert.equal(alive(w).length,45);assert.ok(alive(old).length<45,'the older rules let them starve beside full valleys');
  const s=serialize(w);assert.equal(serialize(deserialize(s)),s);
  for(const e of camps(w)){const b=ecologyBalance(e);for(const v of Object.values(b))assert.ok(Math.abs(v)<.05,String(v));}
});
test('hunger: nobody knows what an unseen valley holds, and the well fed stay',()=>{
  const w=make({},'nine-v15');strip(w);
  // Make every trip impossible: with no news at all, no one may set out.
  for(const h of w.humans)h.needs.intent='stay';
  advanceDays(w,20);assert.equal(w.valleys.visits,0);assert.equal(w.valleys.moving.length,0);assert.ok(alive(w).every(h=>h.valley===0));
  const fine=make({},'nine-v15');advanceDays(fine,30);assert.ok(alive(fine).every(h=>h.valley===0));assert.equal(fine.valleys.moving.length,0);
});
test('hunger: a weak person may cross one ridge only to flee, and only under the new rules',()=>{
  for(const on of [true,false]){const w=make({regionalRebalance:on},'nine-v15'),h=w.humans[0];advanceDays(w,2);h.biology.health=45;Object.assign(h.subsistence,needsFor(h,w.tick),{workHours:0,travelHours:0,careHours:0});
    assert.equal(visitValley(w,h,1),null);assert.equal(visitValley(w,h,1,{fleeing:true})!==null,on);}
});
test('starvation: about seven weeks without food, half rations for 24 weeks are survivable, fat takes months',()=>{
  const days=(on,r,limit=1000)=>{const w=make({regionalRebalance:on},'nine-v15'),h=w.humans[0];h.biology.health=100;let d=0;while(isAlive(h)&&d<limit){updateRegionalBiology(w,h,{water:1,energy:1,protein:1,fat:1,...r},()=>{});d++;}return [d,nutritionCapacity(h)];};
  const none={energy:0,protein:0,fat:0};
  const [total]=days(true,none);assert.ok(total>=45&&total<=73,String(total));assert.ok(days(false,none)[0]<20);
  const [half,strength]=days(true,{energy:.5},168);assert.equal(half,168);assert.ok(strength<.5,'half rations must still weaken people a lot');
  assert.ok(days(true,{fat:0})[0]>150);assert.ok(days(true,{fat:0},90)[1]>.65,'a full stomach of roots must not cripple anyone');assert.equal(days(true,{water:0})[0],days(false,{water:0})[0]);
});
test('food: roots only count as meals together with richer food',()=>{
  assert.equal(wholeMeals(1e6,0),0);assert.equal(wholeMeals(0,1000),1000);assert.equal(wholeMeals(100,1000),1100);
  const some=wholeMeals(1e6,1000);assert.ok(some>2000&&some<3000);
});
test('exchange: a camp with enough to eat can still give a material for food, and what others were told is forgotten',()=>{
  const w=make(),other=make({regionalRebalance:false});
  for(const x of [w,other]){for(const k of ['seed','root'])x.ecology.store[k]=5;x.ecology.store.meat=x.ecology.store.fish=2;Object.assign(x.ecology.technology.stock,{wood:200,stone:200,fibre:600});}
  const people=w.humans.filter(h=>h.valley===0),a=exchangeQuote(w,w.ecology,people),before=exchangeQuote(other,other.ecology,other.humans.filter(h=>h.valley===0));
  assert.ok(a.wants.includes('food:seed'));assert.ok(!before.wants.some(k=>k.startsWith('food:')));
  const b={offers:[{key:'food:seed',grams:250}],wants:['raw:fibre']};
  assert.deepEqual(matchExchange(a,b),{give:{key:'raw:fibre',grams:200},take:{key:'food:seed',grams:250}});assert.equal(matchExchange(before,b),null);
});
test('peoples: moving next door keeps a people together; years apart without contact make two',()=>{
  const w=make();advanceDays(w,1);const mine=alive(w).filter(h=>h.tribeId==='tribe:1'),away=mine.slice(0,5),day=w.ecology.day,groups=w.tribes.groups.length;
  const n=w.valleys.list.map(v=>v.n).find(n=>!w.humans.some(h=>h.valley===n))??w.valleys.list[0].n;
  for(const h of away)h.valley=n;
  w.ecology.day=Math.ceil(day/90)*90;considerSeparation(w);assert.equal(w.tribes.groups.length,groups,'not after a few weeks');
  w.ecology.day=90*14;considerSeparation(w);const knows=w.tribes.groups.length;
  for(const h of mine)for(const o of Object.keys(h.mind.ties))if(away.some(x=>x.id===o)!==away.includes(h))delete h.mind.ties[o];
  considerSeparation(w);assert.equal(w.tribes.groups.length,groups+1);assert.ok(knows<=groups+1);
  assert.ok(away.every(h=>h.tribeId===away[0].tribeId&&h.tribeId!=='tribe:1'));assert.equal(w.tribes.groups.at(-1).parent,'tribe:1');
});
test('council: your idea needs no leader, and trust in you changes the answer',()=>{
  const ask=(trust,on=true)=>{let yes=0;for(let seed=1;seed<=12;seed++){const w=make({seed,regionalRebalance:on});
      advanceDays(w,31);w.ecology.governance.lastDay=null;w.ecology.governance.lastResult=null;Object.assign(w.ecology.governance,{plan:null,request:null});
      for(const h of w.humans){h.advice.trust=trust;Object.assign(h.subsistence,needsFor(h,w.tick),{workHours:0,travelHours:0,careHours:0});}
      assert.ok(dispatch(w,{type:'governance.propose',valley:0,policy:'seasonal'}).ok);withValley(w,0,()=>updateCouncils(w));yes+=w.ecology.governance.lastResult?.yes??0;}return yes;};
  const low=ask(0),high=ask(1);assert.ok(high>low,`${high} against ${low}`);assert.ok(low>0);assert.equal(ask(0,false),ask(1,false));
});
test('families: land seen next door counts only when somebody from the camp saw it lately',()=>{
  const w=make();advanceDays(w,120);const s=w.valleys,n=[0,...s.list.map(v=>v.n)].find(n=>w.humans.some(h=>h.valley===n&&isAlive(h)&&h.outlook.returnHours>0));
  withValley(w,n,()=>{const h=w.humans.find(h=>isAlive(h)),look=()=>childOutlook(w,h,householdProjection(w,h.clanId)).landSecurity,day=w.ecology.day;
    s.news[n]={};const none=look();s.news[n]={[n+1]:{day,plantsM2:.01,people:0,foodM2:20}};const seen=look();
    s.news[n][n+1].people=100;const crowded=look();s.news[n][n+1]={day:day-366,plantsM2:.01,people:0,foodM2:20};
    assert.ok(seen>none);assert.ok(crowded<seen);assert.equal(look(),none);});
});
test('v31 worlds load with the older rules, and the new rules need the worlds they were made for',()=>{
  const old=make({regionalRebalance:false}),x=JSON.parse(serialize(old));x.schemaVersion=31;delete x.regionalRebalance;
  assert.equal(SCHEMA_VERSION,32);assert.deepEqual(deserialize(JSON.stringify(x)),old);
  assert.throws(()=>createLivingWorld({regionalRebalance:true}));
  const bad=JSON.parse(serialize(old));bad.regionalRebalance='yes';assert.throws(()=>deserialize(JSON.stringify(bad)));
});
test('a rebalanced world replays exactly from any save',()=>{
  const a=make(),b=deserialize(serialize(a));advanceDays(a,60);for(let i=0;i<3;i++)advanceDays(b,20);assert.equal(serialize(a),serialize(b));
  const c=deserialize(serialize(a));advanceDays(a,30);advanceDays(c,30);assert.equal(serialize(a),serialize(c));
});
