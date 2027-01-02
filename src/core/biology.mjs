import {validDisease,isSymptomatic,diseaseMovementFactor} from './disease-state.mjs';
/** Illustrative accelerated game mechanics, not human medical thresholds. */
export const BIOLOGY_RULES=Object.freeze({
  food:Object.freeze({graceMinutes:240,damagePerMinute:1}),
  water:Object.freeze({graceMinutes:60,damagePerMinute:4}),
  energy:Object.freeze({graceMinutes:30,damagePerMinute:2})
});
export const EXTERNAL_CAUSES=Object.freeze(['accident','disaster','conflict','violence']);
const DEPRIVATION_CAUSES=Object.freeze({food:'starvation',water:'dehydration',energy:'exhaustion'});
const causes=['disease','ageing','malnutrition',...Object.values(DEPRIVATION_CAUSES),...EXTERNAL_CAUSES.map(c=>'external:'+c)];
export const initialBiology=()=>({health:100,status:'alive',deprivationMinutes:{food:0,water:0,energy:0},death:null,ageAtStartYears:null,ageReferenceTick:null,disease:null});
export const isAlive=h=>h?.biology?.status==='alive';
export function validBiology(b,tick,regionalBiology=false,regionalDisease=false,regionalBalance=false){
  if(!b||!Number.isInteger(b.health)||b.health<0||b.health>100||!b.deprivationMinutes)return false;
  for(const [key,rule] of Object.entries(BIOLOGY_RULES)){
    const n=b.deprivationMinutes[key];if(!Number.isInteger(n)||n<0||n>rule.graceMinutes)return false;
  }
  if(b.ageAtStartYears===null){if(b.ageReferenceTick!==null)return false;}
  else if(!Number.isFinite(b.ageAtStartYears)||b.ageAtStartYears<0||b.ageAtStartYears>150||!Number.isSafeInteger(b.ageReferenceTick)||b.ageReferenceTick<0||b.ageReferenceTick>tick)return false;
  if(!validDisease(b.disease,Math.floor(tick/(240*60*24)),regionalDisease,b.status==='alive'))return false;
  if(regionalBiology?!validNutrition(b.nutrition):b.nutrition!==undefined)return false;
  if(regionalBalance?!validNutritionRemainder(b.nutritionRemainder):b.nutritionRemainder!==undefined)return false;
  if(b.status==='alive')return b.health>0&&b.death===null;
  return b.status==='dead'&&b.health===0&&!!b.death&&Number.isSafeInteger(b.death.tick)&&b.death.tick>=0&&b.death.tick<=tick&&causes.includes(b.death.cause);
}
/** Only motion is constrained here; resting, observing and local consumption remain possible. */
export function movementCapacity(h){
  if(!isAlive(h)||h.needs.energy<=0)return 0;
  return h.biology.health/100*Math.min(1,h.needs.energy/20)*diseaseMovementFactor(h)*nutritionCapacity(h);
}
export function damageHealth(world,h,amount,cause,emit){
  if(!isAlive(h)||amount<=0)return false;
  const before=h.biology.health;
  h.biology.health=Math.max(0,before-amount);
  if(h.biology.health===0){
    h.biology.status='dead';h.biology.death={tick:world.tick,cause};h.target=null;
    emit(world,'human.died',{entityId:h.id,cause});
  }
  return true;
}
/** Internal domain integration: actual hazard generation is deliberately absent. */
export function resolveExternalHazard(world,hazard,emit){
  if(!hazard||typeof hazard.id!=='string'||!EXTERNAL_CAUSES.includes(hazard.cause)||!Number.isInteger(hazard.damage)||hazard.damage<1||hazard.damage>100)return {ok:false,reason:'Invalid external hazard'};
  const h=world.humans.find(e=>e.id===hazard.id);
  if(!isAlive(h))return {ok:false,reason:'Unknown or deceased human'};
  emit(world,'human.hazard',{entityId:h.id,cause:hazard.cause,damage:hazard.damage});
  damageHealth(world,h,hazard.damage,'external:'+hazard.cause,emit);
  return {ok:true};
}
/** Called once per simulated minute AFTER consumption/rest. A rescue this minute counts. */
export function updateBiology(world,emit){
  for(const h of [...world.humans].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
    if(!isAlive(h))continue;
    const n=h.needs,b=h.biology,d=b.deprivationMinutes;
    const critical={food:n.hunger>=100,water:n.thirst>=100,energy:n.energy<=0};
    const contributions=[];
    for(const key of ['water','energy','food']){
      const rule=BIOLOGY_RULES[key];
      // Count consecutive saturated minutes up to the grace limit; then damage on every further minute.
      if(critical[key]){
        if(d[key]>=rule.graceMinutes)contributions.push({key,amount:rule.damagePerMinute});
        d[key]=Math.min(rule.graceMinutes,d[key]+1);
      }else d[key]=0;
    }
    if(contributions.length){
      // Aggregate once, assign primary cause by largest damage, tie order water/energy/food.
      const primary=[...contributions].sort((a,b)=>b.amount-a.amount)[0];
      damageHealth(world,h,contributions.reduce((sum,c)=>sum+c.amount,0),DEPRIVATION_CAUSES[primary.key],emit);
    }else if(!isSymptomatic(h)&&n.hunger<60&&n.thirst<60&&n.energy>=40){b.health=Math.min(100,b.health+1);}
  }
}

/** Region-only provisional game stress parameters, in equivalent shortfall days.
 * These are explicitly NOT human physiological or medical thresholds. */
export const NUTRITION_RULES=Object.freeze({
  water:Object.freeze({cap:4,grace:1,recovery:1,damage:24,adequate:.95}),
  energy:Object.freeze({cap:14,grace:3,recovery:.5,damage:8,adequate:.95}),
  protein:Object.freeze({cap:28,grace:7,recovery:.5,damage:3,adequate:1}),
  fat:Object.freeze({cap:28,grace:7,recovery:.5,damage:3,adequate:1})
});
/** v0.15.0: how fast going short wears a body down. The older rates killed a healthy
 * adult in about 16 days without any food and 40 days without fat. Healthy adults on
 * total hunger strikes have died after some 45 to 73 days, and volunteers on half
 * rations for 24 weeks grew very thin but lived. `slower` stretches the weeks before
 * weakness peaks; damage follows the missing share to the power 1.5, so half rations
 * hurt much less than none. Game values set from those durations, not fitted to
 * population results; see docs/REBALANCE.md.
 * `cap` keeps a long lack of fat or protein alone from taking more than about 30% of
 * someone's strength. Before, people with a full stomach of roots lost three quarters
 * of it, could no longer walk to food, and starved with tonnes still in the ground. */
const SLOW_HUNGER=Object.freeze({water:null,energy:Object.freeze({slower:.45,damage:1.75}),protein:Object.freeze({slower:.5,damage:.5,cap:11}),fat:Object.freeze({slower:.5,damage:.5,cap:11})});
export const initialNutrition=()=>({water:0,energy:0,protein:0,fat:0});
// Micro-health-point units let fractional damage cross integer health thresholds
// deterministically without rounding up every day. Keep causes separate and
// combine protein/fat once, as in the original model.
const DAMAGE_UNIT=1000000;
export const initialNutritionRemainder=()=>({water:0,energy:0,malnutrition:0});
const validNutritionRemainder=r=>!!r&&Object.keys(r).length===3&&['water','energy','malnutrition'].every(k=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<DAMAGE_UNIT);

export function validNutrition(n){
  return !!n&&Object.keys(n).length===4&&Object.entries(NUTRITION_RULES).every(([k,r])=>Number.isFinite(n[k])&&n[k]>=0&&n[k]<=r.cap);
}
/** A bounded physical capability factor. Legacy or fully supplied actors get 1. */
export function nutritionCapacity(h){
  const n=h.biology.nutrition,r=NUTRITION_RULES;
  if(!n)return 1;
  return 1-.75*Math.max(n.water/r.water.cap,n.energy/r.energy.cap,n.protein/r.protein.cap,n.fat/r.fat.cap);
}
/** Daily regional reducer called exactly once after actual camp intake.
 * Ratios compare consumed amounts to modeled needs, not accessible stock.
 * Does not mutate supplies, demand, or the legacy consecutive-day diagnostics. */
export function updateRegionalBiology(world,h,ratios,emit){
  if(!isAlive(h))return;
  if(!world.regionalBiology||!validNutrition(h.biology.nutrition)||
    (world.regionalBalance&&!validNutritionRemainder(h.biology.nutritionRemainder))||
    !Object.keys(NUTRITION_RULES).every(k=>Number.isFinite(ratios?.[k])&&ratios[k]>=0))throw new Error('Invalid regional biological update');
  const n=h.biology.nutrition,damage={};
  let adequate=true;
  for(const [k,r] of Object.entries(NUTRITION_RULES)){
    const ratio=Math.min(1,ratios[k]);
    // Absorb floating-point rounding at equality in proportional allocation.
    const meets=ratio+1e-10>=r.adequate;
    adequate&&=meets;
    const slow=world.regionalRebalance?SLOW_HUNGER[k]:null,missing=1-ratio;
    n[k]=meets?Math.max(0,n[k]-r.recovery):Math.min(slow?.cap??r.cap,n[k]+(slow?missing*slow.slower:missing));
    const excess=!meets&&n[k]>r.grace?(slow?missing*Math.sqrt(missing)*slow.damage:missing*r.damage):0;
    damage[k]=world.regionalBalance?excess:Math.ceil(excess);
  }
  let injury={water:damage.water,energy:damage.energy,malnutrition:Math.max(damage.protein,damage.fat)};
  if(world.regionalBalance){
    const pending=h.biology.nutritionRemainder;
    for(const k of Object.keys(injury)){
      const units=pending[k]+Math.round(injury[k]*DAMAGE_UNIT);
      injury[k]=Math.floor(units/DAMAGE_UNIT);pending[k]=units%DAMAGE_UNIT;
    }
    // Residual fractional injury is healed when that stress has fully recovered.
    if(n.water===0)pending.water=0;
    if(n.energy===0)pending.energy=0;
    if(n.protein===0&&n.fat===0)pending.malnutrition=0;
  }
  const contributions=[
    ['dehydration',injury.water],['starvation',injury.energy],['malnutrition',injury.malnutrition]
  ];
  const sum=contributions.reduce((total,c)=>total+c[1],0);
  if(sum){
    const primary=contributions.reduce((best,c)=>c[1]>best[1]?c:best);
    damageHealth(world,h,sum,primary[0],emit);
  }else if(adequate&&!isSymptomatic(h)&&Object.values(n).every(v=>v===0)){
    h.biology.health=Math.min(100,h.biology.health+1);
  }
}
