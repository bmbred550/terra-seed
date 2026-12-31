/** Deterministic fictional disease trials; no clinical or real pathogen calibration. */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {diseaseReport} from '../src/core/disease.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {tileCenter} from '../src/core/grid.mjs';
function trial(label,seed,days,options={},setup=()=>{}){
  const w=createLivingWorld({seed,refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,lifeEvents:false,...options});setup(w);
  const timeline=[];
  for(const day of [...new Set([3,7,30,365,1095,days])].filter(x=>x<=days).sort((a,b)=>a-b)){
    for(let left=day-w.ecology.day;left>0;){const jump=Math.min(365,left);advanceDays(w,jump);left-=jump;}
    timeline.push({day,living:w.humans.filter(isAlive).length,births:w.population.births,deaths:w.population.deaths,...diseaseReport(w)});
  }
  deserialize(serialize(w));const m=w.ecology.metrics;
  console.log(JSON.stringify({label,seed,days,timeline,deathCauses:w.population.deathsByCause,epidemiology:w.epidemiology,calorieShortfalls:m.shortfallDays,proteinShortfalls:m.proteinShortfallDays,fatShortfalls:m.fatShortfallDays,waterShortfalls:m.waterShortfallDays,balance:ecologyBalance(w.ecology)}));
}
for(const seed of [1,2,20261230])trial('supplied control',seed,3650);
for(const seed of [1,2,20261230])trial('demography and life events',seed,1095,{lifeEvents:true,reproduction:true});
trial('extended population',20261230,3650,{lifeEvents:true,reproduction:true});
for(const seed of [1,2,3,20261230])trial('contact outbreak',seed,30,{outbreakExperiment:true});
trial('separated contact control',20261230,30,{outbreakExperiment:true},w=>{for(let i=1;i<3;i++)w.humans[i].position=tileCenter(w.grid,{q:20+i,r:20});});
