/** Phase G1 reproducible individual learning, discovery, instruction and persistence.
 * No experimental capability grant in G1. Game hypotheses, not historical/demographic calibration. */
import {createLivingWorld,advanceDays,serialize,deserialize,applyExternalHazard,dispatch} from '../src/core/world.mjs';
import {knowledgeReport,effectiveSkillHours,LEARNABLE_METHODS} from '../src/core/knowledge-state.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,lifeEvents:false};
function snapshot(w){
  const e=w.ecology,people=w.humans.filter(isAlive),m=e.metrics,k=knowledgeReport(w);
  return {day:e.day,living:people.length,adults:people.filter(h=>ageYears(h,w.tick)>=18).length,births:w.population.births,deaths:w.population.deaths,holders:{...k.holders},discoveries:{...k.discoveries},transmissions:{...k.transmissions},trialsStarted:w.knowledge.trialsStarted,trialsFailed:k.trialsFailed,trial:k.trial?{...k.trial}:null,instructionHours:k.instructionHours,harvestKg:w.agriculture.harvestedKg,bins:e.farming.bins,shortfalls:[m.shortfallDays,m.proteinShortfallDays,m.fatShortfallDays,m.waterShortfallDays],learners:people.map(h=>({id:h.id,methods:Object.fromEntries(LEARNABLE_METHODS.map(id=>[id,{learnedDay:h.learning.methods[id].learnedDay,source:h.learning.methods[id].source,practiceHours:effectiveSkillHours(w,h,id)}]))}))};
}
function trial(label,seed,days,extra={},setup=()=>{},hook=()=>{},samples=[]){
  const w=createLivingWorld({...options,seed,...extra});setup(w);const timeline=[];
  for(const checkpoint of [...new Set([...samples,...Array.from({length:Math.floor(days/365)},(_,i)=>(i+1)*365),days])].filter(d=>d<=days).sort((a,b)=>a-b)){
    for(let left=checkpoint-w.ecology.day;left>0;){const jump=Math.min(365,left);advanceDays(w,jump);left-=jump;}
    hook(w,checkpoint);deserialize(serialize(w));timeline.push(snapshot(w));
  }
  const balance=ecologyBalance(w.ecology);if(Math.abs(balance.dryKg)>.005||Math.abs(balance.nitrogenKg)>.005||Math.abs(balance.waterL)>.05)throw Error('Conservation residual '+JSON.stringify(balance));
  console.log(JSON.stringify({label,seed,days,timeline,deathCauses:w.population.deathsByCause,balance}));
}
for(const seed of [1,2,20261230])trial('fixed-population discovery',seed,3650,{},()=>{},()=>{},[31,430,575,840]);
for(const seed of [1,2,20261230])trial('growing population emergent agriculture',seed,3650,{lifeEvents:true,reproduction:true});
trial('long demographic extension',20261230,10950,{lifeEvents:true,reproduction:true});
trial('taught successors after inventor death',20261230,1825,{},()=>{},(w,d)=>{if(d===1095){const inventor=w.humans.find(h=>h.learning.methods.cultivation.source==='experiment');if(!inventor||!applyExternalHazard(w,{id:inventor.id,cause:'accident',damage:100}).ok)throw Error('Test inventor unavailable');}},[840,1095,1460]);
trial('inventor dies before cultivation proof',20261230,1460,{},()=>{},(w,d)=>{if(d===450){const id=w.knowledge.trial?.actorId;if(!id||!applyExternalHazard(w,{id,cause:'accident',damage:100}).ok)throw Error('No active experiment');}},[450,640,1000]);
trial('no-rain discovery',1,1095,{},w=>{w.climate.rainMmPerHour=0;});
trial('no study or instruction while observation intent',20261230,365,{},w=>{for(const h of w.humans)dispatch(w,{type:'human.intent',id:h.id,intent:'observe'});});
