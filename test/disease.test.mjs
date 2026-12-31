import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,applyExternalHazard} from '../src/core/world.mjs';
import {diseaseReport,contactPressureIndex,contactAcquisitionChance,susceptibility,updateDisease,seedContactOutbreak} from '../src/core/disease.mjs';
import {contactProtection,diseaseWorkFactor,diseaseMovementFactor} from '../src/core/disease-state.mjs';
import {diseaseFertilityModifier,regionalLifeRisks} from '../src/core/life-events.mjs';
import {isAlive,movementCapacity} from '../src/core/biology.mjs';
import {workCapacity} from '../src/core/subsistence.mjs';
import {tileCenter} from '../src/core/grid.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
const world=options=>createLivingWorld({refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,lifeEvents:false,...options});
const check=w=>assert.deepEqual(deserialize(serialize(w)),w);
const noEmit=()=>{};
test('D: explicit source only, even when environmental life events are enabled',()=>{
  for(const lifeEvents of [true,false]){
    const w=world({lifeEvents});advanceDays(w,365);const r=diseaseReport(w);
    assert.equal(r.contactCases,0);assert.equal(r.incubating,0);assert.equal(r.symptomaticContact,0);
    if(!lifeEvents)assert.equal(r.environmentalCases,0);
    else assert.ok(r.environmentalCases>0);
    check(w);
  }
  assert.throws(()=>createLivingWorld({regionalDisease:true}));
  assert.throws(()=>createLivingWorld({outbreakExperiment:true}));
});
test('D: incubation, symptomatic damage, recovery and protection follow daily boundaries',()=>{
  const w=world({seed:1,outbreakExperiment:true}),h=w.humans[0];
  assert.equal(diseaseReport(w).contactCases,1);
  assert.equal(seedContactOutbreak(w,noEmit),false);
  assert.equal(h.biology.disease.stage,'incubating');
  assert.equal(diseaseWorkFactor(h),1);assert.equal(diseaseMovementFactor(h),1);assert.equal(diseaseFertilityModifier(h),1);
  advanceDays(w,2);assert.equal(h.biology.disease.daysRemaining,1);assert.equal(h.biology.health,100);
  advanceDays(w,1);assert.equal(h.biology.disease.stage,'symptomatic');assert.equal(h.biology.disease.severity,1);
  assert.equal(diseaseWorkFactor(h),.7);assert.equal(diseaseMovementFactor(h),.85);assert.equal(diseaseFertilityModifier(h),0);
  assert.ok(workCapacity(w,h)<workCapacity(w,w.humans[1]));assert.ok(movementCapacity(h)<movementCapacity(w.humans[1]));check(w);
  advanceDays(w,1);assert.equal(h.biology.health,96);
  advanceDays(w,3);assert.equal(h.biology.disease,null);assert.equal(h.biology.health,84);
  assert.equal(contactProtection(h,7),.8);assert.equal(contactProtection(h,97),.4);assert.equal(contactProtection(h,187),0);
  const old=serialize(w);updateDisease(w,noEmit,null);assert.equal(serialize(w),old);check(w);
});
test('D: symptomatic local pressure, no same-day cascade, separated settlement no exposure',()=>{
  const near=world({seed:20261230,outbreakExperiment:true}),far=world({seed:20261230,outbreakExperiment:true});
  for(let i=1;i<3;i++)far.humans[i].position=tileCenter(far.grid,{q:20+i,r:20});
  assert.equal(contactPressureIndex(near.humans).pressure(near.humans[1].position),0);
  advanceDays(near,3);advanceDays(far,3);
  assert.equal(diseaseReport(near).contactAcquisitions,0);
  const index=contactPressureIndex(near.humans);
  assert.ok(index.pressure(near.humans[1].position)>0);assert.equal(index.pressure(far.humans[1].position),0);
  advanceDays(near,1);assert.equal(diseaseReport(near).contactAcquisitions,1);assert.equal(diseaseReport(near).incubating,1);
  advanceDays(near,26);advanceDays(far,27);
  assert.equal(diseaseReport(near).contactCases,3);assert.equal(diseaseReport(far).contactCases,1);check(near);check(far);
});
test('D: contact protection is distinct from thermal adaptation and is not absolute',()=>{
  const w=world(),[a,b]=w.humans;
  a.adaptation.thermal.cool=.8;
  assert.equal(contactAcquisitionChance(a,30,0,1),contactAcquisitionChance(b,30,0,1));
  assert.ok(regionalLifeRisks(30,a,{temperatureC:10}).illness<regionalLifeRisks(30,b,{temperatureC:10}).illness);
  const environmental=regionalLifeRisks(30,a,{temperatureC:10});
  a.immuneHistory.lastContactRecoveryDay=0;
  assert.ok(contactAcquisitionChance(a,30,0,1)>0);
  assert.ok(contactAcquisitionChance(a,30,0,1)<contactAcquisitionChance(b,30,0,1));
  assert.deepEqual(regionalLifeRisks(30,a,{temperatureC:10}),environmental);
  assert.equal(contactAcquisitionChance(a,30,180,1),contactAcquisitionChance(b,30,180,1));
  a.biology.health=20;assert.ok(susceptibility(a,80)>susceptibility(b,30));
});
test('D: vulnerable severe illness can kill; terminal ledger survives historical compaction',()=>{
  const w=world({seed:1,outbreakExperiment:true}),h=w.humans[0];
  assert.ok(applyExternalHazard(w,{id:h.id,cause:'accident',damage:85}).ok);
  advanceDays(w,3);assert.equal(h.biology.disease.severity,3);
  advanceDays(w,4);assert.equal(isAlive(h),false);assert.equal(h.biology.death.cause,'disease');
  assert.equal(w.epidemiology.fatal.contact,1);assert.equal(w.population.deathsByCause.disease,1);check(w);
  advanceDays(w,365);assert.equal(w.epidemiology.fatal.contact,1);check(w);
});
test('D: an unrelated terminal event closes the active case exactly once',()=>{
  const w=world({outbreakExperiment:true}),h=w.humans[0];
  assert.ok(applyExternalHazard(w,{id:h.id,cause:'accident',damage:100}).ok);
  assert.equal(applyExternalHazard(w,{id:h.id,cause:'accident',damage:100}).ok,false);
  assert.equal(w.epidemiology.interrupted.contact,1);assert.equal(w.epidemiology.fatal.contact,0);
  advanceDays(w,30);assert.equal(diseaseReport(w).contactCases,1);check(w);
});
test('D: newborns begin without inherited protection or disease state',()=>{
  const w=world({seed:20261230,reproduction:true});advanceDays(w,365);
  const born=w.humans.filter(h=>Number(h.id.split(':')[1])>3);
  assert.ok(born.length>0);for(const h of born){assert.equal(h.immuneHistory.lastContactRecoveryDay,null);assert.equal(h.biology.disease,null);}check(w);
});
test('D: reload and split batches deterministic; ecological resource balance remains intact',()=>{
  const w=world({seed:3,outbreakExperiment:true,lifeEvents:true}),other=deserialize(serialize(w));
  advanceDays(w,30);advanceDays(other,6);const resumed=deserialize(serialize(other));advanceDays(resumed,24);
  assert.deepEqual(w,resumed);
  for(const [k,v] of Object.entries(ecologyBalance(w.ecology)))assert.ok(Math.abs(v)<.005,k+': '+v);
});
test('D: v10 migration and malformed stage, immunity, ledger, scheduler and mode rejected',()=>{
  const c=createLivingWorld({refined:true,regionalBiology:true,regionalAdaptation:true,lifeEvents:true});advanceDays(c,20);
  const old=structuredClone(c);old.schemaVersion=10;delete old.regionalDisease;delete old.epidemiology;
  const migrated=deserialize(serialize(old));assert.deepEqual(migrated,c);advanceDays(c,10);advanceDays(migrated,10);assert.deepEqual(migrated,c);
  const w=world({outbreakExperiment:true});
  for(const mutate of [
    x=>x.humans[0].biology.disease.daysRemaining=2,
    x=>x.humans[0].biology.disease.severity=1,
    x=>x.humans[1].immuneHistory.lastContactRecoveryDay=1,
    x=>x.epidemiology.seededContactCases=0,
    x=>x.epidemiology.day=1,
    x=>x.epidemiology.fatal.contact=1,
    x=>x.regionalAdaptation=false,
    x=>x.regionalDisease=false
  ]){const bad=structuredClone(w);mutate(bad);assert.throws(()=>deserialize(serialize(bad)));}
});
