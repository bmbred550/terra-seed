/** v0.4.8 Phase F paired demographic trials. Model outcomes, not real-world
 * calibration. Usage: node scripts/household-trials.mjs [group] [seed] */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {initialPopulation,initialDemography} from '../src/core/population.mjs';
import {childOutlook,initialOutlook} from '../src/core/household.mjs';
import {validCenter} from '../src/core/grid.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true};
/** Trial fixture only: unrelated adults standing with the founders. Not a normal
 * start and not a claim about where they came from. */
function addFounders(w,ages){
  // Nearest free valid ground to the founders, on a fixed 0.15 m search lattice.
  const spots=[];
  for(let i=0;i<20;i++)for(let j=0;j<20;j++)spots.push({x:i*.15,z:j*.15});
  spots.sort((a,b)=>Math.hypot(a.x-.6,a.z-.6)-Math.hypot(b.x-.6,b.z-.6)||a.x-b.x||a.z-b.z);
  ages.forEach((age,i)=>{
    const position=spots.find(p=>validCenter(w,p,.135)&&w.humans.every(h=>Math.hypot(h.position.x-p.x,h.position.z-p.z)>=.28));
    const h=structuredClone(w.humans[1]),id='human:'+(w.humans.length+1);
    Object.assign(h,{id,name:'Human 0'+id.split(':')[1],position:{...position},demography:initialDemography(i%2?'sperm':'gestational',true)});
    h.biology.ageAtStartYears=age;
    if(h.outlook)h.outlook=initialOutlook(w.seed,id);
    w.humans.push(h);
  });
  const enabled=w.population.enabledReproduction;w.population=initialPopulation(w);w.population.enabledReproduction=enabled;
}
export function trial(label,seed,years,{demography=true,growing=true,founders=[],dryDays=0,outbreak=false}={}){
  const w=createLivingWorld({...options,regionalDemography:demography,seed,lifeEvents:growing,reproduction:growing,outbreakExperiment:outbreak});
  if(founders.length)addFounders(w,founders);
  const timeline=[];let extinct=null,grandchildren=0;const founderIds=new Set(w.humans.map(h=>h.id)),seen=new Set();
  for(let y=1;y<=years;y++){
    for(let left=365;left;){const n=Math.min(30,left),rain=w.climate.rainMmPerHour;
      // Stress case: no rain from midsummer of year 8 for the given time.
      if(y===8&&365-left>=150&&365-left<150+dryDays)w.climate.rainMmPerHour=0;
      advanceDays(w,n);w.climate.rainMmPerHour=rain;left-=n;for(const h of w.humans)if(!seen.has(h.id)&&h.demography.parentIds.length&&!h.demography.parentIds.some(id=>founderIds.has(id))){grandchildren++;seen.add(h.id);}}
    deserialize(serialize(w));
    const people=w.humans.filter(isAlive),age=h=>ageYears(h,w.tick),m=w.ecology.metrics,p=w.population;
    if(!people.length&&extinct===null)extinct=y;
    const outlook=demography?people.filter(h=>age(h)>=18).map(h=>{const o=childOutlook(w,h);return [h.id,+(o.workSecurity??0).toFixed(2),+(o.landSecurity??0).toFixed(2),+o.needed.toFixed(2),o.reason];}):undefined;
    timeline.push({year:y,living:people.length,adults:people.filter(h=>age(h)>=18).length,youths:people.filter(h=>age(h)>=10&&age(h)<18).length,births:p.births,deaths:p.deaths,shortfalls:[m.shortfallDays,m.proteinShortfallDays,m.fatShortfallDays,m.waterShortfallDays],unmetCareHours:Math.round(w.ecology.farming.careUnmetHours),cropKg:Math.round(w.agriculture.harvestedKg),outlook});
    if(extinct!==null)break;
  }
  const balance=ecologyBalance(w.ecology);
  if(Math.abs(balance.dryKg)>.005||Math.abs(balance.nitrogenKg)>.005||Math.abs(balance.waterL)>.05)throw Error('Conservation residual '+JSON.stringify(balance));
  console.log(JSON.stringify({label,seed,years,demography,growing,founders,dryDays,outbreak,extinctByYear:extinct,living:timeline.at(-1).living,peak:Math.max(...timeline.map(t=>t.living)),starvationDeaths:w.population.deathsByCause.starvation??0,grandchildren,deathCauses:w.population.deathsByCause,balance,timeline}));
}
const [mode,only]=process.argv.slice(2),seeds=only?[Number(only)]:[1,2,20261230],unrelated=[19,22,24,27,30,33];
if(!mode||mode==='growing')for(const s of seeds)trial('phase F 30-year',s,30);
if(!mode||mode==='baseline')for(const s of seeds)trial('v0.4.7 rules 30-year',s,30,{demography:false});
if(!mode||mode==='control')trial('phase F fixed population 30-year',20261230,30,{growing:false});
if(!mode||mode==='stress')for(const s of seeds)for(const demography of [false,true]){
  trial('dry summer year 8, 12-year',s,12,{demography,dryDays:120});
  trial('contact illness at start, 12-year',s,12,{demography,outbreak:true});
}
if(mode==='founders')for(const s of seeds)trial('phase F nine founders 60-year',s,60,{founders:unrelated});
if(mode==='founders-baseline')for(const s of seeds)trial('v0.4.7 rules nine founders 60-year',s,60,{demography:false,founders:unrelated});
