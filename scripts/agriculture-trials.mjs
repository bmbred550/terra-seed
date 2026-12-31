/** Reproduce the Phase D starvation bottleneck and test independently controlled
 * Phase E farm/food/care fixtures. Game assumptions, not field calibration. */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {physicalWorkCapacity,workCapacity} from '../src/core/subsistence.mjs';
import {ecologyBalance,regionalFoodReport} from '../src/core/ecology.mjs';
import {storageCapacity} from '../src/core/farm-state.mjs';
import {initialPopulation,initialDemography} from '../src/core/population.mjs';
import {tileCenter} from '../src/core/grid.mjs';
const config={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true};
const round=n=>Math.round(n*1000)/1000;
function snapshot(w){
  const people=w.humans.filter(isAlive),e=w.ecology,f=e.farming,ages=people.map(h=>ageYears(h,w.tick)),p=e.patches[0];
  return {day:e.day,living:people.length,children:ages.filter(a=>a<18).length,adults:ages.filter(a=>a>=18).length,births:w.population.births,deaths:w.population.deaths,
    workHours:round(people.reduce((n,h)=>n+h.subsistence.workHours,0)),travelHours:round(people.reduce((n,h)=>n+h.subsistence.travelHours,0)),physicalWorkCapacity:round(people.reduce((n,h)=>n+physicalWorkCapacity(w,h),0)),availableWork:round(people.reduce((n,h)=>n+workCapacity(w,h),0)),
    care:f?.lastCare??null,storedKg:round(Object.values(e.store).reduce((a,b)=>a+b,0)),seedReserveKg:round(f?.seedReserveKg??0),storeCapacityKg:storageCapacity(e),sownM2:round(p.farmM2),cropHarvestKg:round(w.agriculture.harvestedKg),cropLostKg:round(f?.cropLostKg??0),wildSeedKg:round(e.patches.reduce((n,p)=>n+p.seedKg,0)),wildRootKg:round(e.patches.reduce((n,p)=>n+p.rootKg,0)),homeSoilWaterL:round(p.waterL),homeSoilNkg:round(p.soilNkg),
    energyDemandKcal:round(e.lastDay?.energyDemandKcal??0),energyIntakeKcal:round(e.lastDay?.energyIntakeKcal??0),shortfallPD:e.metrics.shortfallDays,proteinShortfallPD:e.metrics.proteinShortfallDays,fatShortfallPD:e.metrics.fatShortfallDays,waterShortfallPD:e.metrics.waterShortfallDays};
}
function trial(label,seed,days,options={},setup=()=>{}){
  const w=createLivingWorld({...config,seed,lifeEvents:false,...options});setup(w);const timeline=[];
  for(let left=days;left>0;){const jump=Math.min(365,left);advanceDays(w,jump);timeline.push(snapshot(w));left-=jump;}
  deserialize(serialize(w));
  const balance=ecologyBalance(w.ecology);
  if(Math.abs(balance.dryKg)>.005||Math.abs(balance.nitrogenKg)>.005||Math.abs(balance.waterL)>.05)throw new Error('Conservation error '+JSON.stringify(balance));
  console.log(JSON.stringify({label,seed,days,timeline,deathCauses:w.population.deathsByCause,agriculture:w.agriculture,farming:w.ecology.farming,food:regionalFoodReport(w),balance}));
}
trial('Phase D baseline',20261230,3650,{regionalAgriculture:false,reproduction:true,lifeEvents:true});
for(const seed of [1,2,20261230])trial('E supplied control',seed,3650);
for(const seed of [1,2,20261230])trial('E growing clan no methods',seed,3650,{reproduction:true,lifeEvents:true});
for(const seed of [1,2,20261230])trial('E growing experimental farm',seed,3650,{agricultureExperiment:true,reproduction:true,lifeEvents:true});
trial('E extended farm',20261230,10950,{agricultureExperiment:true,reproduction:true,lifeEvents:true});
trial('E drought farm',1,1095,{agricultureExperiment:true},w=>{w.climate.rainMmPerHour=0;});
// Independently initialized adult group; not descendants of the three founders.
trial('E 12 adults fixed',20261230,1095,{agricultureExperiment:true},w=>{
  const template=structuredClone(w.humans[2]);
  w.humans=Array.from({length:12},(_,i)=>{
    const h=structuredClone(template);h.id='human:'+(i+1);h.name=h.id;h.position=tileCenter(w.grid,w.cells[32+i]);h.demography=initialDemography();h.biology.ageAtStartYears=25+i%4;return h;
  });w.population=initialPopulation(w);
});
