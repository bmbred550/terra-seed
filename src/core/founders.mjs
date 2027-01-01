import {foundValley} from './valleys.mjs';
import {foundTribe,TRIBE_RULES} from './tribes.mjs';
import {initialNeeds} from './survival.mjs';
/** Who a new world starts with. The default three share one possible mother, so
 * their children are all siblings or half siblings and the line ends there. Nine
 * unrelated adults of mixed age, four women and five men, make later generations
 * possible without promising them. */
import {hypot} from './dmath.mjs';
import {initialPopulation,initialDemography} from './population.mjs';
import {initialOutlook} from './household.mjs';
import {initialAdvice} from './advice.mjs';
import {validCenter} from './grid.mjs';
export const COMMUNITY_AGES=Object.freeze([19,22,24,27,30,33]);
/** Adds unrelated adults to a world that has not started yet, women and men in
 * turn. Used once at creation, by new worlds and trials; never during play. */
export function addFounders(w,ages=COMMUNITY_AGES){
  if(w.tick!==0||!w.population||w.tribes?.groups.length||!Array.isArray(ages)||!ages.every(a=>Number.isFinite(a)&&a>=18&&a<=80))throw new RangeError('Founders join only a new regional world, as adults');
  // Nearest free valid ground to the founders, on a fixed 0.15 m search lattice.
  const spots=[];
  for(let i=0;i<20;i++)for(let j=0;j<20;j++)spots.push({x:i*.15,z:j*.15});
  spots.sort((a,b)=>hypot(a.x-.6,a.z-.6)-hypot(b.x-.6,b.z-.6)||a.x-b.x||a.z-b.z);
  const places=[];
  for(const p of spots)if(places.length<ages.length&&validCenter(w,p,.135)&&[...w.humans.map(h=>h.position),...places].every(o=>hypot(o.x-p.x,o.z-p.z)>=.28))places.push(p);
  if(places.length<ages.length)throw new RangeError('No room for that many founders');
  ages.forEach((age,i)=>{
    const h=structuredClone(w.humans[1]),n=w.humans.length+1,id='human:'+n;
    Object.assign(h,{id,name:'Human '+String(n).padStart(2,'0'),position:{...places[i]},demography:initialDemography(i%2?'sperm':'gestational',true)});
    h.biology.ageAtStartYears=age;
    if(h.outlook)h.outlook=initialOutlook(w.seed,id,w.regionalLearning);
    if(h.advice)h.advice=initialAdvice(w.seed,id);
    w.humans.push(h);
  });
  const enabled=w.population.enabledReproduction;w.population=initialPopulation(w);w.population.enabledReproduction=enabled;
}

/** Configurable independent founding communities. Each begins with unrelated
 * adults, the same physical starting rules, and no remote observations. */
export function addTribalFounders(w,count,size){
  if(w.tick!==0||!w.regionalTribes||w.humans.length!==3||!Number.isSafeInteger(count)||count<1||count>TRIBE_RULES.maxFoundingTribes||!Number.isSafeInteger(size)||size<TRIBE_RULES.minFounders||size>TRIBE_RULES.maxFounders)throw new RangeError('Invalid founding populations');
  for(const [i,h] of w.humans.entries()){h.biology.ageAtStartYears=20+i*15;h.biology.ageReferenceTick=0;}
  addFounders(w,Array.from({length:size-3},(_,i)=>19+i%17));
  const template=w.humans.map(h=>structuredClone(h));
  foundTribe(w,0,w.humans);
  for(let i=1;i<count;i++){
    const n=(i%2?1:-1)*Math.ceil(i/2)*TRIBE_RULES.foundingSpacing,clanId='clan:'+(i+1);
    const people=template.map((original,j)=>{
      const h=structuredClone(original),id='human:'+(i*size+j+1);
      Object.assign(h,{id,name:'Human '+String(i*size+j+1).padStart(2,'0'),clanId,valley:n,needs:initialNeeds(id),outlook:initialOutlook(w.seed,id,true)});
      if(h.advice)h.advice=initialAdvice(w.seed,id);
      return h;
    });
    w.clans.push({id:clanId,name:'Founding clan '+(i+1)});
    foundValley(w,n,people[0]);foundTribe(w,n,people);w.humans.push(...people);
  }
  const enabled=w.population.enabledReproduction;w.population=initialPopulation(w);w.population.enabledReproduction=enabled;
}
