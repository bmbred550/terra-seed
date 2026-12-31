/** Phase G2: what a person takes away from actually looking at something.
 * World state stays exact. A look costs time and travel, which the caller pays,
 * and returns an estimate that differs between people, days and places. Noise is
 * a fixed function of seed, person, day and subject, so replay never changes and
 * the event RNG is untouched. Spreads are illustrative, not measured. */
import {unit} from './environment.mjs';
export const OBSERVATION_RULES=Object.freeze({spread:.30,referenceHours:.5,minSpread:.06,familiarityGain:.4});
const R=OBSERVATION_RULES;
/** Largest relative error of one look. Longer looks and known ground help. */
export function lookSpread(hours=R.referenceHours,familiarity=0){
  if(!Number.isFinite(hours)||hours<=0)return R.spread;
  return Math.max(R.minSpread,Math.min(R.spread,R.spread*Math.sqrt(R.referenceHours/hours)*(1-R.familiarityGain*familiarity)));
}
/** One estimate of a real, non-negative quantity; triangular error, no clairvoyance. */
export function estimate(seed,personId,day,subject,value,spread=R.spread){
  if(!Number.isFinite(value)||value<0)throw new RangeError('Nothing real to observe');
  const n=Number(personId.split(':')[1]);
  return Math.max(0,value*(1+spread*(unit(seed^0x51ed270b,n,day,subject)+unit(seed^0x2545f491,n,day,subject)-1)));
}
export const perceive=(world,h,subject,value,spread)=>estimate(world.seed,h.id,world.ecology.day,subject,value,spread);
/** What a visitor remembers about a patch: rough amounts, and the day. */
export function patchImpression(seed,personId,day,p,index,spread){
  const see=(k,v)=>estimate(seed,personId,day,index*8+k,v,spread);
  return {seedKg:see(0,p.seedKg),rootKg:see(1,p.rootKg),herbivores:Math.round(see(2,p.herbivores)),wildKg:see(3,p.wildKg),day};
}

/** One person's own memory of how fields they worked in turned out, kg grain per
 * m². The present season is held apart until it is over. */
export const initialField=()=>({sownDay:null,close:false,seen:null,ordinaryN:0,ordinaryMean:0,closeN:0,closeMean:0});
const MEMORY_SEASONS=8;
/** Pure: the memory with a finished season folded in. */
export function fieldMemory(world,h){
  const f=h.learning.field;
  if(f.sownDay===null||f.sownDay===world.ecology.farming.sownDay)return f;
  const k=f.close?'close':'ordinary',n=Math.min(MEMORY_SEASONS,f[k+'N']+1);
  return {...f,sownDay:null,close:false,seen:null,[k+'N']:n,[k+'Mean']:f[k+'Mean']+(f.seen-f[k+'Mean'])/n};
}
/** Someone who worked in the ripe field today saw how much it bore. */
export function noteFieldYield(world,h,spread){
  if(!world.regionalLearning)return;
  const f=world.ecology.farming,p=world.ecology.patches[0];
  if(f.sownDay===null||!(p.farmM2>0))return;
  h.learning.field={...fieldMemory(world,h),sownDay:f.sownDay,close:f.closelySown,seen:perceive(world,h,900001,(f.seasonHarvestKg+p.cropFoodKg)/p.farmM2,spread)};
}
export function validField(f,day){
  const nn=v=>Number.isFinite(v)&&v>=0,n=v=>Number.isSafeInteger(v)&&v>=0&&v<=MEMORY_SEASONS;
  return !!f&&Object.keys(f).length===7&&typeof f.close==='boolean'&&n(f.ordinaryN)&&n(f.closeN)&&nn(f.ordinaryMean)&&nn(f.closeMean)&&(f.sownDay===null?f.seen===null&&!f.close:Number.isSafeInteger(f.sownDay)&&f.sownDay>0&&f.sownDay<=day&&nn(f.seen));
}
