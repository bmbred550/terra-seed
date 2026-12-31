import test from 'node:test';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {ADVICE_RULES as A,adviceDays,adviceMargin,deference,hearOfAdvice,madePeace,updateAdvice,voiceLeft,wantsToLearn} from '../src/core/advice.mjs';
import {FEELINGS,EMOTIONS} from '../src/core/mind.mjs';
import {reserveDays} from '../src/core/household.mjs';
import {isAlive} from '../src/core/biology.mjs';
const older={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,regionalPsychology:true,regionalCulture:true,reproduction:true,community:true};
const options={...older,regionalAdvice:true};
const base=createLivingWorld({...options,seed:2});advanceDays(base,60);const start=serialize(base);
const world=()=>deserialize(start),say=(w,x)=>dispatch(w,{type:'advice.suggest',...x}),adults=w=>w.humans.filter(isAlive);
const tie=(w,a,b,over={})=>{a.mind.ties[b.id]={...Object.fromEntries(FEELINGS.map(k=>[k,0])),day:w.ecology.day,at:0,raised:false,died:null,row:null,...over};};
/** Share of single people who say yes when only `set` differs, over many asks. */
const share=(topic,set,extra={})=>{let yes=0;for(let i=0;i<120;i++){const w=world(),h=w.humans[i%9];w.advice.next=1+i*7;h.mind.ties={};for(const k of EMOTIONS)h.mind.emotions[k]=0;h.mind.causes={};set(h,w);const r=say(w,{id:h.id,topic,...extra});assert.ok(r.ok,r.reason);yes+=r.yes;}return yes/120;};

test('advice: an assistant who says nothing changes nothing',()=>{
  const a=createLivingWorld({...options,seed:4}),b=createLivingWorld({...older,seed:4});for(const w of [a,b])advanceDays(w,300);
  const x=JSON.parse(serialize(a)),y=JSON.parse(serialize(b));for(const w of [x,y]){delete w.advice;delete w.regionalAdvice;for(const h of w.humans)delete h.advice;}assert.ok(isDeepStrictEqual(x,y));
});
test('advice: the player cannot give orders or change the land',()=>{
  const w=world(),h=w.humans[0],s=serialize(w);
  for(const a of [{type:'human.move',id:h.id,target:{x:2,z:2}},{type:'human.intent',id:h.id,intent:'observe'},{type:'human.stop',id:h.id},{type:'land.water',id:w.cells[5].id,litres:10},{type:'land.trim',id:w.cells[5].id,fraction:.4}])assert.equal(dispatch(w,a).ok,false);
  assert.equal(serialize(w),s);
});
test('advice: a suggestion moves no food, health, skill or knowledge by itself',()=>{
  const w=world(),keep=x=>JSON.stringify([x.ecology,x.agriculture,x.knowledge,x.humans.map(h=>[h.biology,h.learning,h.subsistence,h.mind,h.outlook,h.position]),x.rngState]),before=keep(w);
  assert.ok(say(w,{topic:'store'}).ok);assert.ok(say(w,{topic:'scout',side:1}).ok);assert.equal(keep(w),before);
});
test('advice: impossible requests are refused and cost nothing',()=>{
  const w=world(),h=w.humans[0],s=serialize(w);
  for(const x of [{topic:'fly'},{topic:'toString'},{topic:'peace'},{topic:'scout'},{topic:'scout',side:2},{topic:'move',side:1},{id:'human:99',topic:'store'},{id:h.id,topic:'learn',method:'magic'},{id:h.id,topic:'learn',method:'close-sowing'},{id:h.id,topic:'peace',about:'human:99'},{id:h.id,topic:'walk',target:{x:-5,z:NaN}}])assert.equal(say(w,x).ok,false,JSON.stringify(x));
  h.biology.ageAtStartYears=12;const t=serialize(w);assert.equal(say(w,{id:h.id,topic:'store'}).ok,false);assert.equal(serialize(w),t);assert.notEqual(s,t);
});
test('advice: the voice is limited and comes back with time',()=>{
  const w=world();for(let i=0;i<A.voice;i++)assert.ok(say(w,{topic:'store'}).ok);const s=serialize(w);assert.equal(voiceLeft(w),0);assert.equal(say(w,{topic:'stay'}).ok,false);assert.equal(serialize(w),s);
  advanceDays(w,A.voiceDays);assert.equal(voiceLeft(w),A.voice);
});
test('advice: trust, respect for authority, beliefs and anger decide, never certainty',()=>{
  const plain=h=>{h.advice.trust=.35;h.mind.values.thrift=0;h.outlook.shortage=0;},some=share('store',plain);
  assert.ok(share('store',h=>{plain(h);h.advice.trust=.9;})>some+.2);assert.ok(share('store',h=>{plain(h);h.advice.trust=0;})<some-.1);
  assert.ok(share('store',h=>{plain(h);h.mind.values.thrift=1;})>some+.1);assert.ok(share('store',h=>{plain(h);h.mind.emotions.anger=1;h.mind.causes.anger={why:'hunger',id:null,day:1};})<some-.1);
  const best=share('store',h=>{h.advice.trust=1;h.mind.values.thrift=1;h.outlook.shortage=1;});assert.ok(best>.8&&best<1);
  const w=world(),all=adults(w).map(h=>deference(w.seed,h.id));assert.ok(new Set(all).size===all.length);
});
test('advice: what respected people answered sways the next',()=>{
  const lead=yes=>{let n=0;for(let i=0;i<100;i++){const w=world(),[a,b]=w.humans;for(const h of w.humans.slice(2))h.biology.ageAtStartYears=10;w.advice.next=1+i*5;for(const h of [a,b]){h.mind.ties={};h.mind.emotions.anger=0;delete h.mind.causes.anger;h.advice.trust=.35;}
    a.advice.trust=yes?1:.36;a.mind.values.thrift=yes?1:-1;tie(w,b,a,{trust:1,respect:1,familiarity:1});const r=say(w,{topic:'store'});if((r.answers[0].answer==='yes')===yes)n+=r.answers[1].answer==='yes'?1:0;else n+=.5;}return n;};
  assert.ok(lead(true)>lead(false)+8);
});
test('advice: a yes bends the same choice people already make, and stay and move exclude each other',()=>{
  const w=world(),h=w.humans[0],plan={day:w.ecology.day,until:w.ecology.day+100,base:.5,at:0,to:null,id:null,method:null},all=adults(w);w.ecology.farming.bins=1;const days=reserveDays(w,all);
  for(const x of all)x.advice.plans.store={...plan};assert.equal(adviceDays(w,all),A.storeDays);assert.ok(Math.abs(reserveDays(w,all)-days-A.storeDays)<1e-9);
  h.advice.plans.move={...plan,to:1};assert.ok(adviceMargin(w,h,1)<0);assert.equal(adviceMargin(w,h,-1),0);
  for(let i=0;i<60&&!h.advice.plans.stay;i++){w.advice.said=[];h.advice.trust=1;say(w,{id:h.id,topic:'stay'});}assert.ok(h.advice.plans.stay&&!h.advice.plans.move);assert.ok(adviceMargin(w,h,1)>0);
});
test('advice: a look next door is a paid trip by one person, and only then can moving be suggested',()=>{
  const w=world();let r;for(let i=0;i<20;i++){w.advice.said=[];r=say(w,{topic:'scout',side:1});if(r.yes)break;}
  assert.equal(r.yes,1);assert.equal(w.valleys.visits,0);const who=r.answers.find(a=>a.answer==='yes').id;
  let visited=false;for(let d=0;d<A.voiceDays*2&&!visited;d++){advanceDays(w,1);visited=!!w.valleys.news[0]?.[1];}assert.ok(visited);
  assert.equal(w.humans.find(h=>h.id===who).advice.verdict.topic,'scout');w.advice.said=[];assert.ok(say(w,{topic:'move',side:1}).ok);
});
test('advice: people credit or blame the assistant for how life went, and blame weighs more',()=>{
  const after=by=>{const w=world(),h=w.humans[0],t=h.advice.trust;for(const k of ['needs','safety','achievement'])h.mind.satisfaction[k].now=.5+by;h.advice.plans.store={day:0,until:w.ecology.day,base:.5,at:0,to:null,id:null,method:null};updateAdvice(w);assert.equal(h.advice.plans.store,undefined);return h.advice.trust-t;};
  assert.ok(after(.05)>.05);assert.ok(-after(-.05)>after(.05));assert.ok(Math.abs(after(0))<.01);
  const w=world(),h=w.humans[0],t=h.advice.trust;h.advice.plans.peace={day:0,until:60,base:.5,at:0,to:null,id:'human:2',method:null};madePeace(w,h,false);assert.ok(h.advice.trust<t);assert.equal(h.advice.plans.peace,undefined);
});
test('advice: talk passes on trust and advice, and a listener still decides alone',()=>{
  const w=world(),[a,b]=w.humans;a.advice.trust=1;b.advice.trust=.2;a.advice.plans.store={day:60,until:240,base:.5,at:0,to:null,id:null,method:null};let yes=0,no=0;const d=w.ecology.day;
  for(let i=0;i<3000;i++){w.ecology.day=d+i;a.advice.plans.store.day=w.ecology.day;a.advice.plans.store.until=w.ecology.day+180;b.advice.plans={};b.advice.refused={};b.advice.last=null;const n=w.advice.counts.passedOn;hearOfAdvice(w,b,a,1);if(w.advice.counts.passedOn>n){if(b.advice.plans.store){yes++;assert.equal(b.advice.last.from,a.id);assert.equal(b.advice.plans.store.until,a.advice.plans.store.until);}else no++;}}
  assert.ok(yes>0&&no>0);assert.ok(b.advice.trust>.9);assert.equal(a.advice.trust,1);
});
test('advice: a learner still needs a teacher and paid lessons',()=>{
  const w=world(),holder=w.humans.find(h=>h.learning.methods['woven-storage'].learnedDay!==null);assert.ok(holder);
  const h=w.humans.find(x=>x.learning.methods['woven-storage'].learnedDay===null);assert.ok(h);for(let i=0;i<40&&!h.advice.plans.learn;i++){w.advice.said=[];h.advice.trust=1;assert.ok(say(w,{id:h.id,topic:'learn',method:'woven-storage'}).ok);}
  assert.ok(wantsToLearn(w,h,'woven-storage'));assert.equal(h.learning.methods['woven-storage'].learnedDay,null);
});
test('advice: a walk is taken only by someone who agrees',()=>{
  let went=0,stayed=0;for(let i=0;i<40;i++){const w=world(),h=w.humans[i%9];w.advice.next=1+i;const r=say(w,{id:h.id,topic:'walk',target:{x:h.position.x+.02,z:h.position.z}});if(!r.ok)continue;if(r.yes){assert.ok(h.target);went++;}else{assert.equal(h.target,null);stayed++;}}
  assert.ok(went>0&&stayed>0);
});
test('advice: worlds with advice replay and load exactly, damaged saves are refused, older worlds stay as they were',()=>{
  const play=cut=>{let w=createLivingWorld({...options,seed:7});for(let m=0;m<10;m++){say(w,{topic:['scout','store','stay'][m%3],side:m%3?null:1});if(m%4===3)say(w,{topic:'move',side:1});advanceDays(w,30);if(cut)w=deserialize(serialize(w));}return serialize(w);};assert.equal(play(false),play(true));
  const w=world();say(w,{topic:'store'});const s=serialize(w);assert.deepEqual(deserialize(s),w);
  for(const f of [x=>{x.humans[0].advice.trust=2;},x=>{x.humans[0].advice.plans.fly={};},x=>{delete x.humans[0].advice;},x=>{x.advice=null;},x=>{x.advice.said=[1,2,3,4];},x=>{x.advice.log[0].yes=-1;},x=>{x.regionalCulture=false;}]){const j=JSON.parse(s);f(j);assert.throws(()=>deserialize(JSON.stringify(j)));}
  const old=JSON.parse(serialize(createLivingWorld({...older,seed:3})));old.schemaVersion=20;for(const h of old.humans)delete h.mind.raisedWith;delete old.regionalAdvice;delete old.advice;const v=deserialize(JSON.stringify(old));assert.equal(v.regionalAdvice,false);advanceDays(v,20);
  assert.equal(dispatch(v,{type:'advice.suggest',topic:'store'}).ok,false);assert.equal(dispatch(v,{type:'human.stop',id:'human:1'}).ok,true);
});
