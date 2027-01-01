/** Real world trials: seed, years, initial groups, adults/group.
 * Annual snapshots are diagnostic only, never fed back into gameplay. */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {tribeReport} from '../src/core/tribes.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {stoneBalance} from '../src/core/technology-state.mjs';
const [seed=2,years=60,count=5,size=20]=process.argv.slice(2).map(Number);
if(![seed,years,count,size].every(Number.isSafeInteger)||years<1)throw Error('Invalid arguments');
const flags=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalBalance','regionalContact','regionalTechnology','regionalInvention','regionalTribes','reproduction'].map(k=>[k,true]));
let w=createLivingWorld({...flags,seed,tribeCount:count,foundersPerTribe:size}),peak=count*size,annual=[];
for(let year=1;year<=years;year++){
  for(let month=0;month<12;month++){advanceDays(w,month===11?35:30);peak=Math.max(peak,w.population.founders+w.population.births-w.population.deaths);}
  const camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)];
  for(const e of camps){
    const b=ecologyBalance(e),age=Math.max(1,e.day/7300);
    if(Math.abs(b.dryKg)>.005*age||Math.abs(b.nitrogenKg)>.005*age||Math.abs(b.waterL)>.05*age||stoneBalance(e.technology)!==0)throw Error('Ledger mismatch '+JSON.stringify(b));
  }
  const s=serialize(w);w=deserialize(s);if(serialize(w)!==s)throw Error('Replay mismatch');
  const r=tribeReport(w),sum=k=>camps.reduce((n,e)=>n+e.metrics[k],0);
  const snapshot={year,living:w.population.founders+w.population.births-w.population.deaths,births:w.population.births,deaths:w.population.deaths,active:r.active,totalGroups:r.groups.length,splits:r.groups.filter(g=>g.parent!==null).length,merged:r.groups.filter(g=>g.successor!==null).length,extinct:r.groups.filter(g=>g.endedDay!==null&&g.successor===null).length,relations:r.relations.length,encounters:r.relations.reduce((n,e)=>n+e.encounters,0)/2,lessons:r.relations.reduce((n,e)=>n+e.lessons,0),trades:r.relations.reduce((n,e)=>n+e.trades,0)/2,visits:w.valleys.visits,moves:w.valleys.moves,occupied:new Set(r.groups.flatMap(g=>g.valleys)).size,discoveredValleys:camps.length,foodShortfall:sum('shortfallDays'),waterShortfall:sum('waterShortfallDays'),fatShortfall:sum('fatShortfallDays'),methods:r.groups.map(g=>[g.id,g.people,g.methods.length,g.influence.length])};
  annual.push(snapshot);if(year%5===0||year===1||year===years||snapshot.living===0)console.error(JSON.stringify(snapshot));
  if(!snapshot.living)break;
}
console.log(JSON.stringify({seed,years,count,size,node:process.version,peak,deaths:w.population.deathsByCause,final:annual.at(-1),annual}));
