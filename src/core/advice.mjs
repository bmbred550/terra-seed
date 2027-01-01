/** Phase I, first part: the player as an assistant. The player may say something to
 * a person or a camp; each adult weighs it alone and may refuse. A yes becomes a
 * plan that bends a choice the person already makes. It never adds food, strength
 * or knowledge and never overrules what a body or the land allows. Trust in the
 * assistant is one person's own, earned by how life went after taking advice, fairly
 * or not, and passed on in talk. With nothing said, nothing here changes the world.
 * Game parameters, not measured psychology. */
import {powerIn} from './dmath.mjs';
import {isAlive} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {ageYears} from './life-events.mjs';
import {unit} from './environment.mjs';
import {viewOn} from './culture.mjs';
import {overallContentment,temperament,tieTo} from './mind.mjs';
import {beliefIn,knowsMethod,methodInterest,methodsIn} from './knowledge-state.mjs';
import {fitToTravel,prospect,valleyRecord} from './valleys.mjs';

/** What can be said, whether a whole camp can be told, and how long a yes lasts. */
export const TOPICS=Object.freeze({
  store:Object.freeze({camp:true,days:180}),stay:Object.freeze({camp:true,days:365}),move:Object.freeze({camp:true,days:365}),
  scout:Object.freeze({camp:true,days:60}),peace:Object.freeze({camp:false,days:60}),learn:Object.freeze({camp:false,days:365}),walk:Object.freeze({camp:false,days:0})
});
export const ADVICE_RULES=Object.freeze({
  voice:3,voiceDays:30,logLimit:12,
  startTrust:.2,startRange:.3,trustHalfDays:1825,passTrust:.004,passOn:.02,
  base:.45,trustWeight:.7,authorityWeight:.3,needWeight:.4,swayWeight:.25,angerWeight:.25,fearWeight:.25,nagging:.15,nagDays:60,
  lifeStep:.02,credit:1.5,blame:2.25,mostCredit:.12,mostBlame:.25,
  scoutGood:.08,scoutBad:.05,peaceGood:.08,peaceBad:.05,learnGood:.05,
  storeDays:7,storePatience:.15,moveMargin:.6,stayMargin:.6,moveFloor:-.4,peaceOffer:.7
});
const A=ADVICE_RULES,TOPIC_KEYS=Object.keys(TOPICS),num=id=>Number(id.split(':')[1]),day=w=>w.ecology.day,round=v=>Math.round(v*1e4)/1e4,clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const grown=(world,h)=>isAlive(h)&&(ageYears(h,world.tick)??30)>=18,on=w=>!!w.regionalAdvice;
/** How readily someone trusts any authority. Stable, from seed and identity. */
export const deference=(seed,id)=>unit(seed,num(id),68,905);
const startTrust=(seed,id)=>round(A.startTrust+A.startRange*deference(seed,id));
export const initialAdvice=(seed,id)=>({trust:startTrust(seed,id),plans:{},last:null,refused:{},verdict:null});
export const initialAdviceWorld=()=>({next:1,said:[],log:[],counts:{yes:0,no:0,cannot:0,passedOn:0,wentWell:0,wentBadly:0}});
export const voiceLeft=world=>A.voice-world.advice.said.filter(d=>d>day(world)-A.voiceDays).length;
export const planOf=(world,h,topic)=>on(world)&&h.advice.plans[topic]||null;
const trustBy=(h,by)=>{h.advice.trust=round(clamp(h.advice.trust+by));};
/** How life feels lately, as far as the person can tell. */
const life=h=>['needs','safety','achievement'].reduce((n,k)=>n+h.mind.satisfaction[k].now,0)/3;

/** Everything that speaks for or against saying yes, in the person's own eyes. */
function weigh(world,h,ask,answered){
  const e=h.mind.emotions,o=h.outlook,out=[['trust',A.trustWeight*(h.advice.trust-.35)],['authority',A.authorityWeight*(deference(world.seed,h.id)-.5)],['anger',-A.angerWeight*e.anger]],add=(k,v)=>out.push([k,v]);
  switch(ask.topic){
    case 'store':add('belief',.3*viewOn(world,h,'thrift'));add('need',A.needWeight*Math.min(1,4*o.shortage));break;
    case 'stay':add('belief',.35*viewOn(world,h,'home'));add('life',.4*(overallContentment(h)-.5));break;
    case 'move':{add('belief',-.35*viewOn(world,h,'home'));add('life',.4*(.5-overallContentment(h)));add('fear',-A.fearWeight*e.fear);
      const better=prospect(world,ask.to);if(better!==null)add('land',.25*clamp(better-1.1,-1,1));break;}
    case 'scout':add('caution',.2-o.caution);add('fear',-A.fearWeight*e.fear);break;
    case 'peace':{const t=tieTo(world,h,ask.id);add('feelings',.4*t.attachment+.2*t.trust+.2*(temperament(world,h).warmth-.5)-.5*t.resentment);break;}
    case 'learn':add('interest',.6*(methodInterest(world,h,ask.method)-.5)+.2*Math.min(0,beliefIn(world,h,ask.method)));break;
  }
  if(day(world)-(h.advice.refused[ask.topic]??-Infinity)<A.nagDays)add('nagging',-A.nagging);
  // What people they look up to have already said. Someone many respect sways many.
  let sum=0,all=0;
  // Only inspect known ties (at most tieLimit), preserving original answer order
  // for the floating-point sum and therefore deterministic outcomes.
  const known=Object.keys(h.mind.ties).filter(id=>answered.has(id)).sort((a,b)=>answered.get(a).order-answered.get(b).order);
  for(const id of known){const t=tieTo(world,h,id),w=(.5*t.trust+.5*t.respect)*(1-t.resentment);sum+=answered.get(id).yes?w:-w;all+=w;}
  if(all)add('others',A.swayWeight*sum/(.5+all));
  return out;
}
const cannot=(world,h,ask)=>(ask.topic==='move'||ask.topic==='scout')&&!fitToTravel(world,h)?h.demography.pregnancy&&!isSymptomatic(h)&&h.biology.health>=60?'expecting':'unwell':null;
/** One person's own answer. The main reason is kept, so it can be shown. */
function answer(world,h,ask,n,answered,from=null){
  const today=day(world),unable=cannot(world,h,ask);let yes=false,why=unable;
  if(!unable){
    const parts=weigh(world,h,ask,answered),likely=clamp(parts.reduce((s,[,v])=>s+v,A.base),.02,.95);
    yes=unit(world.seed,num(h.id),n,906)<likely;
    const top=parts.reduce((a,b)=>(yes?b[1]>a[1]:b[1]<a[1])?b:a);why=Math.abs(top[1])<.03||yes!==(top[1]>0)?'mood':top[0];
  }
  h.advice.last={n,topic:ask.topic,day:today,answer:unable?'cannot':yes?'yes':'no',why,from};
  if(!unable&&!yes)h.advice.refused[ask.topic]=today;
  if(yes){
    delete h.advice.refused[ask.topic];
    if(ask.topic==='stay')delete h.advice.plans.move;if(ask.topic==='move')delete h.advice.plans.stay;
    if(TOPICS[ask.topic].days)h.advice.plans[ask.topic]={day:today,until:ask.until??today+TOPICS[ask.topic].days,base:round(life(h)),at:h.valley,to:ask.to??null,id:ask.id??null,method:ask.method??null};
  }
  return unable?'cannot':yes?'yes':'no';
}
/** Say something. `world` is the camp being spoken to. Refusing the request itself
 * changes nothing; once said, it is said, whatever people answer. */
export function suggest(world,{id=null,topic,side=null,about=null,method=null,tribeId=null}){
  const no=reason=>({ok:false,reason}),t=TOPICS[topic];
  if(!on(world))return no('This world has no assistant.');
  if(!Object.hasOwn(TOPICS,topic??'')||side!==null&&side!==1&&side!==-1)return no('Unknown suggestion.');
  if(tribeId!==null&&(!world.regionalTribes||id!==null||!world.tribes.groups.some(g=>g.id===tribeId&&g.endedDay===null)))return no('Unknown tribal audience.');
  const person=id===null?null:world.humans.find(h=>h.id===id);
  if(id!==null&&!isAlive(person))return no('Unknown or deceased person.');
  if(person&&!grown(world,person))return no('Too young to be asked.');
  if(!person&&!t.camp)return no('This can only be said to one person.');
  const adults=person?[person]:world.humans.filter(h=>grown(world,h)&&(tribeId===null||h.tribeId===tribeId));if(!adults.length)return no('No adult lives here.');
  const ask={topic};
  if(topic==='scout'||topic==='move'){
    if(side===null)return no('Choose a direction.');ask.to=world.valleys.here+side;
    if(topic==='move'&&(!world.valleys.news[world.valleys.here]?.[ask.to]||ask.to!==0&&!valleyRecord(world,ask.to)))return no('Nobody here has seen that valley. Suggest a look first.');
  }
  if(topic==='peace'){const tie=person.mind.ties[about];if(!tie||tie.row===null||!world.humans.some(h=>h.id===about&&isAlive(h)))return no('They have no open quarrel with that person here.');ask.id=about;}
  if(topic==='learn'){
    if(!methodsIn(world).includes(method))return no('Unknown method.');
    if(person.learning.methods[method].learnedDay!==null)return no('They already know it.');
    if(!world.humans.some(h=>h!==person&&isAlive(h)&&knowsMethod(world,h,method)))return no('Nobody here knows that, and you cannot teach it yourself.');ask.method=method;
  }
  if(voiceLeft(world)<=0)return no('People have heard enough from you for now. Wait some days.');
  const w=world.advice,n=w.next++,row={n,day:day(world),valley:world.valleys.here,id,...(world.regionalTribes?{tribeId}:{}),topic,to:ask.to??null,about:ask.id??null,method:ask.method??null,yes:0,no:0,cannot:0},answered=new Map(),answers=[];
  w.said=[...w.said.filter(d=>d>day(world)-A.voiceDays),day(world)];
  // Those who trust the assistant most speak first; the rest hear them.
  for(const h of [...adults].sort((a,b)=>b.advice.trust-a.advice.trust||num(a.id)-num(b.id))){
    const a=answer(world,h,ask,n,answered);row[a]++;w.counts[a]++;answers.push({id:h.id,answer:a,why:h.advice.last.why});if(a!=='cannot')answered.set(h.id,{yes:a==='yes',order:answered.size});
    if(topic==='scout'&&a==='yes')break; // one pair of eyes is enough
  }
  w.log.push(row);if(w.log.length>A.logLimit)w.log.shift();
  return {ok:true,n,yes:row.yes,no:row.no,cannot:row.cannot,answers};
}

// --- what a yes does: it bends choices people already make
export const adviceDays=(world,people)=>on(world)&&people.length?A.storeDays*people.filter(h=>h.advice.plans.store).length/people.length:0;
export const advicePatience=(world,h)=>planOf(world,h,'store')?A.storePatience:0;
export const adviceMargin=(world,h,n)=>{const m=planOf(world,h,'move');return m?.to===n?-A.moveMargin:planOf(world,h,'stay')?A.stayMargin:0;};
/** With advice to go, someone may accept land a little poorer than they have. */
export const moveFloor=(world,h,n)=>planOf(world,h,'move')?.to===n?A.moveFloor:0;
export const peaceWith=(world,h)=>planOf(world,h,'peace')?.id??null;
export const wantsToLearn=(world,h,id)=>planOf(world,h,'learn')?.method===id;

// --- how people come to see the assistant
function judge(world,h,topic,by){
  if(!by)return;trustBy(h,by);world.advice.counts[by>0?'wentWell':'wentBadly']++;h.advice.verdict={topic,day:day(world),by:round(by)};
}
export function looked(world,h,better){delete h.advice.plans.scout;judge(world,h,'scout',better?A.scoutGood:-A.scoutBad);}
export function madePeace(world,h,yes){if(!on(world)||!h.advice.plans.peace)return;delete h.advice.plans.peace;judge(world,h,'peace',yes?A.peaceGood:-A.peaceBad);}
export function learnedAsAdvised(world,h,id){if(!wantsToLearn(world,h,id))return;delete h.advice.plans.learn;judge(world,h,'learn',A.learnGood);}
/** b listens to a, who has an opinion of the assistant and perhaps advice they took. */
export function hearOfAdvice(world,b,a,weight){
  if(!on(world)||!grown(world,a))return;
  b.advice.trust=round(b.advice.trust+(a.advice.trust-b.advice.trust)*A.passTrust*weight);
  if(!grown(world,b))return;
  for(const topic of ['store','stay','move']){
    const p=a.advice.plans[topic];if(!p||p.until<=day(world)||b.advice.plans[topic]||p.at!==b.valley||day(world)-(b.advice.refused[topic]??-Infinity)<A.nagDays||b.advice.last?.topic===topic&&day(world)-b.advice.last.day<A.nagDays)continue;
    if(unit(world.seed,num(a.id)*131+TOPIC_KEYS.indexOf(topic),num(b.id),1100000+day(world))>=A.passOn*weight)continue;
    const got=answer(world,b,{topic,to:p.to,until:p.until},world.advice.next++,new Map([[a.id,{yes:true,order:0}]]),a.id);world.advice.counts[got]++;world.advice.counts.passedOn++;
  }
}
/** Once a day per camp. When a plan has run its course, people compare life now with
 * life when they said yes, and credit or blame the assistant for all of it. */
export function updateAdvice(world){
  if(!on(world))return;
  const today=day(world);
  for(const h of world.humans){
    if(!isAlive(h))continue;
    for(const topic of TOPIC_KEYS){
      const p=h.advice.plans[topic];if(!p||today<p.until)continue;delete h.advice.plans[topic];
      // Nothing came of it: nobody went, looked, taught or made up.
      if(topic==='scout'||topic==='peace'||topic==='learn'||topic==='move'&&h.valley===p.at)continue;
      const change=life(h)-p.base;judge(world,h,topic,change>A.lifeStep?Math.min(A.mostCredit,A.credit*change):change<-A.lifeStep?Math.max(-A.mostBlame,A.blame*change):0);
    }
    if(today%30===num(h.id)%30){const own=startTrust(world.seed,h.id);h.advice.trust=round(own+(h.advice.trust-own)*powerIn(world)(2,-30/A.trustHalfDays));}
  }
}

// --- checking saves
const WHY=['trust','authority','anger','belief','need','life','fear','land','caution','feelings','interest','nagging','others','mood','expecting','unwell'];
const count=v=>Number.isSafeInteger(v)&&v>=0,person=v=>v===null||/^human:[1-9]\d*$/.test(v),place=v=>v===null||Number.isSafeInteger(v),keys=(o,n)=>!!o&&typeof o==='object'&&Object.keys(o).length===n;
export function validAdvice(h,world){
  if(!on(world))return h.advice===undefined;
  const a=h.advice,today=day(world),when=d=>count(d)&&d<=today,topic=k=>Object.hasOwn(TOPICS,k),known=m=>m===null||methodsIn(world).includes(m);
  return keys(a,5)&&Number.isFinite(a.trust)&&a.trust>=0&&a.trust<=1&&!!a.plans&&!!a.refused&&Object.entries(a.refused).every(([k,d])=>topic(k)&&when(d))&&
    Object.entries(a.plans).every(([k,p])=>topic(k)&&TOPICS[k].days>0&&keys(p,7)&&when(p.day)&&count(p.until)&&p.until>=p.day&&p.until<=p.day+TOPICS[k].days&&Number.isFinite(p.base)&&p.base>=0&&p.base<=1&&Number.isSafeInteger(p.at)&&place(p.to)&&(k!=='move'&&k!=='scout'||p.to!==null&&Math.abs(p.to-p.at)===1)&&person(p.id)&&(k!=='peace'||p.id!==null)&&known(p.method)&&(k!=='learn'||p.method!==null))&&!(a.plans.stay&&a.plans.move)&&
    (a.last===null||keys(a.last,6)&&count(a.last.n)&&a.last.n<world.advice.next&&topic(a.last.topic)&&when(a.last.day)&&['yes','no','cannot'].includes(a.last.answer)&&WHY.includes(a.last.why)&&person(a.last.from))&&
    (a.verdict===null||keys(a.verdict,3)&&topic(a.verdict.topic)&&when(a.verdict.day)&&Number.isFinite(a.verdict.by)&&Math.abs(a.verdict.by)<=1);
}
export function validAdviceWorld(world){
  const w=world.advice;if(!on(world))return w===null;
  const today=day(world),when=d=>count(d)&&d<=today;
  return keys(w,4)&&count(w.next)&&w.next>0&&Array.isArray(w.said)&&w.said.length<=A.voice&&w.said.every(when)&&keys(w.counts,6)&&Object.keys(initialAdviceWorld().counts).every(k=>count(w.counts[k]))&&
    Array.isArray(w.log)&&w.log.length<=A.logLimit&&w.log.every(r=>keys(r,world.regionalTribes?12:11)&&(!world.regionalTribes||r.tribeId===null||r.id===null&&world.tribes.groups.some(g=>g.id===r.tribeId))&&count(r.n)&&r.n<w.next&&when(r.day)&&Number.isSafeInteger(r.valley)&&person(r.id)&&Object.hasOwn(TOPICS,r.topic)&&place(r.to)&&person(r.about)&&(r.method===null||methodsIn(world).includes(r.method))&&['yes','no','cannot'].every(k=>count(r[k])));
}
