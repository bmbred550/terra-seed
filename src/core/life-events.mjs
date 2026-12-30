/** Illustrative daily risks; not epidemiological or life-expectancy estimates. */
import {isAlive,damageHealth,resolveExternalHazard} from './biology.mjs';
export const DAY_TICKS=240*60*24;
export const YEAR_TICKS=DAY_TICKS*365;
export function ageYears(h,tick){
  const b=h.biology;if(b.ageAtStartYears===null)return null;
  return b.ageAtStartYears+(Math.min(tick,b.death?.tick??tick)-b.ageReferenceTick)/YEAR_TICKS;
}
export function diseaseRisk(age){return .008+Math.max(0,Math.min(1,(age-40)/60))*.035;}
export function ageingRisk(age){return Math.max(0,Math.min(1,(age-65)/35))*.003;}
export function nextRandom(world){
  // Persisted 32-bit LCG; one draw returns a uniform value in [0,1).
  world.rngState=(Math.imul(world.rngState,1664525)+1013904223)>>>0;
  return world.rngState/4294967296;
}
export function updateLifeEvents(world,emit){
  if(!world.lifeEvents)return;
  for(const h of world.humans.filter(isAlive).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
    const b=h.biology,age=ageYears(h,world.tick)??30;
    if(b.disease){
      damageHealth(world,h,20,'disease',emit);
      if(!isAlive(h))continue;
      b.disease.daysRemaining--;
      if(b.disease.daysRemaining===0){b.disease=null;emit(world,'human.recovered',{entityId:h.id});}
    }else if(nextRandom(world)<diseaseRisk(age)){
      b.disease={kind:'generic-illness',daysRemaining:3};
      emit(world,'human.ill',{entityId:h.id});
    }
    if(!isAlive(h))continue;
    if(nextRandom(world)<ageingRisk(age)){damageHealth(world,h,100,'ageing',emit);continue;}
    if(nextRandom(world)<.003)resolveExternalHazard(world,{id:h.id,cause:'accident',damage:10+Math.floor(nextRandom(world)*91)},emit);
  }
}
/** Future reproduction reads this modifier; it does not assert adult eligibility or fertility. */
export function diseaseFertilityModifier(h){return !isAlive(h)||h.biology.disease?0:1;}
