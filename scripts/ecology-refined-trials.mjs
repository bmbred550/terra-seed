/** Seeded sustainability/drought and demographic trials of the refined mode.
 * These measure scenario behavior, not empirical carrying capacity. */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ecologyBalance,regionalFoodReport} from '../src/core/ecology.mjs';
function trial(label,seed,years,options={},setup=()=>{}){
  const w=createLivingWorld({seed,refined:true,lifeEvents:false,...options});setup(w);
  const timeline=[];
  for(let i=0;i<years;i++){
    advanceDays(w,365);const e=w.ecology,m=e.metrics;
    if(i===0||i===2||i===4||i===9||i===years-1)timeline.push({year:i+1,living:w.humans.filter(isAlive).length,fish:regionalFoodReport(w).fishCount,
      invertebrates:e.hydrology.reaches.reduce((n,r)=>n+r.invertebrates,0),campReachL:Math.round(e.hydrology.reaches[0].waterL),
      groundwaterL:Math.round(e.hydrology.groundwaterL),calorieShortfalls:m.shortfallDays,proteinShortfalls:m.proteinShortfallDays,fatShortfalls:m.fatShortfallDays,waterShortfalls:m.waterShortfallDays,
      births:w.population.births,deaths:w.population.deaths});
  }
  deserialize(serialize(w));console.log(JSON.stringify({label,seed,years,timeline,balance:ecologyBalance(w.ecology),agriculture:w.agriculture}));
}
for(const seed of [1,2,20261230])trial('wet control',seed,10);
trial('extended control',20261230,30);
trial('no rain',1,3,{},w=>{w.climate.rainMmPerHour=0;});
trial('voluntary demographic trial',20261230,3,{reproduction:true});
trial('cultivation and domestication trial',20261230,3,{agricultureExperiment:true});
