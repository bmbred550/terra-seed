/** Seeded Phase B controls. Game model results, not physiological predictions. */
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
function trial(label,seed,days,options={},setup=()=>{}){
  const w=createLivingWorld({seed,refined:true,regionalBiology:true,lifeEvents:false,...options});setup(w);
  for(let left=days;left>0;){const jump=Math.min(365,left);advanceDays(w,jump);left-=jump;}
  deserialize(serialize(w));const m=w.ecology.metrics;
  console.log(JSON.stringify({label,seed,days,living:w.humans.filter(isAlive).length,
    health:w.humans.filter(isAlive).map(h=>h.biology.health),births:w.population.births,deaths:w.population.deaths,
    byCause:w.population.deathsByCause,calorieShortfalls:m.shortfallDays,proteinShortfalls:m.proteinShortfallDays,fatShortfalls:m.fatShortfallDays,waterShortfalls:m.waterShortfallDays,balance:ecologyBalance(w.ecology)}));
}
for(const seed of [1,2,20261230])trial('supplied control',seed,3650);
trial('no rain',1,1095,{},w=>{w.climate.rainMmPerHour=0;});
trial('no gathering',1,30,{},w=>{for(const h of w.humans)dispatch(w,{type:'human.intent',id:h.id,intent:'observe'});});
trial('voluntary births',20261230,1095,{reproduction:true});
trial('legacy accelerated life events',20261230,1095,{lifeEvents:true,reproduction:true,regionalBiology:false});
for(const seed of [1,2,20261230])trial('annualized life events enabled',seed,1095,{lifeEvents:true,reproduction:true});
trial('annualized life events extended',20261230,3650,{lifeEvents:true,reproduction:true});
