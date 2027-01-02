import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {aidBalanced} from '../src/core/exchange.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {isAlive} from '../src/core/biology.mjs';
const seed=Number(process.argv[2]??1),years=Number(process.argv[3]??3),on=process.argv[4]!=='off',dry=process.argv[5]==='dry';
let w=createLivingWorld({...SCENARIOS.cooperation,seed,regionalCooperation:on});
const result=[],rain=w.climate.rainMmPerHour;
for(let i=0;i<years;i++){
  w.climate.rainMmPerHour=dry&&i>=1?rain*.25:rain;advanceDays(w,365);
  if(!aidBalanced(w))throw new Error('Aid ledger mismatch');
  const camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)],sum=f=>camps.reduce((n,e)=>n+f(e),0);
  for(const e of camps){const b=ecologyBalance(e);if(Math.abs(b.dryKg)>.005||Math.abs(b.nitrogenKg)>.005||Math.abs(b.waterL)>.05)throw Error('Physical imbalance '+JSON.stringify(b));}
  result.push({year:i+1,living:w.humans.filter(isAlive).length,aidG:sum(e=>e.aid.sentG),crossAidG:sum(e=>e.aid.crossSentG??0),requests:sum(e=>e.aid.requests??0),baskets:sum(e=>e.technology.counts['carrying-basket']?.made??0),foodShortfallDays:sum(e=>e.metrics.shortfallDays),waterShortfallDays:sum(e=>e.metrics.waterShortfallDays),moves:w.valleys.moves});
  const s=serialize(w);w=deserialize(s);if(s!==serialize(w))throw new Error('Save mismatch');
}
console.log(JSON.stringify({seed,years,on,dry,result}));
