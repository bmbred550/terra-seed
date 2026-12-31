/** v0.4.7 paired ecology/production trials. All normal starts discover methods.
 * Numbers are model outcomes, not real-world calibration. */
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {ecologyBalance,regionalFoodReport} from '../src/core/ecology.mjs';
import {expectedCropYield} from '../src/core/agriculture.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {knowledgeReport} from '../src/core/knowledge-state.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true};
function trial(label,seed,years,{refinement=true,growing=true,drought=false,observe=false}={}){
  const w=createLivingWorld({...options,regionalEcologyRefinement:refinement,seed,lifeEvents:growing,reproduction:growing});
  if(drought)w.climate.rainMmPerHour=0;
  if(observe)for(const h of w.humans)dispatch(w,{type:'human.intent',id:h.id,intent:'observe'});
  const timeline=[];let prior={travel:0,work:0,consumption:0,harvest:0,people:0};
  for(let y=1;y<=years;y++){
    advanceDays(w,365);deserialize(serialize(w));
    const e=w.ecology,m=e.metrics,f=e.farming,people=w.humans.filter(isAlive),k=knowledgeReport(w);
    const delta={travel:m.travelHours-prior.travel,work:m.labourHours-prior.work,consumption:e.ledger.consumedKg-prior.consumption,harvest:w.agriculture.harvestedKg-prior.harvest,people:m.personDays-prior.people};
    prior={travel:m.travelHours,work:m.labourHours,consumption:e.ledger.consumedKg,harvest:w.agriculture.harvestedKg,people:m.personDays};
    timeline.push({year:y,living:people.length,adults:people.filter(h=>ageYears(h,w.tick)>=18).length,births:w.population.births,deaths:w.population.deaths,holders:k.holders,discoveries:k.discoveries,shortfalls:[m.shortfallDays,m.proteinShortfallDays,m.fatShortfallDays,m.waterShortfallDays],cultivationKg:w.agriculture.harvestedKg,yearCropKg:delta.harvest,completedAreaM2:f.completedAreaM2??null,yieldPrior:refinement?expectedCropYield(e):null,plantingSeedKg:f.seedReserveKg,storedKcal:regionalFoodReport(w).storedKcal,wildSeedKg:e.patches.reduce((n,p)=>n+p.seedKg,0),wildRootKg:e.patches.reduce((n,p)=>n+p.rootKg,0),wildHerbivores:e.patches.reduce((n,p)=>n+p.herbivores,0),travelHoursPerPersonDay:delta.people?delta.travel/delta.people:0,workHoursPerPersonDay:delta.people?delta.work/delta.people:0,unmetCareHours:f.careUnmetHours});
  }
  const balance=ecologyBalance(w.ecology);
  if(Math.abs(balance.dryKg)>.005||Math.abs(balance.nitrogenKg)>.005||Math.abs(balance.waterL)>.05)throw Error('Conservation residual '+JSON.stringify(balance));
  console.log(JSON.stringify({label,seed,years,refinement,growing,timeline,deathCauses:w.population.deathsByCause,balance}));
}
const mode=process.argv[2];
if(!mode||mode==='growing')for(const seed of [1,2,20261230])trial('growing 30-year no-grant',seed,30);
if(!mode||mode==='controls'){
  for(const seed of [1,2,20261230])trial('fixed 10-year no-grant',seed,10,{growing:false});
  trial('drought control',1,3,{growing:false,drought:true});
  trial('refusal control',20261230,1,{growing:false,observe:true});
}
if(!mode||mode==='baseline')for(const seed of [1,2,20261230])trial('paired G1 baseline',seed,12,{refinement:false});

if(!mode||mode==='extended-control')trial('fixed 30-year no-grant',20261230,30,{growing:false});
