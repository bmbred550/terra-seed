/** Phase E trial: one actual pool of time obligations, assigned only to local
 * adult auto-intent actors. Not a social relationship, health or child development model. */
import {isAlive} from './biology.mjs';
import {ageYears} from './life-events.mjs';
import {allocateHouseholdCare} from './household.mjs';
export const dailyCareDemand=age=>age>=0&&age<6?3*(1-age/6):0;
export function allocateCare(world,people,capacity,travelToCamp,work=capacity){
  if(!world.regionalAgriculture)return;
  if(world.regionalDemography)return allocateHouseholdCare(world,people,capacity,work,travelToCamp);
  const f=world.ecology.farming,byId=new Map(people.map(h=>[h.id,h])),groups=new Map();
  const remaining=new Map();
  for(const h of people){
    // The current settlement is a single local camp; no remote caregiver.
    if(h.needs.intent!=='auto'||h.target||travelToCamp(world,h)>.02)continue;
    const free=Math.max(0,capacity(h)-h.subsistence.travelHours-travelToCamp(world,h));
    if(free<=0)continue;
    remaining.set(h.id,free);
    if(!groups.has(h.clanId))groups.set(h.clanId,[]);
    groups.get(h.clanId).push(h);
  }
  // Parent obligations first. Uncovered hours form a pooled local clan demand.
  let demand=0,provided=0;const residual=new Map();
  function give(h,want){
    if(!h||!remaining.has(h.id)||want<=0)return 0;
    const paid=Math.min(want,remaining.get(h.id));remaining.set(h.id,remaining.get(h.id)-paid);h.subsistence.careHours+=paid;provided+=paid;return paid;
  }
  for(const child of people){
    const want=dailyCareDemand(ageYears(child,world.tick)??30);if(!want)continue;
    demand+=want;let rest=want;
    if(child.target||travelToCamp(world,child)>.02)continue;
    const parents=(child.demography?.parentIds??[]).map(id=>byId.get(id)).filter(h=>h&&h.clanId===child.clanId&&isAlive(h));
    for(const h of parents)rest-=give(h,want/parents.length);
    for(const h of parents)rest-=give(h,rest);
    residual.set(child.clanId,(residual.get(child.clanId)??0)+rest);
  }
  for(const [clan,want] of residual){
    let rest=want;
    for(const h of groups.get(clan)??[]){rest-=give(h,rest);if(rest<=1e-9)break;}
  }
  const unmet=Math.max(0,demand-provided);
  f.lastCare={demand,provided,unmet};f.careDemandHours+=demand;f.careProvidedHours+=provided;f.careUnmetHours+=unmet;
}
