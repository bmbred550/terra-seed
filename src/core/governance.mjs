import {openMandate,closeMandate} from './institutions.mjs';
import {FOOD_TYPES} from './food-types.mjs';
/** Experimental locally earned, voluntary coordination. No exclusive office,
 * state-wide command, free labour, resource grant or guaranteed compliance. */
import {isAlive} from './biology.mjs';
import {ageYears} from './life-events.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {tieTo,refuses,withdrawn} from './mind.mjs';
import {localInfluence} from './tribes.mjs';
import {deference} from './advice.mjs';
import {unit} from './environment.mjs';
import {workCapacity,travelToCamp,needsFor} from './subsistence.mjs';
import {STRATEGIC_POLICIES,playerAffiliation,recommendStrategy} from './strategy.mjs';

export const POLICIES=Object.freeze(['reserve','preserve','immediate']);
export const GOVERNANCE_MODES=Object.freeze(['observer','adaptive','short-sighted','player']);
const PERIOD=30,HOURS=.25,MAX_ATTENDEES=6;
const num=id=>Number(id.split(':')[1]);
export const initialGovernance=()=>({plan:null,request:null,lastDay:null,lastResult:null,meetings:0,accepted:0,rejected:0,hours:0,discretionaryTrips:0,preserveActions:0});
const enabled=w=>w.governanceMode!==null&&w.governanceMode!==undefined;
const policies=w=>w.strategy?[...POLICIES,...STRATEGIC_POLICIES,...(w.regionalCooperation?['seek-aid']:[])]:POLICIES;
const validId=(x,kind)=>typeof x==='string'&&new RegExp('^'+kind+':[1-9][0-9]*$').test(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
export function validGovernance(w){
  const g=w.ecology.governance;
  if(!enabled(w))return g===undefined;
  if(!g||!['meetings','accepted','rejected','discretionaryTrips','preserveActions'].every(k=>count(g[k]))||g.accepted+g.rejected!==g.meetings||!Number.isFinite(g.hours)||g.hours<g.meetings*2*HOURS||g.hours>g.meetings*MAX_ATTENDEES*HOURS||!(g.lastDay===null||count(g.lastDay)&&g.lastDay<=w.ecology.day))return false;
  const result=g.lastResult;
  if(g.lastDay===null?result!==null:!result||result.day!==g.lastDay||!validId(result.tribe,'tribe')||!policies(w).includes(result.policy)||!count(result.yes)||!count(result.no)||result.yes+result.no<2||result.yes+result.no>MAX_ATTENDEES||typeof result.agreed!=='boolean')return false;
  if(w.governanceMode==='observer'&&(g.meetings!==0||g.plan!==null||g.request!==null||g.discretionaryTrips!==0||g.preserveActions!==0))return false;
  if(g.plan!==null){const p=g.plan;if(!p||!result?.agreed||result.tribe!==p.tribe||result.policy!==p.policy||result.yes!==p.members?.length||!policies(w).includes(p.policy)||!validId(p.leader,'human')||!validId(p.tribe,'tribe')||!count(p.day)||p.day!==g.lastDay||!Array.isArray(p.members)||p.members.length<2||p.members.length>MAX_ATTENDEES||new Set(p.members).size!==p.members.length||!p.members.includes(p.leader)||!p.members.every(id=>validId(id,'human')))return false;}
  const r=g.request;
  return r===null||w.governanceMode==='player'&&r&&policies(w).includes(r.policy)&&count(r.day)&&r.day<=w.ecology.day&&(!w.strategy||validId(r.tribe,'tribe')&&w.tribes.groups.some(t=>t.id===r.tribe));
}
export function requestPolicy(w,policy){
  const g=w.ecology?.governance;
  if(w.governanceMode!=='player'||!g||!policies(w).includes(policy))return {ok:false,reason:'Unavailable policy.'};
  if(!w.humans.some(h=>isAlive(h)&&h.tribeId===playerAffiliation(w)))return {ok:false,reason:'Your tribe is not here.'};
  if(g.request||g.lastDay!==null&&w.ecology.day-g.lastDay<PERIOD)return {ok:false,reason:'Council is not ready for another proposal.'};
  g.request={policy,day:w.ecology.day,...(w.strategy?{tribe:playerAffiliation(w)}:{})};return {ok:true};
}
export function policyFor(w,h){
  const p=w.ecology?.governance?.plan;
  if(!(p&&w.ecology.day-p.day<PERIOD&&p.tribe===h.tribeId&&p.members.includes(h.id)&&isAlive(h)))return null;
  if(w.regionalCooperation){const leader=w.humans.find(a=>a.id===p.leader&&isAlive(a)&&a.valley===h.valley&&a.tribeId===p.tribe);if(!leader||h!==leader&&refuses(w,h,leader))return null;}
  return p.policy;
}
function canMeet(w,h){
  if(!isAlive(h)||ageYears(h,w.tick)<18||h.needs.intent!=='auto'||h.target||isSymptomatic(h)||withdrawn(w,h))return false;
  const s=h.subsistence,n=needsFor(h,w.tick),travel=travelToCamp(w,h);
  return s.energyKcal>=n.energyKcal*.8&&s.waterL>=n.waterL*.8&&s.workHours+s.travelHours+travel+HOURS<=workCapacity(w,h)+1e-9;
}
function choose(w,leader){
  if(w.governanceMode==='short-sighted')return 'immediate';
  // Actual local stock, not remote inventories or future weather.
  const e=w.ecology;
  if(w.strategy)return recommendStrategy(w,leader);
  return e.store.fish+e.store.meat>=.5?'preserve':'reserve';
}
/** Personal experience changes willingness, not a resource grant or an
 * appointed leader. Values are modest illustrative preference weights. */
export function policyRelevance(w,h,policy){
  const e=w.ecology,n=needsFor(h,w.tick),food=Object.entries(e.store).reduce((sum,[k,kg])=>sum+kg*FOOD_TYPES[k].kcal,0),demand=w.humans.filter(isAlive).reduce((sum,a)=>sum+needsFor(a,w.tick).energyKcal,0);
  const scarce=food<demand*2,short=h.outlook.shortage>.02,thirst=h.subsistence.waterL<n.waterL*.95;
  if(policy==='immediate')return short?.1:-.05;
  if(policy==='reserve'||policy==='seasonal')return scarce?.1:0;
  if(policy==='preserve')return e.store.meat+e.store.fish>=.25?.1:-.08;
  if(policy==='share')return short||w.humans.some(a=>isAlive(a)&&a.tribeId===h.tribeId&&(ageYears(a,w.tick)<6||a.demography.pregnancy||a.biology.health<60))?.1:-.05;
  if(policy==='outreach'||policy==='seek-aid')return scarce&&Object.keys(h.mind.ties).some(id=>h.mind.ties[id].at!==h.valley&&tieTo(w,h,id).trust>=.2)?.1:-.05;
  if(policy==='relocate')return short||thirst?.1:-.08;
  return 0;
}
export function updateCouncils(w){
  const e=w.ecology,g=e.governance;
  if(!g)return;
  if(g.plan&&e.day-g.plan.day>=PERIOD){closeMandate(w);g.plan=null;}
  if(g.request&&(e.day-g.request.day>=PERIOD||w.strategy&&g.request.tribe!==playerAffiliation(w)))g.request=null;
  if(w.governanceMode==='observer'||g.lastDay!==null&&e.day-g.lastDay<PERIOD||!g.request&&e.day%PERIOD!==0)return;
  const people=w.humans.filter(isAlive),eligible=people.filter(h=>canMeet(w,h)),by=new Map(eligible.map(h=>[h.id,h]));
  let leaders=localInfluence(w,people).filter(x=>by.has(x.id)&&(!g.request||x.tribeId===playerAffiliation(w))&&(w.governanceMode!=='player'||x.tribeId!==playerAffiliation(w)||g.request));
  // v0.15.0: nobody needs a leading figure to talk something over. What you propose can
  // also be brought up by whoever here trusts you most.
  if(!leaders.length&&w.regionalRebalance&&g.request)leaders=eligible.filter(h=>h.tribeId===playerAffiliation(w)).sort((a,b)=>b.advice.trust-a.advice.trust||num(a.id)-num(b.id)).slice(0,1);
  if(!leaders.length)return;
  const leader=by.get(leaders[0].id);
  const attendees=[leader,...eligible.filter(h=>h!==leader&&h.tribeId===leader.tribeId&&tieTo(w,h,leader.id)?.died===null)
    .sort((a,b)=>num(a.id)-num(b.id)).slice(0,MAX_ATTENDEES-1)];
  if(attendees.length<2)return;
  const policy=g.request?.policy??choose(w,leader),yours=w.regionalRebalance&&!!g.request;
  const yes=[];
  for(const h of attendees){
    const t=tieTo(w,h,leader.id),support=h===leader?.7:t?(t.trust+t.respect)*.5*(1-t.resentment)*(1-t.fear):0;
    // An idea that came from you is weighed by how far each person trusts you, and
    // how readily they follow any authority, as well as by who speaks for it.
    const backing=yours?.5*support+.5*(.8*h.advice.trust+.2*deference(w.seed,h.id)):support;
    h.subsistence.workHours+=HOURS;h.subsistence.travelHours+=travelToCamp(w,h);
    if(unit(w.seed,num(h.id),e.day,70139)<Math.min(.95,Math.max(.05,.25+backing*.7+(w.regionalCooperation?policyRelevance(w,h,policy):0))))yes.push(h.id);
  }
  g.meetings++;g.hours+=attendees.length*HOURS;g.lastDay=e.day;g.request=null;
  const agreed=yes.length>=2&&yes.length>attendees.length/2&&yes.includes(leader.id);
  g.lastResult={day:e.day,tribe:leader.tribeId,policy,yes:yes.length,no:attendees.length-yes.length,agreed};
  if(agreed){g.accepted++;g.plan={policy,leader:leader.id,tribe:leader.tribeId,day:e.day,members:yes};openMandate(w,g.plan);}
  else{g.rejected++;g.plan=null;}
}
