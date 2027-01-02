import {noteMandate} from './institutions.mjs';
/** P1–P6: optional strategic governance. Forecasts are estimates from resident
 * experience, never remote stock or future weather. Progress is diagnostic. */
import {isAlive} from './biology.mjs';
import {ageYears} from './life-events.mjs';
import {FOOD_TYPES} from './food-types.mjs';
import {needsFor} from './subsistence.mjs';
import {policyFor} from './governance.mjs';
import {tieTo,change} from './mind.mjs';
import {storageCapacity} from './farm-state.mjs';

export const STRATEGIC_POLICIES=Object.freeze(['seasonal','share','outreach','relocate']);
export const STRATEGY_RULES=Object.freeze({minReserveDays:7,maxReserveDays:21,protectShare:.15,windowDays:365,secureYears:3,minFood:.98,minMacro:.90,minWater:.98,minFairness:.5,minReserveCoverage:.5,minFoodActions:7,minSharingActions:3,minOutreachActions:2,minMigrationActions:1});
// v0.15.0: trade now works, so three good years could be had at the very first
// opportunity. Ten in a row take in bad years, and children who grow up.
const yearsNeeded=w=>w.regionalRebalance?10:STRATEGY_RULES.secureYears;
const zero=()=>({days:0,personDays:0,food:0,macro:0,water:0,fairness:0,reserve:0});
const emptyEnacted=()=>({food:0,allocation:0,outreach:0,migration:0});
export const MILESTONES=Object.freeze({security:'Food & water security',diplomacy:'Diplomatic continuity',craft:'Craft continuity'});
const goalYear=()=>({food:0,exchanges:0,fulfilled:0,crafts:0,serviceHours:0});
const initialMilestone=(kind='security',day=0)=>({kind,sinceDay:day,streak:0,completedDay:null,current:goalYear(),last:null});
export const initialStrategy=(institutions=false)=>({...(institutions?{milestone:initialMilestone()}:{}),tribe:'tribe:1',path:['tribe:1'],sinceDay:0,window:zero(),lastYear:null,secureYears:0,victoryDay:null,enacted:emptyEnacted()});
export function chooseMilestone(w,kind){
  if(!w.regionalInstitutions||w.governanceMode!=='player'||!Object.hasOwn(MILESTONES,kind))return {ok:false,reason:'Unavailable community milestone.'};
  const s=w.strategy;
  if(s.window.days!==0)return {ok:false,reason:'Choose a milestone at a community year boundary.'};
  if(s.milestone.kind!==kind)s.milestone=initialMilestone(kind,w.ecology.day);
  return {ok:true};
}
export function recordMilestone(w,h,kind,amount=1){
  if(w.regionalInstitutions&&w.strategy?.tribe===h.tribeId&&isAlive(h)&&Object.hasOwn(goalYear(),kind)&&Number.isFinite(amount)&&amount>0)w.strategy.milestone.current[kind]+=amount;
}
export function milestoneQualified(kind,x,q,adults){
  const welfare=adults>=2&&q.food>=.95&&q.macro>=.85&&q.water>=.98&&q.fairness>=.5;
  const activity=kind==='security'?x.food>=7&&q.reserve>=.5:kind==='diplomacy'?x.exchanges>=2&&x.fulfilled>=1:kind==='craft'&&x.crafts>=2&&x.serviceHours>=4;
  return welfare&&activity;
}
function closeMilestone(w,q,adults){
  if(!w.regionalInstitutions)return;
  const g=w.strategy.milestone,x=g.current,qualified=milestoneQualified(g.kind,x,q,adults);
  g.streak=qualified?g.streak+1:0;g.last={...x,qualified};g.current=goalYear();
  if(g.streak>=3&&g.completedDay===null)g.completedDay=w.ecology.day;
}
function validMilestone(w,s){
  const g=s.milestone;if(!w.regionalInstitutions)return g===undefined;
  if(!g||Object.keys(g).length!==6||!Object.hasOwn(MILESTONES,g.kind)||!Number.isSafeInteger(g.sinceDay)||g.sinceDay<s.sinceDay||g.sinceDay>w.ecology.day||(g.sinceDay-s.sinceDay)%365!==0)return false;
  const years=Math.floor((w.ecology.day-g.sinceDay)/365),validCounts=x=>x&&Object.keys(goalYear()).every(k=>Number.isFinite(x[k])&&x[k]>=0&&(k==='serviceHours'||Number.isSafeInteger(x[k])));
  if(!validCounts(g.current)||g.last!==null&&!validCounts(g.last))return false;
  const camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)],sum=f=>camps.reduce((n,e)=>n+f(e),0),total=k=>g.current[k]+(g.last?.[k]??0);
  if(total('food')>s.enacted.food||total('exchanges')>Object.values(w.tribes.relations).reduce((n,e)=>n+e.trades,0)/2+sum(e=>e.aid.crossSentG)/250||total('fulfilled')>sum(e=>e.institution.fulfilled)/2||total('crafts')>sum(e=>Object.values(e.technology.counts).reduce((n,c)=>n+c.made,0))||total('serviceHours')>sum(e=>e.technology.assistedHours+8*e.resilience.collectionTrips)+1e-6)return false;
  return Number.isSafeInteger(g.streak)&&g.streak>=0&&g.streak<=years&&validCounts(g.current)&&Object.keys(g.current).length===5&&(years===0?g.last===null:validCounts(g.last)&&Object.keys(g.last).length===6&&typeof g.last.qualified==='boolean')&&(g.completedDay===null||Number.isSafeInteger(g.completedDay)&&g.completedDay>=g.sinceDay+3*365&&g.completedDay<=w.ecology.day&&(g.completedDay-g.sinceDay)%365===0);
}
export const governanceObjective=s=>s.enacted.food>=STRATEGY_RULES.minFoodActions&&(s.enacted.allocation>=STRATEGY_RULES.minSharingActions||s.enacted.outreach>=STRATEGY_RULES.minOutreachActions||s.enacted.migration>=STRATEGY_RULES.minMigrationActions);
/** Called only on a successful physical/ration/visit transaction. The signed
 * agent must actually belong to the selected community, not a rival. */
export function enactedPolicy(w,h,kind){
  if(!w.strategy||!Object.hasOwn(w.strategy.enacted,kind))return;
  const policy=policyFor(w,h),allowed={food:['seasonal','reserve','preserve'],allocation:['share'],outreach:['outreach','relocate','seek-aid'],migration:['relocate']};
  if(allowed[kind].includes(policy)){noteMandate(w,h,kind);if(h.tribeId===w.strategy.tribe){w.strategy.enacted[kind]++;if(kind==='food')recordMilestone(w,h,'food');}}
}
export const playerAffiliation=w=>w.strategy?.tribe??'tribe:1';
const all=w=>w.valleys?.entered?.humans??w.humans;
const group=(w,id)=>w.tribes?.groups.find(g=>g.id===id);
const occupied=(w,id)=>all(w).some(h=>isAlive(h)&&h.tribeId===id);
/** An explicit player choice, not a transfer of people, assets or authority.
 * Only a living direct splinter or a recorded merger successor is eligible. */
export function continuityOptions(w){
  if(!w.strategy)return [];
  const s=w.strategy,g=group(w,s.tribe);
  return w.tribes.groups.filter(x=>x.endedDay===null&&!s.path.includes(x.id)&&(x.parent===g.id||g.successor===x.id)&&occupied(w,x.id)).map(x=>x.id);
}
export function followCommunity(w,id){
  if(w.governanceMode!=='player'||!continuityOptions(w).includes(id))return {ok:false,reason:'Not a living direct successor or splinter of your community.'};
  const s=w.strategy;s.tribe=id;s.path.push(id);s.sinceDay=w.ecology.day;s.window=zero();s.lastYear=null;s.secureYears=0;s.victoryDay=null;s.enacted=emptyEnacted();if(w.regionalInstitutions)s.milestone=initialMilestone(s.milestone.kind,w.ecology.day);
  return {ok:true};
}
/** Local observed store and decaying personal seasonal work memories. A missing
 * quarter is explicitly unknown; a first season cannot predict a famine date. */
export function seasonalOutlook(w,people=w.humans.filter(isAlive),witnesses=people.filter(h=>policyFor(w,h))){
  const e=w.ecology,need=people.reduce((n,h)=>n+needsFor(h,w.tick).energyKcal,0),stock=Object.entries(e.store).reduce((n,[k,kg])=>n+kg*FOOD_TYPES[k].kcal,0);
  const rates=Array.from({length:4},(_,q)=>{
    let hours=0,kcal=0;for(const h of witnesses){hours+=h.outlook?.seasonHours[q]??0;kcal+=h.outlook?.seasonKcal[q]??0;}
    return hours>=40?kcal/hours:null;
  });
  const quarter=Math.min(3,Math.floor(e.day%365/91.25)),next=rates[(quarter+1)%4],current=rates[quarter];
  const learned=next!==null&&current!==null&&current>0;
  const risk=learned?Math.max(0,Math.min(1,1-next/current)):null;
  const reserveDays=need?stock/need:0;
  const targetDays=Math.min(STRATEGY_RULES.maxReserveDays,STRATEGY_RULES.minReserveDays+Math.ceil(14*(risk??0)));
  return {quarter,rates,nextRisk:risk,provisional:!learned,reserveDays,targetDays,capacityKg:storageCapacity(e),needKcal:need,stockKcal:stock};
}
/** A leader prioritises needs using their own workload/shortage memory,
 * local observed store, and actually received quotes. No remote oracle. */
export function recommendStrategy(w,leader){
  const people=w.humans.filter(isAlive),f=seasonalOutlook(w,people,leader?[leader]:[]),e=w.ecology;
  if(f.reserveDays<1&&people.some(h=>ageYears(h,w.tick)<6||h.demography.pregnancy||h.biology.health<60))return 'share';
  const pressure=f.reserveDays<2&&!!leader&&(leader.outlook.shortage>.02||leader.outlook.load>.55)||f.nextRisk!==null&&f.nextRisk>=.4&&f.reserveDays<f.targetDays;
  if(pressure){
    if(w.regionalCooperation&&leader&&f.reserveDays<1&&Object.values(leader.mind.ties).some(t=>t.died===null&&t.at!==leader.valley&&t.trust>=.2))return 'seek-aid';
    if(Object.values(e.exchange.quotes).some(q=>e.day-q.day<=90&&q.offers.some(o=>o.key.startsWith('food:'))))return 'outreach';
    return 'relocate'; // scout before crisis, never send anyone blindly
  }
  if(e.store.fish+e.store.meat>=.25)return 'preserve';
  return 'seasonal';
}
export function seasonalPolicy(w,h){return ['seasonal','preserve'].includes(policyFor(w,h));}
export function strategicReserveDays(w,h,usual,forecast){
  if(!w.strategy)return usual;
  return seasonalPolicy(w,h)?Math.max(usual,forecast.targetDays):usual;
}
/** Supplemental redistribution from consenting adults to vulnerable recipients
 * of their own group. Begins with existing household allocation, never takes
 * from non-signers; all weights conserve the real common meal. */
export function strategicShares(w,people,requirements,shares){
  if(!w.strategy||!shares)return shares;
  const p=w.ecology.governance?.plan;
  if(p?.policy!=='share'||w.ecology.day-p.day>=30)return shares;
  const kcal=h=>requirements.get(h.id).energyKcal;
  const givers=people.filter(h=>policyFor(w,h)==='share'&&ageYears(h,w.tick)>=18&&!h.demography.pregnancy&&h.biology.health>=60);
  const receivers=people.filter(h=>h.tribeId===p.tribe&&(ageYears(h,w.tick)<6||h.demography.pregnancy||h.biology.health<60));
  const supply=givers.reduce((n,h)=>n+kcal(h)*shares.get(h.id)*STRATEGY_RULES.protectShare,0),need=receivers.reduce((n,h)=>n+kcal(h)*(1-shares.get(h.id)),0);
  const moved=Math.min(supply,need);if(moved<=0)return shares;
  for(const h of givers)shares.set(h.id,shares.get(h.id)*(1-STRATEGY_RULES.protectShare*moved/supply));
  for(const h of receivers)shares.set(h.id,shares.get(h.id)+(1-shares.get(h.id))*moved/need);
  enactedPolicy(w,givers[0],'allocation');
  return shares;
}
/** An adult may judge a known leader based on personally received fair shares.
 * Never broadcast a camp reputation, invent loyalty or change ability. */
export function rationExperience(w,h,people){
  if(!w.strategy)return null;
  const p=w.ecology.governance?.plan;
  if(!p||p.policy!=='share'||w.ecology.day-p.day>=30||h.tribeId!==p.tribe||!p.members.includes(h.id))return null;
  const leader=people.get(p.leader),own=h.subsistence.energyKcal/needsFor(h,w.tick).energyKcal;
  if(!leader||leader===h||leader.tribeId!==p.tribe||!tieTo(w,h,leader.id))return null;
  const leaderShare=leader.subsistence.energyKcal/needsFor(leader,w.tick).energyKcal;
  if(own>=.98&&leaderShare>=.98||h.subsistence.energyKcal===0||leader.subsistence.energyKcal===0)return null;
  const disfavored=Math.max(0,leaderShare-own),fair=Math.max(0,1-disfavored);
  // Only a shortage yields meaningful comparison; both actually ate at this camp.
  if(w.ecology.day%7===0&&own<.98&&h.subsistence.energyKcal>0&&leader.subsistence.energyKcal>0)
    change(w,h,leader.id,disfavored>.15?{trust:-.02,resentment:.02}:{trust:.008,respect:.005});
  return fair;
}
const finite=x=>Number.isFinite(x)&&x>=0;
const validWindow=x=>x&&Object.keys(x).length===7&&Number.isSafeInteger(x.days)&&x.days>=0&&x.days<=365&&Number.isSafeInteger(x.personDays)&&x.personDays>=0&&['food','macro','water','fairness','reserve'].every(k=>finite(x[k])&&x[k]<=x.personDays+1e-7);
export function validStrategy(w){
  const s=w.strategy;if(s===null)return true;
  if(!s||Object.keys(s).length!==(w.regionalInstitutions?9:8)||!validMilestone(w,s)||!w.regionalSettlement||!w.regionalTribes||!w.regionalAdvice||!w.governanceMode||!group(w,s.tribe)||!Array.isArray(s.path)||s.path[0]!=='tribe:1'||s.path.at(-1)!==s.tribe||new Set(s.path).size!==s.path.length||!s.path.every((id,i)=>group(w,id)&&(i===0||group(w,id).parent===s.path[i-1]||group(w,s.path[i-1]).successor===id)))return false;
  return s.enacted&&Object.keys(s.enacted).length===4&&Object.keys(emptyEnacted()).every(k=>Number.isSafeInteger(s.enacted[k])&&s.enacted[k]>=0)&&Number.isSafeInteger(s.sinceDay)&&s.sinceDay>=0&&s.sinceDay<=w.ecology.day&&validWindow(s.window)&&s.window.personDays<=s.window.days*(w.population.founders+w.population.births)&&s.window.days<365&&s.window.days===(w.ecology.day-s.sinceDay)%365&&(Math.floor((w.ecology.day-s.sinceDay)/365)===0?s.lastYear===null:validWindow(s.lastYear)&&s.lastYear.days===365&&s.lastYear.personDays<=365*(w.population.founders+w.population.births))&&Number.isSafeInteger(s.secureYears)&&s.secureYears>=0&&s.secureYears<=Math.floor((w.ecology.day-s.sinceDay)/365)&&(s.victoryDay===null||Number.isSafeInteger(s.victoryDay)&&s.victoryDay>s.sinceDay&&s.victoryDay<=w.ecology.day&&governanceObjective(s));
}
export function strategyReport(w){
  if(!w.strategy)return null;
  const s=w.strategy,people=all(w).filter(h=>isAlive(h)&&h.tribeId===s.tribe),methods=new Set();
  for(const h of people){for(const [k,m] of Object.entries(h.technology.methods))if(m.learnedDay!==null)methods.add(k);for(const [k,m] of Object.entries(h.learning.methods))if(m.learnedDay!==null)methods.add(k);}
  const deals=Object.values(w.tribes.relations).filter(r=>r.from===s.tribe).reduce((n,r)=>n+r.trades,0);
  const adults=people.filter(h=>ageYears(h,w.tick)>=18).length,children=people.length-adults;
  const ratios=x=>Object.fromEntries(['food','macro','water','fairness','reserve'].map(k=>[k,x?.personDays?x[k]/x.personDays:0]));
  return {...(w.regionalInstitutions?{milestone:structuredClone(s.milestone)}:{}),tribe:s.tribe,people:people.length,adults,children,methods:methods.size,deals,years:s.secureYears,yearsNeeded:yearsNeeded(w),lastYear:s.lastYear?ratios(s.lastYear):null,current:ratios(s.window),victoryDay:s.victoryDay,enacted:{...s.enacted},collectiveGoal:governanceObjective(s),options:continuityOptions(w),ended:group(w,s.tribe).endedDay!==null};
}
/** At global day boundary, before archival. Existing tribe only: never take
 * world population, another tribe's trade or automatic lineage as victory. */
export function updateStrategy(w){
  if(!w.strategy)return;
  const s=w.strategy,x=s.window,day=w.ecology.day,camps=new Map([[0,w.ecology],...w.valleys.list.map(v=>[v.n,v.ecology])]),demand=new Map();
  const people=w.humans.filter(isAlive);
  for(const h of people)demand.set(h.valley,(demand.get(h.valley)??0)+needsFor(h,w.tick).energyKcal);
  const reserve=new Map();for(const [n,e] of camps){const total=Object.entries(e.store).reduce((a,[k,kg])=>a+kg*FOOD_TYPES[k].kcal,0);reserve.set(n,total>=3*(demand.get(n)??Infinity));}
  x.days++;
  for(const h of w.humans)if(h.tribeId===s.tribe&&(isAlive(h)||Math.floor((h.biology.death?.tick??-1)/345600)===day)&&!(h.biology.ageAtStartYears===0&&h.biology.ageReferenceTick===w.tick)){
    const req=needsFor(h,w.tick),m=h.subsistence;
    x.personDays++;x.food+=Number(m.energyKcal>=.95*req.energyKcal);x.macro+=Number(m.proteinKg>=.95*req.proteinKg&&m.fatKg>=.95*req.fatKg);x.water+=Number(m.waterL>=.95*req.waterL);x.fairness+=h.mind.satisfaction.fairness.now;x.reserve+=Number(reserve.get(h.valley));
  }
  if(x.days<365)return;
  const r=strategyReport(w),q=r.current,R=STRATEGY_RULES;
  closeMilestone(w,q,r.adults);
  const secure=r.adults>=2&&x.personDays>0&&q.food>=R.minFood&&q.macro>=R.minMacro&&q.water>=R.minWater&&q.fairness>=R.minFairness&&q.reserve>=R.minReserveCoverage;
  s.secureYears=secure?s.secureYears+1:0;s.lastYear={...x};s.window=zero();
  if(s.victoryDay===null&&s.secureYears>=yearsNeeded(w)&&r.children>0&&r.methods>=2&&r.deals>=1&&governanceObjective(s))s.victoryDay=day;
}
