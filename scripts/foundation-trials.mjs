import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {aidBalanced,validExchangeWorld} from '../src/core/exchange.mjs';
import {validInstitutionsWorld} from '../src/core/institutions.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {isAlive} from '../src/core/biology.mjs';
const [s='1',y='10',mode='on',stress='natural',size='45']=process.argv.slice(2),seed=Number(s),years=Number(y),on=mode!=='off',dry=stress==='dry',small=size==='9';
let w=createLivingWorld({...SCENARIOS.institutions,seed,regionalInstitutions:on,...(small?{tribeCount:1,foundersPerTribe:9}:{})});
const rain=w.climate.rainMmPerHour;
for(let i=0;i<years;i++){
  w.climate.rainMmPerHour=dry&&i>=1?rain*.25:rain;advanceDays(w,365);
  if(!aidBalanced(w)||!validExchangeWorld(w)||!validInstitutionsWorld(w))throw Error('Institution or exchange imbalance');
  const camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)],sum=f=>camps.reduce((n,e)=>n+f(e),0),tol=Math.max(1,w.ecology.day/7300);
  for(const e of camps){const b=ecologyBalance(e);if(Math.abs(b.dryKg)>.005*tol||Math.abs(b.nitrogenKg)>.005*tol||Math.abs(b.waterL)>.05*tol)throw Error('Physical imbalance '+JSON.stringify(b));}
  const living=w.humans.filter(isAlive).length;
  console.log(JSON.stringify({seed,mode,stress,size,year:i+1,living,births:w.population.births,deaths:w.population.deaths,aidG:sum(e=>e.aid.sentG),crossAidG:sum(e=>e.aid.crossSentG),crossBarter:Object.values(w.tribes.relations).reduce((n,r)=>n+r.trades,0)/2,requests:sum(e=>e.aid.requests),barter:sum(e=>e.exchange.transactions)/2,compacts:sum(e=>e.institution?.formed??0)/2,fulfilled:sum(e=>e.institution?.fulfilled??0)/2,vessels:sum(e=>e.technology.counts['carved-water-vessel']?.made??0),foodShortfall:sum(e=>e.metrics.shortfallDays),waterShortfall:sum(e=>e.metrics.waterShortfallDays),moves:w.valleys.moves,milestone:w.strategy.milestone?.streak??null}));
  const saved=serialize(w);w=deserialize(saved);if(saved!==serialize(w))throw Error('Save mismatch');
}
