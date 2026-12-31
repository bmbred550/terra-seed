import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {productiveFraction,householdProjection,childOutlook,mealShares,reserveDays,nursedDamage,HOUSEHOLD_RULES as R} from '../src/core/household.mjs';
import {physicalWorkCapacity,careCapacity,workCapacity,needsFor,travelToCamp} from '../src/core/subsistence.mjs';
import {allocateCare} from '../src/core/care.mjs';
import {willing,conception,initialDemography} from '../src/core/population.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,lifeEvents:false};
const make=(extra={})=>createLivingWorld({...options,...extra});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const aged=(w,h,age)=>{h.biology.ageAtStartYears=age;h.biology.ageReferenceTick=w.tick;return h;};
const child=(w,h,age,parents=['human:1','human:2'])=>{h.demography={...initialDemography('sperm',false,parents)};return aged(w,h,age);};
/** Plenty of experience, recovering land and a full store, so one factor can vary. */
function settled(w){
  for(const h of w.humans){
    Object.assign(h.outlook,{returnKcal:2000*400,returnHours:400,shortage:0,careStrain:0});h.outlook.land.last=1;h.outlook.land.trend=1;
    const q=needsFor(h,w.tick);Object.assign(h.subsistence,{energyKcal:q.energyKcal,proteinKg:q.proteinKg,fatKg:q.fatKg,waterL:q.waterL});
  }
  const e=w.ecology;e.store.seed=20;
  e.knownPatches=e.patches.map(p=>p.id);for(const p of e.patches)e.observed[p.id]={seedKg:p.seedKg,rootKg:p.rootKg,herbivores:p.herbivores,day:e.day};
  aged(w,w.humans[1],30);aged(w,w.humans[2],35);return w;
}
test('F: work ability rises through youth and declines in old age without steps at either end',()=>{
  assert.equal(productiveFraction(9.99),0);assert.ok(productiveFraction(10)<=.1);close(productiveFraction(18),1);close(productiveFraction(60),1);
  assert.ok(productiveFraction(12)<productiveFraction(15)&&productiveFraction(15)<productiveFraction(17));
  assert.ok(productiveFraction(70)<1&&productiveFraction(80)<productiveFraction(70));close(productiveFraction(100),R.frailFraction);
  const w=make(),h=w.humans[0],old=make({regionalDemography:false});
  aged(w,h,14);aged(old,old.humans[0],14);
  close(physicalWorkCapacity(w,h),8*productiveFraction(14));assert.equal(physicalWorkCapacity(old,old.humans[0]),0);
  aged(w,h,75);assert.ok(careCapacity(w,h)>physicalWorkCapacity(w,h));close(careCapacity(w,h),8);
});
test('F: an elder looks after an older child first, so parents keep field time; infants stay with parents',()=>{
  const run=age=>{
    const w=make(),[a,b,c]=w.humans;aged(w,c,75);
    const kid=structuredClone(c);Object.assign(kid,{id:'human:4',position:{x:.4,z:1.1}});child(w,kid,age);
    const people=[a,b,c,kid];
    allocateCare(w,people,h=>careCapacity(w,h),travelToCamp,h=>physicalWorkCapacity(w,h));
    return {w,a,b,c,care:w.ecology.farming.lastCare};
  };
  const infant=run(.5),older=run(4);
  assert.equal(infant.c.subsistence.careHours,0);close(infant.a.subsistence.careHours,infant.b.subsistence.careHours);
  assert.ok(older.c.subsistence.careHours>0);close(older.c.subsistence.careHours,older.care.demand/2);close(older.care.unmet,0);
  // An elder's care comes out of time they could not have spent on field work.
  assert.ok(workCapacity(older.w,older.c)>8*productiveFraction(75)-older.c.subsistence.careHours-1e-9);
});
test('F: people who refuse are not assigned care, and uncovered care is reported',()=>{
  const w=make(),people=[...w.humans],kid=structuredClone(w.humans[2]);Object.assign(kid,{id:'human:4'});child(w,kid,1);
  for(const h of people)dispatch(w,{type:'human.intent',id:h.id,intent:'observe'});
  allocateCare(w,[...people,kid],h=>careCapacity(w,h),travelToCamp,h=>physicalWorkCapacity(w,h));
  assert.ok(w.ecology.farming.lastCare.unmet>0);for(const h of people)assert.equal(h.subsistence.careHours,0);
});
test('F: identical circumstances, different people: remembered shortage and caution change the answer',()=>{
  const w=settled(make()),[a,b]=w.humans,view=householdProjection(w,a.clanId);
  a.outlook.caution=b.outlook.caution=.05;
  assert.equal(childOutlook(w,a,view).ready,true);assert.equal(childOutlook(w,b,view).ready,true);
  b.outlook.shortage=.5;const o=childOutlook(w,b,view);
  assert.ok(o.needed>childOutlook(w,a,view).needed);assert.ok(o.spacingDays>b.outlook.spacingDays);
  b.outlook.returnKcal=400*300;assert.equal(childOutlook(w,b,view).ready,false);assert.equal(childOutlook(w,a,view).ready,true);
  a.demography.wantsChild=true;b.demography.wantsChild=true;w.population.enabledReproduction=true;
  assert.equal(willing(w,a),true);assert.equal(willing(w,b),false);
  assert.equal(conception(w,a,b,()=>{}).ok,false); // one unwilling partner is enough
});
test('F: a person who has seen the land fail expects less, with the same hands and store',()=>{
  const w=settled(make()),a=w.humans[0],before=childOutlook(w,a);
  a.outlook.land.trend=-20;const after=childOutlook(w,a);
  close(before.workSecurity,after.workSecurity);assert.ok(after.landSecurity<before.landSecurity);
  assert.equal(after.ready,false);assert.match(after.reason,/land/);
});
test('F: spacing follows the youngest living child and is each person\'s own preference',()=>{
  const w=settled(make()),[a,b,c]=w.humans;a.outlook.caution=.05;child(w,c,1);
  a.outlook.spacingDays=R.spacingMinDays;b.outlook.spacingDays=R.spacingMinDays;
  let o=childOutlook(w,a);assert.match(o.reason,/more time/);close(o.youngestDays,365);
  c.biology.status='dead';c.biology.health=0;o=childOutlook(w,a);assert.equal(o.youngestDays,null);
  assert.notEqual(make().humans[0].outlook.spacingDays,make().humans[1].outlook.spacingDays);
});
test('F: no ceiling on numbers; the same rules accept a much larger household whose hands and land suffice',()=>{
  const w=settled(make()),a=w.humans[0];a.outlook.caution=.05;
  for(let i=4;i<=60;i++){const h=structuredClone(w.humans[1]);h.id='human:'+i;w.humans.push(h);}
  w.ecology.store.seed=2000;for(const o of Object.values(w.ecology.observed)){o.rootKg*=100;o.seedKg*=100;}
  assert.equal(childOutlook(w,a).ready,true);
});
test('F: shortage sharing moves part of one real meal to small children and never adds food',()=>{
  const w=make(),[a,b,c]=w.humans;child(w,c,3);
  const people=[a,b,c],req=new Map(people.map(h=>[h.id,needsFor(h,w.tick)])),s=mealShares(w,people,req,.8);
  assert.ok(s.get(c.id)>.8&&s.get(c.id)<=1+1e-12);assert.ok(s.get(a.id)<.8&&s.get(a.id)>=.8*(1-R.adultSharing)-1e-12);
  const total=people.reduce((n,h)=>n+s.get(h.id)*req.get(h.id).energyKcal,0),raw=people.reduce((n,h)=>n+.8*req.get(h.id).energyKcal,0);close(total,raw);
  for(const v of mealShares(w,people,req,1).values())assert.equal(v,1);
});
test('F: reserve goal needs storage and grows in autumn and with remembered shortage; nursing only eases illness',()=>{
  const w=make(),people=w.humans,e=w.ecology;assert.equal(reserveDays(w,people),3);
  e.farming.bins=1;e.day=100;const spring=reserveDays(w,people);e.day=250;assert.ok(reserveDays(w,people)>spring);
  e.day=100;for(const h of people)h.outlook.shortage=.25;assert.ok(reserveDays(w,people)>spring);
  const h=people[0];h.outlook.nursed=1;assert.equal(nursedDamage(w,h,14),11);h.outlook.nursed=0;assert.equal(nursedDamage(w,h,14),14);
});
test('F: a seriously ill person is nursed by housemates out of the same paid day',()=>{
  const w=make(),[a,b,c]=w.humans;c.biology.disease={kind:'environmental-illness',stage:'symptomatic',daysRemaining:3,severity:3,startedDay:0};
  allocateCare(w,[a,b,c],h=>careCapacity(w,h),travelToCamp,h=>physicalWorkCapacity(w,h));
  close(c.outlook.nursed,1);close(a.subsistence.careHours+b.subsistence.careHours,R.nursingHours[3]);assert.equal(c.subsistence.careHours,0);
});
test('F: deterministic replay through save/load with births, conserved stocks and strict outlook validation',()=>{
  const w=make({lifeEvents:true,reproduction:true});for(let i=0;i<4;i++)advanceDays(w,365);
  assert.ok(w.population.births>=1);
  const saved=deserialize(serialize(w));advanceDays(w,60);advanceDays(saved,30);advanceDays(saved,30);assert.deepEqual(saved,w);
  for(const v of Object.values(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005);
  for(const change of [o=>{o.shortage=2;},o=>{o.spacingDays=1;},o=>{delete o.land;},o=>{o.land.visits=-1;},o=>{o.extra=1;}]){
    const bad=structuredClone(w);change(bad.humans[0].outlook);assert.throws(()=>deserialize(serialize(bad)));
  }
});
test('F: v14 saves migrate with the older rules intact; the mode requires its prerequisites',()=>{
  const g=make({regionalDemography:false});advanceDays(g,31);const old=structuredClone(g);old.schemaVersion=14;delete old.regionalDemography;
  const loaded=deserialize(serialize(old));assert.deepEqual(loaded,g);assert.equal(loaded.humans[0].outlook,undefined);
  advanceDays(g,30);advanceDays(loaded,30);assert.deepEqual(loaded,g);
  assert.throws(()=>createLivingWorld({...options,regionalEcologyRefinement:false}));
});
