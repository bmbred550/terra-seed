/** Offline oracle only: checks a candidate's observed annual stock-change
 * estimate against the actual protected food stock on the same matched patches.
 * No oracle value enters the simulated world. Demand-limited harvest plus stock
 * change is net realized yield, not a counterfactual carrying capacity. */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {FOOD_TYPES,SMALL_ANIMAL_EDIBLE_DRY_KG,ecologyBalance} from '../src/core/ecology.mjs';
import {YIELD_RULES as R} from '../src/core/food-forecast.mjs';
import {isAlive} from '../src/core/biology.mjs';
const seed=Number(process.argv[2]??2),years=Number(process.argv[3]??10);
if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(years)||years<1)throw Error('Invalid oracle options');
const options=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','regionalBalance','regionalContact','regionalYield','community','reproduction'].map(k=>[k,true]));
let w=createLivingWorld({...options,seed});
const sites=()=>[[0,w.ecology],...w.valleys.list.map(v=>[v.n,v.ecology])];
const actual=p=>Math.max(0,p.seedKg-p.landM2*.0001)*FOOD_TYPES.seed.kcal+p.rootKg*FOOD_TYPES.root.kcal+Math.max(0,p.herbivores-Math.floor(p.landM2/2500))*SMALL_ANIMAL_EDIBLE_DRY_KG*FOOD_TYPES.meat.kcal;
const start=new Map(),rows=[];let settledWindows=0,eligibleWindows=0;
for(let day=1;day<=years*365;day++){
 const before=new Map(sites().map(([n,e])=>[n,{elapsed:e.yieldEvidence.elapsed,observed:e.yieldEvidence.start}]));
 advanceDays(w,1);
 for(const [n,e] of sites()){
  const prev=before.get(n),y=e.yieldEvidence;
  if(y.elapsed===0){start.delete(n);continue;}
  if(y.elapsed!==1)continue;
  if(prev?.elapsed===R.yearDays&&start.has(n)){
   settledWindows++;
   const t=start.get(n);let delta=0,area=0;
   for(const p of e.patches){
    const a=prev.observed[p.id],b=y.start[p.id];
    if(!a||!b||Math.abs(b.day-a.day-R.yearDays)>R.maxSeasonOffset||!t.has(p.id))continue;
    delta+=actual(p)-t.get(p.id);area+=p.landM2;
   }
   if(y.last){eligibleWindows++;rows.push({day,n,coverage:y.last.coverage,observedDelta:y.last.observedDeltaKcal,actualDelta:delta,observedNet:y.last.kcal,actualNet:Math.max(0,y.last.harvestKcal+delta)});}
  }
  start.set(n,new Map(e.patches.map(p=>[p.id,actual(p)])));
 }
 if(day%365===0)w=deserialize(serialize(w));
}
for(const [,e] of sites()){const b=ecologyBalance(e);if(Math.abs(b.dryKg)>.005||Math.abs(b.nitrogenKg)>.005||Math.abs(b.waterL)>.05)throw Error('Conservation residual '+JSON.stringify(b));}
console.log(JSON.stringify({seed,years,settledWindows,eligibleWindows,surveyVisits:sites().reduce((n,[,e])=>n+e.metrics.yieldSurveyVisits,0),rows,living:w.humans.filter(isAlive).length}));
