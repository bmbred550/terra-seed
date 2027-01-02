/** Q2: local, bounded water observations and illustrative regional droughts.
 * Records are observations, not new stocks or omniscient weather forecasts. */
import {unit} from './environment.mjs';
import {estimate} from './observation.mjs';
export const WATER_RULES=Object.freeze({lookDays:7,newsDays:14,warningDays:7,carryL:8,margin:.25,maxReach:9,childrenAlong:2,soakHours:1,soakL:12,soakShare:.002,soakPractice:5});
const R=WATER_RULES,nn=x=>Number.isFinite(x)&&x>=0,integer=Number.isSafeInteger;
export function droughtFactor(seed,n,day){
  // Climate bands, not a scripted historical event. Seeded region/year variation
  // changes physical rainfall only; the people never consult this function.
  const year=Math.floor((day-1)/365),within=(day-1)%365,band=Math.floor(n/2);
  const start=65+Math.floor(unit(seed,band,year,8102)*130);
  return unit(seed,band,year,8101)<.18&&within>=start&&within<start+75?.25:1;
}
export const initialResilience=(soaks=false)=>({source:[],reaches:{},carriedL:0,collectionTrips:0,waterDepartures:0,...(soaks?{soakL:0,soakDigs:0}:{})});
export const waterSight=(w,h,e,i=0)=>({day:e.day,litres:estimate(w.seed,h.id,e.day,810000+i,e.hydrology.reaches[i].waterL+(i===0?e.hydrology.bufferL:0),.12)});
export function observeSource(w,h){
  const e=w.ecology,r=e.resilience,seen=waterSight(w,h,e);
  if(r.source.at(-1)?.day===e.day)r.source[r.source.length-1]=seen;
  else r.source.push(seen);
  if(r.source.length>R.lookDays)r.source.shift();
}
export function waterOutlook(e,demand){
  const a=e.resilience.source,now=a.at(-1);
  if(!now||!demand||e.day-now.day>1)return null;
  const first=a[0],slope=a.length>1?(now.litres-first.litres)/Math.max(1,now.day-first.day):0;
  const expected=Math.max(0,now.litres+Math.min(0,slope)*R.warningDays);
  return {observedL:now.litres,expectedL:expected,warning:now.litres<2*demand||(a.length>=5&&now.litres<14*demand&&expected<demand)};
}
export function validWaterSight(s,day){return !!s&&Object.keys(s).length===2&&integer(s.day)&&s.day>=0&&s.day<=day&&nn(s.litres);}
export function validResilience(w){
  const e=w.ecology,r=e.resilience;
  if(!w.regionalResilience)return r===undefined;
  if(!r||!e.hydrology||!Array.isArray(r.source)||r.source.length>R.lookDays||!r.source.every((s,i)=>validWaterSight(s,e.day)&&(!i||s.day>r.source[i-1].day))||!r.reaches||typeof r.reaches!=='object'||Array.isArray(r.reaches))return false;
  return Object.entries(r.reaches).every(([i,s])=>String(+i)===i&&integer(+i)&&+i>=1&&+i<e.hydrology.reaches.length&&validWaterSight(s,e.day))&&nn(r.carriedL)&&integer(r.collectionTrips)&&r.collectionTrips>=0&&r.carriedL<=r.collectionTrips*R.carryL+1e-7&&integer(r.waterDepartures)&&r.waterDepartures>=0&&(w.regionalNeighbours?nn(r.soakL)&&integer(r.soakDigs)&&r.soakDigs>=0&&r.soakL<=r.soakDigs*R.soakL+1e-7:r.soakL===undefined&&r.soakDigs===undefined);
}
