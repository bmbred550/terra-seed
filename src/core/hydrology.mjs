/** v0.4.1 shallow catchment model. Single channel corridor q=1; ten connected
 * reaches. All stocks and boundary transfers have explicit units. Coefficients
 * are scenario hypotheses, NOT site-specific hydrological calibration. */
import {streamWidth} from './geography.mjs';
import {HEX_WIDTH_M,getTile,coordinate} from './grid.mjs';
export const STREAM_COLUMN=1;
export const FISH_BODY_DRY_KG=.008,FISH_EDIBLE_DRY_KG=.005;
const INV_BODY_KG=.0001,N_PER_KG=.02;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const finite=x=>Number.isFinite(x)&&x>=0;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const sum=(a)=>a.reduce((n,x)=>n+x,0);
export const isStreamCoordinate=(q,r,world,n)=>q>=STREAM_COLUMN&&q<=streamWidth(world,r,n)&&r>=0;
export function isChannelCell(c){return c?.geography?.surfaceWater==='stream'||!!c?.river;}
export function configureChannelCell(c){
  if(!c.river)c.geography={...c.geography,landform:'stream-channel',surfaceWater:'stream'};
  c.waterL=0;c.grassKgM2=0;c.organicKgM2=0;
}
export function channelTilesInPatch(p,world){return Math.max(0,Math.min(p.q+p.columns,streamWidth(world,p.r)+1)-Math.max(p.q,STREAM_COLUMN))*p.rows;}
export function reachForPatch(e,p){return e.hydrology.reaches[Math.floor(p.r/e.hydrology.reaches[0].tileCount)];}
export function reachForCell(world,c){return world.ecology?.hydrology&&isChannelCell(c)?world.ecology.hydrology.reaches[Math.floor(coordinate(c).r/world.territory.patchSize)]:null;}
const reachDry=r=>r.algaeKg+r.detritusKg+(r.invertebrates+r.invRecruitment)*INV_BODY_KG+(r.fish+r.fishRecruitment)*FISH_BODY_DRY_KG;
export function hydrologyTotals(h){
  if(!h)return {waterL:0,dryKg:0,nitrogenKg:0};
  const dryKg=sum(h.reaches.map(reachDry));
  return {waterL:h.groundwaterL+h.bufferL+sum(h.reaches.map(r=>r.waterL)),dryKg,
    nitrogenKg:dryKg*N_PER_KG+h.groundwaterNkg+h.bufferNkg+sum(h.reaches.map(r=>r.dissolvedNkg))};
}
export function initialHydrology(world){
  const reaches=Array.from({length:world.territory.rows/world.territory.patchSize},(_,i)=>{
    const tileCount=world.territory.patchSize,areaM2=tileCount*streamWidth(world,i*tileCount);
    return {id:'reach:'+i,row:i,tileCount,areaM2,lengthM:tileCount*HEX_WIDTH_M,capacityL:areaM2*.70*1000,
      waterL:areaM2*.24*1000,dissolvedNkg:.008,algaeKg:areaM2*.035,detritusKg:areaM2*.06,invertebrates:Math.floor(areaM2*60),
      invRecruitment:0,invMortality:0,fish:Math.floor(areaM2*.08),fishRecruitment:0,fishMortality:0,
      incomingL:0,dischargeL:0,oxygenIndex:.8,habitatIndex:.6,temperatureC:14};
  });
  return {reaches,groundwaterCapacityL:20000000,groundwaterL:2000000,groundwaterNkg:.8,bufferL:1,bufferNkg:0,
    baseflowL:0,runoffL:0,rechargeL:0,downstreamL:0,fishHarvestedKg:0};
}
export function validHydrology(world,h){
  if(!h||!Array.isArray(h.reaches)||h.reaches.length!==world.territory.rows/world.territory.patchSize||h.groundwaterCapacityL!==20000000||
    !['groundwaterL','groundwaterNkg','bufferL','bufferNkg','baseflowL','runoffL','rechargeL','downstreamL','fishHarvestedKg'].every(k=>finite(h[k]))||h.groundwaterL>h.groundwaterCapacityL+1e-8||h.bufferL>1+1e-8)return false;
  for(const [i,r] of h.reaches.entries()){
    const tiles=world.territory.patchSize;
    if(!r||r.id!=='reach:'+i||r.row!==i||r.tileCount!==tiles||r.areaM2!==tiles*streamWidth(world,i*tiles)||r.lengthM!==tiles*HEX_WIDTH_M||r.capacityL!==r.areaM2*.70*1000||
      !['waterL','dissolvedNkg','algaeKg','detritusKg','incomingL','dischargeL','oxygenIndex','habitatIndex','invRecruitment','invMortality','fishRecruitment','fishMortality'].every(k=>finite(r[k]))||
      r.waterL>r.capacityL+1e-8||r.oxygenIndex>1||r.habitatIndex>1||![r.invRecruitment,r.invMortality,r.fishRecruitment,r.fishMortality].every(x=>x<1)||!Number.isFinite(r.temperatureC)||!int(r.invertebrates)||!int(r.fish))return false;
  }
  const c=getTile(world,STREAM_COLUMN,0);
  return !!c?.river&&Math.abs(c.supplies.drinkingWaterL-h.bufferL)<1e-8;
}
/** Route actual land surplus and mobile N, not a new water source. Drainage
 * recharges a finite shallow aquifer; overflow is routed to the same row reach. */
export function routeLandSurplus(e,p,overflowL,drainL,leachedNkg){
  const h=e.hydrology,r=reachForPatch(e,p);
  const runoff=overflowL+drainL*.25,recharge=drainL*.75;
  r.waterL+=runoff;r.incomingL+=runoff;r.dissolvedNkg+=leachedNkg*.25;
  h.groundwaterL+=recharge;h.groundwaterNkg+=leachedNkg*.75;
  h.runoffL+=runoff;h.rechargeL+=recharge;
}
export function beginRiverDay(h){
  for(const r of h.reaches){r.incomingL=0;r.dischargeL=0;}
}
function removeWater(obj,waterKey,nKey,amount){
  const litres=Math.min(obj[waterKey],Math.max(0,amount));
  const nitrogen=obj[waterKey]>0?obj[nKey]*litres/obj[waterKey]:0;
  obj[waterKey]=Math.max(0,obj[waterKey]-litres);obj[nKey]=Math.max(0,obj[nKey]-nitrogen);
  return {litres,nitrogen};
}
function intoReach(r,water){r.waterL+=water.litres;r.dissolvedNkg+=water.nitrogen;r.incomingL+=water.litres;}
export function streamDepthM(r){return r.waterL/(r.areaM2*1000);}
function respire(e,r,kg){e.ledger.respirationKg+=kg;r.dissolvedNkg+=kg*N_PER_KG;}
function transferLoss(r,key,rate){const x=Math.min(r[key],Math.max(0,r[key]*rate));r[key]-=x;r.detritusKg+=x;}
function cohort(e,r,key,recruitKey,mortalityKey,body,food,capacity,stress){
  const count=r[key];
  const potential=Math.min(count*(key==='fish'?.012:.075)*Math.max(0,1-count/Math.max(1,capacity))*(1-stress),food*.18/body);
  const accrued=r[recruitKey]+potential,births=Math.floor(accrued);
  r[recruitKey]=accrued-births;
  const loss=r[mortalityKey]+count*(.0008+stress*.025+(food<count*body*.002?.015:0));
  const deaths=Math.min(count,Math.floor(loss));r[mortalityKey]=loss-Math.floor(loss);
  r[key]=count+births-deaths;r.detritusKg+=deaths*body;
  const rest=Math.max(0,food-potential*body);r.detritusKg+=rest*.35;respire(e,r,rest*.65);
  if(r[key]===0){r.detritusKg+=r[recruitKey]*body;r[recruitKey]=0;r[mortalityKey]=0;}
}
function aquaticDay(e,r,w){
  const depth=streamDepthM(r),temperature=clamp(w.temperatureC*.75+3,0,36);
  // Dimensionless habitat indicators, not measured mg/L or a fish-water safety model.
  const flow=clamp(r.dischargeL/(r.areaM2*120)),wet=clamp(depth/.18),warm=clamp((temperature-23)/12);
  r.temperatureC=temperature;r.oxygenIndex=clamp((.35+.65*flow)*(1-.55*warm)*wet-.12*clamp(r.detritusKg/(r.areaM2*.2)));
  r.habitatIndex=clamp(wet*r.oxygenIndex*(1-warm));
  const K=r.areaM2*.08,added=depth>0?Math.min(Math.max(0,.10*r.algaeKg*(1-r.algaeKg/K)*w.sunlight*wet),r.dissolvedNkg/N_PER_KG):0;
  r.algaeKg+=added;r.dissolvedNkg-=added*N_PER_KG;e.ledger.growthKg+=added;
  transferLoss(r,'algaeKg',.003+(1-wet)*.09);
  const algaeEaten=Math.min(r.algaeKg*.12,r.invertebrates*.000025*r.algaeKg*r.algaeKg/(r.algaeKg*r.algaeKg+1));r.algaeKg-=algaeEaten;
  const litterEaten=Math.min(r.detritusKg*.005,r.invertebrates*.000008*r.detritusKg/(r.detritusKg+1));r.detritusKg-=litterEaten;
  cohort(e,r,'invertebrates','invRecruitment','invMortality',INV_BODY_KG,algaeEaten+litterEaten,r.areaM2*120*r.habitatIndex,clamp((.70-r.habitatIndex)/.70));
  const kills=Math.min(r.invertebrates,Math.floor(r.fish*3*r.habitatIndex*r.invertebrates/(r.invertebrates+500)));
  r.invertebrates-=kills;
  if(!r.invertebrates){r.detritusKg+=r.invRecruitment*INV_BODY_KG;r.invRecruitment=0;r.invMortality=0;}
  cohort(e,r,'fish','fishRecruitment','fishMortality',FISH_BODY_DRY_KG,kills*INV_BODY_KG,r.areaM2*.18*r.habitatIndex,clamp((.70-r.habitatIndex)/.70));
  const decomposed=Math.min(r.detritusKg,r.detritusKg*.002*wet);r.detritusKg-=decomposed;respire(e,r,decomposed);
}
/** Daily directed routing along the channel. Interior flow is a transfer;
 * only final reach discharge and evap are external boundaries. */
export function advanceRiver(e,weather){
  const h=e.hydrology,l=e.ledger,first=h.reaches[0];
  const excess=Math.max(0,h.groundwaterL-h.groundwaterCapacityL);
  const base=removeWater(h,'groundwaterL','groundwaterNkg',excess+(h.groundwaterL-excess)*.008);
  h.baseflowL+=base.litres;intoReach(first,base);
  for(const [i,r] of h.reaches.entries()){
    const rain=weather.rainMm*r.areaM2;r.waterL+=rain;l.rainL+=rain;r.incomingL+=rain;
    const evap=Math.min(r.waterL,Math.max(0,weather.temperatureC)*weather.sunlight*.10*r.areaM2);
    r.waterL-=evap;l.riverEvaporationL+=evap;
    const above=Math.max(0,r.waterL-r.capacityL),out=removeWater(r,'waterL','dissolvedNkg',above+(r.waterL-above)*.55);
    r.dischargeL=out.litres;
    if(i<h.reaches.length-1)intoReach(h.reaches[i+1],out);
    else{h.downstreamL+=out.litres;l.riverDischargeL+=out.litres;l.riverNOutKg+=out.nitrogen;}
    aquaticDay(e,r,weather);
  }
  // Recolonization only via neighboring wet reaches, transfer existing fish.
  if(e.day%7===0)for(let i=0;i<h.reaches.length-1;i++){
    const a=h.reaches[i],b=h.reaches[i+1];
    if(streamDepthM(a)<.03||streamDepthM(b)<.03)continue;
    const from=a.habitatIndex>b.habitatIndex?b:a,to=from===a?b:a;
    if(to.habitatIndex>from.habitatIndex+.15&&from.fish>2){
      const n=Math.max(1,Math.floor(from.fish*.08));from.fish-=n;to.fish+=n;
    }
  }
}
/** Finite same-day camp withdrawals. No independent infinite stream supply.
 * Buffer and dissolved N are part of the shared watershed ledger. */
export function waterAvailableAtCamp(e){return e.hydrology.bufferL+e.hydrology.reaches[0].waterL;}
export function drinkFromWatershed(world,litres){
  const e=world.ecology,h=e.hydrology,source=getTile(world,STREAM_COLUMN,0),r=h.reaches[0];
  const a=removeWater(h,'bufferL','bufferNkg',litres),b=removeWater(r,'waterL','dissolvedNkg',litres-a.litres);
  const drawn=a.litres+b.litres;
  source.river.inflowL+=b.litres;source.river.consumedL+=drawn;
  e.ledger.drinkingL+=drawn;e.ledger.riverNOutKg+=a.nitrogen+b.nitrogen;
  source.supplies.drinkingWaterL=h.bufferL;
  return drawn;
}
export function refillCampBuffer(world){
  const h=world.ecology.hydrology,source=getTile(world,STREAM_COLUMN,0);
  const a=removeWater(h.reaches[0],'waterL','dissolvedNkg',1-h.bufferL);
  h.bufferL+=a.litres;h.bufferNkg+=a.nitrogen;
  source.river.inflowL+=a.litres;source.supplies.drinkingWaterL=h.bufferL;
}

/** A collector physically visited reach i; water is carried to camp and used
 * that day. It leaves the same watershed/N ledger, never a second stock. */
/** v0.20.0. Water that gathers overnight in a hole dug in the dry stream bed. It comes
 * out of the same groundwater that would have seeped into the stream. */
export function collectSoakWater(world,litres){
  const e=world.ecology,source=getTile(world,STREAM_COLUMN,0);
  if(!world.regionalNeighbours||!finite(litres))throw new RangeError('Invalid soak collection');
  const a=removeWater(e.hydrology,'groundwaterL','groundwaterNkg',litres);
  source.river.inflowL+=a.litres;source.river.consumedL+=a.litres;
  e.ledger.drinkingL+=a.litres;e.ledger.riverNOutKg+=a.nitrogen;
  return a.litres;
}
export function collectReachWater(world,i,litres){
  const e=world.ecology,h=e.hydrology,source=getTile(world,STREAM_COLUMN,0);
  if(!world.regionalResilience||!Number.isSafeInteger(i)||i<1||i>=h.reaches.length||!finite(litres))throw new RangeError('Invalid downstream collection');
  const a=removeWater(h.reaches[i],'waterL','dissolvedNkg',litres);
  source.river.inflowL+=a.litres;source.river.consumedL+=a.litres;
  e.ledger.drinkingL+=a.litres;e.ledger.riverNOutKg+=a.nitrogen;
  return a.litres;
}
