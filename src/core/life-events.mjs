/** Illustrative daily risks; not epidemiological or life-expectancy estimates. */
import {expm1,log1p,pow} from './dmath.mjs';
import {isAlive,damageHealth,resolveExternalHazard,nutritionCapacity} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {seasonalIllnessMultiplier} from './adaptation.mjs';
export const DAY_TICKS=240*60*24;
export const YEAR_TICKS=DAY_TICKS*365;
export function ageYears(h,tick){
  const b=h.biology;if(b.ageAtStartYears===null)return null;
  return b.ageAtStartYears+(Math.min(tick,b.death?.tick??tick)-b.ageReferenceTick)/YEAR_TICKS;
}
export function diseaseRisk(age){return .008+Math.max(0,Math.min(1,(age-40)/60))*.035;}
export function ageingRisk(age){return Math.max(0,Math.min(1,(age-65)/35))*.003;}
/** Provisional annual game-event probabilities; convert to the daily scheduler.
 * Not a real-world disease incidence or actuarial mortality model. */
export const dailyFromAnnual=p=>-expm1(log1p(-p)/365);
export function regionalLifeRisks(age,h,weather=null){
  const ageFactor=Math.max(0,Math.min(1,(age-40)/60));
  return {
    illness:dailyFromAnnual(Math.min(.95,(.40+.40*ageFactor+.15*(1-nutritionCapacity(h)))*seasonalIllnessMultiplier(h,weather))),
    ageing:dailyFromAnnual(Math.min(.85,.65*pow(Math.max(0,age-60)/50,2))),
    accident:dailyFromAnnual(.04)
  };
}
export function nextRandom(world){
  // Persisted 32-bit LCG; one draw returns a uniform value in [0,1).
  world.rngState=(Math.imul(world.rngState,1664525)+1013904223)>>>0;
  return world.rngState/4294967296;
}
export function updateLifeEvents(world,emit,weather=null){
  if(!world.lifeEvents)return;
  for(const h of world.humans.filter(isAlive).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
    const b=h.biology,age=ageYears(h,world.tick)??30;
    const risks=world.regionalBiology?regionalLifeRisks(age,h,world.regionalAdaptation?weather:null):{illness:diseaseRisk(age),ageing:ageingRisk(age),accident:.003};
    if(!world.regionalDisease){
      if(b.disease){
        damageHealth(world,h,world.regionalBiology?8:20,'disease',emit);
        if(!isAlive(h))continue;
        b.disease.daysRemaining--;
        if(b.disease.daysRemaining===0){b.disease=null;emit(world,'human.recovered',{entityId:h.id});}
      }else if(nextRandom(world)<risks.illness){
        b.disease={kind:'generic-illness',daysRemaining:3};
        emit(world,'human.ill',{entityId:h.id});
      }
    }
    if(!isAlive(h))continue;
    if(nextRandom(world)<risks.ageing){damageHealth(world,h,100,'ageing',emit);continue;}
    if(nextRandom(world)<risks.accident)resolveExternalHazard(world,{id:h.id,cause:'accident',damage:10+Math.floor(nextRandom(world)*91)},emit);
  }
}
/** Future reproduction reads this modifier; it does not assert adult eligibility or fertility. */
export function diseaseFertilityModifier(h){return !isAlive(h)||isSymptomatic(h)?0:1;}
