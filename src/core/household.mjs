/** Phase F household demography: individual expectations, age-dependent work,
 * shared childcare and household cover. Illustrative game parameters, not
 * calibrated human data. There is no population target, quota or ceiling here:
 * every rule reads a person's own experience or the actual household. */
import {recordYield,rememberYield,recurringYield} from './food-forecast.mjs';
import {powerIn} from './dmath.mjs';
import {isAlive,NUTRITION_RULES} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {ageYears} from './life-events.mjs';
import {dailyCareDemand} from './care.mjs';
import {FOOD_TYPES} from './ecology.mjs';
import {needsFor,knownWildFood} from './subsistence.mjs';
import {unit} from './environment.mjs';
import {thriftDays,thriftPatience} from './culture.mjs';
import {adviceDays,advicePatience} from './advice.mjs';
import {cared,judgeDay,childMargins,closestTo} from './mind.mjs';

export const HOUSEHOLD_RULES=Object.freeze({
  workStartAge:10,adultAge:18,declineAge:60,frailAge:85,frailFraction:.3,
  workHours:8,waterHours:.1,typicalHealth:.9,
  returnMemoryDays:180,shortageMemoryDays:365,strainMemoryDays:30,minExperienceHours:120,landYearDays:365,minLandVisits:20,
  spacingMinDays:730,spacingRangeDays:1095,marginMin:.05,marginRange:.30,
  horizonsYears:Object.freeze([1,3,6,10]),expectedLifeYears:75,illnessCoverDays:7,
  parentShare:.5,youthCareShare:.5,infantAge:2,
  nursingHours:Object.freeze({1:0,2:.5,3:1.5}),nursingRelief:.25,
  // G2: how far run down, as a share of the worst a body can bear, before someone
  // hunts animals usually left to breed.
  huntPatience:.1,huntPatienceRange:.6,
  // G2 household view (schema v17): shared productivity, seasons, own load.
  minPooledHours:120,minSeasonHours:40,cropYearEndDay:280,surePooledHours:2000,doubtMargin:.2,
  loadMemoryDays:60,easyLoad:.6,loadMargin:.6,healthMargin:.5,raiseYears:18,
  // v0.15.0: share of the food left standing that is new each year. Ripe seed rots at .2%
  // a day and roots at .07% in this model, so about half and a quarter; the lower is used.
  renewedShare:.25,newsDays:365,
  adultSharing:.15,baseReserveDays:7,autumnReserveDays:7,memoryReserveDays:14
});
const R=HOUSEHOLD_RULES,nonneg=v=>Number.isFinite(v)&&v>=0,ratio=v=>nonneg(v)&&v<=1;
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const ageOf=(h,tick)=>ageYears(h,tick)??30;
const fade=(days,power)=>power(2,-1/days);

/** Share of a healthy adult's working day; gradual at both ends of life. */
export function productiveFraction(age){
  if(age<R.workStartAge)return 0;
  if(age<R.adultAge)return .1+.9*(age-R.workStartAge)/(R.adultAge-R.workStartAge);
  if(age<=R.declineAge)return 1;
  return Math.max(R.frailFraction,1-(1-R.frailFraction)*(age-R.declineAge)/(R.frailAge-R.declineAge));
}

/** Personal state. Spacing and caution are stable individual preferences drawn
 * from seed and identity (not the event RNG); everything else is experienced. */
export function initialOutlook(seed,id,shared=false){
  const n=Number(id.split(':')[1]);
  return {spacingDays:R.spacingMinDays+Math.floor(R.spacingRangeDays*unit(seed,n,71)),caution:R.marginMin+R.marginRange*unit(seed,n,72),
    returnKcal:0,returnHours:0,todayKcal:0,shortage:0,careStrain:0,nursed:0,
    land:{elapsed:0,visits:0,sum:0,last:null,trend:null},
    // G2: wild food and all working hours by season, own grain harvests by year, and how full the days are.
    ...(shared?{seasonKcal:[0,0,0,0],seasonHours:[0,0,0,0],crop:{today:0,now:0,last:0,previous:0},load:0}:{})};
}
const validLand=l=>!!l&&Object.keys(l).length===5&&Number.isSafeInteger(l.elapsed)&&l.elapsed>=0&&l.elapsed<R.landYearDays&&Number.isSafeInteger(l.visits)&&l.visits>=0&&l.visits<=l.elapsed&&
  nonneg(l.sum)&&(l.last===null||nonneg(l.last))&&(l.trend===null||Number.isFinite(l.trend)&&l.last!==null);
export function validOutlook(h,world){
  const o=h.outlook;if(!world.regionalDemography)return o===undefined;
  const g2=world.regionalLearning;
  if(g2&&(!Array.isArray(o?.seasonKcal)||o.seasonKcal.length!==4||!o.seasonKcal.every(nonneg)||!Array.isArray(o.seasonHours)||o.seasonHours.length!==4||!o.seasonHours.every(nonneg)||!o.crop||Object.keys(o.crop).length!==4||!['today','now','last','previous'].every(k=>nonneg(o.crop[k]))||!ratio(o.load)))return false;
  return !!o&&Object.keys(o).length===(g2?13:9)&&Number.isSafeInteger(o.spacingDays)&&o.spacingDays>=R.spacingMinDays&&o.spacingDays<=R.spacingMinDays+R.spacingRangeDays&&
    nonneg(o.caution)&&o.caution<=R.marginMin+R.marginRange&&nonneg(o.returnKcal)&&nonneg(o.returnHours)&&nonneg(o.todayKcal)&&ratio(o.shortage)&&ratio(o.careStrain)&&ratio(o.nursed)&&validLand(o.land);
}
/** Called by committed food transactions with the food the actor really brought in. */
export function recordReturn(world,h,kind,kg){
  if(!world.regionalDemography||!(kg>0)||!Number.isFinite(kg))return;
  const kcal=kg*FOOD_TYPES[kind].kcal;h.outlook.todayKcal+=kcal;recordYield(world,kcal);
  if(world.regionalLearning&&kind==='crop'){h.outlook.crop.today+=kcal;h.outlook.crop.now+=kcal;}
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
/** G2: every working hour counts as the household's time, whoever brought food in.
 * Grain is remembered by the year, since it does not grow with extra hours. */
function rememberWork(world,h,power){
  const o=h.outlook,s=h.subsistence,day=world.ecology.day,q=Math.min(3,Math.floor(day%365/91.25)),keep=fade(R.returnMemoryDays,power),hours=s.workHours+s.travelHours;
  o.seasonKcal[q]=o.seasonKcal[q]*keep+Math.max(0,o.todayKcal-o.crop.today);o.seasonHours[q]=o.seasonHours[q]*keep+hours;
  const k=fade(R.loadMemoryDays,power);o.load=Math.min(1,o.load*k+(1-k)*Math.min(1,(hours+s.careHours)/R.workHours));
  o.crop.today=0;
  if(day%365===R.cropYearEndDay)o.crop={today:0,now:0,last:o.crop.now,previous:o.crop.last};
}
export function recordLateWork(world,h,oldHours){
  const s=h.subsistence,o=h.outlook,now=s.workHours+s.travelHours,delta=now-oldHours;
  if(!world.regionalTechnology||!(delta>0))return;
  const q=Math.min(3,Math.floor(world.ecology.day%365/91.25));
  o.returnHours+=delta;o.seasonHours[q]+=delta;
  const k=fade(R.loadMemoryDays,powerIn(world));
  o.load=Math.min(1,o.load+(1-k)*(Math.min(1,(now+s.careHours)/R.workHours)-Math.min(1,(oldHours+s.careHours)/R.workHours)));
  h.needs.energy=Math.max(0,100-(now+s.careHours)*6);
}
/** End of day: each person remembers their own work, meals and care strain. */
export function updateOutlooks(world,people){
  if(!world.regionalDemography)return;
  const care=world.ecology.farming.lastCare,unmet=care.demand>0?Math.min(1,care.unmet/care.demand):0;
  const wild=knownWildFood(world);
  rememberYield(world,wild,people.some(isAlive));
  for(const h of people){
    const o=h.outlook,s=h.subsistence,req=needsFor(h,world.tick),power=powerIn(world),keep=fade(R.returnMemoryDays,power);
    judgeDay(world,h);if(world.regionalLearning)rememberWork(world,h,power);
    o.returnKcal=o.returnKcal*keep+o.todayKcal;o.returnHours=o.returnHours*keep+s.workHours+s.travelHours;o.todayKcal=0;
    const meal=Math.min(1,s.energyKcal/req.energyKcal,s.proteinKg/req.proteinKg,s.fatKg/req.fatKg);
    o.shortage*=fade(R.shortageMemoryDays,power);
    if(meal<.95)o.shortage=Math.min(1,o.shortage+(1-o.shortage)*(1-meal)*.1);
    rememberLand(o.land,s.lastPatchId!==null,wild.kcal/wild.areaM2);
    const k=fade(R.strainMemoryDays,power);o.careStrain=Math.min(1,o.careStrain*k+unmet*(1-k));
  }
}

/** G2: in ordinary times hunters leave some animals to breed. Someone whose body
 * has run down from days of going short may decide that eating now matters more.
 * The more cautious a person is about the future, the longer they hold out. It
 * rests on what they feel themselves; the price is fewer animals later. One lucky
 * meal does not end the need, since the body recovers slowly. */
export function huntsReserve(world,h){
  if(!world.regionalLearning||world.sensitivity?.crisisHunting===false)return false;
  const n=h.biology.nutrition;return Math.max(...['energy','protein','fat'].map(k=>n[k]/NUTRITION_RULES[k].cap))>=R.huntPatience+R.huntPatienceRange*h.outlook.caution+thriftPatience(world,h)+advicePatience(world,h);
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
  const give=(h,want,whom)=>{
    if(!h||!left.has(h.id)||want<=1e-12)return 0;
    const paid=Math.min(want,left.get(h.id),youth.get(h.id)??Infinity);
    left.set(h.id,left.get(h.id)-paid);if(youth.has(h.id))youth.set(h.id,youth.get(h.id)-paid);
    h.subsistence.careHours+=paid;provided+=paid;cared(world,h,whom,paid);return paid;
  };
  const adult=h=>!youth.has(h.id);
  // Helpers wait in one ordered line per clan. Nobody regains time during a day,
  // so whoever reaches the front with none left is passed over from then on.
  const spent=h=>left.get(h.id)===0||youth.get(h.id)===0,lines=new Map();
  const ask=(clanId,adultsOnly,rest,fits,whom)=>{
    // Phase H: whoever they are closest to steps in first.
    if(world.regionalPsychology&&rest>1e-9)for(const id of closestTo(world,whom)){const h=members.get(id);if(rest>1e-9&&h&&h.clanId===clanId&&(!adultsOnly||adult(h))&&fits(h))rest-=give(h,rest,whom);}
    const key=(adultsOnly?'a':'e')+clanId;let line=lines.get(key);
    if(!line)lines.set(key,line={at:0,people:(groups.get(clanId)??[]).filter(h=>!adultsOnly||adult(h))});
    while(line.at<line.people.length&&spent(line.people[line.at]))line.at++;
    for(let i=line.at;i<line.people.length&&rest>1e-9;i++)if(fits(line.people[i]))rest-=give(line.people[i],rest,whom);
    return rest;
  };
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
    for(const h of parents)rest-=give(h,hours*share/parents.length,c);
    if(infant)for(const h of parents)rest-=give(h,rest,c);
    rest=ask(c.clanId,infant,rest,h=>h!==c&&!parents.includes(h),c);
    for(const h of parents)rest-=give(h,rest,c);
  }
  // Cover for illness: adults may nurse a seriously ill person of any age.
  for(const c of people){
    const hours=isSymptomatic(c)?R.nursingHours[c.biology.disease.severity]??0:0;
    if(!hours)continue;
    demand+=hours;if(c.target||travelToCamp(world,c)>.02)continue;
    let rest=hours;
    rest=ask(c.clanId,true,rest,h=>h!==c&&!isSymptomatic(h),c);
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
  const guardedKcal=kcal(guarded),giversKcal=kcal(givers);
  for(const h of guarded)shares.set(h.id,fraction+moved/guardedKcal);
  for(const h of givers)shares.set(h.id,fraction-moved/giversKcal);
  return shares;
}
/** Days of food the household tries to hold: more in autumn, and more when its
 * members remember going short. Only a target; labor and storage still bind. */
export function reserveDays(world,people){
  if(!world.ecology.farming.bins)return 3; // open stash spoils and holds 25 kg
  const day=world.ecology.day%365,memory=people.length?people.reduce((n,h)=>n+h.outlook.shortage,0)/people.length:0;
  return thriftDays(world,people,R.baseReserveDays+(day>=200&&day<330?R.autumnReserveDays:0)+R.memoryReserveDays*Math.min(1,memory*4))+adviceDays(world,people);
}

/** What anyone living in this camp can see: who is here, their ages, the food in
 * store. Projects the present household plus one more child up to the age that
 * child could start helping, assuming a common belief about long life. Actual
 * future births, deaths and unseen regional stock are not foretold. */
/** Shared by every clan's projection on one day: members by clan, and how old each
 * parent's youngest living child is. */
export function householdCensus(world){
  const clans=new Map(),youngestDays=new Map();
  for(const h of world.humans)if(isAlive(h)){
    if(!clans.has(h.clanId))clans.set(h.clanId,[]);clans.get(h.clanId).push(h);
    const days=ageOf(h,world.tick)*365;
    for(const id of h.demography.parentIds)youngestDays.set(id,Math.min(youngestDays.get(id)??Infinity,days));
  }
  return {clans,youngestDays,wild:knownWildFood(world),...(world.regionalYield?{campKcal:[...clans.values()].flat().reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0)}:{})};
}
/** G2: what the household has seen itself bring in together. Food counts once, when
 * it comes in; hours count whoever worked them, so a weaver, digger, teacher or
 * farmer is not read as idle. Grain is added separately at the smaller of the last
 * two harvests, because more hands do not enlarge the field. */
function pooledExperience(people){
  const kcal=[0,0,0,0],hours=[0,0,0,0];let grain=0;
  for(const h of people){const o=h.outlook;for(let q=0;q<4;q++){kcal[q]+=o.seasonKcal[q];hours[q]+=o.seasonHours[q];}}
  const last=people.reduce((n,h)=>n+h.outlook.crop.last,0),previous=people.reduce((n,h)=>n+h.outlook.crop.previous,0);
  grain=Math.min(last,previous)/365;
  const total=hours.reduce((a,b)=>a+b,0),seen=[0,1,2,3].filter(q=>hours[q]>=R.minSeasonHours);
  return {hours:total,grainKcalDay:grain,rate:total>=R.minPooledHours?kcal.reduce((a,b)=>a+b,0)/total:null,leanRate:seen.length?Math.min(...seen.map(q=>kcal[q]/hours[q])):null};
}
export function householdProjection(world,clanId,census=householdCensus(world)){
  const e=world.ecology,people=census.clans.get(clanId)??[],{youngestDays,wild}=census;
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
  const trends=people.map(h=>h.outlook.land.trend).filter(v=>v!==null);
  let hoursNow=0,strongest=0,kcalNow=kcalAt(0);
  for(const a of ages){const work=R.workHours*R.typicalHealth*productiveFraction(a);hoursNow+=work-dailyCareDemand(a);strongest=Math.max(strongest,work);kcalNow+=kcalAt(a);}
  const storedKcal=Object.entries(e.store).reduce((n,[k,kg])=>n+kg*FOOD_TYPES[k].kcal,0);
  // Shared talk lets someone who has not worked much rely on housemates' experience.
  const total=people.reduce((n,h)=>({kcal:n.kcal+h.outlook.returnKcal,hours:n.hours+h.outlook.returnHours}),{kcal:0,hours:0});
  const yieldShare=world.regionalYield&&census.campKcal>0?people.reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0)/census.campKcal:0;
  const recurring=recurringYield(world);
  return {clanId,youngestDays,...(world.regionalYield?{yieldShare,recurring:recurring===null?null:recurring*yieldShare}:{}),...(world.regionalLearning?{pooled:pooledExperience(people)}:{}),horizons:R.horizonsYears.map(at),coverHours:Math.max(0,hoursNow-strongest-dailyCareDemand(0)),kcalNow,storedKcal,wild,eatenNow:ages.reduce((n,a)=>n+kcalAt(a),0),sharedTrend:trends.length?trends.reduce((a,b)=>a+b,0)/trends.length:null,
    sharedReturn:total.hours>=R.minExperienceHours?total.kcal/total.hours:null};
}
/** One person's own view of having another child. Two people in the same camp can
 * disagree: they differ in returns, remembered shortage, spacing and caution. */
export function childOutlook(world,h,projection=householdProjection(world,h.clanId)){
  if(world.regionalLearning)return sharedChildOutlook(world,h,projection);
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
/** G2 version. Expected food rests on what the household has seen itself bring in,
 * average and leanest season; what differs between people is their own caution,
 * memory of hunger, workload, health, age and how much there is to go on. Nobody
 * is told what to want, and nothing here counts heads against a target. */
function sharedChildOutlook(world,h,projection){
  const o=h.outlook,p=projection.pooled,age=ageOf(h,world.tick),youngest=projection.youngestDays.get(h.id)??Infinity;
  const spacingDays=o.spacingDays*(1+Math.min(1,o.shortage*4)+o.careStrain);
  const margins={caution:o.caution,hunger:Math.min(1,o.shortage*4)*.5,care:o.careStrain,
    load:R.loadMargin*Math.max(0,o.load-R.easyLoad),health:R.healthMargin*(1-h.biology.health/100),doubt:R.doubtMargin*Math.max(0,1-p.hours/R.surePooledHours),...childMargins(world,h)};
  const needed=1+Object.values(margins).reduce((a,b)=>a+b,0);
  const result={spacingDays,youngestDays:youngest===Infinity?null:youngest,kcalPerHour:p.rate,needed,margins,workSecurity:null,leanSecurity:null,landSecurity:null,security:null,illnessCover:null};
  if(p.rate===null)return {...result,ready:false,reason:'Not enough experience of living here yet'};
  const expect=rate=>Math.min(...projection.horizons.map(t=>(t.hours*rate+p.grainKcalDay)/t.kcal));
  result.workSecurity=expect(p.rate);result.leanSecurity=expect(p.leanRate??p.rate);
  const seen=(o.land.trend??projection.sharedTrend??0)*projection.wild.areaM2/365;
  if(world.regionalYield){
    // While evidence is incomplete, preserve the provisional consumption
    // heuristic but allocate the camp's standing stock just once by demand.
    const share=projection.yieldShare,stock=projection.wild.kcal*share;
    const recurring=projection.recurring??Math.max(0,projection.eatenNow+seen*share);
    result.yieldEvidence=projection.recurring!==null?'two-comparable-years':'provisional';
    result.landSecurity=Math.min(...projection.horizons.map(t=>(recurring+stock/(365*t.years))/t.kcal));
  }else if(world.regionalRebalance){
    // What a camp leaves uneaten is not one heap to be finished. Someone who watched
    // this ground for a whole year saw much of it rot and come again; a share of that
    // could feed somebody. Only the camp's own share counts, and a year of decline
    // (seen, below zero) takes away from it just as before.
    // v0.20.0: food they can see around their own camp counts as much as food somebody
    // saw next door. Until then it counted only after a full year in one place.
    const seenLast=o.land.last??(world.regionalNeighbours&&projection.wild.areaM2>0?projection.wild.kcal/projection.wild.areaM2:null);
    const eaten=world.humans.reduce((n,x)=>n+(isAlive(x)?needsFor(x,world.tick).energyKcal:0),0),share=eaten>0?Math.min(1,projection.eatenNow/eaten):1;
    const again=seenLast===null?0:R.renewedShare*seenLast*projection.wild.areaM2/365,stock=projection.wild.kcal;
    // People who move about do not live off one valley. What somebody from this camp saw
    // next door within the year counts in the same way, shared with whoever lives there.
    // Without this, groups that moved every year never stayed long enough to trust any
    // land, and grew old without children.
    const s=world.valleys,here=world.humans.filter(isAlive).length,nearby=[s.here-1,s.here+1].reduce((n,v)=>{
      const x=s.news[s.here]?.[v];
      return x?.foodM2===undefined||world.ecology.day-x.day>R.newsDays?n:n+x.foodM2*projection.wild.areaM2*here/(here+x.people);
    },0)*R.renewedShare/365;
    result.landSecurity=Math.min(...projection.horizons.map(t=>Math.max(0,projection.eatenNow+share*(seen+again+nearby+stock/(365*t.years)))/t.kcal));
  }else result.landSecurity=Math.min(...projection.horizons.map(t=>Math.max(0,projection.eatenNow+seen+projection.wild.kcal/(365*t.years))/t.kcal));
  result.security=Math.min(result.workSecurity,result.leanSecurity,result.landSecurity);
  result.illnessCover=(projection.storedKcal+R.illnessCoverDays*projection.coverHours*p.rate)/(R.illnessCoverDays*projection.kcalNow);
  const reason=youngest<spacingDays?'Wants more time after the youngest child':
    R.expectedLifeYears-age<R.raiseYears?'Does not expect to live to see another child grown':
    result.workSecurity<needed?'Expects too few hands to feed another child':
    result.leanSecurity<needed?'Expects the lean season to be too hard':
    result.landSecurity<needed?'Expects the land to give too little for another child':
    result.illnessCover<1?'Could not cover an ill worker':null;
  return {...result,ready:reason===null,reason:reason??'Expects the household can support another child'};
}
