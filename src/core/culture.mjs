/** Phase H, second part: making up after quarrels, what people hear about each
 * other, and what they come to believe together. Everything is held by single
 * people and passes only between two people who are talking. A camp's customs are
 * read from its members, never stored or handed out. Beliefs and hearsay can be
 * wrong. They change willingness only: no skill, knowledge or stock is touched
 * here. Game parameters, not measured sociology. */
import {powerIn} from './dmath.mjs';
import {isAlive} from './biology.mjs';
import {ageYears} from './life-events.mjs';
import {unit} from './environment.mjs';
import {EXPERIMENTS,beliefIn,changeBelief} from './knowledge-state.mjs';
import {ADVICE_RULES,hearOfAdvice,madePeace,peaceWith} from './advice.mjs';
import {change,feel,temperament,tieTo} from './mind.mjs';

/** Four everyday questions people take sides on, from -1 to 1. Zero is no view.
 * None is right: each side has a cost in some conditions. */
export const VALUES=Object.freeze({
  work:Object.freeze({yes:'Everyone who can should do their share',no:'People help as they can'}),
  thrift:Object.freeze({yes:'Keep food back for bad times',no:'Eat well while there is food'}),
  welcome:Object.freeze({yes:'People from other camps are welcome',no:'Better to keep to ourselves'}),
  home:Object.freeze({yes:'This valley is where we belong',no:'Be ready to move on'})
});
export const VALUE_KEYS=Object.freeze(Object.keys(VALUES));
export const CULTURE_RULES=Object.freeze({
  leaningHalfDays:1825,leaningRange:.6,heardHalfDays:365,heardLimit:12,forgetSure:.05,
  tellAge:6,youngAge:18,youngFactor:3,persuade:.004,speakAbove:.1,methodTalk:.1,
  gossipShare:.3,retellSure:.6,distort:.3,
  offerShare:.3,mediatorHelp:.25,mediatorTie:.3,
  firstImpression:.2,hearsayWeight:.2,
  hungerThrift:.02,plentyThrift:.0001,unfairWork:.002,nursedWork:.01,visitWelcome:.03,quarrelWelcome:.06,
  homeMonth:.004,graveHome:.1,hungerHome:.01,movedKeep:.3,
  thriftDays:7,leastReserveDays:3,thriftPatience:.15,homeMargin:.4,welcomeMargin:.3,shareAnger:.5,
  customPeople:3,customShare:.75,customView:.25
});
const C=CULTURE_RULES,num=id=>+id.slice(id.indexOf(':')+1),round=v=>Math.round(v*1e4)/1e4,limit=(v,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,v));
const day=w=>w.ecology.day,ageOf=(w,h)=>ageYears(h,w.tick)??30,on=w=>!!w.regionalCulture;
const chance=(world,a,b,salt)=>unit(world.seed,num(a.id),num(b.id),salt+day(world));
export const initialCulture=()=>({heard:{},values:Object.fromEntries(VALUE_KEYS.map(k=>[k,0]))});
export const initialCultureCounts=()=>({madeUp:0,rebuffed:0,mediated:0,told:0});

// --- beliefs about how to live
/** Experience moves a view towards one side, less so the surer someone already is. */
export function lean(world,h,key,by){
  if(!on(world)||!isAlive(h)||!Number.isFinite(by)||!by)return;
  const v=h.mind.values[key];h.mind.values[key]=round(limit(v+(by>0?1-v:1+v)*limit(by)));
}
/** Where someone's views settle if nobody and nothing pushes them. A stable part of
 * who they are, so a camp that talks a lot still holds different people. */
export const leaning=(world,h,key)=>C.leaningRange*(2*unit(world.seed,num(h.id),64+VALUE_KEYS.indexOf(key),905)-1);
export const viewOn=(world,h,key)=>on(world)?h.mind.values[key]:0;
/** What a person lived through today, as far as it bears on the four questions. */
export function liveAndLearn(world,h,{meal,cover,unfair}){
  if(!on(world))return;
  if(meal<.95){lean(world,h,'thrift',C.hungerThrift*(1-meal));lean(world,h,'home',-C.hungerHome*(1-meal));}
  else if(cover>=1)lean(world,h,'thrift',-C.plentyThrift);
  if(unfair>0)lean(world,h,'work',C.unfairWork*unfair);
  if(h.outlook.nursed>0)lean(world,h,'work',-C.nursedWork*h.outlook.nursed);
}
/** Once a month: views drift back to a person's own leaning, hearsay fades, and a
 * place grows on people. */
export function monthPasses(world,h,days){
  if(!on(world))return;
  const m=h.mind,keep=powerIn(world)(2,-days/C.leaningHalfDays);
  for(const k of VALUE_KEYS){const own=leaning(world,h,k);m.values[k]=round(own+(m.values[k]-own)*keep);}
  lean(world,h,'home',C.homeMonth*m.satisfaction.belonging.now);
  for(const id of Object.keys(m.heard))if(surety(world,m.heard[id])<C.forgetSure)delete m.heard[id];
  for(const t of Object.values(m.ties))if(t.row!==null&&t.resentment<.1)t.row=null;
}
export const lostHere=(world,h,loss)=>lean(world,h,'home',C.graveHome*loss);
export function movedAway(world,h){if(on(world))h.mind.values.home=round(h.mind.values.home*C.movedKeep);}
/** Host and guest each judge people from elsewhere by this one visit. */
export function visited(world,a,b,quarrel,liked){lean(world,a,'welcome',quarrel?-C.quarrelWelcome:liked?C.visitWelcome:-C.visitWelcome);}

// --- hearsay
const surety=(world,x)=>x.sure*powerIn(world)(2,-Math.max(0,day(world)-x.day)/C.heardHalfDays);
/** Own opinion of somebody, from own dealings only. */
const opinion=t=>limit(.6*t.trust+.3*t.attachment+.3*t.respect-.8*t.resentment-.5*t.fear);
/** What someone has been told, as far as it still counts: less the better they know
 * the person themselves. From -1 to 1. */
export function hearsay(world,h,id){
  const x=on(world)&&h.mind.heard[id];if(!x)return 0;
  return x.view*surety(world,x)*(1-(h.mind.ties[id]?.familiarity??0));
}
export function firstImpression(world,h,id){
  const v=C.firstImpression*hearsay(world,h,id);return {trust:Math.max(0,v),resentment:Math.max(0,-v)};
}
function gossip(world,a,b,weight){
  let who=null,top=.1;const salt=600000+day(world);
  const consider=(id,view,sure,own)=>{if(id===a.id||id===b.id)return;const v=Math.abs(view)*sure*(.5+unit(world.seed,num(a.id),num(id),salt));if(v>top){top=v;who={id,view,sure,own};}};
  for(const [id,t] of Object.entries(a.mind.ties))if(t.died===null&&t.familiarity>.1)consider(id,opinion(t),1,true);
  for(const [id,x] of Object.entries(a.mind.heard))if(!(a.mind.ties[id]?.familiarity>.1))consider(id,x.view,surety(world,x)*C.retellSure,false);
  if(!who)return;
  // Stories change a little each time they are told.
  const told=limit(who.view+C.distort*(chance(world,a,b,700000)-.5)),heard=b.mind.heard,old=heard[who.id],before=old?surety(world,old):0,adds=(1-before)*.5*weight*who.sure;
  if(adds<=.001)return;
  heard[who.id]={view:round(((old?.view??0)*before+told*adds)/(before+adds)),sure:round(before+adds),day:day(world),from:a.id};world.culture.told++;
  const ids=Object.keys(heard);if(ids.length>C.heardLimit){const least=ids.reduce((x,y)=>{const d=surety(world,heard[y])-surety(world,heard[x]);return d<0||d===0&&num(y)>num(x)?y:x;});delete heard[least];}
}
/** b listens to a. Someone they trust and respect carries weight; someone they
 * resent carries none. Children take on more than adults do. */
function listen(world,b,a){
  if(ageOf(world,a)<C.tellAge)return;
  const t=b.mind.ties[a.id];if(!t)return;
  const weight=limit(.1+.5*t.trust+.3*t.respect+.2*t.attachment-t.resentment,0,1);if(weight<=0)return;
  const open=(.5+unit(world.seed,num(b.id),63,900))*(ageOf(world,b)<C.youngAge?C.youngFactor:1),pick=Math.floor(chance(world,a,b,400000)*(VALUE_KEYS.length+1));
  if(pick<VALUE_KEYS.length){
    const k=VALUE_KEYS[pick],v=a.mind.values[k];
    if(Math.abs(v)>C.speakAbove)b.mind.values[k]=round(b.mind.values[k]+(v-b.mind.values[k])*Math.min(1,C.persuade*weight*open));
  }else for(const id of Object.keys(EXPERIMENTS)){
    // Opinions about methods travel too, whether or not the listener knows how.
    const v=beliefIn(world,a,id);if(Math.abs(v)>C.speakAbove){const by=(v-beliefIn(world,b,id))*C.methodTalk*weight;if(Math.abs(by)>.001)changeBelief(world,b,id,by);}
  }
  if(chance(world,a,b,800000)<C.gossipShare)gossip(world,a,b,weight);
  hearOfAdvice(world,b,a,weight);
}
export function talk(world,a,b){if(on(world)){listen(world,a,b);listen(world,b,a);}}

// --- making up
const readiness=(world,h,id)=>{const t=tieTo(world,h,id),n=temperament(world,h);return t?limit(.1+.5*t.attachment+.25*t.trust+.2*n.warmth+.15*n.patience-.5*t.resentment,0,1):0;};
/** Somebody here whom both of them care about can help. */
const mediator=(world,a,b,present)=>{
  let best=null,top=0;
  for(const [id,t] of Object.entries(a.mind.ties)){const u=b.mind.ties[id];if(id===b.id||!u||!present.has(id)||Math.min(t.attachment,u.attachment)<C.mediatorTie)continue;const v=t.attachment+u.attachment;if(v>top){top=v;best=id;}}
  return best&&present.get(best);
};
/** One person may try to end one quarrel a day. The other decides for themselves. */
export function tryToMakeUp(world,a,present){
  if(!on(world))return null;
  const advised=peaceWith(world,a);let id=null,top=-Infinity;
  for(const [k,t] of Object.entries(a.mind.ties)){if(t.row===null||t.row>=day(world)||!present.has(k))continue;const v=t.attachment+t.trust+(k===advised?10:0);if(v>top){top=v;id=k;}}
  if(!id)return null;
  const b=present.get(id);if(chance(world,a,b,900000)>=(id===advised?ADVICE_RULES.peaceOffer:C.offerShare*readiness(world,a,id)))return null;
  const helper=mediator(world,a,b,present),yes=chance(world,b,a,1000000)<readiness(world,b,a.id)+(helper?C.mediatorHelp:0);
  if(id===advised)madePeace(world,a,yes);
  if(!yes){world.culture.rebuffed++;change(world,a,id,{resentment:.05});feel(world,a,'sadness',.05,'rebuffed',id);return {with:id,yes};}
  world.culture.madeUp++;if(helper)world.culture.mediated++;
  for(const [x,y] of [[a,b],[b,a]]){
    change(world,x,y.id,{resentment:-.6,fear:-.4,trust:.04,attachment:.01});
    // A newly formed or weakened tie can be evicted immediately by the memory limit.
    if(x.mind.ties[y.id])x.mind.ties[y.id].row=null;
    feel(world,x,'joy',.15,'made-up',y.id);
    if(helper)change(world,x,helper.id,{respect:.02});
  }
  return {with:id,yes};
}

// --- what it changes
/** Days of food a camp wants to hold shift with what its members believe. */
export function thriftDays(world,people,days){
  if(!on(world)||!people.length)return days;
  return Math.max(C.leastReserveDays,days+C.thriftDays*people.reduce((n,h)=>n+h.mind.values.thrift,0)/people.length);
}
export const thriftPatience=(world,h)=>C.thriftPatience*viewOn(world,h,'thrift');
export const shareAnger=(world,h)=>1+C.shareAnger*viewOn(world,h,'work');
/** Extra reluctance to leave: ties to the place, and doubts about living with others. */
export const placeMargin=(world,h,inhabited)=>C.homeMargin*viewOn(world,h,'home')-(inhabited?C.welcomeMargin*viewOn(world,h,'welcome'):0);

// --- reading and checking
/** What a camp holds in common: most adults lean the same way. Nobody decrees it. */
export function customs(world){
  if(!on(world))return [];
  const adults=world.humans.filter(h=>isAlive(h)&&ageOf(world,h)>=18);if(adults.length<C.customPeople)return [];
  return VALUE_KEYS.map(key=>{
    const mean=adults.reduce((n,h)=>n+h.mind.values[key],0)/adults.length,side=Math.sign(mean),share=adults.filter(h=>h.mind.values[key]*side>C.speakAbove).length/adults.length;
    return {key,mean,share,text:VALUES[key][side>0?'yes':'no']};
  }).filter(c=>Math.abs(c.mean)>=C.customView&&c.share>=C.customShare);
}
/** How somebody stands with the living people who know them or have heard of them. */
export function standing(world,id){
  const n={well:0,badly:0,heardOnly:0};
  for(const h of world.humans){
    if(h.id===id||!isAlive(h)||!h.mind)continue;
    const t=h.mind.ties[id],known=t?.familiarity>.1,v=known?opinion(tieTo(world,h,id)):hearsay(world,h,id);
    if(!known&&!h.mind.heard[id])continue;
    if(!known)n.heardOnly++;if(v>.2)n.well++;else if(v<-.1)n.badly++;
  }
  return n;
}
const count=v=>Number.isSafeInteger(v)&&v>=0,side=v=>Number.isFinite(v)&&Math.abs(v)<=1;
export function validCulture(world,h,person,when){
  const m=h.mind;
  if(!on(world))return m.heard===undefined&&m.values===undefined;
  return !!m.values&&Object.keys(m.values).length===VALUE_KEYS.length&&VALUE_KEYS.every(k=>side(m.values[k]))&&!!m.heard&&Object.keys(m.heard).length<=C.heardLimit&&
    Object.entries(m.heard).every(([id,x])=>person(id)&&!!x&&Object.keys(x).length===4&&side(x.view)&&x.sure>=0&&x.sure<=1&&when(x.day)&&/^human:[1-9]\d*$/.test(x.from)&&num(x.from)<world.population.nextHumanId);
}
export const validCultureCounts=world=>on(world)?!!world.culture&&Object.keys(world.culture).length===4&&Object.keys(initialCultureCounts()).every(k=>count(world.culture[k])):world.culture===null;
