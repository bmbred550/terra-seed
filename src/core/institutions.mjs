/** Informal, locally negotiated exchange compacts and accountable mandates.
 * Records are evidence, not authority, and no NPC reads a remote stock. */
import {aidDelegation,trustedAidPartner} from './exchange.mjs';
import {isAlive} from './biology.mjs';
import {refuses} from './mind.mjs';
export const INSTITUTION_RULES=Object.freeze({compactDays:90,visitDays:30});
const count=x=>Number.isSafeInteger(x)&&x>=0;
const id=(x,kind)=>typeof x==='string'&&new RegExp('^'+kind+':[1-9][0-9]*$').test(x);
const camp=(w,n)=>n===0?w.ecology:w.valleys.list.find(v=>v.n===n)?.ecology;
const people=(w,n)=>w.humans.filter(h=>h.valley===n&&isAlive(h));
export const initialInstitution=()=>({pacts:{},formed:0,fulfilled:0,visits:0,cancelled:0,outreach:{aid:null,compact:null},mandate:null,lastMandate:null,completed:0,acted:0});
export const activeCompact=(p,day)=>!!p&&p.endedDay===null&&day-p.lastTradeDay<=INSTITUTION_RULES.compactDays;
/** Each matching participant is already paying for a real exchange. Formation
 * needs mutual trust and endorsement on both sides; cannot bind other people.
 * A subsequent successful exchange between the named signatories is fulfilment. */
export function noteCompact(w,v,h,from,to){
  if(!w.regionalInstitutions||v.tribeId===h.tribeId)return false;
  const a=camp(w,from).institution,b=camp(w,to).institution,day=w.ecology.day,old=a.pacts[to],other=b.pacts[from];
  const pa=people(w,from),pb=people(w,to);
  // A signed outreach mandate authorizes only that volunteer's meeting, not
  // a gift from communal stock or coercion of other adults. Alternatively,
  // the existing personal endorsement majority can support the representative.
  const mandate=(e,members,actor)=>{const p=e.governance.plan,leader=members.find(x=>x.id===p?.leader);return !!p&&day-p.day<30&&['outreach','seek-aid'].includes(p.policy)&&p.tribe===actor.tribeId&&p.members.includes(actor.id)&&!!leader&&leader.tribeId===actor.tribeId&&!refuses(w,actor,leader);};
  if(!pa.every(x=>x.tribeId===v.tribeId)||!pb.every(x=>x.tribeId===h.tribeId)||!trustedAidPartner(w,v,h)||!trustedAidPartner(w,h,v)||!(mandate(camp(w,from),pa,v)||aidDelegation(w,pa,v,h))||!(mandate(camp(w,to),pb,h)||aidDelegation(w,pb,h,v)))return false;
  if(activeCompact(old,day)){
    if(old.delegate!==v.id||old.other!==h.id||old.tribe!==v.tribeId||old.partnerTribe!==h.tribeId||!other)return false;
    old.lastTradeDay=other.lastTradeDay=day;old.fulfilled++;other.fulfilled++;a.fulfilled++;b.fulfilled++;return true;
  }
  a.formed++;b.formed++;
  a.pacts[to]={tribe:v.tribeId,partnerTribe:h.tribeId,delegate:v.id,other:h.id,agreedDay:day,lastTradeDay:day,lastVisitDay:null,fulfilled:0,endedDay:null};
  b.pacts[from]={tribe:h.tribeId,partnerTribe:v.tribeId,delegate:h.id,other:v.id,agreedDay:day,lastTradeDay:day,lastVisitDay:null,fulfilled:0,endedDay:null};
  return false;
}
/** A refusal at an actual meeting ends the shared compact. Inability to
 * produce a lot or absence is not misconduct and does not create hostility. */
export function declineCompact(w,v,h,from,to){
  if(!w.regionalInstitutions||!refuses(w,v,h)&&!refuses(w,h,v))return false;
  const a=camp(w,from).institution,b=camp(w,to).institution,p=a.pacts[to],q=b.pacts[from],day=w.ecology.day;
  if(!activeCompact(p,day)||!q||p.delegate!==v.id||p.other!==h.id||p.tribe!==v.tribeId||p.partnerTribe!==h.tribeId)return false;
  p.endedDay=q.endedDay=day;a.cancelled++;b.cancelled++;return true;
}
export const OUTREACH_RESULTS=Object.freeze(['pending','no-contact','unavailable','no-agreement','quote-only','aid-received','aid-sent','barter','declined']);
export function openOutreach(w,kind,actor,to,met){
  if(w.regionalInstitutions)w.ecology.institution.outreach[kind]={day:w.ecology.day,actor:actor.id,to,result:met.length?'pending':'no-contact'};
}
export function outreachResult(w,source,kind,actor,to,result){
  const r=source.institution?.outreach[kind];
  if(r&&r.day===w.ecology.day&&r.actor===actor.id&&r.to===to&&['pending','unavailable','no-agreement'].includes(r.result))r.result=result;
}
export function finishOutreach(w){
  if(!w.regionalInstitutions)return;
  for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)])for(const r of Object.values(e.institution.outreach))if(r?.result==='pending')r.result='unavailable';
}
export function noteMandate(w,h,kind){
  if(!w.regionalInstitutions)return;
  const i=w.ecology.institution,p=w.ecology.governance.plan;
  if(!i.mandate||!p||i.mandate.day!==p.day||i.mandate.leader!==p.leader||!p.members.includes(h.id))return;
  i.mandate.actions[kind]++;i.acted++;
}
const actions=()=>({food:0,allocation:0,outreach:0,migration:0});
export function openMandate(w,p){
  if(w.regionalInstitutions)w.ecology.institution.mandate={day:p.day,leader:p.leader,tribe:p.tribe,policy:p.policy,actions:actions()};
}
export function closeMandate(w){
  if(!w.regionalInstitutions)return;
  const i=w.ecology.institution;
  if(i.mandate){i.lastMandate=i.mandate;i.mandate=null;i.completed++;}
}
export function validInstitution(w){
  const e=w.ecology,i=e.institution;
  if(!w.regionalInstitutions)return i===undefined;
  if(!i||Object.keys(i).length!==10||!['formed','fulfilled','visits','cancelled','completed','acted'].every(k=>count(i[k]))||!i.pacts||typeof i.pacts!=='object'||Array.isArray(i.pacts)||Object.keys(i.pacts).length>6||i.cancelled>i.formed||i.completed>e.governance.accepted||i.formed+i.fulfilled>e.exchange.transactions+(e.aid.crossSentG+e.aid.crossReceivedG)/250)return false;
  const tribes=new Set(w.tribes.groups.map(g=>g.id)),n=w.valleys.here,day=e.day,validDay=x=>count(x)&&x<=day;
  if(!i.outreach||Object.keys(i.outreach).length!==2||!['aid','compact'].every(k=>{const r=i.outreach[k];return r===null||r&&Object.keys(r).length===4&&validDay(r.day)&&id(r.actor,'human')&&Number.isSafeInteger(r.to)&&r.to!==n&&Math.abs(r.to-n)<=3&&!!camp(w,r.to)&&OUTREACH_RESULTS.includes(r.result);}))return false;
  let fulfilled=0;
  for(const [k,p] of Object.entries(i.pacts)){
    const to=Number(k);
    if(String(to)!==k||!Number.isSafeInteger(to)||Math.abs(to-n)<1||Math.abs(to-n)>3||!camp(w,to)||!p||Object.keys(p).length!==9||!tribes.has(p.tribe)||!tribes.has(p.partnerTribe)||p.tribe===p.partnerTribe||!id(p.delegate,'human')||!id(p.other,'human')||p.delegate===p.other||!validDay(p.agreedDay)||!validDay(p.lastTradeDay)||p.lastTradeDay<p.agreedDay||!(p.lastVisitDay===null||validDay(p.lastVisitDay)&&p.lastVisitDay>=p.agreedDay)||!count(p.fulfilled)||!(p.endedDay===null||validDay(p.endedDay)&&p.endedDay>=p.lastTradeDay))return false;
    fulfilled+=p.fulfilled;
  }
  if(Object.keys(i.pacts).length>i.formed||fulfilled>i.fulfilled)return false;
  const validM=m=>m&&Object.keys(m).length===5&&validDay(m.day)&&id(m.leader,'human')&&tribes.has(m.tribe)&&typeof m.policy==='string'&&m.actions&&Object.keys(m.actions).length===4&&Object.keys(actions()).every(k=>count(m.actions[k]));
  if((i.mandate===null)!==(e.governance.plan===null)||i.mandate!==null&&(!validM(i.mandate)||!e.governance.plan||i.mandate.day!==e.governance.plan.day||i.mandate.leader!==e.governance.plan.leader||i.mandate.policy!==e.governance.plan.policy||i.mandate.tribe!==e.governance.plan.tribe)||i.lastMandate!==null&&!validM(i.lastMandate))return false;
  const recorded=[i.mandate,i.lastMandate].filter(Boolean).reduce((n,m)=>n+Object.values(m.actions).reduce((a,b)=>a+b,0),0);
  return recorded<=i.acted&&(i.completed===0)===(i.lastMandate===null);
}
export function validInstitutionsWorld(w){
  if(!w.regionalInstitutions)return true;
  const camps=[{n:0,ecology:w.ecology},...w.valleys.list];
  if(!camps.every(c=>c.ecology.institution))return false;
  for(const {n,ecology:e} of camps)for(const [k,p] of Object.entries(e.institution.pacts??{})){
    const q=camp(w,Number(k))?.institution?.pacts[n];if(!q||q.tribe!==p.partnerTribe||q.partnerTribe!==p.tribe||q.delegate!==p.other||q.other!==p.delegate||q.agreedDay!==p.agreedDay||q.lastTradeDay!==p.lastTradeDay||q.fulfilled!==p.fulfilled||q.endedDay!==p.endedDay)return false;
  }
  const sum=k=>camps.reduce((n,c)=>n+c.ecology.institution[k],0);
  return sum('formed')%2===0&&sum('fulfilled')%2===0&&sum('cancelled')%2===0&&sum('visits')<=w.valleys.visits;
}
