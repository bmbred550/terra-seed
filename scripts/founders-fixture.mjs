import {initialPopulation,initialDemography} from '../src/core/population.mjs';
import {initialOutlook} from '../src/core/household.mjs';
import {validCenter} from '../src/core/grid.mjs';
/** Trial fixture only: unrelated adults standing with the founders. Not a normal
 * start and not a claim about where they came from. */
export function addFounders(w,ages){
  // Nearest free valid ground to the founders, on a fixed 0.15 m search lattice.
  const spots=[];
  for(let i=0;i<20;i++)for(let j=0;j<20;j++)spots.push({x:i*.15,z:j*.15});
  spots.sort((a,b)=>Math.hypot(a.x-.6,a.z-.6)-Math.hypot(b.x-.6,b.z-.6)||a.x-b.x||a.z-b.z);
  ages.forEach((age,i)=>{
    const position=spots.find(p=>validCenter(w,p,.135)&&w.humans.every(h=>Math.hypot(h.position.x-p.x,h.position.z-p.z)>=.28));
    const h=structuredClone(w.humans[1]),id='human:'+(w.humans.length+1);
    Object.assign(h,{id,name:'Human 0'+id.split(':')[1],position:{...position},demography:initialDemography(i%2?'sperm':'gestational',true)});
    h.biology.ageAtStartYears=age;
    if(h.outlook)h.outlook=initialOutlook(w.seed,id,w.regionalLearning);
    w.humans.push(h);
  });
  const enabled=w.population.enabledReproduction;w.population=initialPopulation(w);w.population.enabledReproduction=enabled;
}
