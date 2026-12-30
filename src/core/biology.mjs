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
export function validBiology(b,tick){
  if(!b||!Number.isInteger(b.health)||b.health<0||b.health>100||!b.deprivationMinutes)return false;
  for(const [key,rule] of Object.entries(BIOLOGY_RULES)){
    const n=b.deprivationMinutes[key];if(!Number.isInteger(n)||n<0||n>rule.graceMinutes)return false;
  }
  if(b.ageAtStartYears===null){if(b.ageReferenceTick!==null)return false;}
  else if(!Number.isFinite(b.ageAtStartYears)||b.ageAtStartYears<0||b.ageAtStartYears>150||!Number.isSafeInteger(b.ageReferenceTick)||b.ageReferenceTick<0||b.ageReferenceTick>tick)return false;
  if(b.disease!==null&&(!b.disease||b.disease.kind!=='generic-illness'||!Number.isInteger(b.disease.daysRemaining)||b.disease.daysRemaining<1||b.disease.daysRemaining>3))return false;
  if(b.status==='alive')return b.health>0&&b.death===null;
  return b.status==='dead'&&b.health===0&&!!b.death&&Number.isSafeInteger(b.death.tick)&&b.death.tick>=0&&b.death.tick<=tick&&causes.includes(b.death.cause);
}
/** Only motion is constrained here; resting, observing and local consumption remain possible. */
export function movementCapacity(h){
  if(!isAlive(h)||h.needs.energy<=0)return 0;
  return h.biology.health/100*Math.min(1,h.needs.energy/20)*(h.biology.disease?.kind==='generic-illness'?.65:1);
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
    }else if(!b.disease&&n.hunger<60&&n.thirst<60&&n.energy>=40){b.health=Math.min(100,b.health+1);}
  }
}
