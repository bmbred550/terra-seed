/** Phase F household demography: individual expectations, age-dependent work,
 * shared childcare and household cover. Illustrative game parameters, not
 * calibrated human data. There is no population target, quota or ceiling here:
 * every rule reads a person's own experience or the actual household. */
import {isAlive} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {ageYears} from './life-events.mjs';
import {dailyCareDemand} from './care.mjs';
import {FOOD_TYPES} from './ecology.mjs';
import {needsFor,knownWildFood} from './subsistence.mjs';
import {unit} from './environment.mjs';

export const HOUSEHOLD_RULES=Object.freeze({
  workStartAge:10,adultAge:18,declineAge:60,frailAge:85,frailFraction:.3,
  workHours:8,waterHours:.1,typicalHealth:.9,
  returnMemoryDays:180,shortageMemoryDays:365,strainMemoryDays:30,minExperienceHours:120,landYearDays:365,minLandVisits:20,
  spacingMinDays:730,spacingRangeDays:1095,marginMin:.05,marginRange:.30,
  horizonsYears:Object.freeze([1,3,6,10]),expectedLifeYears:75,illnessCoverDays:7,
  parentShare:.5,youthCareShare:.5,infantAge:2,
  nursingHours:Object.freeze({1:0,2:.5,3:1.5}),nursingRelief:.25,
  adultSharing:.15,baseReserveDays:7,autumnReserveDays:7,memoryReserveDays:14
});
const R=HOUSEHOLD_RULES,nonneg=v=>Number.isFinite(v)&&v>=0,ratio=v=>nonneg(v)&&v<=1;
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const ageOf=(h,tick)=>ageYears(h,tick)??30;
const fade=days=>2**(-1/days);

/** Share of a healthy adult's working day; gradual at both ends of life. */
export function productiveFraction(age){
  if(age<R.workStartAge)return 0;
  if(age<R.adultAge)return .1+.9*(age-R.workStartAge)/(R.adultAge-R.workStartAge);
  if(age<=R.declineAge)return 1;
  return Math.max(R.frailFraction,1-(1-R.frailFraction)*(age-R.declineAge)/(R.frailAge-R.declineAge));
}

/** Personal state. Spacing and caution are stable individual preferences drawn
 * from seed and identity (not the event RNG); everything else is experienced. */
export function initialOutlook(seed,id){
  const n=Number(id.split(':')[1]);
  return {spacingDays:R.spacingMinDays+Math.floor(R.spacingRangeDays*unit(seed,n,71)),caution:R.marginMin+R.marginRange*unit(seed,n,72),
    returnKcal:0,returnHours:0,todayKcal:0,shortage:0,careStrain:0,nursed:0,
    land:{elapsed:0,visits:0,sum:0,last:null,trend:null}};
}
const validLand=l=>!!l&&Object.keys(l).length===5&&Number.isSafeInteger(l.elapsed)&&l.elapsed>=0&&l.elapsed<R.landYearDays&&Number.isSafeInteger(l.visits)&&l.visits>=0&&l.visits<=l.elapsed&&
  nonneg(l.sum)&&(l.last===null||nonneg(l.last))&&(l.trend===null||Number.isFinite(l.trend)&&l.last!==null);
export function validOutlook(h,world){
  const o=h.outlook;if(!world.regionalDemography)return o===undefined;
  return !!o&&Object.keys(o).length===9&&Number.isSafeInteger(o.spacingDays)&&o.spacingDays>=R.spacingMinDays&&o.spacingDays<=R.spacingMinDays+R.spacingRangeDays&&
    nonneg(o.caution)&&o.caution<=R.marginMin+R.marginRange&&nonneg(o.returnKcal)&&nonneg(o.returnHours)&&nonneg(o.todayKcal)&&ratio(o.shortage)&&ratio(o.careStrain)&&ratio(o.nursed)&&validLand(o.land);
}
/** Called by committed food transactions with the food the actor really brought in. */
export function recordReturn(world,h,kind,kg){
  if(world.regionalDemography&&kg>0)h.outlook.todayKcal+=kg*FOOD_TYPES[kind].kcal;
}
/** Someone who went out today saw how the land the camp knows is doing. Whole
 * years are compared so ordinary seasons are not mistaken for depletion. */
function rememberLand(land,wentOut,kcalPerM2){
  land.elapsed++;if(wentOut){land.visits++;land.sum+=kcalPerM2;}
  if(land.elapsed<R.landYearDays)return;
  if(land.visits>=R.minLandVisits){
    const mean=land.sum/land.visits,change=land.last===null?null:mean-land.last;
    if(change!==null)land.trend=land.trend===null?change:(land.trend+change)/2;
    land.last=mean;
  }
  land.elapsed=0;land.visits=0;land.sum=0;
}
/** End of day: each person remembers their own work, meals and care strain. */
export function updateOutlooks(world,people){
  if(!world.regionalDemography)return;
  const care=world.ecology.farming.lastCare,unmet=care.demand>0?Math.min(1,care.unmet/care.demand):0;
  const wild=knownWildFood(world);
  for(const h of people){
    const o=h.outlook,s=h.subsistence,req=needsFor(h,world.tick),keep=fade(R.returnMemoryDays);
    o.returnKcal=o.returnKcal*keep+o.todayKcal;o.returnHours=o.returnHours*keep+s.workHours+s.travelHours;o.todayKcal=0;
    const meal=Math.min(1,s.energyKcal/req.energyKcal,s.proteinKg/req.proteinKg,s.fatKg/req.fatKg);
    o.shortage*=fade(R.shortageMemoryDays);
    if(meal<.95)o.shortage=Math.min(1,o.shortage+(1-o.shortage)*(1-meal)*.1);
    rememberLand(o.land,s.lastPatchId!==null,wild.kcal/wild.areaM2);
    const k=fade(R.strainMemoryDays);o.careStrain=Math.min(1,o.careStrain*k+unmet*(1-k));
  }
}

/** Voluntary allocation. Parents carry infants and at least half of later care;
 * elders and older children cover the rest first because it costs least food work. */
export function allocateHouseholdCare(world,people,budget,work,travelToCamp){
  const f=world.ecology.farming,members=new Map(people.map(h=>[h.id,h])),left=new Map(),youth=new Map(),groups=new Map();
  for(const h of people){
    h.outlook.nursed=0;
    if(h.needs.intent!=='auto'||h.target||travelToCamp(world,h)>.02)continue;
    const free=Math.max(0,budget(h)-h.subsistence.travelHours-travelToCamp(world,h));
    if(free<=0)continue;
    left.set(h.id,free);if(ageOf(h,world.tick)<R.adultAge)youth.set(h.id,free*R.youthCareShare);
    if(!groups.has(h.clanId))groups.set(h.clanId,[]);groups.get(h.clanId).push(h);
  }
  // Lowest food-work capacity first; stable identity resolves ties.
  for(const g of groups.values()){const cost=new Map(g.map(h=>[h.id,work(h)]));g.sort((a,b)=>cost.get(a.id)-cost.get(b.id)||byId(a,b));}
  let demand=0,provided=0;
  const give=(h,want)=>{
    if(!h||!left.has(h.id)||want<=1e-12)return 0;
    const paid=Math.min(want,left.get(h.id),youth.get(h.id)??Infinity);
    left.set(h.id,left.get(h.id)-paid);if(youth.has(h.id))youth.set(h.id,youth.get(h.id)-paid);
    h.subsistence.careHours+=paid;provided+=paid;return paid;
  };
  const adult=h=>!youth.has(h.id);
  const needs=[];
  for(const c of people){
    const age=ageOf(c,world.tick),hours=dailyCareDemand(age);
    if(hours>0)needs.push({c,hours,infant:age<R.infantAge});
  }
  // Infants first so scarce time is not spent on older children before them.
  needs.sort((a,b)=>b.hours-a.hours||byId(a.c,b.c));
  for(const {c,hours,infant} of needs){
    demand+=hours;if(c.target||travelToCamp(world,c)>.02)continue;
    let rest=hours;
    const parents=c.demography.parentIds.map(id=>members.get(id)).filter(h=>h&&h.clanId===c.clanId&&left.has(h.id)&&adult(h));
    const share=infant?1:R.parentShare;
    for(const h of parents)rest-=give(h,hours*share/parents.length);
    const helpers=(groups.get(c.clanId)??[]).filter(h=>h!==c&&!parents.includes(h)&&(!infant||adult(h)));
    if(infant)for(const h of parents)rest-=give(h,rest);
    for(const h of helpers){if(rest<=1e-9)break;rest-=give(h,rest);}
    for(const h of parents)rest-=give(h,rest);
  }
  // Cover for illness: adults may nurse a seriously ill person of any age.
  for(const c of people){
    const hours=isSymptomatic(c)?R.nursingHours[c.biology.disease.severity]??0:0;
    if(!hours)continue;
    demand+=hours;if(c.target||travelToCamp(world,c)>.02)continue;
    let rest=hours;
    for(const h of groups.get(c.clanId)??[]){if(rest<=1e-9)break;if(h!==c&&adult(h)&&!isSymptomatic(h))rest-=give(h,rest);}
    c.outlook.nursed=Math.min(1,Math.max(0,1-rest/hours));
  }
  const unmet=Math.max(0,demand-provided);
  f.lastCare={demand,provided,unmet};f.careDemandHours+=demand;f.careProvidedHours+=provided;f.careUnmetHours+=unmet;
}
/** Nursing eases, never cancels, the illness's own daily damage. */
export const nursedDamage=(world,h,damage)=>world.regionalDemography?Math.max(1,Math.ceil(damage*(1-R.nursingRelief*h.outlook.nursed))):damage;

/** In a shortage adults go shorter so small children and pregnant members keep
 * closer to full meals. Shares of one real meal; the total is unchanged. */
export function mealShares(world,people,requirements,fraction){
  const shares=new Map(people.map(h=>[h.id,fraction]));
  if(!world.regionalDemography||fraction>=1||fraction<=0)return shares;
  const kcal=hs=>hs.reduce((n,h)=>n+requirements.get(h.id).energyKcal,0);
  const guarded=people.filter(h=>ageOf(h,world.tick)<6||h.demography.pregnancy);
  const givers=people.filter(h=>ageOf(h,world.tick)>=R.adultAge&&!h.demography.pregnancy);
  const need=kcal(guarded)*(1-fraction),supply=kcal(givers)*fraction*R.adultSharing,moved=Math.min(need,supply);
  if(moved<=0)return shares;
  for(const h of guarded)shares.set(h.id,fraction+moved/kcal(guarded));
  for(const h of givers)shares.set(h.id,fraction-moved/kcal(givers));
  return shares;
}
/** Days of food the household tries to hold: more in autumn, and more when its
 * members remember going short. Only a target; labor and storage still bind. */
export function reserveDays(world,people){
  if(!world.ecology.farming.bins)return 3; // open stash spoils and holds 25 kg
  const day=world.ecology.day%365,memory=people.length?people.reduce((n,h)=>n+h.outlook.shortage,0)/people.length:0;
  return R.baseReserveDays+(day>=200&&day<330?R.autumnReserveDays:0)+R.memoryReserveDays*Math.min(1,memory*4);
}

/** What anyone living in this camp can see: who is here, their ages, the food in
 * store. Projects the present household plus one more child up to the age that
 * child could start helping, assuming a common belief about long life. Actual
 * future births, deaths and unseen regional stock are not foretold. */
export function householdProjection(world,clanId){
  const e=world.ecology,people=world.humans.filter(h=>isAlive(h)&&h.clanId===clanId);
  const ages=people.map(h=>ageOf(h,world.tick)),expected=people.filter(h=>h.demography.pregnancy).map(h=>-Math.max(0,h.demography.pregnancy.dueDay-e.day)/365);
  const future=[...ages,...expected,-280/365];
  const kcalAt=age=>2400*(age<18?.42+.58*age/18:1);
  const at=t=>{
    let hours=0,kcal=0;
    for(const a0 of future){
      const a=a0+t;if(a<0||a>Math.max(R.expectedLifeYears,a0+1))continue;
      const work=R.workHours*R.typicalHealth*productiveFraction(a);
      hours+=Math.max(0,work-R.waterHours)-dailyCareDemand(a);kcal+=kcalAt(a);
    }
    return {years:t,hours:Math.max(0,hours),kcal};
  };
  const trends=people.map(h=>h.outlook.land.trend).filter(v=>v!==null),wild=knownWildFood(world);
  const youngestDays=new Map();
  for(const c of world.humans)if(isAlive(c))for(const id of c.demography.parentIds)youngestDays.set(id,Math.min(youngestDays.get(id)??Infinity,ageOf(c,world.tick)*365));
  let hoursNow=0,strongest=0,kcalNow=kcalAt(0);
  for(const a of ages){const work=R.workHours*R.typicalHealth*productiveFraction(a);hoursNow+=work-dailyCareDemand(a);strongest=Math.max(strongest,work);kcalNow+=kcalAt(a);}
  const storedKcal=Object.entries(e.store).reduce((n,[k,kg])=>n+kg*FOOD_TYPES[k].kcal,0);
  // Shared talk lets someone who has not worked much rely on housemates' experience.
  const total=people.reduce((n,h)=>({kcal:n.kcal+h.outlook.returnKcal,hours:n.hours+h.outlook.returnHours}),{kcal:0,hours:0});
  return {clanId,youngestDays,horizons:R.horizonsYears.map(at),coverHours:Math.max(0,hoursNow-strongest-dailyCareDemand(0)),kcalNow,storedKcal,wild,eatenNow:ages.reduce((n,a)=>n+kcalAt(a),0),sharedTrend:trends.length?trends.reduce((a,b)=>a+b,0)/trends.length:null,
    sharedReturn:total.hours>=R.minExperienceHours?total.kcal/total.hours:null};
}
/** One person's own view of having another child. Two people in the same camp can
 * disagree: they differ in returns, remembered shortage, spacing and caution. */
export function childOutlook(world,h,projection=householdProjection(world,h.clanId)){
  const o=h.outlook,youngest=projection.youngestDays.get(h.id)??Infinity;
  const spacingDays=o.spacingDays*(1+Math.min(1,o.shortage*4)+o.careStrain);
  const kcalPerHour=o.returnHours>=R.minExperienceHours?o.returnKcal/o.returnHours:projection.sharedReturn;
  const needed=1+o.caution+Math.min(1,o.shortage*4)*.5+o.careStrain;
  const result={spacingDays,youngestDays:youngest===Infinity?null:youngest,kcalPerHour,needed,workSecurity:null,landSecurity:null,security:null,illnessCover:null};
  if(kcalPerHour===null)return {...result,ready:false,reason:'Not enough experience of living here yet'};
  result.workSecurity=Math.min(...projection.horizons.map(p=>p.hours*kcalPerHour/p.kcal));
  // Food the land has been yielding, corrected by the change this person has seen,
  // plus running down what still stands. More mouths help only if the land keeps up.
  const seen=(o.land.trend??projection.sharedTrend??0)*projection.wild.areaM2/365;
  result.landSecurity=Math.min(...projection.horizons.map(p=>Math.max(0,projection.eatenNow+seen+projection.wild.kcal/(365*p.years))/p.kcal));
  result.security=Math.min(result.workSecurity,result.landSecurity);
  result.illnessCover=(projection.storedKcal+R.illnessCoverDays*projection.coverHours*kcalPerHour)/(R.illnessCoverDays*projection.kcalNow);
  const reason=youngest<spacingDays?'Wants more time after the youngest child':
    result.workSecurity<needed?'Expects too few hands to feed another child':
    result.landSecurity<needed?'Expects the land to give too little for another child':
    result.illnessCover<1?'Could not cover an ill worker':null;
  return {...result,ready:reason===null,reason:reason??'Expects the household can support another child'};
}
