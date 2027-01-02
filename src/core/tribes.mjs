/** Tribal political affiliation is distinct from kin/clan, actual residence and
 * a person's founding cultural origin. No tribe is an AI with omniscient stocks.
 * The ledger is history/observer diagnostics; only actual personal ties affect choices. */
import {isAlive} from './biology.mjs';
import {ageYears} from './life-events.mjs';
import {tieTo} from './mind.mjs';
import {viewOn} from './culture.mjs';
import {unit} from './environment.mjs';

export const TRIBE_RULES=Object.freeze({maxFoundingTribes:15,minFounders:9,maxFounders:30,
  foundingSpacing:2,joinAfterDays:180,joinTrust:.22,joinSupport:.17,
  coordinationMargin:.18,contactEveryDays:90,historyLimit:160,apartDays:3*365,apartFamiliarity:.15});
const R=TRIBE_RULES,day=w=>w.ecology.day,adult=(w,h)=>isAlive(h)&&ageYears(h,w.tick)>=18;
const number=id=>Number(id.split(':')[1]),byId=(a,b)=>number(a.id)-number(b.id);
const idOf=n=>'tribe:'+n,all=w=>w.valleys?.entered?.humans??w.humans;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const events=new Set(['founded','split','joined','merged','extinct','contact','lesson','trade','aid']);
const group=(w,id)=>w.tribes.groups.find(g=>g.id===id);
const record=(w,type,fields)=>{const t=w.tribes;t.events.push({id:t.nextEventId++,day:day(w),type,...fields});if(t.events.length>R.historyLimit)t.events.shift();};
export function initialTribes(){return {nextId:1,nextEventId:1,groups:[],relations:{},events:[]};}
function newGroup(w,n,parent=null){
  const t=w.tribes,id=idOf(t.nextId++),g={id,name:'Tribe '+number(id),originValley:n,createdDay:day(w),parent,founders:0,births:0,deaths:0,joined:0,left:0,endedDay:null,successor:null};
  t.groups.push(g);record(w,parent?'split':'founded',{tribe:id,other:parent,valley:n});return g;
}
export function foundTribe(w,n,people){
  const g=newGroup(w,n);g.founders=people.length;
  for(const h of people){h.tribeId=g.id;h.originTribeId=g.id;h.tribeSinceDay=0;h.tribeResidenceDay=0;}
  return g;
}
export function noteTribeBirth(w,h){
  if(!w.regionalTribes)return;
  group(w,h.tribeId).births++;
}
export function noteTribeDeath(w,h){
  if(!w.regionalTribes)return;
  const g=group(w,h.tribeId);g.deaths++;
  if(g.founders+g.births+g.joined-g.deaths-g.left===0)endGroup(w,g);
}
function endGroup(w,g,successor=null){
  if(g.endedDay!==null)return;
  g.endedDay=day(w);g.successor=successor;
  record(w,successor?'merged':'extinct',{tribe:g.id,other:successor,valley:null});
}
function changeMembership(w,party,to){
  const dest=group(w,to),departures=new Map();
  for(const h of party){
    if(h.tribeId===to)continue;
    const from=group(w,h.tribeId);from.left++;dest.joined++;
    departures.set(from.id,from);h.tribeId=to;h.tribeSinceDay=day(w);
  }
  for(const from of departures.values()){
    record(w,'joined',{tribe:to,other:from.id,valley:party[0].valley});
    if(from.founders+from.births+from.joined-from.deaths-from.left===0)endGroup(w,from,to);
  }
}
/** A genuinely voluntary committed departure into unoccupied land can form a
 * daughter community. Relocating the entire tribe preserves its identity.
 * Merely joining a populated valley never changes membership. */
export function noteTribeMove(w,party,destination,wasEmpty){
  // v0.15.0: settling next door does not make anyone a different people; see considerSeparation.
  if(!w.regionalTribes||!wasEmpty||w.regionalRebalance)return;
  const parties=new Map();
  for(const h of party){if(!parties.has(h.tribeId))parties.set(h.tribeId,[]);parties.get(h.tribeId).push(h);}
  for(const [id,moved] of parties){
    const g=group(w,id),living=g.founders+g.births+g.joined-g.deaths-g.left;
    if(moved.length===living||moved.filter(h=>adult(w,h)).length<3)continue;
    const child=newGroup(w,destination,id);changeMembership(w,moved,child.id);
    // The migrants literally know their previous community; this is history,
    // not a fabricated visit, teaching event or current resource report.
  }
}
/** v0.15.0. Part of a people becomes another people by growing apart, not by walking
 * over a ridge. When the adults of a camp have lived away from the rest for years and
 * few of them still know anyone there, they think of themselves as their own tribe.
 * Visits keep a scattered people together. Called for the whole world. */
export function considerSeparation(w){
  if(!w.regionalTribes||!w.regionalRebalance||day(w)%90!==0)return;
  const byTribe=new Map();
  for(const h of w.humans)if(isAlive(h)){
    if(!byTribe.has(h.tribeId))byTribe.set(h.tribeId,new Map());
    const camps=byTribe.get(h.tribeId);if(!camps.has(h.valley))camps.set(h.valley,[]);camps.get(h.valley).push(h);
  }
  for(const [id,camps] of [...byTribe].sort((a,b)=>number(a[0])-number(b[0])))if(camps.size>1){
    const rest=[...camps].sort((a,b)=>b[1].length-a[1].length||a[0]-b[0]).slice(1),home=new Map([...camps.values()].flat().map(h=>[h.id,h.valley]));
    for(const [valley,members] of rest){
      const grown=members.filter(h=>adult(w,h));
      if(grown.length<3||grown.some(h=>day(w)-h.tribeResidenceDay<R.apartDays))continue;
      const knows=h=>Object.entries(h.mind.ties).some(([o,t])=>t.died===null&&home.has(o)&&home.get(o)!==valley&&tieTo(w,h,o).familiarity>=R.apartFamiliarity);
      if(grown.filter(knows).length*3>=grown.length)continue;
      const child=newGroup(w,valley,id);changeMembership(w,members,child.id);
      for(const h of members)home.delete(h.id);
    }
  }
}
/** Sparse, directional encounter observations, not a belief or opinion broadcast.
 * Keep one compact accumulator per actually encountered pair of tribes. */
function edge(w,a,b){
  if(!w.regionalTribes||a.tribeId===b.tribeId)return null;
  const key=a.tribeId+'>'+b.tribeId;
  let e=w.tribes.relations[key];
  if(!e){e=w.tribes.relations[key]={from:a.tribeId,to:b.tribeId,firstDay:day(w),lastDay:day(w),encounters:0,quarrels:0,lessons:0,lessonHours:0,trades:0,samples:0,trust:0,fear:0,respect:0,hostility:0,familiarity:0,...(w.regionalCooperation?{aidSentG:0,aidReceivedG:0}:{})};record(w,'contact',{tribe:a.tribeId,other:b.tribeId,valley:a.valley});}
  e.lastDay=day(w);return e;
}
export function noteTribeEncounter(w,a,b,quarrel){
  if(!w.regionalTribes||a.tribeId===b.tribeId)return;
  for(const [x,y] of [[a,b],[b,a]]){
    const e=edge(w,x,y);e.encounters++;if(quarrel)e.quarrels++;
    const tie=tieTo(w,x,y.id);if(!tie)continue;
    // Integer thousandths make a bounded summary, and preserve direction.
    e.samples++;for(const [k,v] of [['trust',tie.trust],['fear',tie.fear],['respect',tie.respect],['hostility',tie.resentment],['familiarity',tie.familiarity]])e[k]+=Math.round(v*1000);
  }
}
export function noteTribeLesson(w,teacher,learner,hours,completed){
  if(!w.regionalTribes||teacher.tribeId===learner.tribeId)return;
  const e=edge(w,learner,teacher);e.lessonHours+=hours;
  if(completed){e.lessons++;record(w,'lesson',{tribe:learner.tribeId,other:teacher.tribeId,valley:learner.valley});}
}
export function noteTribeTrade(w,a,b){
  if(!w.regionalTribes||a.tribeId===b.tribeId)return;
  edge(w,a,b).trades++;edge(w,b,a).trades++;record(w,'trade',{tribe:a.tribeId,other:b.tribeId,valley:a.valley});
}
/** Directed historical aid evidence. Never a broadcast of trust and never
 * barter, treaty or obligation. Called only after a real physical transfer. */
export function noteTribeAid(w,donor,recipient,grams){
  if(!w.regionalCooperation||donor.tribeId===recipient.tribeId)return;
  edge(w,donor,recipient).aidSentG+=grams;edge(w,recipient,donor).aidReceivedG+=grams;
  record(w,'aid',{tribe:donor.tribeId,other:recipient.tribeId,valley:donor.valley});
}
/** Personal willingness to follow someone who has already volunteered to move.
 * Only actual directed ties; nobody can authorize moving another adult. */
export function coordinationMargin(w,h,party){
  if(!w.regionalTribes||!party.size)return 0;
  let support=0;
  for(const o of party)if(o.tribeId===h.tribeId&&adult(w,o)){
    const t=tieTo(w,h,o.id);if(t&&t.died===null)support=Math.max(support,(t.trust+t.respect)/2*(1-t.resentment)*(1-t.fear));
  }
  return support>0?-R.coordinationMargin*support:0;
}
/** May want to explore or exchange news without wanting a partner. No unseen
 * destination attributes are used; all travel must still use visitValley. */
export function curiousToVisit(w,h,n){
  if(!w.regionalTribes||!adult(w,h))return false;
  const ties=Object.values(h.mind.ties).filter(t=>t.at===n&&t.died===null);
  if(ties.some(t=>t.fear>.5||t.resentment>.6))return false;
  const desire=.35+.25*viewOn(w,h,'welcome')-.25*h.mind.emotions.fear-.2*h.outlook.caution;
  return unit(w.seed,number(h.id),day(w),18031)<desire;
}
/** Local political integration: after prolonged co-residence, every adult in
 * a dependent household independently prefers the same other community, based
 * on their own local ties. No one is assimilated merely because they moved. */
export function considerAffiliations(w,householdOf){
  if(!w.regionalTribes||day(w)%30!==0)return;
  const people=w.humans.filter(isAlive),local=new Map(people.map(h=>[h.id,h])),seen=new Set();
  if(new Set(people.map(h=>h.tribeId)).size<2)return;
  function preference(h){
    const scores=new Map();let own=0;
    for(const id of Object.keys(h.mind.ties)){
      const o=local.get(id),t=tieTo(w,h,id);
      if(!o||!adult(w,o)||t.died!==null||t.familiarity<.35)continue;
      const weight=(t.trust+t.respect+t.attachment)/3*(1-t.resentment)*(1-t.fear);
      if(o.tribeId===h.tribeId)own=Math.max(own,weight);
      else if(t.trust>=R.joinTrust){
        const s=scores.get(o.tribeId)??{sum:0,n:0};s.sum+=weight;s.n++;scores.set(o.tribeId,s);
      }
    }
    return [...scores].filter(([,s])=>s.n>=2&&s.sum/s.n>=Math.max(R.joinSupport,own+.05))
      .sort((a,b)=>b[1].sum/b[1].n-a[1].sum/a[1].n||number(a[0])-number(b[0]))[0]?.[0]??null;
  }
  // Plan using pre-change memberships, then apply compatible disjoint choices.
  const plans=[];
  for(const h of people.filter(o=>adult(w,o)).sort(byId)){
    if(seen.has(h.id)||day(w)-Math.max(h.tribeSinceDay,h.tribeResidenceDay)<R.joinAfterDays)continue;
    const party=householdOf(w,h),grown=party.filter(o=>adult(w,o));for(const o of party)seen.add(o.id);
    if(!grown.length||grown.some(o=>day(w)-Math.max(o.tribeSinceDay,o.tribeResidenceDay)<R.joinAfterDays))continue;
    const to=preference(h);
    if(to&&grown.every(o=>o.tribeId===to||preference(o)===to))plans.push({party,to});
  }
  const switching=new Set(plans.flatMap(p=>p.party.filter(h=>h.tribeId!==p.to).map(h=>h.id)));
  for(const {party,to} of plans)if(group(w,to).endedDay===null&&people.some(h=>h.tribeId===to&&!switching.has(h.id)))changeMembership(w,party,to);
}
/** The observer sees earned, local support for an informal influential person,
 * not an appointed leader. No office or obligation exists. */
export function localInfluence(w,people){
  const adults=people.filter(h=>adult(w,h)),by=new Map(adults.map(h=>[h.id,h])),votes=new Map();
  for(const h of adults){
    let best=null,score=.25;
    for(const id of Object.keys(h.mind.ties)){
      const o=by.get(id),t=tieTo(w,h,id);
      if(!o||o===h||o.tribeId!==h.tribeId||o.valley!==h.valley||t.died!==null)continue;
      const value=(t.trust+t.respect)/2*(1-t.resentment)*(1-t.fear);
      if(value>score){best=id;score=value;}
    }
    if(best)votes.set(best,(votes.get(best)??0)+1);
  }
  return [...votes].filter(([,n])=>n>=2).map(([id,support])=>({id,support,valley:by.get(id).valley,tribeId:by.get(id).tribeId})).sort((a,b)=>b.support-a.support||number(a.id)-number(b.id));
}
export function tribeReport(w){
  if(!w.regionalTribes)return null;
  const living=new Map();for(const h of all(w))if(isAlive(h)){if(!living.has(h.tribeId))living.set(h.tribeId,[]);living.get(h.tribeId).push(h);}
  const groups=w.tribes.groups.map(g=>{
    const people=living.get(g.id)??[],methods=new Set();for(const h of people){for(const [id,m] of Object.entries(h.learning.methods))if(m.learnedDay!==null)methods.add(id);for(const [id,m] of Object.entries(h.technology.methods))if(m.learnedDay!==null)methods.add(id);}
    return {...g,people:people.length,valleys:[...new Set(people.map(h=>h.valley))].sort((a,b)=>a-b),methods:[...methods].sort(),influence:localInfluence(w,people)};
  });
  const relations=Object.values(w.tribes.relations).map(e=>({...e,averages:e.samples?Object.fromEntries(['trust','fear','respect','hostility','familiarity'].map(k=>[k,e[k]/e.samples/1000])):null}));
  return {groups,relations,events:w.tribes.events.map(e=>({...e})),active:groups.filter(g=>g.people>0).length};
}
export function validTribes(w){
  if(!w.regionalTribes)return w.tribes===null&&w.humans.every(h=>h.tribeId===undefined&&h.originTribeId===undefined&&h.tribeSinceDay===undefined&&h.tribeResidenceDay===undefined);
  const t=w.tribes;if(!t||!Array.isArray(t.groups)||!Array.isArray(t.events)||!t.relations||typeof t.relations!=='object'||Array.isArray(t.relations)||!count(t.nextId)||t.nextId!==t.groups.length+1||!t.groups.length||!count(t.nextEventId)||t.nextEventId<1||t.events.length>R.historyLimit)return false;
  const ids=new Set(),living=new Map(),when=d=>count(d)&&d<=day(w),valleys=new Set([0,...w.valleys.list.map(v=>v.n)]);
  for(const g of t.groups){
    if(!g||g.id!==idOf(ids.size+1)||g.name!=='Tribe '+number(g.id)||!valleys.has(g.originValley)||!when(g.createdDay)||g.parent!==null&&!ids.has(g.parent)||!['founders','births','deaths','joined','left'].every(k=>count(g[k]))||g.parent===null&&(g.founders<R.minFounders||g.founders>R.maxFounders||g.createdDay!==0)||g.parent!==null&&g.founders!==0)return false;
    ids.add(g.id);
  }
  for(const h of w.humans){
    if(!ids.has(h.tribeId)||!ids.has(h.originTribeId)||!when(h.tribeSinceDay)||!when(h.tribeResidenceDay)||h.tribeSinceDay<group(w,h.tribeId).createdDay||group(w,h.originTribeId).parent!==null)return false;
    if(isAlive(h))living.set(h.tribeId,(living.get(h.tribeId)??0)+1);
  }
  let founders=0,births=0,deaths=0,joined=0,left=0;
  for(const g of t.groups){
    const n=living.get(g.id)??0;
    if(n!==g.founders+g.births+g.joined-g.deaths-g.left||n>0&&(g.endedDay!==null||g.successor!==null)||n===0&&(!when(g.endedDay)||g.endedDay<g.createdDay)||g.successor!==null&&(!ids.has(g.successor)||g.successor===g.id))return false;
    founders+=g.founders;births+=g.births;deaths+=g.deaths;joined+=g.joined;left+=g.left;
  }
  if(founders!==w.population.founders||births!==w.population.births||deaths!==w.population.deaths||joined!==left)return false;
  for(const [key,e] of Object.entries(t.relations)){
    if(!e||key!==e.from+'>'+e.to||!ids.has(e.from)||!ids.has(e.to)||e.from===e.to||!when(e.firstDay)||!when(e.lastDay)||e.lastDay<e.firstDay||!['encounters','quarrels','lessons','trades','samples','trust','fear','respect','hostility','familiarity'].every(k=>count(e[k]))||!Number.isFinite(e.lessonHours)||e.lessonHours<0||e.quarrels>e.encounters||e.samples>e.encounters||['trust','fear','respect','hostility','familiarity'].some(k=>e[k]>e.samples*1000))return false;
  }
  if(w.regionalCooperation){
    const relations=Object.values(t.relations),camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)];
    if(!relations.every(e=>count(e.aidSentG)&&count(e.aidReceivedG)&&e.aidSentG%250===0&&e.aidReceivedG%250===0&&e.aidSentG===(t.relations[e.to+'>'+e.from]?.aidReceivedG??0))||relations.reduce((n,e)=>n+e.aidSentG,0)!==camps.reduce((n,e)=>n+e.aid.crossSentG,0))return false;
  }else if(Object.values(t.relations).some(e=>e.aidSentG!==undefined||e.aidReceivedG!==undefined))return false;
  if(t.events.length!==Math.min(R.historyLimit,t.nextEventId-1))return false;
  let prev=t.nextEventId-t.events.length-1,lastDay=-1;
  return t.events.every(e=>e&&e.id===++prev&&when(e.day)&&e.day>=lastDay&&(lastDay=e.day)>=0&&events.has(e.type)&&(e.type!=='aid'||w.regionalCooperation)&&ids.has(e.tribe)&&(e.other===null||ids.has(e.other))&&(e.valley===null||valleys.has(e.valley)));
}
