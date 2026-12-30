/** Reproducible, uncalibrated scenario trials and isolated index measurement. */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {ecologyBalance,regionalFoodReport} from '../src/core/ecology.mjs';
import {liveSpatialIndex} from '../src/core/population.mjs';
import {isAlive} from '../src/core/biology.mjs';

function run(label,options,years,setup=()=>{}){
  const start=performance.now(),w=createLivingWorld(options);setup(w);
  const history=[];
  for(let i=0;i<years;i++){
    advanceDays(w,365);
    const e=w.ecology;
    history.push({year:i+1,alive:w.humans.filter(isAlive).length,
      seedKg:Math.round(e.patches.reduce((n,p)=>n+p.seedKg,0)),rootKg:Math.round(e.patches.reduce((n,p)=>n+p.rootKg,0)),
      herbivores:e.patches.reduce((n,p)=>n+p.herbivores,0),calorieShortfalls:e.metrics.shortfallDays,
      proteinShortfalls:e.metrics.proteinShortfallDays,fatShortfalls:e.metrics.fatShortfallDays,waterShortfalls:e.metrics.waterShortfallDays});
  }
  deserialize(serialize(w));
  console.log(JSON.stringify({label,seed:w.seed,history,report:regionalFoodReport(w),population:w.population,agriculture:w.agriculture,
    balance:ecologyBalance(w.ecology),saveBytes:Buffer.byteLength(serialize(w)),elapsedMs:Math.round(performance.now()-start)}));
}
for(const seed of [20261230,1,44])run('sustainability-control',{seed,lifeEvents:false},10);
run('drought',{lifeEvents:false},4,w=>{w.climate.rainMmPerHour=0;});
run('voluntary-population',{lifeEvents:false,reproduction:true},3);
run('farming-experiment',{lifeEvents:false,agricultureExperiment:true},1);
for(const count of [100,1000,10000]){
  const humans=Array.from({length:count},(_,i)=>({id:'human:'+(i+1),position:{x:i%100,z:Math.floor(i/100)},biology:{status:'alive'}}));
  const a=performance.now(),idx=liveSpatialIndex({humans}),b=performance.now();
  let matches=0;for(let i=0;i<1000;i++)matches+=idx.near(humans[i%count].position,2.2).length;
  console.log(JSON.stringify({indexOnly:true,count,buildMs:+(b-a).toFixed(3),queries:1000,queryMs:+(performance.now()-b).toFixed(3),matches}));
}
