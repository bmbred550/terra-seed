import {droughtFactor} from './resilience.mjs';
/** Explicit scenario priors based on soil-water concepts, not measured site fits. */
import {sin} from './dmath.mjs';
import {geographyAt,landOffset,regionalProfile} from './geography.mjs';
const SOIL=Object.freeze({
  loam:{sat:450,field:270,wilt:110,drain:.16},
  clay:{sat:490,field:330,wilt:220,drain:.07},
  sand:{sat:350,field:100,wilt:35,drain:.44},
  gravel:{sat:380,field:180,wilt:80,drain:.28}
});
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export function unit(seed,a,b=0,c=0){
  let n=(seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b)^Math.imul(c+1,0xc2b2ae35))>>>0;
  n=Math.imul(n^(n>>>16),0x7feb352d)>>>0;n=Math.imul(n^(n>>>15),0x846ca68b)>>>0;
  return ((n^(n>>>16))>>>0)/4294967296;
}
/** Stratified jittered sample prevents the old 20-coordinate low-bit alias.
 * 25 strata; sample offsets are stable by seed and patch, not event RNG. */
export function soilSampleCoordinates(seed,p,offset=0){
  const samples=[];
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    const i=y*5+x,q=p.q+Math.floor((x+unit(seed,p.q+offset,p.r,i))*p.columns/5),
      r=p.r+Math.floor((y+unit(seed^0x5bd1e995,p.q+offset,p.r,i))*p.rows/5);
    samples.push({q,r});
  }
  return samples;
}
export function sampledSoil(world,p){
  const totals={capacity:0,field:0,wilt:0,drain:0,fertility:0,grass:0};
  for(const {q,r} of soilSampleCoordinates(world.seed,p,landOffset(world))){
    const g=geographyAt(world,q,r),s=SOIL[g.geography.profileId];
    totals.capacity+=s.sat;totals.field+=s.field;totals.wilt+=s.wilt;totals.drain+=s.drain;
    totals.fertility+=g.geography.fertilityIndex;totals.grass+=g.grassKgM2;
  }
  return Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,v/25]));
}
export function refinedWeather(seed,day,climate){
  const seasonal=sin(2*Math.PI*(day%365-80)/365),year=Math.floor((day-1)/365);
  const yearAnomaly=.80+.40*unit(seed,year,17),wet=unit(seed,day,31)<.45;
  const rainMm=wet?24*climate.rainMmPerHour*(1-.20*seasonal)*yearAnomaly*(.40+1.20*unit(seed,day,32))/.45:0;
  return {temperatureC:climate.temperatureC+10*seasonal+(unit(seed,day,33)-.5)*6,
    sunlight:clamp(climate.sunlight+.20*seasonal-(wet?.12:0)),rainMm};
}
export function availableMoisture(p){
  return clamp((p.waterL-p.wiltL)/Math.max(1,p.fieldCapacityL-p.wiltL));
}

/** Local weather has a common seasonal cycle and regional daily variation.
 * Climate commands/history remain the common baseline, not local state. */
export function regionalWeather(world,day){
  const p=regionalProfile(world);
  if(!p)return refinedWeather(world.seed,day,world.climate);
  const n=world.valleys?.here??0;
  const seed=(world.seed^Math.imul(n,0x9e3779b1))>>>0;
  return refinedWeather(seed,day,{...world.climate,temperatureC:world.climate.temperatureC+p.temp,rainMmPerHour:world.climate.rainMmPerHour*p.rain*(world.regionalResilience?droughtFactor(world.seed,n,day):1)});
}
