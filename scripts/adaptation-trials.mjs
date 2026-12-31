/** Reproducible geography-specific game adaptation, not clinical calibration. */
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {effectiveLandHours,landFamiliarity,landEfficiency,practiceFamiliarity,nextThermalFamiliarity,SUBSTRATES} from '../src/core/adaptation.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
const round=v=>Math.round(v*10000)/10000;
const show=(w,h)=>({id:h.id,cool:round(h.adaptation.thermal.cool),warm:round(h.adaptation.thermal.warm),
  familiarity:Object.fromEntries(SUBSTRATES.map(k=>[k,round(practiceFamiliarity(effectiveLandHours(w,h)[k]))])),
  homeFamiliarity:round(landFamiliarity(w,h,w.ecology.patches[0])),homeEfficiency:round(landEfficiency(w,h,w.ecology.patches[0]))});
function trial(label,seed,days,options={},setup=()=>{},sample=[]){
  const w=createLivingWorld({seed,refined:true,regionalBiology:true,regionalAdaptation:true,lifeEvents:false,...options});setup(w);
  const timeline=[];
  const checkpoints=[...new Set([...sample,days])].filter(d=>d<=days).sort((a,b)=>a-b);
  for(const checkpoint of checkpoints){
    for(let left=checkpoint-w.ecology.day;left>0;){const jump=Math.min(365,left);advanceDays(w,jump);left-=jump;}
    const people=w.humans.filter(isAlive);
    timeline.push({day:checkpoint,living:people.length,founders:people.filter(h=>Number(h.id.split(':')[1])<=3).map(h=>show(w,h)),births:w.population.births,deaths:w.population.deaths});
  }
  deserialize(serialize(w));const m=w.ecology.metrics;
  console.log(JSON.stringify({label,seed,days,timeline,deathCauses:w.population.deathsByCause,calorieShortfalls:m.shortfallDays,proteinShortfalls:m.proteinShortfallDays,fatShortfalls:m.fatShortfallDays,waterShortfalls:m.waterShortfallDays,balance:ecologyBalance(w.ecology),agriculture:w.agriculture}));
}
let n=0;const pace=[];
for(let day=1;day<=365;day++){n=nextThermalFamiliarity(n,1);if([1,7,30,60,180,365].includes(day))pace.push({day,fullExposure:round(n),pureSubstrateWithEightPaidHoursPerDay:round(practiceFamiliarity(day*8))});}
console.log(JSON.stringify({label:'theoretical pacing (before practice decay, not measured physiology)',pace}));
for(const seed of [1,2,20261230])trial('supplied control',seed,3650,{},()=>{},seed===20261230?[1,7,30,90,365]:[]);
for(const seed of [1,2,20261230])trial('demography and life events',seed,1095,{reproduction:true,lifeEvents:true});
trial('extended population',20261230,3650,{reproduction:true,lifeEvents:true});
trial('agriculture experiment',20261230,1095,{agricultureExperiment:true});
trial('drought',1,1095,{},w=>{w.climate.rainMmPerHour=0;});
