/** Repeatable G8 experiment; no oracle is fed into gameplay.
 * node scripts/technology-trials.mjs SEED YEARS [invention|tech|base] [normal|drought|cold] [3|9|15|30]
 */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {addFounders} from '../src/core/founders.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {technologyIds,GENERATED_IDS,stoneBalance} from '../src/core/technology-state.mjs';
import {methodsIn} from '../src/core/knowledge-state.mjs';
const [seedText='2',yearsText='60',mode='tech',scenario='normal',sizeText='9']=process.argv.slice(2),seed=Number(seedText),years=Number(yearsText),size=Number(sizeText);
if(!Number.isSafeInteger(seed)||seed<0||!Number.isSafeInteger(years)||years<1||!['invention','tech','base'].includes(mode)||!['normal','drought','cold'].includes(scenario)||![3,9,15,30].includes(size))throw Error('Invalid trial arguments');
const flags=['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','regionalBalance','regionalContact','reproduction'];
let w=createLivingWorld({seed,community:size===9,regionalTechnology:mode!=='base',regionalInvention:mode==='invention',...Object.fromEntries(flags.map(k=>[k,true]))});
if(size>9)addFounders(w,Array.from({length:size-3},(_,i)=>19+i%17));
const original=new Set(w.humans.map(h=>h.id)),grandchildren=new Set(),all=new Set(),peak={people:size},annual=[],rain=w.climate.rainMmPerHour,temperature=w.climate.temperatureC;
const camps=()=>[w.ecology,...w.valleys.list.map(v=>v.ecology)];
const alive=()=>w.humans.filter(isAlive);
const ecologyMetrics=()=>camps().reduce((m,e)=>{for(const [k,v] of Object.entries(e.metrics))m[k]=(m[k]??0)+v;return m;},{});
function sample(year){
 const p=alive(),ts=camps().map(e=>e.technology).filter(Boolean),active=new Set();
 for(const h of p){for(const id of methodsIn(w))if(h.learning.methods[id].learnedDay!==null)active.add(id);for(const [id,m] of Object.entries(h.technology?.methods??{}))if(m.learnedDay!==null)active.add(id);}
 for(const id of active)all.add(id);
 for(const t of ts)for(const id of technologyIds(w))if(t.counts[id].firstDay!==null)all.add(id);
 for(const k of [w.knowledge,...w.valleys.list.map(v=>v.knowledge)])for(const id of methodsIn(w))if(k.discoveries[id]||k.transmissions[id]||k.history[id]?.firstDay!==null)all.add(id);
 for(const h of w.humans)if(h.demography.parentIds.length===2&&h.demography.parentIds.every(id=>!original.has(id)))grandchildren.add(h.id);
 peak.people=Math.max(peak.people,p.length);
 const perId=Object.fromEntries(technologyIds(w).map(id=>[id,{firstDay:ts.map(t=>t.counts[id].firstDay).filter(d=>d!==null).reduce((a,b)=>a===null?b:Math.min(a,b),null),holders:p.filter(h=>h.technology?.methods[id]?.learnedDay!=null).length,...Object.fromEntries(['experiments','failures','productionFailures','discoveries','lessons','made','consumed','broken','repaired','imported','exported','lost'].map(k=>[k,ts.reduce((n,t)=>n+t.counts[id][k],0)]))}]));
 const sum=k=>ts.reduce((n,t)=>n+t[k],0),m=ecologyMetrics();
 const generated=Object.fromEntries(GENERATED_IDS.filter(id=>w.regionalInvention).map(id=>[id,{...perId[id],effortHours:ts.reduce((n,t)=>n+t.counts[id].effortHours,0),fieldHours:ts.reduce((n,t)=>n+t.counts[id].fieldHours,0),fieldBenefitHours:ts.reduce((n,t)=>n+t.counts[id].fieldBenefitHours,0),firstFieldDay:ts.map(t=>t.counts[id].fieldTestDay).filter(d=>d!==null).reduce((a,b)=>a===null?b:Math.min(a,b),null)}]));
 return {year,living:p.length,births:w.population.births,grandchildren:grandchildren.size,camps:new Set(p.map(h=>h.valley)).size,ever:[...all].sort(),active:[...active].sort(),perId,generated,inventionWorkHours:ts.reduce((n,t)=>n+(t.invention?.effortHours??0),0),problemHours:ts.reduce((n,t)=>n+(t.invention?.workHours??0),0),goods:ts.reduce((n,t)=>n+t.goods.length,0),craftHours:sum('hours'),lessonHours:sum('lessonHours'),assistedHours:sum('assistedHours'),estimatedSavedHours:sum('estimatedSavedHours'),exchanges:sum('tradeCount')/2,foodDays:m.shortfallDays,fatDays:m.fatShortfallDays,waterDays:m.waterShortfallDays,proteinDays:m.proteinShortfallDays,personDays:m.personDays,labourHours:m.labourHours,travelHours:m.travelHours};
}
let extinct=null;
for(let year=1;year<=years;year++){
 w.climate.rainMmPerHour=scenario==='drought'&&year>=10&&year<12?rain*.25:rain;
 w.climate.temperatureC=scenario==='cold'?temperature-4:temperature;
 for(let month=0;month<12;month++){
  advanceDays(w,month===11?35:30);
  peak.people=Math.max(peak.people,alive().length);
  for(const h of w.humans)if(h.demography.parentIds.length===2&&h.demography.parentIds.every(id=>!original.has(id)))grandchildren.add(h.id);
  if(!alive().length){extinct=w.ecology.day/365;break;}
 }
 for(const e of camps()){
  const b=ecologyBalance(e),age=Math.max(1,e.day/7300);
  if(Math.abs(b.dryKg)>.005*age||Math.abs(b.nitrogenKg)>.005*age||Math.abs(b.waterL)>.05*age)throw Error('Conservation residual '+JSON.stringify(b));
  if(e.technology&&stoneBalance(e.technology)!==0)throw Error('Stone balance mismatch');
 }
 const saved=serialize(w);w=deserialize(saved);if(serialize(w)!==saved)throw Error('Nonidentical save');
 annual.push(sample(year));if(extinct!==null)break;
}
const last=annual.at(-1),ageBands=[0,0,0];for(const h of alive())ageBands[ageYears(h,w.tick)<18?0:ageYears(h,w.tick)<60?1:2]++;
console.log(JSON.stringify({seed,years,mode,scenario,founders:size,node:process.version,extinct,peak:peak.people,ageBands,deaths:w.population.deathsByCause,final:last,annual}));
