import test from 'node:test';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {FEELINGS,EMOTIONS,meet,pullToStay} from '../src/core/mind.mjs';
import {VALUE_KEYS,CULTURE_RULES as C,initialCulture,lean,leaning,monthPasses,liveAndLearn,hearsay,firstImpression,talk,tryToMakeUp,thriftDays,placeMargin,shareAnger,customs,standing,movedAway} from '../src/core/culture.mjs';
import {validLearningTotals} from '../src/core/knowledge-state.mjs';
import {isAlive} from '../src/core/biology.mjs';
const older={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,regionalPsychology:true,reproduction:true,community:true};
const options={...older,regionalCulture:true};
const base=createLivingWorld({...options,seed:2,sensitivity:{valleys:false}});advanceDays(base,60);const start=serialize(base);
const world=()=>{const w=deserialize(start);w.sensitivity=null;for(const h of w.humans){Object.assign(h.mind,initialCulture());h.mind.ties={};for(const k of EMOTIONS)h.mind.emotions[k]=0;h.mind.causes={};}return w;};
const get=(w,n)=>w.humans.find(h=>h.id==='human:'+n),here=w=>new Map(w.humans.filter(isAlive).map(h=>[h.id,h]));
const tie=(w,a,b,over={})=>{a.mind.ties[b.id]={...Object.fromEntries(FEELINGS.map(k=>[k,0])),day:w.ecology.day,at:0,raised:false,died:null,row:null,...over};};
const days=(w,n,f)=>{const d=w.ecology.day;for(let i=0;i<n;i++){w.ecology.day=d+i;f(i);}w.ecology.day=d;};

test('culture: a quarrel ends only when one offers and the other agrees, and a helper makes that likelier',()=>{
  const tally=helped=>{const w=world(),[a,b,c]=w.humans;let yes=0,no=0;days(w,900,()=>{
    for(const [x,y] of [[a,b],[b,a]])tie(w,x,y,{familiarity:1,attachment:.4,trust:.3,resentment:.4,row:0});
    if(helped)for(const x of [a,b])tie(w,x,c,{familiarity:1,attachment:.8});
    const r=tryToMakeUp(w,a,here(w));if(!r)return;
    if(r.yes){yes++;for(const [x,y] of [[a,b],[b,a]]){assert.equal(x.mind.ties[y.id].row,null);assert.ok(x.mind.ties[y.id].resentment<.4);}}
    else{no++;assert.equal(a.mind.ties[b.id].row,0);assert.ok(a.mind.ties[b.id].resentment>.4);}
  });assert.equal(w.culture.madeUp-base.culture.madeUp,yes);assert.equal(w.culture.rebuffed-base.culture.rebuffed,no);return yes/(yes+no);};
  const alone=tally(false),helped=tally(true);assert.ok(alone>0&&alone<1);assert.ok(helped>alone+.1);
});
test('culture: nobody makes up with someone absent, the same day, or without a quarrel',()=>{
  const w=world(),[a,b]=w.humans;days(w,200,()=>{tie(w,a,b,{attachment:1,trust:1,row:null});assert.equal(tryToMakeUp(w,a,here(w)),null);
    a.mind.ties[b.id].row=w.ecology.day;assert.equal(tryToMakeUp(w,a,here(w)),null);a.mind.ties[b.id].row=0;assert.equal(tryToMakeUp(w,a,new Map([[a.id,a]])),null);});
});
test('culture: hearsay needs a teller, weighs less the better the person is known, fades, and can be wrong',()=>{
  const w=world(),[a,b,c]=w.humans;tie(w,a,c,{familiarity:1,resentment:.9});tie(w,b,a,{familiarity:1,trust:1,respect:1});
  assert.equal(hearsay(w,b,c.id),0);const views=new Set();
  days(w,200,()=>{b.mind.heard={};talk(w,a,b);const x=b.mind.heard[c.id];if(x){assert.equal(x.from,a.id);views.add(x.view);}});
  assert.ok(views.size>5);                      // the story differs from telling to telling
  b.mind.heard={[c.id]:{view:-.8,sure:1,day:w.ecology.day,from:a.id}};
  const v=hearsay(w,b,c.id);assert.ok(v<-.7);assert.ok(firstImpression(w,b,c.id).resentment>0);assert.equal(firstImpression(w,b,c.id).trust,0);
  tie(w,b,c,{familiarity:.9});assert.ok(Math.abs(hearsay(w,b,c.id))<.1);delete b.mind.ties[c.id];
  const d=w.ecology.day;w.ecology.day=d+C.heardHalfDays;assert.ok(Math.abs(hearsay(w,b,c.id)/v-.5)<1e-6);w.ecology.day=d+3650;monthPasses(w,b,30);assert.equal(b.mind.heard[c.id],undefined);
});
test('culture: gossip never carries what the teller has not heard or lived, and nobody hears about themselves',()=>{
  const w=world(),[a,b]=w.humans;tie(w,b,a,{trust:1,familiarity:1,respect:1});tie(w,a,b,{trust:1,familiarity:1,respect:1});
  days(w,300,()=>talk(w,a,b));assert.deepEqual(b.mind.heard,{});assert.deepEqual(a.mind.heard,{});
  const x=createLivingWorld({...options,seed:5});for(let i=0;i<6;i++){advanceDays(x,60);for(const h of x.humans){assert.equal(h.mind.heard[h.id],undefined);assert.ok(Object.keys(h.mind.heard).length<=C.heardLimit);}}
});
test('culture: views pass only from someone the listener trusts, and children take on more',()=>{
  const shift=(trust,resentment,age)=>{const w=world(),[a,b]=w.humans;b.biology.ageAtStartYears=age;b.biology.ageReferenceTick=w.tick;tie(w,b,a,{familiarity:1,trust,resentment});a.mind.values.thrift=.9;days(w,300,()=>talk(w,a,b));assert.equal(a.mind.values.thrift,.9);return b.mind.values.thrift;};
  assert.ok(shift(.8,0,30)>.02);assert.equal(shift(0,.9,30),0);assert.ok(shift(.8,0,10)>shift(.8,0,30));
});
test('culture: experience moves views both ways, and people drift back to their own leaning',()=>{
  const w=world(),h=w.humans[0];h.outlook.nursed=0;liveAndLearn(w,h,{meal:.3,cover:0,unfair:0});assert.ok(h.mind.values.thrift>0&&h.mind.values.home<0);
  const hungry=h.mind.values.thrift;for(let i=0;i<400;i++)liveAndLearn(w,h,{meal:1,cover:2,unfair:0});assert.ok(h.mind.values.thrift<hungry);
  liveAndLearn(w,h,{meal:1,cover:0,unfair:1});assert.ok(h.mind.values.work>0);const s=serialize(w);lean(w,h,'work',NaN);assert.equal(serialize(w),s);
  h.mind.values.welcome=1;for(let i=0;i<400;i++)monthPasses(w,h,30);assert.ok(Math.abs(h.mind.values.welcome-leaning(w,h,'welcome'))<.02);
  assert.ok(new Set(w.humans.map(x=>leaning(w,x,'welcome'))).size===w.humans.length);
  h.mind.values.home=.8;movedAway(w,h);assert.ok(h.mind.values.home<.3);
});
test('culture: beliefs change what people want, never what they can do',()=>{
  const w=world(),h=w.humans[0],all=w.humans;assert.equal(thriftDays(w,all,10),10);assert.equal(placeMargin(w,h,true),0);assert.equal(shareAnger(w,h),1);
  for(const x of all)x.mind.values.thrift=1;assert.ok(thriftDays(w,all,10)>10);for(const x of all)x.mind.values.thrift=-1;assert.equal(thriftDays(w,all,4),C.leastReserveDays);
  const stay=pullToStay(w,h,()=>false,false);h.mind.values.home=1;assert.ok(pullToStay(w,h,()=>false,false)>stay);
  h.mind.values.home=0;h.mind.values.welcome=-1;assert.ok(placeMargin(w,h,true)>0);assert.equal(Math.abs(placeMargin(w,h,false)),0);
  const x=world(),y=world();for(const p of y.humans)for(const k of VALUE_KEYS)p.mind.values[k]=1;assert.deepEqual(y.ecology,x.ecology);assert.deepEqual(y.humans.map(p=>p.learning),x.humans.map(p=>p.learning));
});
test('culture: a custom is only what most adults here share, and it goes when they do',()=>{
  const w=world();assert.deepEqual(customs(w),[]);for(const h of w.humans)h.mind.values.home=.6;assert.deepEqual(customs(w).map(c=>c.key),['home']);
  for(const h of w.humans.slice(0,4))h.mind.values.home=-.3;assert.deepEqual(customs(w),[]);assert.equal(JSON.stringify(w).includes('"customs"'),false);
  const [a,b,c]=w.humans;tie(w,a,c,{familiarity:1,trust:.9});tie(w,b,c,{familiarity:1,resentment:.9});assert.deepEqual(standing(w,c.id),{well:1,badly:1,heardOnly:0});
});
test('culture: worlds replay, save and load exactly, and damaged saves are refused',()=>{
  const x=createLivingWorld({...options,seed:7}),y=createLivingWorld({...options,seed:7});advanceDays(x,365);advanceDays(y,150);const z=deserialize(serialize(y));advanceDays(z,215);assert.equal(serialize(z),serialize(x));
  assert.ok(x.culture.told>0);
  for(const f of [w=>{w.humans[0].mind.values.work=2;},w=>{delete w.humans[0].mind.values.home;},w=>{w.humans[0].mind.heard={'human:999':{view:0,sure:.5,day:1,from:'human:2'}};},w=>{w.culture=null;},w=>{w.culture.told=-1;},w=>{w.regionalPsychology=false;}]){const j=JSON.parse(start);f(j);assert.throws(()=>deserialize(JSON.stringify(j)));}
});
test('culture: version 0.5.0 worlds load unchanged and never gain beliefs',()=>{
  const w=createLivingWorld({...older,seed:3});advanceDays(w,60);const j=JSON.parse(serialize(w));assert.equal(j.culture,null);j.schemaVersion=19;for(const h of j.humans)delete h.mind.raisedWith;delete j.regionalCulture;delete j.culture;
  const v=deserialize(JSON.stringify(j));assert.equal(v.regionalCulture,false);advanceDays(v,30);advanceDays(w,30);assert.ok(isDeepStrictEqual(v,deserialize(serialize(w))));assert.ok(v.humans.every(h=>h.mind.values===undefined&&h.mind.heard===undefined));
});
test('learning totals of a very large world allow for rounding, but not for invented hours',()=>{
  const w=world(),m=w.humans[0].learning.methods['woven-storage'];w.knowledge.instructionHours+=4e5;m.instructionHours+=4e5+w.knowledge.instructionHours-4e5-w.humans.reduce((n,h)=>n+Object.values(h.learning.methods).reduce((k,x)=>k+x.instructionHours,0),0);
  assert.equal(validLearningTotals(w,[w.knowledge]),true);m.instructionHours+=2e-8;assert.equal(validLearningTotals(w,[w.knowledge]),true);m.instructionHours+=.01;assert.equal(validLearningTotals(w,[w.knowledge]),false);
});
test('culture: time together makes people talk',()=>{
  const w=world(),[a,b]=w.humans;let n=0;a.mind.values.work=.9;b.mind.values.work=.9;days(w,200,()=>{meet(w,a,b,{});n++;});assert.equal(n,200);assert.ok(Object.values(b.mind.ties).length>=1);assert.ok(a.mind.values.work>.5);
});
