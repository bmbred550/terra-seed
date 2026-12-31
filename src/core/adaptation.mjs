/** Phase C: contextual familiarity, not genetics, skill mastery or clinical acclimatization. */
import {powerIn} from './dmath.mjs';
import {isAlive} from './biology.mjs';
import {geographyFor,landOffset} from './geography.mjs';
import {soilSampleCoordinates} from './environment.mjs';
import {isStreamCoordinate} from './hydrology.mjs';

export const SUBSTRATES=Object.freeze(['loam','clay','sand','gravel']);
export const ADAPTATION_RULES=Object.freeze({
  thermalGainHalfDays:60,thermalLossHalfDays:180,practiceHalfHours:480,
  practiceLossHalfDays:1825,practiceCapHours:2400,dailyPracticeCapHours:8,
  maxLandEfficiency:.12,maxThermalIllnessBurden:.15
});
const R=ADAPTATION_RULES,clamp=x=>Math.max(0,Math.min(1,x));
const zero=()=>Object.fromEntries(SUBSTRATES.map(k=>[k,0]));
const sum=o=>SUBSTRATES.reduce((n,k)=>n+o[k],0);
const bounded=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max;
const integer=(v,day)=>Number.isSafeInteger(v)&&v>=0&&v<=day;
const profilesValid=(o,max)=>!!o&&Object.keys(o).length===SUBSTRATES.length&&SUBSTRATES.every(k=>bounded(o[k],max));
export function initialAdaptation(day=0){
  return {thermal:{cool:0,warm:0,day},land:{hours:zero(),pending:zero(),day}};
}
export function validAdaptation(a,day,workHours){
  if(!a||Object.keys(a).length!==2||!a.thermal||Object.keys(a.thermal).length!==3||!a.land||Object.keys(a.land).length!==3||!integer(a.thermal.day,day)||!integer(a.land.day,day))return false;
  return bounded(a.thermal.cool,1)&&bounded(a.thermal.warm,1)&&profilesValid(a.land.hours,R.practiceCapHours)&&
    profilesValid(a.land.pending,R.dailyPracticeCapHours)&&sum(a.land.pending)<=R.dailyPracticeCapHours+1e-8&&
    (a.land.day!==day||Number.isFinite(workHours)&&sum(a.land.pending)<=workHours+1e-8);
}
/** Continuous exposure within the only implemented climate; never based on tile labels. */
export function thermalExposure(temperatureC){
  return {cool:clamp((18-temperatureC)/8),warm:clamp((temperatureC-20)/8)};
}
export function nextThermalFamiliarity(previous,weight,power=Math.pow){
  const retained=previous*power(2,-(1-weight)/R.thermalLossHalfDays);
  return clamp(1-(1-retained)*power(2,-weight/R.thermalGainHalfDays));
}
/** Exactly one update on each completed simulated day, after terminal outcomes. */
export function updateThermalAdaptation(world,weather){
  if(!world.regionalAdaptation)return;
  const day=world.ecology.day,weights=thermalExposure(weather.temperatureC);
  for(const h of world.humans){
    if(!isAlive(h))continue;
    const t=h.adaptation.thermal;
    if(t.day===day)continue;
    if(t.day!==day-1)throw new Error('Nonconsecutive adaptation day');
    for(const k of ['cool','warm'])t[k]=nextThermalFamiliarity(t[k],weights[k],powerIn(world));
    t.day=day;
  }
}
/** Bounded additional, seasonal generic illness chance; no baseline immunity. */
export function seasonalIllnessMultiplier(h,weather){
  if(!h.adaptation||!weather)return 1;
  const e=thermalExposure(weather.temperatureC),t=h.adaptation.thermal;
  return 1+R.maxThermalIllnessBurden*(e.cool*(1-t.cool)+e.warm*(1-t.warm));
}
// Read-only patch composition from the existing deterministic soil sample.
// Cache is transient; it has no influence on authoritative world state.
const weightsCache=new WeakMap();
export function substrateWeights(world,p){
  const cached=weightsCache.get(p);
  if(cached?.seed===world.seed)return cached.weights;
  const counts=zero();
  for(const {q,r} of soilSampleCoordinates(world.seed,p,landOffset(world))){
    if(isStreamCoordinate(q,r))continue;
    counts[geographyFor(world.seed,q+landOffset(world),r).geography.profileId]++;
  }
  const total=sum(counts);
  // All current 100x100 terrestrial patches have valid samples. Never invent
  // an experience type from an unsampled/entirely non-land site.
  const weights=Object.freeze(Object.fromEntries(SUBSTRATES.map(k=>[k,total?counts[k]/total:0])));
  weightsCache.set(p,{seed:world.seed,weights});return weights;
}
export function practiceFamiliarity(hours,power=Math.pow){
  return clamp(1-power(2,-Math.min(R.practiceCapHours,Math.max(0,hours))/R.practiceHalfHours));
}
/** Today's pending work only becomes available on a later day; elapsed decay
 * is calculated lazily, without iterating all profiles on every tick. */
export function effectiveLandHours(world,h){
  if(!h.adaptation)return zero();
  const a=h.adaptation.land,day=Math.min(world.ecology.day,h.biology.death?Math.floor(h.biology.death.tick/(240*60*24)):world.ecology.day);
  const elapsed=Math.max(0,day-a.day),decay=powerIn(world)(2,-elapsed/R.practiceLossHalfDays);
  return Object.fromEntries(SUBSTRATES.map(k=>[k,Math.min(R.practiceCapHours,(a.hours[k]+(elapsed?a.pending[k]:0))*decay)]));
}
export function landFamiliarity(world,h,p){
  if(!world.regionalAdaptation||!h.adaptation||!p||!isAlive(h))return 0;
  const weights=substrateWeights(world,p),hours=effectiveLandHours(world,h);
  return clamp(SUBSTRATES.reduce((n,k)=>n+weights[k]*practiceFamiliarity(hours[k],powerIn(world)),0));
}
/** Same values as landEfficiency for one person today, for planners that compare
 * many places: experience is read once instead of once per place. */
export function landEfficiencyToday(world,h){
  if(!world.regionalAdaptation||!h.adaptation||!isAlive(h))return ()=>1;
  const hours=effectiveLandHours(world,h),power=powerIn(world),known=Object.fromEntries(SUBSTRATES.map(k=>[k,practiceFamiliarity(hours[k],power)]));
  return p=>{const weights=substrateWeights(world,p);return 1+R.maxLandEfficiency*clamp(SUBSTRATES.reduce((n,k)=>n+weights[k]*known[k],0));};
}
export const landEfficiency=(world,h,p)=>1+R.maxLandEfficiency*landFamiliarity(world,h,p);
/** Trusted post-transaction credit. Actual charged labor must cover the credit;
 * pending is shared across all sites and activities, not eight hours per profile. */
export function recordLandPractice(world,h,p,hours){
  if(!world.regionalAdaptation||!isAlive(h)||!h.adaptation||!world.ecology.patches.includes(p)||!Number.isFinite(hours)||hours<=0)return 0;
  const a=h.adaptation.land,day=world.ecology.day,already=a.day===day?sum(a.pending):0;
  const credit=Math.max(0,Math.min(hours,R.dailyPracticeCapHours-already,h.subsistence.workHours-already));
  if(credit<=0)return 0;
  const weights=substrateWeights(world,p);
  if(sum(weights)<=0)return 0;
  if(a.day!==day){a.hours=effectiveLandHours(world,h);a.pending=zero();a.day=day;}
  for(const k of SUBSTRATES)a.pending[k]+=credit*weights[k];
  return credit;
}
