/** v0.4.11: who a world starts with, and gender. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {addFounders} from '../src/core/founders.mjs';
import {genderOf,genderWord,genderCounts} from '../src/core/gender.mjs';
import {reproductiveAbility} from '../src/core/population.mjs';
import {workCapacity} from '../src/core/subsistence.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {humanColor} from '../src/view/renderer.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,lifeEvents:true,reproduction:true,seed:2};
test('community: nine unrelated adults, four women and five men, with exact accounts',()=>{
  const w=createLivingWorld({...options,community:true});
  assert.equal(w.humans.length,9);assert.equal(w.population.founders,9);assert.equal(w.population.nextHumanId,10);
  assert.deepEqual(genderCounts(w),{Woman:4,Man:5,Girl:0,Boy:0,unknown:0});
  assert.ok(w.humans.every(h=>h.demography.parentIds.length===0&&ageYears(h,0)>=18));
  for(const [i,a] of w.humans.entries())for(const b of w.humans.slice(i+1))assert.ok(Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z)>=a.radiusM+b.radiusM);
  assert.ok(w.humans.every(h=>h.learning&&Object.values(h.learning.methods).every(m=>m.learnedDay===null)));
  assert.deepEqual(deserialize(serialize(w)),w);
});
test('community: the same world the long trials measured, and three founders stay the core default',()=>{
  const w=createLivingWorld({...options,community:true}),t=createLivingWorld(options);assert.equal(t.humans.length,3);
  addFounders(t,[19,22,24,27,30,33]);advanceDays(w,40);advanceDays(t,40);assert.equal(serialize(w),serialize(t));
});
test('community: refused in older modes and once a world has started',()=>{
  assert.throws(()=>createLivingWorld({...options,regionalLearning:false,regionalDemography:false,community:true}));
  assert.throws(()=>createLivingWorld({...options,community:9}));
  const w=createLivingWorld(options),before=serialize(w);assert.throws(()=>addFounders(w,[5]));assert.throws(()=>addFounders(w,[NaN]));assert.throws(()=>addFounders(w,Array(500).fill(20)));assert.equal(serialize(w),before);
  advanceDays(w,1);const later=serialize(w);assert.throws(()=>addFounders(w));assert.equal(serialize(w),later);
});
test('gender: words follow age, decide only who can have a child together, and give no working advantage',()=>{
  const w=createLivingWorld({...options,community:true}),[woman,man]=w.humans;
  assert.equal(genderWord(woman,0),'Woman');assert.equal(genderWord(man,0),'Man');
  const child=structuredClone(woman);child.biology.ageAtStartYears=5;assert.equal(genderWord(child,0),'Girl');child.demography.role='sperm';assert.equal(genderWord(child,0),'Boy');
  child.demography.role='unknown';assert.equal(genderOf(child),null);assert.equal(genderWord(child,0),null);assert.equal(genderOf({}),null);
  man.position={...woman.position};assert.equal(reproductiveAbility(w,woman,man),true);assert.equal(reproductiveAbility(w,man,woman),false);
  man.biology.ageAtStartYears=woman.biology.ageAtStartYears;assert.equal(workCapacity(w,man),workCapacity(w,woman));
  assert.notEqual(humanColor(woman),humanColor(man));
});
