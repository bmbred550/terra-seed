import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,applyExternalHazard,SCHEMA_VERSION} from '../src/core/world.mjs';
import {MIND_RULES as R,EMOTIONS,DOMAINS,FEELINGS,feel,tieTo,contentment,cared,meet,mourn,refuses,inclination,consents,mutualConsent,temperament,withdrawn,childMargins,pullToStay,misses,byReadiness,validMind,mood,initialMind} from '../src/core/mind.mjs';
import {conception,reproductiveAbility} from '../src/core/population.mjs';
import {teachMethod} from '../src/core/knowledge.mjs';
import {physicalWorkCapacity} from '../src/core/subsistence.mjs';
import {setOut,visitValley,withValley,residents} from '../src/core/valleys.mjs';
import {isAlive} from '../src/core/biology.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,regionalPsychology:true,reproduction:true,community:true,lifeEvents:false};
const base=createLivingWorld({...options,seed:2,sensitivity:{valleys:false}});advanceDays(base,120);const start=serialize(base);
const world=()=>{const w=deserialize(start);w.sensitivity=null;return w;},get=(w,n)=>w.humans.find(h=>h.id==='human:'+n);
const tie=(w,a,b,over={})=>{a.mind.ties[b.id]={...Object.fromEntries(FEELINGS.map(k=>[k,0])),day:w.ecology.day,at:0,raised:false,died:null,...over};};
const calm=h=>{for(const k of EMOTIONS)h.mind.emotions[k]=0;h.mind.causes={};};

test('mind: strangers build their own ties from time together, and ties need not be returned',()=>{
  const fresh=createLivingWorld({...options,seed:2});assert.ok(fresh.humans.every(h=>Object.keys(h.mind.ties).length===0));
  const w=world();let uneven=0,pairs=0;
  for(const a of w.humans)for(const b of w.humans)if(a.id<b.id){const x=tieTo(w,a,b.id),y=tieTo(w,b,a.id);assert.ok(x&&y);pairs++;if(Math.abs(x.attachment-y.attachment)>.03)uneven++;}
  assert.equal(pairs,36);assert.ok(uneven>pairs/3);
});
test('mind: the same event is felt differently, and feelings fade with days, not frames',()=>{
  const w=world(),[a,b]=[...w.humans].sort((x,y)=>temperament(w,x).sensitivity-temperament(w,y).sensitivity).filter((_,i,l)=>i===0||i===l.length-1);
  for(const h of [a,b]){calm(h);feel(w,h,'fear',.4,'illness');}assert.ok(b.mind.emotions.fear>a.mind.emotions.fear);
  const x=deserialize(serialize(w)),y=deserialize(serialize(w));advanceDays(x,20);for(let i=0;i<20;i++)advanceDays(y,1);assert.equal(serialize(x),serialize(y));
  assert.ok(x.humans.find(h=>h.id===b.id).mind.emotions.fear<.7*b.mind.emotions.fear);
  const s=serialize(w);feel(w,a,'joy',NaN,'birth');feel(w,a,'joy',-1,'birth');assert.equal(serialize(w),s);
});
test('mind: the same conditions satisfy people with different expectations differently',()=>{
  const w=world(),[a,b]=w.humans;a.mind.satisfaction.needs={now:.6,expect:.9};b.mind.satisfaction.needs={now:.6,expect:.3};
  assert.ok(contentment(a,'needs')<.5&&contentment(b,'needs')>.5);advanceDays(w,100);assert.ok(a.mind.satisfaction.needs.expect!==.9&&b.mind.satisfaction.needs.expect>.3); // expectations move with experience
});
test('mind: a death is grieved by those attached to the person, once, and may frighten the others',()=>{
  const w=world(),[a,b,c]=w.humans;for(const h of w.humans)calm(h);tie(w,a,c,{attachment:.8,familiarity:1});tie(w,b,c,{familiarity:.3});
  assert.ok(applyExternalHazard(w,{id:c.id,cause:'accident',damage:100}).ok);assert.ok(a.mind.emotions.sadness>.4);assert.ok(b.mind.emotions.sadness<.05&&b.mind.emotions.fear>0);
  assert.equal(a.mind.ties[c.id].died,w.ecology.day);assert.equal(mood(a).word,'Grieving');const s=a.mind.emotions.sadness;mourn(w,c,'accident');assert.equal(a.mind.emotions.sadness,s);
  assert.deepEqual(deserialize(serialize(w)),w);
});
test('mind: caring for a child binds both, and they are never partners later',()=>{
  const w=world(),a=get(w,1),b=get(w,2);b.biology.ageAtStartYears=10;b.biology.ageReferenceTick=w.tick;delete a.mind.ties[b.id];delete b.mind.ties[a.id];
  for(let i=0;i<60;i++)cared(w,a,b,3);assert.ok(tieTo(w,b,a.id).attachment>.7&&tieTo(w,a,b.id).attachment>.3);
  assert.equal(inclination(w,a,b),0);b.biology.ageAtStartYears=30;assert.equal(inclination(w,a,b),0);assert.equal(inclination(w,b,a),0);assert.equal(consents(w,a,b),false);
});
test('mind: consent is asked of each adult separately; strangers may be willing and closeness settles nothing',()=>{
  const w=world(),a=get(w,1),b=get(w,2);let yes=0,no=0,apart=0;for(const h of [a,b])calm(h);delete a.mind.ties[b.id];delete b.mind.ties[a.id];
  assert.equal(inclination(w,a,b),R.strangerOpenness);
  const day=w.ecology.day;for(let d=0;d<400;d++){w.ecology.day=day+d;const x=consents(w,a,b),y=consents(w,b,a);if(x&&y)yes++;if(x!==y)apart++;}assert.ok(yes>0&&apart>0);assert.equal(Object.keys(a.mind.ties[b.id]??{}).length,0); // no tie appears by itself
  w.ecology.day=day;tie(w,a,b,{familiarity:1,attachment:1,trust:1,raised:false});tie(w,b,a,{familiarity:1,attachment:1,trust:1});
  for(let d=0;d<400;d++){const v={...w,ecology:{...w.ecology,day:day+d}};if(!consents(v,a,b))no++;}assert.ok(no>0);
  a.mind.ties[b.id].resentment=.9;assert.equal(inclination(w,a,b),0);assert.ok(inclination(w,b,a)>0);
  a.biology.ageAtStartYears=17;a.biology.ageReferenceTick=w.tick;a.mind.ties={};assert.equal(inclination(w,a,b),0);assert.equal(inclination(w,b,a),0);
});
test('mind: without consent from both there is no conception, whatever else is in place',()=>{
  const w=world(),a=get(w,1),b=get(w,2),view={},ready=h=>{Object.assign(h.demography,{wantsChild:true,pregnancy:null});h.biology.health=100;Object.assign(h.outlook,{spacingDays:0,caution:0});};
  Object.assign(b.position,{x:a.position.x+.3,z:a.position.z});ready(a);ready(b);w.regionalDemography=false;assert.ok(reproductiveAbility(w,a,b));a.mind.ties={};b.mind.ties={};
  const offer=()=>{let asked=0;const day=w.ecology.day;for(let d=1;d<=60;d++){w.ecology.day=day+d;if(conception(w,a,b,()=>{},()=>view).ok)asked++;a.demography.pregnancy=null;}w.ecology.day=day;a.demography.lastAttemptDay=null;return asked;};
  const willing=offer();assert.ok(willing>0&&willing<30);const rng=w.rngState,n=w.population.conceptions;
  tie(w,b,a,{resentment:1});assert.equal(consents(w,b,a),false);assert.equal(conception(w,a,b,()=>{},()=>view).ok,false);assert.equal(w.rngState,rng);assert.equal(w.population.conceptions,n);
});
test('mind: feelings change what people choose, not what they are able to do',()=>{
  const w=world(),h=get(w,3),able=physicalWorkCapacity(w,h);calm(h);assert.equal(withdrawn(w,h),false);const margin=childMargins(w,h);assert.deepEqual(margin,{fear:0,grief:0});
  h.mind.emotions.sadness=1;h.mind.emotions.fear=1;assert.equal(physicalWorkCapacity(w,h),able);assert.ok(childMargins(w,h).grief>0);
  let away=0;for(let d=0;d<200;d++)if(withdrawn({...w,ecology:{...w.ecology,day:d}},h))away++;assert.ok(away>70&&away<130);
  for(const o of w.humans)o.outlook.load=.5;assert.equal(byReadiness(w,w.humans).at(-1).id,h.id);
});
test('mind: nobody teaches or learns from someone they cannot stand',()=>{
  const w=world(),a=get(w,1),b=get(w,2);for(const h of [a,b])Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0});
  Object.assign(a.learning.methods.cultivation,{learnedDay:1,source:'experiment',practiceHours:100,workedHours:100,practiceDay:w.ecology.day});
  tie(w,b,a,{resentment:.8});assert.ok(refuses(w,b,a));const s=serialize(w);assert.equal(teachMethod(w,a,b,'cultivation'),false);assert.equal(serialize(w),s);
  b.mind.ties[a.id].resentment=0;tie(w,a,b);if(teachMethod(w,a,b,'cultivation'))assert.ok(b.mind.ties[a.id].respect>0);else assert.fail('lesson expected');
});
test('mind: a quarrel hurts feelings and nothing else',()=>{
  const w=world(),a=get(w,1),b=get(w,2);tie(w,a,b,{resentment:1});a.mind.emotions.anger=b.mind.emotions.anger=1;a.subsistence.deficitDays=1;let n=w.minds.quarrels;const health=[a,b].map(h=>h.biology.health),day=w.ecology.day;
  for(let d=0;d<80&&w.minds.quarrels===n;d++){w.ecology.day=day+d;meet(w,a,b);}assert.equal(w.minds.quarrels,n+1);assert.deepEqual([a,b].map(h=>h.biology.health),health);assert.ok(b.mind.ties[a.id].resentment>0);
});
test('mind: ties are capped, keep the people who matter, and the weak ones are forgotten',()=>{
  const w=world(),h=get(w,1);w.population.nextHumanId=200;h.mind.ties={};tie(w,h,{id:'human:150'},{attachment:.9,familiarity:1});
  for(let i=100;i<140;i++)cared(w,h,{...structuredClone(get(w,2)),id:'human:'+i},.5);assert.equal(Object.keys(h.mind.ties).length,R.tieLimit);assert.ok(h.mind.ties['human:150']);
});
test('mind: bonds hold people to a place and draw them to those who left',()=>{
  const w=world(),h=get(w,1);h.mind.ties={};for(const k of DOMAINS)h.mind.satisfaction[k]={now:.6,expect:.6};const nobody=()=>false;assert.equal(pullToStay(w,h,nobody),0);
  tie(w,h,get(w,2),{attachment:.9});assert.ok(pullToStay(w,h,nobody)>0);assert.ok(pullToStay(w,h,id=>id==='human:2')<0);
  h.mind.ties['human:2'].at=1;h.mind.satisfaction.belonging={now:.1,expect:.6};assert.deepEqual(misses(w,h),{id:'human:2',at:1});h.mind.satisfaction.belonging={now:.6,expect:.6};assert.equal(misses(w,h),null);
});
test('mind: news of a death in another camp arrives only with a visitor',()=>{
  const w=world(),h=get(w,1),away=get(w,5);Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0});visitValley(w,h,1);
  w.valleys.moving.push({from:0,to:1,ids:['human:4','human:5','human:6']});setOut(w,()=>{});assert.equal(h.mind.ties[away.id].at,1);h.mind.ties[away.id].attachment=.8;calm(h);
  applyExternalHazard(w,{id:away.id,cause:'accident',damage:100});assert.equal(isAlive(away),false);assert.equal(h.mind.ties[away.id].died,null);assert.equal(h.mind.emotions.sadness,0);
  assert.ok(get(w,4).mind.ties[away.id].died!==null);const guest=residents(w,1).find(isAlive);Object.assign(guest.subsistence,{workHours:0,travelHours:0,careHours:0});
  assert.ok(withValley(w,1,()=>visitValley(w,guest,0)));assert.equal(h.mind.ties[away.id].died,w.ecology.day);assert.ok(h.mind.emotions.sadness>.3);assert.equal(h.mind.causes.sadness.why,'news-of-death');advanceDays(w,1);assert.deepEqual(deserialize(serialize(w)),w);
});
test('mind: saves are checked, older worlds stay without minds, and halfway saves replay exactly',()=>{
  const w=world();assert.ok(w.humans.every(h=>validMind(h,w)));
  for(const spoil of [h=>h.mind.emotions.joy=2,h=>h.mind.ties['human:99']=h.mind.ties[Object.keys(h.mind.ties)[0]],h=>h.mind.satisfaction.needs.now=NaN,h=>delete h.mind,h=>{h.mind.causes.joy={why:'spell',id:null,day:0};}]){const x=world();spoil(x.humans[0]);assert.throws(()=>deserialize(serialize(x)));}
  const old=JSON.parse(serialize(createLivingWorld({...options,regionalPsychology:false})));old.schemaVersion=18;delete old.regionalPsychology;delete old.minds;const up=deserialize(JSON.stringify(old));assert.equal(up.schemaVersion,SCHEMA_VERSION);assert.equal(up.minds,null);assert.equal(up.humans[0].mind,undefined);advanceDays(up,3);
  assert.throws(()=>createLivingWorld({...options,regionalLearning:false}));
  const a=createLivingWorld({...options,seed:3,lifeEvents:true});advanceDays(a,366);const b=deserialize(serialize(a));for(const x of [a,b])for(let y=0;y<3;y++)advanceDays(x,365);assert.equal(serialize(a),serialize(b));assert.equal(Object.keys(initialMind()).length,4);
});
