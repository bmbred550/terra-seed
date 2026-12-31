import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {ecologyBalance,loseDugPlants,updatePatchDay,SMALL_ANIMAL_BODY_DRY_KG} from '../src/core/ecology.mjs';
import {gatherMixed} from '../src/core/subsistence.mjs';
import {huntsReserve} from '../src/core/household.mjs';
import {WILD_PLANTS} from '../src/core/methods.mjs';
import {NUTRITION_RULES} from '../src/core/biology.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,lifeEvents:false};
const base=createLivingWorld(options);advanceDays(base,60);const start=serialize(base),world=()=>deserialize(start);
const balance=w=>{for(const v of Object.values(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005);};
/** One person with a free day beside the home patch, holding only a few animals. */
function hunter(stress,animals=2){
  const w=world(),h=w.humans[0],p=w.ecology.patches[0];Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0});
  p.detritusKg+=Math.max(0,p.herbivores-animals)*SMALL_ANIMAL_BODY_DRY_KG;p.herbivores=animals;h.outlook.caution=.2;
  h.biology.nutrition.fat=stress*NUTRITION_RULES.fat.cap;return {w,h,p};
}
test('only a body worn down by hunger hunts into the reserve, and the refusal changes nothing',()=>{
  const {w,h,p}=hunter(0),s=serialize(w);assert.equal(huntsReserve(w,h),false);
  assert.equal(gatherMixed(w,h,p,[{kind:'meat',hours:2}],{emergency:true,crisis:true}).ok,false);assert.equal(serialize(w),s);
});
test('a starving person takes animals from the reserve; the count, the store and the mass all agree',()=>{
  const {w,h,p}=hunter(.9);assert.equal(huntsReserve(w,h),true);const seen=structuredClone(w);
  assert.equal(gatherMixed(seen,seen.humans[0],seen.ecology.patches[0],[{kind:'meat',hours:2}],{emergency:true}).harvestedKg??0,0); // same person, not choosing the reserve
  const meat=w.ecology.store.meat,r=gatherMixed(w,h,p,[{kind:'meat',hours:2}],{emergency:true,crisis:true});
  assert.ok(r.ok);assert.equal(p.herbivores,1);assert.equal(w.ecology.metrics.reserveHunted,1);assert.ok(w.ecology.store.meat>meat);balance(w);advanceDays(w,1);assert.deepEqual(deserialize(serialize(w)),w);
});
test('caution decides how long somebody holds out, and a trial can switch the choice off',()=>{
  const {w,h}=hunter(.2);h.outlook.caution=.05;assert.equal(huntsReserve(w,h),true);h.outlook.caution=.35;assert.equal(huntsReserve(w,h),false);
  h.outlook.caution=.05;w.sensitivity={crisisHunting:false};assert.equal(huntsReserve(w,h),false);
});
test('digging kills plants by the kilogram dug, never more than stand there, and keeps the mass',()=>{
  const w=world(),p=w.ecology.patches[5],before=p.wildKg,total=before+p.detritusKg;
  loseDugPlants(w,p,1);assert.ok(Math.abs(before-p.wildKg-WILD_PLANTS.digLoss/WILD_PLANTS.rootsPerPlant)<1e-9);assert.ok(Math.abs(p.wildKg+p.detritusKg-total)<1e-9);
  loseDugPlants(w,p,1e6);assert.equal(p.wildKg,0);const s=serialize(w);loseDugPlants(w,p,0);loseDugPlants(w,p,NaN);assert.equal(serialize(w),s);
  const all=world(),q=all.ecology.patches[5],roots=q.wildKg*WILD_PLANTS.rootsPerPlant,was=q.wildKg;loseDugPlants(all,q,roots);assert.ok(Math.abs(q.wildKg/was-(1-WILD_PLANTS.digLoss))<1e-9); // one full digging, as in the field study
});
test('opening a crowded stand adds about a third to growth, not double, and stays finite on frozen ground',()=>{
  const K=.027,g=x=>Math.min(x*(1-x/K),WILD_PLANTS.peakShare*K),crowded=.85*K;assert.ok(g(.5*K)/g(crowded)<1.4&&g(.5*K)/g(crowded)>1.1);
  const w=world(),p=w.ecology.patches[5];updatePatchDay(w.ecology,p,{rainMm:0,temperatureC:-20,sunlight:0},w.ecology.day+1,true,1,WILD_PLANTS.peakShare);assert.ok(Number.isFinite(p.wildKg));
});
test('a v0.4.11 save opens with an empty reserve count; older rule sets carry none',()=>{
  const old=JSON.parse(start);old.schemaVersion=17;delete old.ecology.metrics.reserveHunted;assert.equal(deserialize(JSON.stringify(old)).ecology.metrics.reserveHunted,0);
  assert.equal(createLivingWorld({...options,regionalLearning:false}).ecology.metrics.reserveHunted,undefined);
  assert.throws(()=>createLivingWorld({...options,sensitivity:{digLoss:2}}));assert.throws(()=>createLivingWorld({...options,sensitivity:{peakShare:0}}));
});
