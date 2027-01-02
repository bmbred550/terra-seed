/** Direct bilateral barter at an already paid physical meeting. Quotes are
 * local camp inventory/needs only; they are not a remotely visible market.
 * All lots are integer grams, food ledger stays in dry kg. No currency. */
import {FOOD_KEYS,foodKeys,SETTLEMENT_FOOD_KEYS,FOOD_TYPES} from './food-types.mjs';
import {storeRoom} from './ecology.mjs';
import {MATERIAL_KEYS,TECH_RULES} from './technology-state.mjs';
import {balancedMeal,needsFor} from './subsistence.mjs';
import {tieTo,refuses} from './mind.mjs';
import {ageYears} from './life-events.mjs';
import {isAlive} from './biology.mjs';

export const EXCHANGE_RULES=Object.freeze({rawG:200,foodG:250,rawReserveG:400,rawNeedG:200,foodReserveDays:1,historyLimit:40,meetingHours:.25,visitEveryDays:30,quoteDays:90,prepareEveryDays:15});
const R=EXCHANGE_RULES;
const RAW=MATERIAL_KEYS.map(k=>'raw:'+k),FOOD=FOOD_KEYS.map(k=>'food:'+k);
export const EXCHANGE_KEYS=Object.freeze([...RAW,...FOOD]);
const keys=settlement=>settlement?[...RAW,...SETTLEMENT_FOOD_KEYS.map(k=>'food:'+k)]:EXCHANGE_KEYS;
const zero=(settlement=false)=>Object.fromEntries(keys(settlement).map(k=>[k,0]));
export const initialExchange=(settlement=false)=>({sentG:zero(settlement),receivedG:zero(settlement),transactions:0,recent:[],quotes:{}});
const int=x=>Number.isSafeInteger(x)&&x>=0;
const totalRaw=e=>Object.values(e.technology.stock).reduce((a,b)=>a+b,0);
const req=(w,people,days=R.foodReserveDays)=>{
  const r={energyKcal:0,proteinKg:0,fatKg:0};
  let proteinRatio=0,fatRatio=0;
  for(const h of people)if(isAlive(h)){const n=needsFor(h,w.tick);for(const k of Object.keys(r))r[k]+=n[k]*days;if(w.regionalInstitutions){proteinRatio=Math.max(proteinRatio,n.proteinKg/n.energyKcal);fatRatio=Math.max(fatRatio,n.fatKg/n.energyKcal);}}
  // Match the camp's real common meal rule: a mixed household must retain
  // enough of both nutrients for its highest per-calorie requirement.
  if(w.regionalInstitutions){r.proteinKg=r.energyKcal*proteinRatio;r.fatKg=r.energyKcal*fatRatio;}
  return r;
};
function mealCoverage(e,needs){
  const allocation=balancedMeal(e,needs),n={energyKcal:0,proteinKg:0,fatKg:0};
  for(const k of foodKeys(e)){n.energyKcal+=allocation[k]*FOOD_TYPES[k].kcal;n.proteinKg+=allocation[k]*FOOD_TYPES[k].proteinKg;n.fatKg+=allocation[k]*FOOD_TYPES[k].fatKg;}
  return Object.fromEntries(Object.keys(n).map(k=>[k,needs[k]>0?Math.min(1,n[k]/needs[k]):1]));
}
const covered=c=>Object.values(c).every(v=>v>=1-1e-8);
const foodEdit=(e,k,delta)=>({...e,store:{...e.store,[k]:e.store[k]+delta}});
/** Each community independently proposes what it can spare and wants.
 * Food sellers retain a modeled full next-day balanced meal for living
 * residents; buyers seek improvement to their actual local reserve. */
export function exchangeQuote(w,e,people){
  // Local signed outreach/seasonal plan: negotiate earlier, and require
  // sellers to keep a larger real reserve. Quotes still need actual delivery.
  const p=e.governance?.plan,days=w.strategy&&p&&e.day-p.day<30&&['outreach','seasonal'].includes(p.policy)&&people.some(h=>isAlive(h)&&h.tribeId===p.tribe&&p.members.includes(h.id))?3:R.foodReserveDays;
  const needs=req(w,people,days),coverage=mealCoverage(e,needs),offers=[],wants=[];
  for(const k of MATERIAL_KEYS){
    const g=e.technology.stock[k];
    if(g>=R.rawReserveG+R.rawG)offers.push({key:'raw:'+k,grams:R.rawG});
    if(g<R.rawNeedG&&totalRaw(e)+R.rawG<=TECH_RULES.storageG)wants.push('raw:'+k);
  }
  for(const k of foodKeys(e)){
    const kg=R.foodG/1000;
    if(e.store[k]>=kg&&covered(mealCoverage(foodEdit(e,k,-kg),needs)))offers.push({key:'food:'+k,grams:R.foodG});
    if(storeRoom(e)>=kg&&!covered(coverage)){
      const changed=mealCoverage(foodEdit(e,k,kg),needs);
      // No interest in food that fails to improve the modeled next-day menu.
      if(Object.keys(coverage).some(x=>changed[x]>coverage[x]+1e-8)&&Object.keys(coverage).every(x=>changed[x]+1e-8>=coverage[x]))wants.push('food:'+k);
    }
    // v0.15.0: while there is room to keep it, more food is a fair return for a material
    // someone asked for. Before this only a camp short of food took any, and a short camp
    // has nothing to give, so neighbours met thousands of times and never made a swap.
    else if(w.regionalRebalance&&storeRoom(e)>=kg)wants.push('food:'+k);
  }
  return {offers,wants};
}
// A quote is a report by a real conversation partner, not a stock sensor.
export function rememberQuote(e,day,partner,quote){
  e.exchange.quotes[partner]={day,offers:quote.offers.map(o=>({...o})),wants:[...quote.wants]};
}
export const freshQuote=(e,n,day)=>{const q=e.exchange.quotes[n];return q&&day-q.day<=R.quoteDays?q:null;};
export function matchExchange(a,b){
  for(const give of a.offers)for(const take of b.offers)
    if(give.key!==take.key&&!(give.key.startsWith('food:')&&take.key.startsWith('food:'))&&b.wants.includes(give.key)&&a.wants.includes(take.key))return {give,take};
  return null;
}
/** Local marginal barter quote, in bounded bundle units. A camp independently
 * evaluates what it gives up and gains; no universal currency or remote prices.
 * Quotes remembered for route planning remain one-bundle advertisements. */
const bundle=k=>k.startsWith('food:')?R.foodG:R.rawG;
function tradeSchedule(w,e,people,q,key,side,n){
  const [type,k]=key.split(':'),grams=bundle(key)*n;
  if(side==='give'&&!q.offers.some(o=>o.key===key)||side==='take'&&!q.wants.includes(key))return null;
  if(type==='raw'){
    const stock=e.technology.stock[k];
    if(side==='give'&&stock-grams<R.rawReserveG||side==='take'&&totalRaw(e)+grams>TECH_RULES.storageG)return null;
    // An additional bundle is less valuable once a local buffer exists.
    return Array.from({length:n},(_,i)=>1+400/(200+Math.max(0,stock+(side==='give'?-(i+1):i)*R.rawG))).reduce((a,b)=>a+b,0);
  }
  const kg=grams/1000,p=e.governance?.plan;
  const days=w.strategy&&p&&e.day-p.day<30&&['outreach','seasonal'].includes(p.policy)&&people.some(h=>isAlive(h)&&h.tribeId===p.tribe&&p.members.includes(h.id))?3:R.foodReserveDays;
  const needs=req(w,people,days);
  if(side==='give'&&(e.store[k]<kg||!covered(mealCoverage(foodEdit(e,k,-kg),needs)))||side==='take'&&storeRoom(e)<kg)return null;
  const before=mealCoverage(e,needs),after=mealCoverage(foodEdit(e,k,side==='give'?-kg:kg),needs);
  if(side==='take'&&Object.keys(before).some(x=>after[x]+1e-8<before[x]))return null;
  const stockKcal=foodKeys(e).reduce((a,k)=>a+e.store[k]*FOOD_TYPES[k].kcal,0);
  const unitKcal=FOOD_TYPES[k].kcal*bundle(key)/1000;
  let value=0;
  for(let i=0;i<n;i++){
    const stock=Math.max(0,stockKcal+(side==='give'?-(i+1):i)*unitKcal);
    value+=(unitKcal/1000)*(.8+Math.min(4,needs.energyKcal/Math.max(1,stock)))*1.4;
  }
  if(side==='take')value+=Object.keys(before).reduce((a,k)=>a+Math.max(0,after[k]-before[k]),0)*4;
  return value;
}
export function negotiateExchange(w,source,dest,from,to,a=exchangeQuote(w,source,from),b=exchangeQuote(w,dest,to)){
  if(!w.regionalInstitutions)return matchExchange(a,b);
  let best=null;
  for(const give of a.offers)for(const take of b.offers){
    if(give.key===take.key||give.key.startsWith('food:')&&take.key.startsWith('food:')||!b.wants.includes(give.key)||!a.wants.includes(take.key))continue;
    for(let x=1;x<=3;x++)for(let y=1;y<=3;y++){
      const lossA=tradeSchedule(w,source,from,a,give.key,'give',x),gainA=tradeSchedule(w,source,from,a,take.key,'take',y),lossB=tradeSchedule(w,dest,to,b,take.key,'give',y),gainB=tradeSchedule(w,dest,to,b,give.key,'take',x);
      if([lossA,gainA,lossB,gainB].some(z=>z===null)||gainA<lossA-1e-9||gainB<lossB-1e-9)continue;
      const score=Math.min(gainA-lossA,gainB-lossB);
      if(!best||score>best.score+1e-9)best={score,give:{key:give.key,grams:bundle(give.key)*x},take:{key:take.key,grams:bundle(take.key)*y}};
    }
  }
  return best?{give:best.give,take:best.take}:null;
}
/** Commit only after both participants' validated payment and matched quotes.
 * Actual mass transfer is done by the technology contact resolver. */
export function noteExchange(e,day,partner,actor,other,give,take){
  const x=e.exchange;x.sentG[give.key]+=give.grams;x.receivedG[take.key]+=take.grams;x.transactions++;
  x.recent.push({seq:x.transactions,day,partner,actor,other,give:{...give},take:{...take}});
  if(x.recent.length>R.historyLimit)x.recent.shift();
}
function validLot(lot,allowed,flexible=false){
  return lot&&Object.keys(lot).length===2&&allowed.includes(lot.key)&&(flexible?int(lot.grams)&&lot.grams>=bundle(lot.key)&&lot.grams<=3*bundle(lot.key)&&lot.grams%bundle(lot.key)===0:lot.grams===bundle(lot.key));
}
export function validExchange(w){
  const e=w.ecology,x=e?.exchange,allowed=keys(w.regionalSettlement),range=w.regionalSettlement?3:2;
  if(!w.regionalExchange)return x===undefined;
  if(!x||!x.quotes||typeof x.quotes!=='object'||Array.isArray(x.quotes)||Object.keys(x.quotes).length>range*2||!int(x.transactions)||!Array.isArray(x.recent)||x.recent.length!==Math.min(x.transactions,R.historyLimit)||x.transactions>e.technology.tradeCount||
    ![x.sentG,x.receivedG].every(m=>m&&Object.keys(m).length===allowed.length&&allowed.every(k=>int(m[k])&&m[k]%(k.startsWith('food:')?R.foodG:R.rawG)===0)))return false;
  if(!Object.entries(x.quotes).every(([n,q])=>Number.isSafeInteger(Number(n))&&String(Number(n))===n&&Math.abs(Number(n)-w.valleys.here)>0&&Math.abs(Number(n)-w.valleys.here)<=range&&(Number(n)===0||w.valleys.list.some(v=>v.n===Number(n)))&&q&&int(q.day)&&q.day<=e.day&&Array.isArray(q.offers)&&q.offers.every(o=>validLot(o,allowed))&&new Set(q.offers.map(o=>o.key)).size===q.offers.length&&Array.isArray(q.wants)&&q.wants.every(k=>allowed.includes(k))&&new Set(q.wants).size===q.wants.length))return false;
  // Cumulative barter flows must fit inside the existing material/food ledgers.
  const organic=m=>allowed.filter(k=>k!=='raw:stone').reduce((n,k)=>n+m[k],0)/1000;
  if(x.sentG['raw:stone']>e.technology.stoneOutG||x.receivedG['raw:stone']>e.technology.stoneInG||organic(x.sentG)>e.ledger.departedKg+1e-7||organic(x.receivedG)>e.ledger.arrivedKg+1e-7)return false;
  const count=m=>allowed.reduce((n,k)=>n+m[k]/(k.startsWith('food:')?R.foodG:R.rawG),0);
  if(w.regionalInstitutions?[count(x.sentG),count(x.receivedG)].some(n=>n<x.transactions||n>3*x.transactions):count(x.sentG)!==x.transactions||count(x.receivedG)!==x.transactions)return false;
  const sent=zero(w.regionalSettlement),received=zero(w.regionalSettlement);let last=x.transactions-x.recent.length,priorDay=-1;
  for(const r of x.recent){
    if(!r||r.seq!==++last||!int(r.day)||r.day>e.day||r.day<priorDay||!Number.isSafeInteger(r.partner)||r.partner===w.valleys.here||r.partner!==0&&!w.valleys.list.some(v=>v.n===r.partner)||
      !/^human:[1-9][0-9]*$/.test(r.actor)||!/^human:[1-9][0-9]*$/.test(r.other)||r.actor===r.other||!validLot(r.give,allowed,w.regionalInstitutions)||!validLot(r.take,allowed,w.regionalInstitutions)||r.give.key===r.take.key||r.give.key.startsWith('food:')&&r.take.key.startsWith('food:'))return false;
    sent[r.give.key]+=r.give.grams;received[r.take.key]+=r.take.grams;priorDay=r.day;
  }
  return allowed.every(k=>sent[k]<=x.sentG[k]&&received[k]<=x.receivedG[k]&&(x.transactions>R.historyLimit||sent[k]===x.sentG[k]&&received[k]===x.receivedG[k]));
}
export function validExchangeWorld(w){
  if(!w.regionalExchange)return true;
  const camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)],ledgers=camps.map(e=>e.exchange);
  const total=k=>ledgers.reduce((n,x)=>n+x[k],0);
  if(total('transactions')%2!==0)return false;
  return keys(w.regionalSettlement).every(k=>ledgers.reduce((n,x)=>n+x.sentG[k]-x.receivedG[k],0)===0);
}
export function exchangeReport(w){
  if(!w.regionalExchange)return null;
  const camps=[{n:0,ecology:w.ecology},...w.valleys.list];
  const sentG=zero(w.regionalSettlement);let transactions=0;
  for(const {ecology:e} of camps){transactions+=e.exchange.transactions;for(const k of keys(w.regionalSettlement))sentG[k]+=e.exchange.sentG[k];}
  return {transactions:transactions/2,sentG,camps:camps.map(({n,ecology:e})=>({n,...e.exchange}))};
}

// Q3: a voluntary, non-barter transfer. Both camps must be composed of the
// same people, and the donor retains its modeled three-day balanced reserve.
export const AID_RULES=Object.freeze({grams:250,reserveDays:3,meetingHours:.25});
export const initialAid=(cooperation=false)=>({sentG:0,receivedG:0,...(cooperation?{requests:0,lastRequestDay:null,crossSentG:0,crossReceivedG:0}:{})});
export function needsAid(w,e,people){return !covered(mealCoverage(e,req(w,people,1)));}
export function trustedAidPartner(w,a,b){
  const t=tieTo(w,a,b.id);return !!t&&t.died===null&&t.familiarity>=.2&&t.trust>=.3&&!refuses(w,a,b);
}
export function aidDelegation(w,donors,delegate,partner){
  if(!trustedAidPartner(w,delegate,partner)||!trustedAidPartner(w,partner,delegate))return false;
  const adults=donors.filter(h=>isAlive(h)&&ageYears(h,w.tick)>=18);
  return adults.includes(delegate)&&adults.filter(h=>h===delegate||trustedAidPartner(w,h,delegate)).length>adults.length/2&&!adults.some(h=>refuses(w,h,partner));
}
export function aidLot(w,donor,receiver,from,to,cross=false){
  if(cross&&!w.regionalCooperation)return null;
  const a=from.filter(isAlive),b=to.filter(isAlive),tribe=a[0]?.tribeId;
  if(!tribe||!b.length||!a.every(h=>h.tribeId===tribe)||!b.every(h=>h.tribeId===(cross?b[0].tribeId:tribe))||cross&&tribe===b[0].tribeId)return null;
  const kg=AID_RULES.grams/1000,needs=req(w,b,1),coverage=mealCoverage(receiver,needs),reserve=req(w,a,AID_RULES.reserveDays);
  if(covered(coverage)||storeRoom(receiver)<kg)return null;
  for(const k of foodKeys(donor)){
    if(donor.store[k]<kg||!covered(mealCoverage(foodEdit(donor,k,-kg),reserve)))continue;
    const next=mealCoverage(foodEdit(receiver,k,kg),needs);
    if(Object.keys(coverage).some(x=>next[x]>coverage[x]+1e-8)&&Object.keys(coverage).every(x=>next[x]+1e-8>=coverage[x]))return {key:'food:'+k,grams:AID_RULES.grams};
  }
  return null;
}
export function validAid(w){
  const e=w.ecology,a=e.aid;
  if(!w.regionalAid)return a===undefined;
  return !!a&&Object.keys(a).length===(w.regionalCooperation?6:2)&&(!w.regionalCooperation||int(a.requests)&&(a.requests===0?a.lastRequestDay===null:int(a.lastRequestDay)&&a.lastRequestDay<=e.day)&&int(a.crossSentG)&&int(a.crossReceivedG)&&a.crossSentG%250===0&&a.crossReceivedG%250===0&&a.crossSentG<=a.sentG&&a.crossReceivedG<=a.receivedG)&&['sentG','receivedG'].every(k=>int(a[k])&&a[k]%AID_RULES.grams===0)&&a.sentG/1000<=e.ledger.departedKg+1e-7&&a.receivedG/1000<=e.ledger.arrivedKg+1e-7;
}
export function aidBalanced(w){
  if(!w.regionalAid)return true;
  const stocks=[w.ecology,...w.valleys.list.map(v=>v.ecology)];
  return stocks.every(e=>e.aid&&int(e.aid.sentG)&&int(e.aid.receivedG))&&stocks.reduce((n,e)=>n+e.aid.sentG-e.aid.receivedG,0)===0&&(!w.regionalCooperation||stocks.reduce((n,e)=>n+e.aid.crossSentG-e.aid.crossReceivedG,0)===0&&stocks.reduce((n,e)=>n+e.aid.requests,0)<=w.valleys.visits);
}
