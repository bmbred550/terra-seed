import {initialGovernance,validGovernance} from './governance.mjs';
import {builtArea,structureDryKg,wearStructures,validSettlement} from './settlement.mjs';
import {initialExchange,validExchange} from './exchange.mjs';
import {initialTechnology,technologyDryKg,validTechnology} from './technology-state.mjs';
import {initialYieldEvidence,validYieldEvidence} from './food-forecast.mjs';
/** Regional ecology E1–E3/E5–E6. Patch stocks are authoritative; local cells
 * are read-only visual projections. All biomass is dry kg; N is a conserved
 * model nutrient proxy with a shared fixed N:dry-mass ratio (not field data). */
import {sin,hypot} from './dmath.mjs';
import {FARM_RULES,storageCapacity,farmingDryKg,initialFarming,validFarming,seasonDay} from './farm-state.mjs';
import {CRAFT_RULES as C,WILD_PLANTS} from './methods.mjs';
import {patchImpression,OBSERVATION_RULES} from './observation.mjs';
import {territoryPatches} from './territory.mjs';
import {woodlandArea,geographyFor} from './geography.mjs';
import {coordinate,tileCenter} from './grid.mjs';
import {sampledSoil,regionalWeather,availableMoisture} from './environment.mjs';
import {initialHydrology,hydrologyTotals,validHydrology,channelTilesInPatch,isChannelCell,routeLandSurplus,beginRiverDay,advanceRiver,FISH_EDIBLE_DRY_KG} from './hydrology.mjs';

export const N_PER_KG=.02;
export const SMALL_ANIMAL_BODY_DRY_KG=.8;
export const SMALL_ANIMAL_EDIBLE_DRY_KG=.52;
export const FOOD_TYPES=Object.freeze({
  seed:Object.freeze({kcal:4500,proteinKg:.16,fatKg:.20}),
  root:Object.freeze({kcal:3500,proteinKg:.08,fatKg:.02}),
  meat:Object.freeze({kcal:4500,proteinKg:.45,fatKg:.25}),
  crop:Object.freeze({kcal:3800,proteinKg:.13,fatKg:.06}),
  fish:Object.freeze({kcal:4000,proteinKg:.55,fatKg:.12}),
  driedFish:Object.freeze({kcal:4000,proteinKg:.55,fatKg:.12}),
  driedMeat:Object.freeze({kcal:4500,proteinKg:.45,fatKg:.25})
});
export const FOOD_KEYS=['seed','root','meat','crop'];
export const SETTLEMENT_FOOD_KEYS=[...FOOD_KEYS,'fish','driedFish','driedMeat'];
export const foodKeys=e=>e.settlement?SETTLEMENT_FOOD_KEYS:FOOD_KEYS;
export const STORE_CAPACITY_KG=25; // open camp stash, scenario limit
export const storeRoom=e=>Math.max(0,storageCapacity(e)-foodKeys(e).reduce((n,k)=>n+e.store[k],0)-(e.farming?.seedReserveKg??0));
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const finite=v=>Number.isFinite(v)&&v>=0;
const int=v=>Number.isSafeInteger(v)&&v>=0;
const sum=(values)=>values.reduce((a,b)=>a+b,0);
const biomassFields=['grassKg','wildKg','seedKg','rootKg','cropKg','cropFoodKg','detritusKg'];
const animals=p=>(p.herbivores+p.herbivoreRecruitment)*.8+(p.predators+p.predatorRecruitment)*2+(p.domestic+p.domesticRecruitment)*.8;
const dry=p=>sum(biomassFields.map(k=>p[k]))+animals(p)+(p.woodKg??0)+(p.forestPlantKg??0);
const AQUATIC_BODY_KG=.0001;
const aquaticDry=a=>a.algaeKg+a.detritusKg+(a.consumers+a.recruitment)*AQUATIC_BODY_KG;
export function patchForCell(world,c){
  if(!world.ecology||!c)return null;
  const {q,r}=coordinate(c),size=world.territory.patchSize,cols=world.territory.columns/size;
  return world.ecology.patches[Math.floor(r/size)*cols+Math.floor(q/size)]??null;
}
export function patchDistance(world,a,b){
  const center=p=>tileCenter(world.grid,{q:p.q+(p.columns-1)/2,r:p.r+(p.rows-1)/2});
  const x=center(a),y=center(b);return hypot(x.x-y.x,x.z-y.z);
}
function profile(world,p){
  // Deterministic 25-point sample for a coarse patch, not a census of a million cells.
  const samples=[];
  for(let r=0;r<5;r++)for(let q=0;q<5;q++)samples.push(geographyFor(world.seed,p.q+Math.floor((q+.5)*p.columns/5),p.r+Math.floor((r+.5)*p.rows/5)));
  return {capacity:sum(samples.map(s=>s.capacityL))/samples.length,
    moisture:sum(samples.map(s=>s.waterL))/samples.length,
    grass:sum(samples.map(s=>s.grassKgM2))/samples.length,
    fertility:sum(samples.map(s=>s.geography.fertilityIndex))/samples.length};
}
export function ecologyTotals(e){
  const a=e.hydrology?hydrologyTotals(e.hydrology):{dryKg:aquaticDry(e.aquatic),waterL:0,nitrogenKg:aquaticDry(e.aquatic)*N_PER_KG+e.aquatic.soilNkg};
  const landDry=sum(e.patches.map(dry))+sum(foodKeys(e).map(k=>e.store[k]))+farmingDryKg(e)+technologyDryKg(e)+structureDryKg(e);
  return {dryKg:landDry+a.dryKg,waterL:sum(e.patches.map(p=>p.waterL))+a.waterL,
    nitrogenKg:landDry*N_PER_KG+sum(e.patches.map(p=>p.soilNkg))+a.nitrogenKg};
}
export function initialEcology(world,{refined=false}={}){
  const patches=territoryPatches(world).map(p=>{
    const f=refined?sampledSoil(world,p):profile(world,p),landM2=p.areaM2-(refined?channelTilesInPatch(p,world):p.q===0&&p.r===0?1:0);
    const forest=world.regionalSettlement?woodlandArea(world,p):0,open=landM2-forest;
    return {id:p.id,q:p.q,r:p.r,columns:p.columns,rows:p.rows,areaM2:p.areaM2,landM2,
      capacityL:f.capacity*landM2,waterL:(refined?f.wilt+(f.field-f.wilt)*.8:f.moisture)*landM2,...(refined?{fieldCapacityL:f.field*landM2,wiltL:f.wilt*landM2,drainRate:f.drain}:{}),soilNkg:.025*f.fertility*landM2,
      fertility:f.fertility,grassKg:f.grass*open,wildKg:.016*open,...(world.regionalSettlement?{woodlandM2:forest,woodKg:forest*4,renewedWoodG:0}:{}),
      ...(world.regionalForestFood?{forestPlantKg:forest*.005}:{}),
      seedKg:.0007*open+(world.regionalForestFood?forest*.0002:0),rootKg:.0012*open+(world.regionalForestFood?forest*.0003:0),cropKg:0,cropFoodKg:0,detritusKg:5.5*landM2,
      herbivores:Math.floor(open/1600),predators:0,domestic:0,farmM2:0,pastureM2:0,
      herbivoreRecruitment:0,predatorRecruitment:0,domesticRecruitment:0};
  });
  // Half of the existing symbolic riverbank tile is channel surface; this
  // is a tiny algal/invertebrate web, not a fishery or new water source.
  const e={day:0,patches,hydrology:refined?initialHydrology(world):null,aquatic:refined?null:{areaM2:.5,algaeKg:.012,detritusKg:.025,soilNkg:.002,consumers:12,recruitment:0},store:Object.fromEntries((world.regionalSettlement?SETTLEMENT_FOOD_KEYS:FOOD_KEYS).map(k=>[k,0])),
    knownPatches:[patches[0].id],observed:{[patches[0].id]:{seedKg:patches[0].seedKg,rootKg:patches[0].rootKg,herbivores:patches[0].herbivores,...(refined?{day:0}:{}),...(world.regionalLearning?patchImpression(world.seed,world.humans[0].id,0,patches[0],0,OBSERVATION_RULES.spread):{})}},ledger:{initial:null,rainL:0,debugWaterL:0,evaporationL:0,transpirationL:0,drainageL:0,overflowL:0,
      growthKg:0,respirationKg:0,consumedKg:0,debugTrimKg:0,leachedNkg:0,harvestedKg:0,spoiledKg:0,...(world.regionalLearning?{arrivedKg:0,departedKg:0}:{}),...(refined?{riverEvaporationL:0,riverDischargeL:0,drinkingL:0,riverNOutKg:0}:{})},
    metrics:{energyDemandKcal:0,energyIntakeKcal:0,shortfallDays:0,proteinShortfallDays:0,fatShortfallDays:0,waterShortfallDays:0,personDays:0,harvestKg:0,travelHours:0,labourHours:0,...(world.regionalLearning?{reserveHunted:0}:{}),...(world.regionalYield?{yieldSurveyVisits:0}:{})},
    lastDay:null,...(world.regionalYield?{yieldEvidence:initialYieldEvidence()}:{})};
  // Explicit initial predator population in one suitable habitat patch; not a spawn during simulation.
  patches[Math.min(11,patches.length-1)].predators=1;
  if(world.regionalAgriculture)e.farming=initialFarming(world.regionalEcologyRefinement,world.regionalLearning);
  if(world.regionalTechnology)e.technology=initialTechnology(world,e);
  if(world.regionalSettlement)e.settlement={roles:{},dryDay:null,driedTodayKg:0,fishSeen:{},fishHours:0,fishCaught:0,driedKg:0,shelters:0,racks:0,shelterWear:0,rackWear:0,builtShelters:0,builtRacks:0,buildHours:0,dryHours:0,woodCollectedG:0};
  if(world.governanceMode!=null)e.governance=initialGovernance();
  if(world.regionalExchange)e.exchange=initialExchange(world.regionalSettlement);
  e.ledger.initial=ecologyTotals(e);
  return e;
}
export function ecologyBalance(e){
  const t=ecologyTotals(e),l=e.ledger,i=l.initial,carried=(l.arrivedKg??0)-(l.departedKg??0); // food people carried between valleys
  return {dryKg:t.dryKg-(i.dryKg+carried+l.growthKg-l.respirationKg-l.consumedKg-l.debugTrimKg),
    waterL:t.waterL-(i.waterL+l.rainL+l.debugWaterL-l.evaporationL-l.transpirationL-l.drainageL-l.overflowL-(l.riverEvaporationL??0)-(l.riverDischargeL??0)-(l.drinkingL??0)),
    nitrogenKg:t.nitrogenKg-(i.nitrogenKg+carried*N_PER_KG-l.consumedKg*N_PER_KG-l.debugTrimKg*N_PER_KG-l.leachedNkg-(l.riverNOutKg??0))};
}
export function validEcology(world){
  const e=world.ecology;if(e===null)return true;
  if(!world.territory||!e||!int(e.day)||e.day!==Math.floor(world.tick/345600)||!Array.isArray(e.patches)||!e.store||!e.ledger||!e.metrics||!Array.isArray(e.knownPatches))return false;
  const a=e.aquatic;
  if(e.hydrology===undefined)return false;
  if(e.hydrology!==null){if(a!==null||!validHydrology(world,e.hydrology))return false;}
  else if(!a||a.areaM2!==.5||![a.algaeKg,a.detritusKg,a.soilNkg,a.recruitment].every(finite)||a.recruitment>=1||!int(a.consumers))return false;
  const layout=territoryPatches(world);
  if(!validGovernance(world)||!validSettlement(world)||Object.keys(e.store).length!==foodKeys(e).length||e.patches.length!==layout.length||!foodKeys(e).every(k=>finite(e.store[k]))||foodKeys(e).reduce((n,k)=>n+e.store[k],0)+(e.farming?.seedReserveKg??0)>storageCapacity(e)+1e-8)return false;
  for(let i=0;i<layout.length;i++){
    const p=e.patches[i],x=layout[i];
    if(!p||!['id','q','r','columns','rows','areaM2'].every(k=>p[k]===x[k])||p.landM2!==p.areaM2-(e.hydrology?channelTilesInPatch(p,world):i===0?1:0)||
      ![p.capacityL,p.waterL,p.soilNkg,p.fertility,p.farmM2,p.pastureM2,...biomassFields.map(k=>p[k])].every(finite)||p.capacityL<=0||p.waterL>p.capacityL+1e-8||p.fertility>1||p.farmM2+p.pastureM2>p.landM2||
      ![p.herbivores,p.predators,p.domestic].every(int)||!['herbivoreRecruitment','predatorRecruitment','domesticRecruitment'].every(k=>finite(p[k])&&p[k]<1))return false;
    if(world.regionalSettlement&& (p.woodlandM2!==woodlandArea(world,p)||!finite(p.woodKg)||p.woodKg>p.woodlandM2*8+1e-8||!int(p.renewedWoodG)||!p.woodlandM2&&p.renewedWoodG!==0||p.farmM2+p.pastureM2>p.landM2-p.woodlandM2-builtArea(e,p)))return false;
    if(world.regionalForestFood?(!finite(p.forestPlantKg)||p.forestPlantKg>p.woodlandM2*.018+1e-8):p.forestPlantKg!==undefined)return false;
    if(world.regionalGeography){
      const soil=sampledSoil(world,p);
      if(p.capacityL!==soil.capacity*p.landM2||p.fieldCapacityL!==soil.field*p.landM2||p.wiltL!==soil.wilt*p.landM2||p.drainRate!==soil.drain||p.fertility!==soil.fertility)return false;
    }
    if(e.hydrology&&(![p.fieldCapacityL,p.wiltL,p.drainRate].every(finite)||!(p.wiltL<p.fieldCapacityL&&p.fieldCapacityL<p.capacityL&&p.drainRate>0&&p.drainRate<=1)))return false;
  }
  if(!e.observed||!e.knownPatches.every(id=>e.observed[id]&&finite(e.observed[id].seedKg)&&finite(e.observed[id].rootKg)&&int(e.observed[id].herbivores)&&(world.regionalLearning?e.observed[id].wildKg===null||finite(e.observed[id].wildKg):e.observed[id].wildKg===undefined)&&(!e.hydrology||int(e.observed[id].day)&&e.observed[id].day<=e.day)))return false;
  if(new Set(e.knownPatches).size!==e.knownPatches.length||!e.knownPatches.includes(layout[0].id)||!e.knownPatches.every(id=>layout.some(p=>p.id===id)))return false;
  const keys=['rainL','debugWaterL','evaporationL','transpirationL','drainageL','overflowL','growthKg','respirationKg','consumedKg','debugTrimKg','leachedNkg','harvestedKg','spoiledKg'];
  if(e.hydrology)keys.push('riverEvaporationL','riverDischargeL','drinkingL','riverNOutKg');
  if(world.regionalLearning)keys.push('arrivedKg','departedKg');
  if(!e.ledger.initial||!['dryKg','waterL','nitrogenKg'].every(k=>finite(e.ledger.initial[k]))||!keys.every(k=>finite(e.ledger[k]))||
     !['energyDemandKcal','energyIntakeKcal','shortfallDays','proteinShortfallDays','fatShortfallDays','waterShortfallDays','personDays','harvestKg','travelHours','labourHours'].every(k=>finite(e.metrics[k]))||(world.regionalLearning?!int(e.metrics.reserveHunted):e.metrics.reserveHunted!==undefined))return false;
  if(e.day===0?e.lastDay!==null:(!e.lastDay||!['energyDemandKcal','energyIntakeKcal','shortfalls'].every(k=>finite(e.lastDay[k]))))return false;
  if((world.regionalYield?!int(e.metrics.yieldSurveyVisits):e.metrics.yieldSurveyVisits!==undefined)||!validYieldEvidence(world)||!validFarming(world)||!validTechnology(world)||!validExchange(world))return false;
  // Daily rounding adds up in long worlds (about 0.02 L of 224 million L after 44
  // years), so the allowance grows with age once a world is past 20 years.
  const balance=ecologyBalance(e),tot=ecologyTotals(e),age=Math.max(1,e.day/7300);
  return Object.keys(balance).every(k=>Math.abs(balance[k])<1e-10*age*Math.max(1,tot[k],e.ledger.initial[k])+1e-5);
}
export function projectEcology(world){
  if(!world.ecology)return;
  for(const c of world.cells){
    if(isChannelCell(c))continue;
    const p=patchForCell(world,c);
    c.waterL=clamp(p.waterL/p.capacityL)*c.capacityL;
    c.grassKgM2=c.geography.biome==='temperate-woodland'?0:clamp(p.grassKg/Math.max(1,p.landM2-(p.woodlandM2??0)),0,.35);
    c.organicKgM2=p.detritusKg/p.landM2;
  }
}
export function weatherFor(day,climate){
  const phase=2*Math.PI*(day%365-80)/365,season=sin(phase);
  return {temperatureC:climate.temperatureC+10*season,
    sunlight:clamp(climate.sunlight+.20*season),
    rainMm:24*climate.rainMmPerHour*(1-.25*season)};
}
function loss(p,key,amount){const removed=Math.min(p[key],Math.max(0,amount));p[key]-=removed;return removed;}
function detritus(p,key,rate){p.detritusKg+=loss(p,key,p[key]*rate);}
function grow(e,p,key,K,r,factor,allocations=null,peakShare=Infinity){
  if(K<=0||p[key]<=0)return;
  const potential=Math.max(0,Math.min(r*p[key]*(1-p[key]/K),peakShare*r*K)*factor);
  const waterCost=e.hydrology?200:20;
  const added=Math.min(potential,Math.max(0,K-p[key]),p.soilNkg/N_PER_KG,Math.max(0,p.waterL-(p.wiltL??0))/waterCost);
  p.soilNkg-=added*N_PER_KG;p.waterL-=added*waterCost;
  e.ledger.growthKg+=added;e.ledger.transpirationL+=added*waterCost;
  if(allocations){let remain=added;for(const [target,fraction] of allocations){const a=added*fraction;p[target]+=a;remain-=a;}p[key]+=remain;}
  else p[key]+=added;
}
function respire(e,p,kg){e.ledger.respirationKg+=kg;p.soilNkg+=kg*N_PER_KG;}
// Grazing and predation consume real biomass. Births require enough food mass to
// create whole new bodies; fractional potential carries recruitment only, not hidden biomass.
function cohort(e,p,key,recruitKey,bodyKg,foodKg,capacity,deathRate){
  const count=p[key],rate=capacity>0?Math.max(0,1-count/capacity):0;
  let eaten=foodKg;
  const potential=Math.min(count*.015*rate,eaten*.18/bodyKg);
  const accrued=p[recruitKey]+potential;
  const born=Math.floor(accrued);
  p[recruitKey]=accrued-Math.floor(accrued);
  const deaths=Math.min(count,Math.floor(count*deathRate+(count&&eaten<count*bodyKg*.004?1:0)));
  p[key]=count+born-deaths;
  p.detritusKg+=deaths*bodyKg;
  eaten-=potential*bodyKg;
  if(!p[key]&&p[recruitKey]){p.detritusKg+=p[recruitKey]*bodyKg;p[recruitKey]=0;}
  const waste=eaten*.35;p.detritusKg+=waste;respire(e,p,eaten-waste);
}
export function updatePatchDay(e,p,weather,day,regenerative=false,wildRegrowth=1,peakShare=Infinity){
  const l=e.ledger,area=p.landM2,rain=weather.rainMm*area;
  p.waterL+=rain;l.rainL+=rain;
  const overflow=Math.max(0,p.waterL-p.capacityL);p.waterL-=overflow;if(!e.hydrology)l.overflowL+=overflow;
  const evap=Math.min(p.waterL,Math.max(0,weather.temperatureC)*weather.sunlight*.09*area);
  p.waterL-=evap;l.evaporationL+=evap;
  const drain=Math.min(p.waterL,Math.max(0,p.waterL-(p.fieldCapacityL??p.capacityL*.70))*(p.drainRate??.04));
  p.waterL-=drain;
  const leached=Math.min(p.soilNkg,drain*.000002);p.soilNkg-=leached;
  if(e.hydrology)routeLandSurplus(e,p,overflow,drain,leached);else{l.drainageL+=drain;l.leachedNkg+=leached;}
  const moisture=e.hydrology?availableMoisture(p):clamp(p.waterL/(p.capacityL*.45)),temperature=clamp((weather.temperatureC-2)/18);
  const f=moisture*temperature*weather.sunlight*(e.hydrology?.reaches?(.7+.3*p.fertility):1);
  const freeArea=area-p.farmM2-(p.woodlandM2??0)-builtArea(e,p);
  if(p.woodlandM2){
    grow(e,p,'woodKg',p.woodlandM2*8,.0008,f);
    if(p.forestPlantKg!==undefined){
      const seedSeason=day%365>=210&&day%365<300;
      grow(e,p,'forestPlantKg',p.woodlandM2*.018,.004,f,[['seedKg',seedSeason?.18:.01],['rootKg',.15]],peakShare);
      detritus(p,'forestPlantKg',.0005+(moisture<.15?.002:0));
    }
    const fallen=Math.floor(p.woodKg*.00006*1000);
    p.woodKg-=fallen/1000;p.renewedWoodG+=fallen;e.technology.deposits[p.id].wood+=fallen;
    const rot=Math.floor(e.technology.deposits[p.id].wood*.0005);e.technology.deposits[p.id].wood-=rot;p.detritusKg+=rot/1000;
  }
  for(const [key,cap] of [['grassKg',.30*freeArea],['wildKg',.027*freeArea],['cropKg',.16*p.farmM2]]){
    // Once habitat is allocated elsewhere, excess vegetation dies into litter.
    p.detritusKg+=loss(p,key,Math.max(0,p[key]-cap)*.03);
  }
  grow(e,p,'grassKg',.30*freeArea,.012,f);
  const seedSeason=day%365>=110&&day%365<270;
  grow(e,p,'wildKg',.027*freeArea,.012*wildRegrowth,f,[['seedKg',seedSeason?.28:.025],['rootKg',.32]],peakShare);
  if(!e.farming)grow(e,p,'cropKg',.16*p.farmM2,.035,f,[['cropFoodKg',.40]]);
  else if(e.farming.sownDay!==null&&seasonDay(day)<FARM_RULES.harvestStart)grow(e,p,'cropKg',.16*p.farmM2,.055,f,[['cropFoodKg',.45]]);
  detritus(p,'grassKg',.0007+(moisture<.15?.005:0));
  detritus(p,'wildKg',.00035+(moisture<.15?.003:0));
  detritus(p,'seedKg',.002);detritus(p,'rootKg',.0007);
  detritus(p,'cropKg',.001);detritus(p,'cropFoodKg',.003);
  // Seed bank recruits slowly if a viable wild plant stock remains or edible seeds exist.
  if(p.wildKg<.027*freeArea*.5){const x=loss(p,'seedKg',Math.min(p.seedKg*.002,Math.max(0,.027*freeArea-p.wildKg)));p.wildKg+=x;}
  // Existing living root storage can also support regrowth of the wild plant
  // cohort, as a finite transfer (not atmospheric biomass creation).
  if(regenerative&&moisture>.1&&p.wildKg<.027*freeArea*.5){
    const x=loss(p,'rootKg',Math.min(p.rootKg*.001*moisture*temperature,Math.max(0,.027*freeArea*.5-p.wildKg)));p.wildKg+=x;
  }
  const pastureShare=freeArea>0?p.pastureM2/freeArea:0;
  const wildAvailable=p.grassKg*(1-pastureShare),domesticAvailable=p.grassKg*pastureShare;
  const eaten=loss(p,'grassKg',Math.min(p.herbivores*.018,wildAvailable));
  cohort(e,p,'herbivores','herbivoreRecruitment',.8,eaten,Math.max(0,freeArea-p.pastureM2)/900,.001);
  const eatenDomestic=loss(p,'grassKg',Math.min(p.domestic*.023,domesticAvailable));
  cohort(e,p,'domestic','domesticRecruitment',.8,eatenDomestic,p.pastureM2/35,.001);
  // Predator consumption is whole prey; one predator needs a small annual prey flow.
  const kills=Math.min(p.herbivores,Math.floor(p.predators*.025+(day%40===0&&p.predators?1:0)));
  p.herbivores-=kills;if(!p.herbivores){p.detritusKg+=p.herbivoreRecruitment*.8;p.herbivoreRecruitment=0;}
  // Predator mortality is based on annual prey scarcity, not one zero-kill day.
  if(day%40===0&&p.predators){
    if(kills===0){p.predators--;p.detritusKg+=2;if(!p.predators){p.detritusKg+=p.predatorRecruitment*2;p.predatorRecruitment=0;}}
    else cohort(e,p,'predators','predatorRecruitment',2,kills*.8,Math.max(1,freeArea/10000),0);
  }else if(kills){const x=kills*.8;p.detritusKg+=x*.35;respire(e,p,x*.65);}
  // Microbial mineralization; organic matter loses dry mass to atmosphere, N returns.
  const decomposed=loss(p,'detritusKg',p.detritusKg*.00012*moisture*temperature);
  respire(e,p,decomposed);
}
export function updateAquaticDay(e,weather,hasFlow){
  const a=e.aquatic,light=clamp(weather.sunlight),temp=clamp((weather.temperatureC-2)/18);
  const K=a.areaM2*.08;
  const added=hasFlow?Math.min(Math.max(0,.08*a.algaeKg*(1-a.algaeKg/K)*light*temp),a.soilNkg/N_PER_KG):0;
  a.algaeKg+=added;a.soilNkg-=added*N_PER_KG;e.ledger.growthKg+=added;
  a.detritusKg+=loss(a,'algaeKg',a.algaeKg*(hasFlow?.005:.08));
  const eaten=loss(a,'algaeKg',a.consumers*.000025);
  cohort(e,a,'consumers','recruitment',AQUATIC_BODY_KG,eaten,a.areaM2*120,.005);
  respire(e,a,loss(a,'detritusKg',a.detritusKg*.003*temp));
}
export function advanceEnvironment(world){
  const e=world.ecology;e.day++;
  const weather=e.hydrology?regionalWeather(world,e.day):weatherFor(e.day,world.climate);
  if(e.hydrology)beginRiverDay(e.hydrology);
  // During a tending test, fresh growth leaves signs on both grounds and they fade.
  // Nobody knows these amounts: a paid look later turns them into an estimate.
  const test=world.regionalLearning?world.knowledge.tendingTrial:null;
  if(test){test.tendedTraceKg*=1-C.traceFade;test.controlTraceKg*=1-C.traceFade;}
  for(const p of e.patches){
    const before=p.seedKg+p.rootKg;
    updatePatchDay(e,p,weather,e.day,world.regionalEcologyRefinement,world.sensitivity?.wildRegrowth,world.regionalLearning?world.sensitivity?.peakShare??WILD_PLANTS.peakShare:Infinity);
    if(test&&(p.id===test.patchId||p.id===test.controlId))test[p.id===test.patchId?'tendedTraceKg':'controlTraceKg']+=Math.max(0,p.seedKg+p.rootKg-before);
  }
  if(e.hydrology)advanceRiver(e,weather);else updateAquaticDay(e,weather,world.cells.some(c=>c.river?.inflowLPerMinute>0));
  if(e.farming){
    // The season ends even if no worker can make the harvest. Residue returns to litter.
    const f=e.farming,p=e.patches[0];
    if(f.sownDay!==null&&seasonDay(e.day)>FARM_RULES.harvestEnd){
      if(world.regionalLearning)f.closelySown=false;
      if(world.regionalEcologyRefinement){f.completedAreaM2+=p.farmM2;f.completedHarvestKg+=f.seasonHarvestKg;f.seasonHarvestKg=0;}
      f.cropLostKg+=p.cropFoodKg;p.detritusKg+=p.cropKg+p.cropFoodKg;p.cropKg=0;p.cropFoodKg=0;p.farmM2=0;f.sownDay=null;
    }
    const protectedSeed=Math.min(f.seedReserveKg,f.bins*FARM_RULES.binCapacityKg),spoiled=protectedSeed*.0005+(f.seedReserveKg-protectedSeed)*.001;f.seedReserveKg-=spoiled;f.wildSeedKg=f.seedReserveKg+spoiled>0?f.wildSeedKg*f.seedReserveKg/(f.seedReserveKg+spoiled):0;p.detritusKg+=spoiled;f.seedSpoiledKg+=spoiled;e.ledger.spoiledKg+=spoiled;
  }
  let protectedRoom=e.farming?Math.max(0,e.farming.bins*FARM_RULES.binCapacityKg-e.farming.seedReserveKg):0;
  for(const key of foodKeys(e)){
    const protectedKg=key==='seed'||key==='crop'?Math.min(protectedRoom,e.store[key]):0;protectedRoom-=protectedKg;
    const inPits=key==='root'&&e.farming?.pits?Math.min(e.store.root,e.farming.pits*C.pitCapacityKg):0;
    if(key==='root')recordPitTrial(world,inPits);
    const spoiled=inPits*C.pitRootSpoilage+(e.store[key]-protectedKg-inPits)*(key==='meat'||key==='fish'?.08:key==='driedFish'||key==='driedMeat'?.006:key==='root'?.012:.002)+protectedKg*.0005;
    e.store[key]-=spoiled;e.patches[0].detritusKg+=spoiled;e.ledger.spoiledKg+=spoiled;
  }
  if(world.regionalLearning)wearFiberGoods(e);
  if(e.settlement){e.settlement.driedTodayKg=0;wearStructures(e);}
  return weather;
}
/** Rot that has built up in the pit and in the open stash since the experimenter
 * last looked. Physical record only; judging it takes a paid look. */
function recordPitTrial(world,inPits){
  const t=world.regionalLearning&&world.knowledge.pitTrial;if(!t)return;
  const open=world.ecology.store.root-inPits;
  t.pitKgDays+=inPits;t.pitLostKg+=inPits*C.pitRootSpoilage;t.openKgDays+=open;t.openLostKg+=open*C.openRootSpoilage;
}
/** Average service life of woven goods. A failed item returns its fiber to litter;
 * food that no longer fits is spilled, not kept in imaginary space. */
function wearFiberGoods(e){
  const f=e.farming,litter=e.patches[0];
  for(const [items,wear,total,life,fiber] of [['bins','binWear','binsWornOut',C.binLifeDays,FARM_RULES.binFiberKg],['pits','pitWear','pitsWornOut',C.pitLifeDays,C.pitFiberKg]]){
    if(!f[items]){f[wear]=0;continue;}
    f[wear]+=f[items]/life;
    while(f[wear]>=1&&f[items]>0){f[wear]--;f[items]--;f[total]++;litter.detritusKg+=fiber;}
  }
  let excess=foodKeys(e).reduce((n,k)=>n+e.store[k],0)+f.seedReserveKg-storageCapacity(e);
  for(const key of [...['crop','root','seed','meat'],...(e.settlement?['fish','driedFish','driedMeat']:[])]){
    if(excess<=0)break;
    const lost=Math.min(excess,e.store[key]);e.store[key]-=lost;excess-=lost;litter.detritusKg+=lost;e.ledger.spoiledKg+=lost;
  }
  if(excess>0){
    const lost=Math.min(excess,f.seedReserveKg),keep=f.seedReserveKg>0?1-lost/f.seedReserveKg:0;
    f.seedReserveKg-=lost;f.wildSeedKg*=keep;f.seedSpoiledKg+=lost;litter.detritusKg+=lost;e.ledger.spoiledKg+=lost;
  }
}
/** Digging roots takes plants with it, by the kilogram dug rather than by the share of
 * whatever is left, so returning to a thin stand does not kill it over and over.
 * Called after a real harvest; the lost plants become litter on the same ground. */
export function loseDugPlants(world,p,takenKg){
  if(!world.regionalLearning||!(takenKg>0))return;
  const damage=takenKg/WILD_PLANTS.rootsPerPlant*(world.sensitivity?.digLoss??WILD_PLANTS.digLoss);
  const fraction=p.forestPlantKg?(p.forestPlantKg/(p.wildKg+p.forestPlantKg)):0;
  p.detritusKg+=loss(p,'wildKg',damage*(1-fraction));
  if(fraction)p.detritusKg+=loss(p,'forestPlantKg',damage*fraction);
}
export function ecologyDebugWater(world,c,litres){
  const p=patchForCell(world,c),added=Math.min(litres,p.capacityL-p.waterL);
  p.waterL+=added;world.ecology.ledger.debugWaterL+=litres;world.ecology.ledger.overflowL+=litres-added;
  projectEcology(world);return added;
}
export function ecologyDebugTrim(world,c,fraction){
  const p=patchForCell(world,c),removed=Math.min(p.grassKg,c.grassKgM2*fraction);
  p.grassKg-=removed;world.ecology.ledger.debugTrimKg+=removed;projectEcology(world);return removed;
}

/** E7 read-only measured availability; not a sustainable carrying-capacity cap. */
export function regionalFoodReport(world){
  const e=world.ecology;if(!e)return null;
  const known=new Set(e.knownPatches);
  const energy=p=>p.seedKg*FOOD_TYPES.seed.kcal+p.rootKg*FOOD_TYPES.root.kcal+p.herbivores*SMALL_ANIMAL_EDIBLE_DRY_KG*FOOD_TYPES.meat.kcal+p.cropFoodKg*FOOD_TYPES.crop.kcal;
  return {day:e.day,...(e.hydrology?{fishCount:sum(e.hydrology.reaches.map(r=>r.fish)),fishStandingEdibleDryKg:sum(e.hydrology.reaches.map(r=>r.fish))*FISH_EDIBLE_DRY_KG}:{}),standingEdibleKcal:sum(e.patches.map(energy)),
    knownObservedEdibleKcal:sum(e.knownPatches.map(id=>{const o=e.observed[id];return o.seedKg*FOOD_TYPES.seed.kcal+o.rootKg*FOOD_TYPES.root.kcal+o.herbivores*SMALL_ANIMAL_EDIBLE_DRY_KG*FOOD_TYPES.meat.kcal;})),
    knownActualEdibleKcal:sum(e.patches.filter(p=>known.has(p.id)).map(energy)),
    storedKcal:sum(foodKeys(e).map(k=>e.store[k]*FOOD_TYPES[k].kcal)),
    harvestedDryKg:e.ledger.harvestedKg,consumedDryKg:e.ledger.consumedKg,spoiledDryKg:e.ledger.spoiledKg,
    energyDemandKcal:e.metrics.energyDemandKcal,energyIntakeKcal:e.metrics.energyIntakeKcal,
    shortfallPersonDays:e.metrics.shortfallDays,proteinShortfallPersonDays:e.metrics.proteinShortfallDays,
    fatShortfallPersonDays:e.metrics.fatShortfallDays,waterShortfallPersonDays:e.metrics.waterShortfallDays};
}
