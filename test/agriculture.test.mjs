import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch,applyExternalHazard} from '../src/core/world.mjs';
import {cultivationAccess,naturalArableArea,sow,reservePlantingSeed,buildFoodBin,harvestSeasonal,enableMethod} from '../src/core/agriculture.mjs';
import {FARM_RULES as R,storageCapacity,releasePlantingSeed} from '../src/core/farm-state.mjs';
import {ecologyBalance,storeRoom,ecologyTotals} from '../src/core/ecology.mjs';
import {gather,workCapacity,physicalWorkCapacity,initialSubsistence} from '../src/core/subsistence.mjs';
import {dailyCareDemand} from '../src/core/care.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears,DAY_TICKS} from '../src/core/life-events.mjs';
import {initialPopulation,initialDemography} from '../src/core/population.mjs';
import {tileCenter} from '../src/core/grid.mjs';
const w=opts=>createLivingWorld({refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,lifeEvents:false,...opts});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
const balances=world=>{for(const v of Object.values(ecologyBalance(world.ecology)))assert.ok(Math.abs(v)<.005);};
const roundTrip=world=>assert.deepEqual(deserialize(serialize(world)),world);
test('E: no method unlock, no crop, no storage grant or reserve without capability',()=>{
  const world=w(),h=world.humans[0],p=world.ecology.patches[0];
  assert.ok(naturalArableArea(world,p)>0);assert.ok(naturalArableArea(world,p)<=p.landM2);
  assert.equal(cultivationAccess(world,h).accessibleM2,0);
  const before=serialize(world);assert.equal(sow(world,h.id,1).ok,false);assert.equal(buildFoodBin(world,h.id).ok,false);assert.equal(reservePlantingSeed(world,h.id,1).ok,false);assert.equal(serialize(world),before);
  advanceDays(world,365);assert.deepEqual(world.agriculture.knownMethods,[]);assert.equal(p.farmM2,0);assert.equal(world.ecology.farming.bins,0);assert.equal(world.agriculture.harvestedKg,0);roundTrip(world);balances(world);
});
test('E: storage is paid local fiber construction and capacity shares planting seed',()=>{
  const world=w(),h=world.humans[0],p=world.ecology.patches[0],e=world.ecology;
  enableMethod(world,'cultivation',h.id);assert.equal(buildFoodBin(world,h.id).ok,false);
  enableMethod(world,'woven-storage',h.id);
  const grass=p.grassKg,initial=ecologyTotals(e),room=storeRoom(e);
  assert.ok(buildFoodBin(world,h.id).ok);approx(grass-p.grassKg,R.binFiberKg);approx(h.subsistence.workHours,R.binHours);
  assert.equal(storageCapacity(e),35);approx(storeRoom(e)-room,10);approx(ecologyTotals(e).dryKg,initial.dryKg);
  assert.ok(gather(world,h,p,'seed',2).ok);const before=storeRoom(e),seed=e.store.seed;
  assert.ok(reservePlantingSeed(world,h.id,seed).ok);approx(e.store.seed,0);approx(e.farming.wildSeedKg,seed);approx(storeRoom(e),before);balances(world);roundTrip(world);
});
test('E: sowing only in season with actual seed, land, moisture and time; harvest precedes no crop',()=>{
  const world=w({agricultureExperiment:true}),h=world.humans[0],e=world.ecology,p=e.patches[0];
  assert.equal(cultivationAccess(world,h).accessibleM2,0);assert.equal(harvestSeasonal(world,h.id,1).ok,false);
  advanceDays(world,70);
  assert.ok(p.farmM2>0&&p.cropKg>0&&e.farming.seedPlantedKg>0);
  const quote=cultivationAccess(world,h),before=serialize(world);
  assert.equal(sow(world,h.id,quote.accessibleM2+1).ok,false);assert.equal(harvestSeasonal(world,h.id,1).ok,false);assert.equal(serialize(world),before);
  advanceDays(world,140);assert.ok(world.agriculture.harvestedKg>0&&e.farming.seedRecoveredKg>0);
  advanceDays(world,66);assert.equal(p.farmM2,0);assert.equal(p.cropKg,0);assert.equal(p.cropFoodKg,0);assert.equal(e.farming.sownDay,null);
  balances(world);roundTrip(world);
});
test('E: seed release is a physical transfer and retains the original food group',()=>{
  const world=w(),h=world.humans[0],e=world.ecology,p=e.patches[0];enableMethod(world,'cultivation',h.id);
  assert.ok(gather(world,h,p,'seed',2).ok);const mass=e.store.seed;assert.ok(reservePlantingSeed(world,h.id,mass).ok);
  assert.equal(releasePlantingSeed(e,0),0);const start=ecologyTotals(e);const released=releasePlantingSeed(e,450);approx(released,.1);approx(e.store.seed,.1);approx(e.farming.seedReserveKg,mass-.1);approx(ecologyTotals(e).dryKg,start.dryKg);balances(world);roundTrip(world);
});
test('E: care obligation is charged once, declines with age, and shares actual time',()=>{
  const world=w(),child=world.humans[2];child.biology.ageAtStartYears=0;child.demography=initialDemography('unknown',false,['human:1','human:2']);
  advanceDays(world,1);const f=world.ecology.farming,hours=world.humans.map(h=>h.subsistence.careHours),demand=dailyCareDemand(ageYears(child,world.tick));
  approx(f.lastCare.demand,demand);approx(hours[0]+hours[1]+hours[2],demand);approx(hours[0],demand/2);approx(hours[1],demand/2);approx(hours[2],0);
  for(const h of world.humans)assert.ok(h.subsistence.workHours+h.subsistence.travelHours+h.subsistence.careHours<=8+1e-8);
  approx(workCapacity(world,world.humans[0]),physicalWorkCapacity(world,world.humans[0])-hours[0]);roundTrip(world);
  for(const h of world.humans.slice(0,2))dispatch(world,{type:'human.intent',id:h.id,intent:'observe'});
  advanceDays(world,1);assert.ok(f.lastCare.unmet>0);approx(f.lastCare.provided,0);approx(f.lastCare.demand,f.lastCare.unmet);roundTrip(world);
});
test('E: local willing nonparent can provide unmet care, dead/child/remote actors cannot',()=>{
  const world=w(),[a,b,c]=world.humans;const child=structuredClone(c);child.id='human:4';child.name=child.id;child.position=tileCenter(world.grid,world.cells[32]);child.biology.ageAtStartYears=1;child.demography=initialDemography('unknown',false,[a.id,b.id]);world.humans.push(child);world.population=initialPopulation(world);
  for(const h of [a,b])dispatch(world,{type:'human.intent',id:h.id,intent:'observe'});
  advanceDays(world,1);assert.ok(c.subsistence.careHours>0);assert.equal(child.subsistence.careHours,0);approx(world.ecology.farming.lastCare.unmet,0);
  assert.ok(applyExternalHazard(world,{id:c.id,cause:'accident',damage:100}).ok);advanceDays(world,1);assert.ok(world.ecology.farming.lastCare.unmet>0);roundTrip(world);
});
test('E: no rain limits crop output and fields retire at the end of season',()=>{
  const world=w({agricultureExperiment:true});world.climate.rainMmPerHour=0;advanceDays(world,365);advanceDays(world,365);advanceDays(world,365);
  const wet=w({agricultureExperiment:true});advanceDays(wet,365);advanceDays(wet,365);advanceDays(wet,365);
  assert.ok(world.agriculture.harvestedKg<wet.agriculture.harvestedKg);assert.equal(world.ecology.patches[0].farmM2,0);assert.ok(world.ecology.patches[0].waterL<wet.ecology.patches[0].waterL);balances(world);roundTrip(world);
});
test('E: split stepping and reload deterministic; old Phase D migration retains state',()=>{
  const world=w({agricultureExperiment:true,reproduction:true}),other=deserialize(serialize(world));
  advanceDays(world,300);advanceDays(other,150);const resumed=deserialize(serialize(other));advanceDays(resumed,150);assert.deepEqual(resumed,world);
  const d=createLivingWorld({refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true});advanceDays(d,20);const old=structuredClone(d);old.schemaVersion=11;delete old.regionalAgriculture;const migrated=deserialize(serialize(old));assert.deepEqual(migrated,d);advanceDays(d,20);advanceDays(migrated,20);assert.deepEqual(migrated,d);
});
test('E: malformed storage, seed, care and chronology rejected',()=>{
  const world=w({agricultureExperiment:true});advanceDays(world,70);
  for(const alter of [
    x=>x.ecology.farming.seedReserveKg+=1,
    x=>x.ecology.farming.bins++,
    x=>x.ecology.farming.wildSeedKg=x.ecology.farming.seedReserveKg+1,
    x=>x.ecology.farming.sownDay=0,
    x=>x.humans[0].subsistence.careHours=10,
    x=>x.ecology.farming.lastCare.provided=1,
    x=>x.regionalDisease=false
  ]){const bad=structuredClone(world);alter(bad);assert.throws(()=>deserialize(serialize(bad)));}
});
