import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {isAlive} from '../src/core/biology.mjs';
const seed=Number(process.argv[2]??1),years=Number(process.argv[3]??2),on=process.argv[4]!=='off',dry=process.argv[5]==='dry';
let w=createLivingWorld({...SCENARIOS.resilience,seed,regionalResilience:on});
const rain=w.climate.rainMmPerHour,results=[];
for(let y=1;y<=years;y++){
  w.climate.rainMmPerHour=dry&&y>=2?rain*.25:rain;
  advanceDays(w,365);
  const camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)],sum=f=>camps.reduce((n,e)=>n+f(e),0);
  for(const e of camps){
    const b=ecologyBalance(e),tol=Math.max(1,e.day/7300);
    if(Math.abs(b.dryKg)>.005*tol||Math.abs(b.nitrogenKg)>.005*tol||Math.abs(b.waterL)>.05*tol)throw new Error('Ledger drift '+JSON.stringify(b));
  }
  results.push({year:y,living:w.humans.filter(isAlive).length,births:w.population.births,deaths:w.population.deathsByCause,waterShortfallDays:sum(e=>e.metrics.waterShortfallDays),foodShortfallDays:sum(e=>e.metrics.shortfallDays),downstreamL:sum(e=>e.resilience?.carriedL??0),waterDepartures:sum(e=>e.resilience?.waterDepartures??0),moves:w.valleys.moves});
  const s=serialize(w);w=deserialize(s);if(serialize(w)!==s)throw new Error('Save mismatch');
}
console.log(JSON.stringify({seed,years,on,dry,results}));
