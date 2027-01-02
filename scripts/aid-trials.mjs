import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {aidBalanced} from '../src/core/exchange.mjs';
import {isAlive} from '../src/core/biology.mjs';
const seed=Number(process.argv[2]??1),years=Number(process.argv[3]??1),on=process.argv[4]!=='off',dry=process.argv[5]==='dry';
let w=createLivingWorld({...SCENARIOS.aid,seed,regionalAid:on});
const result=[],rain=w.climate.rainMmPerHour;
for(let i=0;i<years;i++){
  w.climate.rainMmPerHour=dry&&i>=1?rain*.25:rain;
  advanceDays(w,365);
  if(!aidBalanced(w))throw new Error('Aid ledger mismatch');
  const camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)],sum=f=>camps.reduce((n,e)=>n+f(e),0);
  result.push({year:i+1,living:w.humans.filter(isAlive).length,aidG:sum(e=>e.aid?.sentG??0),foodShortfallDays:sum(e=>e.metrics.shortfallDays),moves:w.valleys.moves});
  const s=serialize(w);w=deserialize(s);if(s!==serialize(w))throw new Error('Save mismatch');
}
console.log(JSON.stringify({seed,years,on,dry,result}));
