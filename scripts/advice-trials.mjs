/** v0.7.0: what a player who keeps repeating one piece of advice brings about, good
 * or bad. One suggestion a month to the largest camp. `silent` is the comparison.
 * Usage: node scripts/advice-trials.mjs <silent|store|stay|move|scout|mixed> [seed] [years] */
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {campOverview} from '../src/core/valleys.mjs';
const [policy='silent',seed='1',years='60']=process.argv.slice(2),POLICIES=['silent','store','stay','move','scout','mixed'];
if(!POLICIES.includes(policy))throw Error('Unknown policy. Known: '+POLICIES.join(', '));
const flags=['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','reproduction','community'];
let w=createLivingWorld({seed:Number(seed),...Object.fromEntries(flags.map(f=>[f,true]))});
const first=new Set(w.humans.map(h=>h.id)),grand=new Set(),trust=[];let extinct=null;
const mean=()=>{const l=w.humans.filter(isAlive);return l.length?+(l.reduce((n,h)=>n+h.advice.trust,0)/l.length).toFixed(2):null;};
for(let y=1;y<=Number(years);y++){
  for(let m=0;m<12;m++){
    if(policy!=='silent'){
      const camp=campOverview(w).reduce((a,b)=>b.people>a.people?b:a).n,topic=policy==='mixed'?['scout','store','move','store'][m%4]:policy,side=Math.floor(m/2)%2?-1:1;
      dispatch(w,{type:'advice.suggest',valley:camp,topic,...(topic==='scout'||topic==='move'?{side}:{})});
    }
    advanceDays(w,m===11?35:30);
  }
  w=deserialize(serialize(w));
  for(const h of w.humans)if(h.demography.parentIds.length&&!h.demography.parentIds.some(id=>first.has(id)))grand.add(h.id);
  if(y%10===0)trust.push(mean());if(!w.humans.some(isAlive)){extinct=y;break;}
}
console.log(JSON.stringify({policy,seed:Number(seed),node:process.version,living:w.humans.filter(isAlive).length,grandchildren:grand.size,extinct,births:w.population.births,deaths:w.population.deathsByCause,trustEvery10Years:trust,answers:w.advice.counts,moved:w.valleys.moves,visits:w.valleys.visits,camps:campOverview(w).filter(c=>c.people).map(c=>[c.n,c.people])}));
