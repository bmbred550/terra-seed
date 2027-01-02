/** Long comparison worlds for v0.15.0: node scripts/rebalance-trials.mjs seed years scenario silent|player
 * `scenario` is a key of SCENARIOS. The scripted player proposes what the council panel
 * suggests, and every other month asks for trade until that goal is met. Diagnostics only. */
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {recommendStrategy,strategyReport,playerAffiliation} from '../src/core/strategy.mjs';
import {viewValley} from '../src/core/valleys.mjs';
import {localInfluence} from '../src/core/tribes.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {isAlive} from '../src/core/biology.mjs';
const [seed,years]=[Number(process.argv[2]??1),Number(process.argv[3]??10)],scenario=process.argv[4]??'peoples',player=process.argv[5]==='player';
if(!SCENARIOS[scenario]||!Number.isSafeInteger(seed)||!Number.isSafeInteger(years)||years<1)throw new Error('Invalid arguments');
let w=createLivingWorld({...SCENARIOS[scenario],seed});
const camps=()=>[w.ecology,...w.valleys.list.map(v=>v.ecology)],sum=f=>camps().reduce((n,e)=>n+f(e),0),living=[];
const propose=()=>{const tribe=playerAffiliation(w),r=strategyReport(w),asked=r.deals===0||!r.collectiveGoal;
  for(const n of new Set(w.humans.filter(h=>isAlive(h)&&h.tribeId===tribe).map(h=>h.valley))){
    const local=viewValley(w,n),id=localInfluence(local,local.humans).find(x=>x.tribeId===tribe)?.id;
    const wanted=recommendStrategy(local,local.humans.find(h=>h.id===id));
    dispatch(w,{type:'governance.propose',valley:n,policy:asked&&wanted==='seasonal'&&Math.floor(w.ecology.day/30)%2?'outreach':wanted});
  }};
for(let y=1;y<=years;y++){
  for(let m=0;m<12;m++){if(player)propose();advanceDays(w,m===11?35:30);}
  living.push(w.humans.filter(isAlive).length);
  for(const e of camps()){const b=ecologyBalance(e),age=Math.max(1,e.day/7300);if(Math.abs(b.dryKg)>.005*age||Math.abs(b.nitrogenKg)>.005*age||Math.abs(b.waterL)>.05*age)throw new Error('Resources do not add up '+JSON.stringify(b));}
  const s=serialize(w);w=deserialize(s);if(serialize(w)!==s)throw new Error('Save and load differ');
  if(!living.at(-1))break;
}
const groups=new Map();for(const h of w.humans)if(isAlive(h))groups.set(h.tribeId,(groups.get(h.tribeId)??0)+1);
console.log(JSON.stringify({seed,years,scenario,player,node:process.version,living:years<=12?living:living.filter((_,i)=>i===0||i%5===4),births:w.population.births,deaths:w.population.deathsByCause,hungryPersonDays:sum(e=>e.metrics.shortfallDays),
  tribes:Object.fromEntries(groups),camps:new Set(w.humans.filter(isAlive).map(h=>h.valley)).size,
  ...(w.governanceMode?{councils:sum(e=>e.governance.meetings),agreed:sum(e=>e.governance.accepted)}:{}),
  ...(w.strategy?{secureYears:w.strategy.secureYears,wonOnDay:w.strategy.victoryDay,enacted:w.strategy.enacted,report:(({people,children,methods,deals,lastYear})=>({people,children,methods,deals,lastYear}))(strategyReport(w))}:{})}));
