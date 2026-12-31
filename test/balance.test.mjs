import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,SCHEMA_VERSION} from '../src/core/world.mjs';
import {updateRegionalBiology,initialNutritionRemainder,isAlive} from '../src/core/biology.mjs';
import {willing} from '../src/core/population.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {VALLEY_RULES,visitValley,valleyRecord} from '../src/core/valleys.mjs';

const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,regionalPsychology:true,regionalCulture:true,regionalAdvice:true,regionalBalance:true,community:true,seed:2,lifeEvents:false};
const world=(o={})=>createLivingWorld({...options,...o}),full={water:1,energy:1,protein:1,fat:1};
const feed=(w,h,partial={})=>updateRegionalBiology(w,h,{...full,...partial},()=>{});
test('balance: tiny sustained macro deficits accumulate fractionally, not as whole damage every day',()=>{
  const newW=world(),oldW=world({regionalBalance:false}),a=newW.humans[0],b=oldW.humans[0];
  // Equivalent stress exists above grace; 10% shortfall gives .3 health/day,
  // not one full point each day. No physiological claim is made by this fixture.
  for(const h of [a,b])h.biology.nutrition.fat=8;
  for(let d=0;d<60;d++){feed(newW,a,{fat:.9});feed(oldW,b,{fat:.9});}
  assert.equal(a.biology.health,82);assert.equal(b.biology.health,40);
  assert.equal(a.biology.nutritionRemainder.malnutrition,0);
  assert.equal(a.biology.nutrition.fat,b.biology.nutrition.fat);
  for(let d=0;d<30;d++)feed(newW,a);
  assert.ok(a.biology.health>=82);
});
test('balance: severe shortage still injures and kills; protein and fat are not double-counted',()=>{
  const w=world(),[a,b,c]=w.humans;
  for(let d=0;d<15;d++){feed(w,a,{protein:0});feed(w,b,{protein:0,fat:0});}
  assert.equal(a.biology.health,b.biology.health);assert.ok(a.biology.health<100);
  for(let d=0;d<50;d++)feed(w,c,{energy:0,water:0});
  assert.ok(!isAlive(c));
});
test('balance: fractional damage saves exactly, validates range and migrates v22 without changing rules',()=>{
  const w=world(),h=w.humans[0];h.biology.nutrition.fat=8;feed(w,h,{fat:.9});
  assert.equal(h.biology.nutritionRemainder.malnutrition,300000);
  const r=deserialize(serialize(w));assert.deepEqual(r,w);
  feed(r,r.humans[0],{fat:.9});feed(w,h,{fat:.9});assert.deepEqual(r,w);
  for(const v of [-1,1e6,.1,null]){const bad=structuredClone(w);bad.humans[0].biology.nutritionRemainder.malnutrition=v;assert.throws(()=>deserialize(serialize(bad)));}
  const older=world({regionalBalance:false}),old=JSON.parse(serialize(older));old.schemaVersion=22;delete old.regionalBalance;
  const up=deserialize(JSON.stringify(old));assert.equal(up.schemaVersion,SCHEMA_VERSION);assert.deepEqual(up,older);
  assert.throws(()=>world({regionalLearning:false,regionalPsychology:false,regionalCulture:false,regionalAdvice:false}));
});
test('balance: fertility nutrient checks use only the existing ration tolerance',()=>{
  const w=world(),h=w.humans[0],req=needsFor(h,w.tick);
  // Use a deliberately supplied household projection, so this test isolates
  // the numerical acceptance boundary without overriding real preferences.
  const p={youngestDays:new Map(),pooled:{hours:10000,rate:10000,leanRate:10000,grainKcalDay:10000},horizons:[{hours:10,kcal:1000,years:1}],wild:{areaM2:100,kcal:1e7},eatenNow:10000,sharedTrend:0,storedKcal:10000,coverHours:10,kcalNow:1000};
  h.demography.wantsChild=true;w.ecology.store.seed=1;
  Object.assign(h.subsistence,{energyKcal:req.energyKcal,proteinKg:req.proteinKg-1e-14,fatKg:req.fatKg-1e-14});
  assert.ok(willing(w,h,p));h.subsistence.fatKg=req.fatKg*.99;assert.equal(willing(w,h,p),false);
  h.subsistence.fatKg=req.fatKg;h.demography.wantsChild=false;assert.equal(willing(w,h,p),false);
});
test('balance: relocation consumes one-way time on the actual arrival day without new food or people',()=>{
  const w=world({reproduction:false,sensitivity:{valleys:false}}),h=w.humans[0];
  advanceDays(w,60);Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0});
  assert.ok(visitValley(w,h,1));w.valleys.moving.push({from:0,to:1,ids:['human:1','human:2','human:3']});
  const saved=deserialize(serialize(w));advanceDays(w,1);advanceDays(saved,1);
  assert.equal(serialize(saved),serialize(w));assert.equal(w.humans.filter(h=>h.valley===1).length,3);
  const arrival=w.humans.filter(h=>h.valley===1),hours=VALLEY_RULES.widthM/VALLEY_RULES.walkMetresHour;
  for(const p of arrival){assert.ok(p.subsistence.travelHours>=hours+.1-1e-9);assert.ok(p.subsistence.workHours+p.subsistence.travelHours+p.subsistence.careHours<=8+1e-8);}
  assert.equal(w.humans.filter(isAlive).length,w.population.founders);
  const e=valleyRecord(w,1).ecology;assert.equal(e.ledger.arrivedKg,w.ecology.ledger.departedKg);
  for(const v of [w.ecology,e])for(const x of Object.values(ecologyBalance(v)))assert.ok(Math.abs(x)<.02);
});
test('balance: a silent assistant remains equivalent under the new rules',()=>{
  const a=world(),b=world({regionalAdvice:false});advanceDays(a,90);advanceDays(b,90);
  const x=JSON.parse(serialize(a)),y=JSON.parse(serialize(b));for(const w of [x,y]){delete w.advice;delete w.regionalAdvice;for(const h of w.humans)delete h.advice;}assert.deepEqual(x,y);
});
