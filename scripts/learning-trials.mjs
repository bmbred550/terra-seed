/** v0.4.9 Phase G2 paired trials: the same seeds with Phase F rules and with the
 * expanded skill and knowledge rules. Model outcomes, not real-world calibration.
 * Usage: node scripts/learning-trials.mjs [growing|founders|loss] [seed] */
import {createLivingWorld,advanceDays,serialize,deserialize,applyExternalHazard} from '../src/core/world.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {methodOverview,effectiveSkillHours,methodsIn} from '../src/core/knowledge-state.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {addFounders} from './founders-fixture.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true};
function trial(label,seed,years,learning,{founders=[],loseAt=null}={}){
  const w=createLivingWorld({...options,regionalLearning:learning,seed,lifeEvents:loseAt===null,reproduction:loseAt===null});
  if(founders.length)addFounders(w,founders);
  const timeline=[],founderIds=new Set(w.humans.map(h=>h.id)),third=new Set();let lost=null;
  for(let y=1;y<=years;y++){
    advanceDays(w,365);deserialize(serialize(w));
    for(const h of w.humans)if(h.demography.parentIds.length&&!h.demography.parentIds.some(id=>founderIds.has(id)))third.add(h.id);
    const e=w.ecology,f=e.farming,m=e.metrics;
    if(y===loseAt){
      // The most practised weaver dies in an accident; everyone else carries on.
      const best=w.humans.filter(isAlive).sort((a,b)=>effectiveSkillHours(w,b,'woven-storage')-effectiveSkillHours(w,a,'woven-storage'))[0];
      if(!applyExternalHazard(w,{id:best.id,cause:'accident',damage:100}).ok)throw Error('No weaver');lost=best.id;
    }
    timeline.push({year:y,living:w.humans.filter(isAlive).length,methods:Object.fromEntries(methodOverview(w).map(o=>[o.id,[o.holders,o.teachers]])),bins:f.bins,pits:f.pits,wildFoodKg:Math.round(e.patches.reduce((n,p)=>n+p.seedKg+p.rootKg,0)),cropKg:Math.round(w.agriculture.harvestedKg),completedYieldKgHa:f.completedAreaM2?Math.round(f.completedHarvestKg/f.completedAreaM2*10000):null,
      harvestedKg:Math.round(e.ledger.harvestedKg),spoiledKg:Math.round(e.ledger.spoiledKg),workHoursPerPersonDay:+((m.labourHours+m.travelHours)/m.personDays).toFixed(3),shortfalls:[m.shortfallDays,m.proteinShortfallDays,m.fatShortfallDays,m.waterShortfallDays]});
    if(!w.humans.some(isAlive))break;
  }
  const balance=ecologyBalance(w.ecology);
  if(Math.abs(balance.dryKg)>.005||Math.abs(balance.nitrogenKg)>.005||Math.abs(balance.waterL)>.05)throw Error('Conservation residual '+JSON.stringify(balance));
  console.log(JSON.stringify({label,seed,learning,years,lost,births:w.population.births,grandchildren:third.size,peak:Math.max(...timeline.map(t=>t.living)),deaths:w.population.deathsByCause,discoveries:w.knowledge.discoveries,transmissions:w.knowledge.transmissions,craftTrials:w.knowledge.craftTrials,instructionHours:w.knowledge.instructionHours,
    skills:w.humans.filter(isAlive).map(h=>[h.id,Object.fromEntries(methodsIn(w).map(id=>[id,Math.round(effectiveSkillHours(w,h,id))]))]),balance,final:timeline.at(-1),timeline}));
}
const [mode,only]=process.argv.slice(2),seeds=only?[Number(only)]:[1,2,20261230];
if(mode&&!['growing','founders','loss'].includes(mode))throw Error('Unknown group '+mode);
for(const seed of seeds)for(const learning of [false,true]){
  if(!mode||mode==='growing')trial('three founders 30-year',seed,30,learning);
  if(mode==='founders')trial('nine founders 60-year',seed,60,learning,{founders:[19,22,24,27,30,33]});
  if(!mode||mode==='loss')trial('most practised weaver dies in year 6, fixed population 15-year',seed,15,learning,{loseAt:6});
}
