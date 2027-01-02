import {noteTribeEncounter} from './tribes.mjs';
/** Phase H: what people feel, how content they are, and what they make of the
 * people they know. Three separate things, as docs/PSYCHOLOGY_RELATIONSHIPS.md asks:
 * emotions answer events and fade in days or weeks; satisfaction compares life now
 * with what a person has come to expect; ties are one person's own view of another
 * and need not be returned. All of it changes willingness, never physical ability,
 * and only through things a person did, saw, or was told. Ties are sparse and
 * capped, so cost grows with people, not with pairs. Game parameters, not
 * measured psychology. */
import {powerIn} from './dmath.mjs';
import {isAlive} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {ageYears} from './life-events.mjs';
import {unit} from './environment.mjs';
import {kin} from './population.mjs';
import {needsFor} from './subsistence.mjs';
import {FOOD_TYPES} from './ecology.mjs';
import {initialCulture,validCulture,firstImpression,hearsay,shareAnger,talk,tryToMakeUp,liveAndLearn,monthPasses,lostHere,movedAway,placeMargin,CULTURE_RULES} from './culture.mjs';
import {rationExperience} from './strategy.mjs';

export const EMOTIONS=Object.freeze(['joy','anger','fear','sadness']);
export const DOMAINS=Object.freeze(['needs','safety','belonging','autonomy','fairness','achievement']);
export const FEELINGS=Object.freeze(['familiarity','attachment','trust','respect','attraction','resentment','fear']);
export const MIND_RULES=Object.freeze({
  emotionHalfDays:Object.freeze({joy:5,anger:4,fear:20,sadness:60}),
  nowHalfDays:20,expectHalfDays:400,startLevel:.6,
  tieLimit:20,tidyDays:30,forgetBelow:.05,
  tieHalfDays:Object.freeze({familiarity:1825,attachment:1095,trust:1095,respect:1095,attraction:365,resentment:90,fear:180}),
  talkAge:3,quarrelAge:10,
  conceptionPerEncounter:.031, // Wilcox et al. 2001, Contraception 63:211-215: one encounter on a random day
  strangerOpenness:.25,refuseAbove:.5,withdrawShare:.5,
  fearMargin:.4,griefMargin:.3,bondMargin:.75,unhappyMargin:.6,
  outsidersKept:5,outsiderDays:365,guestTrust:.02,guestFamiliarity:.02,
  reunionTie:.4,reunionBelonging:.45
});
const R=MIND_RULES,round=v=>Math.round(v*1e4)/1e4,clamp=v=>Math.max(0,Math.min(1,v));
const num=id=>+id.slice(id.indexOf(':')+1),day=w=>w.ecology.day,ageOf=(w,h)=>ageYears(h,w.tick)??30;
const placeOf=world=>world.valleys?.here??0;
const faded=new Map();
function fade(world,days,half){
  if(days<=0)return 1;const key=half*1e6+days;let v=faded.get(key);
  if(v===undefined){if(faded.size>20000)faded.clear();faded.set(key,v=powerIn(world)(2,-days/half));}
  return v;
}
/** Stable nature, from seed and identity like other preferences; not saved. Two
 * people can meet the same event and feel it differently. */
export const temperament=(world,h)=>({warmth:unit(world.seed,num(h.id),60,900),sensitivity:unit(world.seed,num(h.id),61,900),patience:unit(world.seed,num(h.id),62,900)});
/** How one person happens to take to another. Not the same in both directions. */
export const liking=(world,a,b)=>unit(world.seed,num(a.id),num(b.id),901)-.2;
const taste=(world,a,b)=>unit(world.seed,num(a.id),num(b.id),902);

export const initialMind=(culture=false)=>({emotions:Object.fromEntries(EMOTIONS.map(k=>[k,0])),causes:{},
  satisfaction:Object.fromEntries(DOMAINS.map(k=>[k,{now:R.startLevel,expect:R.startLevel}])),ties:{},...(culture?initialCulture():{}),raisedWith:{}});
export const initialMinds=()=>({quarrels:0,refusals:0,reunions:0,mourned:0});

// --- emotions
export function feel(world,h,kind,amount,why,id=null){
  if(!world.regionalPsychology||!isAlive(h)||!(amount>0))return;
  const m=h.mind,felt=Math.min(1,amount*(.6+.8*temperament(world,h).sensitivity)),old=m.emotions[kind];
  if(felt<.001)return;m.emotions[kind]=round(Math.min(1,old+(1-old)*felt));
  const c=m.causes[kind];if(!c||felt>=old*.5||day(world)-c.day>3*R.emotionHalfDays[kind])m.causes[kind]={why,id,day:day(world)};
}
/** Below zero is worse than this person has come to expect; .5 is as expected. */
export const contentment=(h,domain)=>{const s=h.mind.satisfaction[domain];return clamp(.5+s.now-s.expect);};
export const overallContentment=h=>DOMAINS.reduce((n,k)=>n+contentment(h,k),0)/DOMAINS.length;

// --- ties
const blank=world=>({...Object.fromEntries(FEELINGS.map(k=>[k,0])),day:day(world),at:placeOf(world),raised:false,died:null,...(world.regionalCulture?{row:null}:{})});
/** What a person feels about another today; null for a stranger. Read only. */
export function tieTo(world,h,id){
  const t=h.mind?.ties[id];if(!t)return null;
  const d=day(world)-t.day,v={...t};for(const k of FEELINGS)v[k]=t[k]*fade(world,d,R.tieHalfDays[k]);return v;
}
/** v0.20.0. The few people from other camps somebody knows best. Everyone at home is
 * met daily, so without this a face from elsewhere was always the first forgotten. */
function outsiders(world,h,ties,id){
  const met=(world.valleys?.entered?.humans??world.humans).find(o=>o.id===id)?.valley;
  return new Set(Object.keys(ties).filter(k=>ties[k].died===null&&(k===id?met:ties[k].at)!==h.valley).sort((a,b)=>weight(world,ties[b])-weight(world,ties[a])||num(a)-num(b)).slice(0,R.outsidersKept));
}
const attachmentTo=(world,h,id)=>{const t=h.mind.ties[id];return t?t.attachment*fade(world,day(world)-t.day,R.tieHalfDays.attachment):0;};
// Which tie goes first when someone knows too many people. Cheap on purpose.
const weight=(world,t)=>(2*t.attachment+t.trust+.5*t.familiarity+t.resentment+t.fear+(t.raised?1:0))/(1+(day(world)-t.day)/365);
export function change(world,h,id,by){
  const ties=h.mind.ties,t=ties[id]?tieTo(world,h,id):{...blank(world),raised:!!h.mind.raisedWith[id],...(world.regionalCulture?firstImpression(world,h,id):{})};
  for(const [k,v] of Object.entries(by))t[k]=v>0?t[k]+(1-t[k])*Math.min(1,v):t[k]*(1+Math.max(-1,v)); // gains slow near full, losses are a share
  for(const k of FEELINGS)t[k]=round(clamp(t[k]));
  t.day=day(world);if(t.died===null)t.at=placeOf(world);
  ties[id]=t;
  const ids=Object.keys(ties);
  if(ids.length>R.tieLimit){let least=null,low=Infinity;const safe=world.regionalNeighbours?outsiders(world,h,ties,id):null;
    for(const k of ids){if(safe?.has(k))continue;const v=weight(world,ties[k]);if(v<low||v===low&&num(k)>num(least)){low=v;least=k;}}delete ties[least];}
  return ties[id]??t;
}
// Safeguarding facts survive emotional decay/eviction; do not make them a
// permanent family tree. The population compactor discards nonliving links.
const markRaised=(h,id)=>{h.mind.raisedWith[id]=true;if(h.mind.ties[id])h.mind.ties[id].raised=true;};
const raisedTogether=(a,b)=>!!(a.mind.raisedWith[b.id]||b.mind.raisedWith[a.id]||a.mind.ties[b.id]?.raised||b.mind.ties[a.id]?.raised);
/** Would rather have nothing to do with them. */
export const refuses=(world,h,other)=>{if(!world.regionalPsychology)return false;const t=tieTo(world,h,other.id);return !!t&&Math.max(t.resentment+CULTURE_RULES.hearsayWeight*Math.max(0,-hearsay(world,h,other.id)),t.fear)>R.refuseAbove;};

/** Paid hours spent looking after someone. The bond grows on both sides, and a
 * child raised by someone is never seen as a partner later. */
export function cared(world,giver,other,hours){
  if(!world.regionalPsychology||giver===other||!(hours>0))return;
  const w=Math.min(1,hours/3),young=ageOf(world,other)<18;
  change(world,other,giver.id,{familiarity:.03*w,attachment:.03*w,trust:.02*w});
  change(world,giver,other.id,{familiarity:.03*w,attachment:.02*w*(.5+temperament(world,giver).warmth)});
  if(young){markRaised(other,giver.id);markRaised(giver,other.id);}
}
export function taught(world,teacher,learner,finished){
  if(!world.regionalPsychology)return;
  change(world,learner,teacher.id,{familiarity:.02,trust:.03,respect:.05});change(world,teacher,learner.id,{familiarity:.02,attachment:.01});
  if(finished)feel(world,learner,'joy',.3,'learned',teacher.id);
}
export const discovered=(world,h)=>feel(world,h,'joy',.5,'discovered');
export function bornTo(world,child,parents){
  if(!world.regionalPsychology)return;
  for(const [i,p] of parents.entries()){
    if(!isAlive(p))continue;
    change(world,p,child.id,{familiarity:.2,attachment:i?.3:.5});change(world,child,p.id,{familiarity:.1,attachment:i?.05:.15});
    markRaised(p,child.id);markRaised(child,p.id);feel(world,p,'joy',.6,'birth',child.id);
    const other=parents[1-i];if(other&&isAlive(other))change(world,p,other.id,{attachment:.1,trust:.05});
  }
}
function grieve(world,h,id,news){
  const t=tieTo(world,h,id);if(!t||t.died!==null)return;
  Object.assign(h.mind.ties[id],{died:day(world)});
  const loss=Math.min(1,t.attachment+.1*t.familiarity);if(loss<.02)return;
  feel(world,h,'sadness',loss,news?'news-of-death':'death',id);if(loss>=.2)world.minds.mourned++;if(!news)lostHere(world,h,loss);
}
/** A death in this camp. Those who knew the person grieve as far as they were
 * attached; anyone who saw it may be frightened. */
export function mourn(world,dead,cause){
  if(!world.regionalPsychology)return;
  for(const h of world.humans)if(h!==dead&&isAlive(h)&&h.mind){
    if(ageOf(world,h)>=R.talkAge)feel(world,h,'fear',cause==='old-age'?.03:.15,'death',dead.id);
    grieve(world,h,dead.id,false);
  }
}
/** v0.20.0. Being received well in another camp is a small kept promise on both sides. */
export function hosted(world,guest,host){
  if(!world.regionalNeighbours)return;
  for(const [a,b] of [[guest,host],[host,guest]])if(ageOf(world,a)>=18&&liking(world,a,b)>0)change(world,a,b.id,{familiarity:R.guestFamiliarity,trust:R.guestTrust});
}
/** Whom this person would ask for in another camp: somebody they know and don't avoid. */
export function knownIn(world,h,n){
  let id=null,top=0;
  for(const k of Object.keys(h.mind.ties)){const raw=h.mind.ties[k];if(raw.died!==null||raw.at!==n)continue;const t=tieTo(world,h,k),v=t.familiarity+t.trust+t.attachment-t.resentment-t.fear;if(v>top||v===top&&id&&num(k)<num(id)){top=v;id=k;}}
  return id;
}
/** Word of deaths and moves passes between camps only when somebody makes the trip. */
export function exchangeNews(world,here,there,everybody){
  if(!world.regionalPsychology)return;
  const all=new Map(everybody.map(h=>[h.id,h]));
  for(const h of everybody)if(isAlive(h)&&(h.valley===here||h.valley===there)){
    const other=h.valley===here?there:here;
    for(const [id,t] of Object.entries(h.mind.ties))if(t.died===null&&t.at===other){const o=all.get(id);if(world.regionalContact&&(!o||o.valley!==other))continue;if(!o||!isAlive(o))grieve(world,h,id,true);else t.at=o.valley;}
  }
}
/** Everybody in both camps knows who walked over; the ones who left know who stayed. */
export function noteMove(world,party,from,to){
  if(!world.regionalPsychology)return;
  const ids=new Set(party.map(h=>h.id));
  for(const h of world.humans)if(isAlive(h)&&(h.valley===from||h.valley===to))for(const [id,t] of Object.entries(h.mind.ties))if(ids.has(id))t.at=to;
  for(const h of party)movedAway(world,h);
}

// --- a day among people
const effort=h=>h.subsistence.workHours+h.subsistence.travelHours+h.subsistence.careHours;
const fit=(world,h)=>{const a=ageOf(world,h);return a>=18&&a<=60&&h.biology.health>=75&&!isSymptomatic(h)&&!h.demography.pregnancy;};
const couldAttract=(world,a,b)=>ageOf(world,a)>=18&&ageOf(world,b)>=18&&a.demography.role!==b.demography.role&&!kin(a,b)&&!raisedTogether(a,b);
/** One side of an hour or two in company: working, eating or talking together. */
function company(world,a,b,quarrel){
  const nature=temperament(world,a),like=liking(world,a,b),impatience=1.5-nature.patience,t=a.mind.ties[b.id];
  const by={familiarity:.02,respect:0,resentment:0};
  if(like>0){by.attachment=.006*like*(.5+nature.warmth);by.trust=.004*like;by.resentment=-.03;}else by.resentment=-.02*like*impatience;
  // People notice who pulls their weight, among those able to.
  let unfair=0;
  if(fit(world,a)&&fit(world,b)){
    unfair=clamp((effort(a)-effort(b))/8-.25);if(unfair>0)by.resentment=Math.max(0,by.resentment)+.04*unfair*impatience*shareAnger(world,a)*(1-.7*(t?.attachment??0));
    by.respect=(Math.min(1,effort(b)/6)-(t?.respect??0))*.01;
  }
  if(couldAttract(world,a,b))by.attraction=Math.max(0,taste(world,a,b)-(t?.attraction??0))*.02;
  if(quarrel){by.resentment=Math.max(0,by.resentment)+.15*impatience;by.trust=-.1;by.attachment=-.03;if(b.mind.emotions.anger>.5)by.fear=.1;}
  change(world,a,b.id,by);if(quarrel&&world.regionalCulture&&a.mind.ties[b.id])a.mind.ties[b.id].row=day(world);
  // A grown-up who lives alongside a child does not come to see them as a partner, nor the other way round.
  if(ageOf(world,a)<18!==ageOf(world,b)<18)markRaised(a,b.id);
  if(quarrel)feel(world,a,'anger',.25*impatience,'quarrel',b.id);else if(like>.3)feel(world,a,'joy',.012*like,'company',b.id);
  return unfair;
}
/** Two people spend time together. Hunger, anger and old grudges make a quarrel
 * likelier. A quarrel is words; it hurts feelings, nobody's body. */
export function meet(world,a,b){
  const small=Math.min(ageOf(world,a),ageOf(world,b))<R.quarrelAge,grudge=Math.max(a.mind.ties[b.id]?.resentment??0,b.mind.ties[a.id]?.resentment??0),close=Math.min(a.mind.ties[b.id]?.attachment??0,b.mind.ties[a.id]?.attachment??0);
  const hungry=a.subsistence.deficitDays+b.subsistence.deficitDays>0?.02:0,chance=(.003+.04*grudge+.02*(a.mind.emotions.anger+b.mind.emotions.anger)+hungry)*(1-.5*close);
  const quarrel=!small&&unit(world.seed,num(a.id),num(b.id),100000+day(world))<chance;
  if(quarrel)world.minds.quarrels++;
  const unfair=[company(world,a,b,quarrel),company(world,b,a,quarrel)];if(!quarrel)talk(world,a,b);noteTribeEncounter(world,a,b,quarrel);return unfair;
}
/** Company someone looks for: people here they care about, not those they avoid. */
function favourite(world,h,present){
  let best=null,top=.05;
  for(const [id,t] of Object.entries(h.mind.ties)){
    if(t.died!==null||!present.has(id))continue;
    const v=t.attachment+.5*t.attraction+.3*t.trust-t.resentment-t.fear+.4*unit(world.seed,num(h.id),num(id),200000+day(world));
    if(v>top){top=v;best=id;}
  }
  return best&&present.get(best);
}
function experience(m,k,signal,keep,hold){const x=m.satisfaction[k];x.now=round(clamp(x.now*keep+signal*(1-keep)));x.expect=Math.round(clamp(x.expect*hold+x.now*(1-hold))*1e6)/1e6;}
/** A day's work against this person's own usual return. Hours spent caring or
 * teaching count as well spent; a day with nothing to do does not. */
export function judgeDay(world,h){
  if(!world.regionalPsychology||ageOf(world,h)<R.quarrelAge)return;
  const o=h.outlook,spent=effort(h),usual=o.returnHours>=50?o.returnKcal/o.returnHours:0;
  const useful=Math.min(spent,usual>0?o.todayKcal/usual:spent)+h.subsistence.careHours+(h.learning.lastLessonDay===day(world)?1:0);
  experience(h.mind,'achievement',spent<.5?.3:Math.min(1,useful/spent),fade(world,1,R.nowHalfDays),fade(world,1,R.expectHalfDays));
}
/** Called once a day per camp, after work, meals, illness and deaths. */
export function updateMinds(world){
  if(!world.regionalPsychology)return;
  const today=day(world),people=world.humans.filter(isAlive),present=new Map(people.map(h=>[h.id,h])),here=placeOf(world),e=world.ecology;
  for(const h of people){
    const m=h.mind,s=h.subsistence,req=needsFor(h,world.tick),meal=Math.min(1,s.energyKcal/req.energyKcal,s.waterL/req.waterL);
    // Company makes grief pass sooner; being alone with it makes it last.
    for(const k of EMOTIONS){const half=R.emotionHalfDays[k]*(k==='sadness'?Math.round(4*(1.3-.6*m.satisfaction.belonging.now))/4:1);m.emotions[k]=round(m.emotions[k]*fade(world,1,half));if(m.emotions[k]<.01){m.emotions[k]=0;delete m.causes[k];}}
    if(meal<.95){feel(world,h,'fear',.1*(1-meal),'hunger');feel(world,h,'anger',.1*(1-meal),'hunger');}
    if(isSymptomatic(h))feel(world,h,'fear',.02*h.biology.disease.severity,'illness');
    if(today%R.tidyDays===num(h.id)%R.tidyDays)for(const id of Object.keys(m.ties)){const t=tieTo(world,h,id);if(FEELINGS.every(k=>t[k]<R.forgetBelow)&&!(world.regionalNeighbours&&t.died===null&&t.at!==here&&today-t.day<=R.outsiderDays))delete m.ties[id];}
    if(today%R.tidyDays===num(h.id)%R.tidyDays)monthPasses(world,h,R.tidyDays);
  }
  const unfair=new Map(),sick=new Map(),talkers=people.filter(h=>ageOf(world,h)>=R.talkAge);
  const spend=(a,b)=>{
    if(!b||a===b)return;const [x,y]=meet(world,a,b);
    unfair.set(a.id,Math.max(unfair.get(a.id)??0,x));unfair.set(b.id,Math.max(unfair.get(b.id)??0,y));
    if(isSymptomatic(b))sick.set(a.id,true);if(isSymptomatic(a))sick.set(b.id,true);
  };
  const party=new Map(); // the last person each work place saw today
  for(const [i,h] of talkers.entries()){
    const p=h.subsistence.lastPatchId;if(p){const mate=party.get(p);if(mate)spend(h,mate);party.set(p,h);}
    spend(h,favourite(world,h,present));
    if(talkers.length>1)spend(h,talkers[(i+1+Math.floor(unit(world.seed,num(h.id),today,903)*(talkers.length-1)))%talkers.length]);
  }
  if(world.regionalCulture)for(const h of talkers)tryToMakeUp(world,h,present);
  const usual=e.lastDay?.energyDemandKcal>0?e.lastDay.energyDemandKcal:1,cover=Math.min(1,Object.entries(e.store).reduce((n,[k,kg])=>n+kg*FOOD_TYPES[k].kcal,0)/(7*usual));
  const keep=fade(world,1,R.nowHalfDays),hold=fade(world,1,R.expectHalfDays);
  for(const h of people){
    const m=h.mind,s=h.subsistence,req=needsFor(h,world.tick),spent=effort(h);
    let near=0;for(const [id,t] of Object.entries(m.ties))if(t.died===null&&present.has(id))near+=attachmentTo(world,h,id);
    const rationFairness=rationExperience(world,h,present);
    const signals={
      needs:.6*Math.min(1,s.energyKcal/req.energyKcal,s.proteinKg/req.proteinKg,s.fatKg/req.fatKg,s.waterL/req.waterL)+.4*cover,
      safety:h.biology.health/100*(isSymptomatic(h)?.5:1)*(sick.has(h.id)?.8:1),
      belonging:near/(near+1),
      autonomy:(h.needs.intent==='auto'?1:.3)-.4*Math.min(1,spent/8),
      fairness:rationFairness===null?(unfair.has(h.id)?1-unfair.get(h.id):m.satisfaction.fairness.now):Math.min(rationFairness,1-(unfair.get(h.id)??0))
    };
    for(const [k,v] of Object.entries(signals))experience(m,k,v,keep,hold);
    if(world.regionalCulture)liveAndLearn(world,h,{meal:Math.min(1,s.energyKcal/req.energyKcal,s.proteinKg/req.proteinKg,s.fatKg/req.fatKg),cover,unfair:unfair.get(h.id)??0});
  }
}

// --- what it changes: willingness only
/** Grief can keep someone from work that can wait. Today's food never waits. */
export const withdrawn=(world,h)=>!!world.regionalPsychology&&unit(world.seed,num(h.id),day(world),904)<R.withdrawShare*h.mind.emotions.sadness;
/** The rested and the willing go first, so the same people do not always carry the
 * camp because of their place in a list. */
export const byReadiness=(world,people)=>{
  const at=new Map(people.map(h=>[h,h.outlook.load+.5*h.mind.emotions.sadness]));
  return [...people].sort((a,b)=>at.get(a)-at.get(b)||num(a.id)-num(b.id));
};
/** Two adults' views of each other as partners. Knowing or liking somebody is not
 * needed and never settles it: strangers may both be willing, and people close to
 * each other may not be. */
export function inclination(world,a,b){
  if(ageOf(world,a)<18||ageOf(world,b)<18||kin(a,b)||raisedTogether(a,b)||refuses(world,a,b))return 0;
  const t=tieTo(world,a,b.id),e=a.mind.emotions;
  return clamp(R.strangerOpenness+(t?.5*t.attraction+.25*t.attachment+.15*t.trust-.8*t.resentment-.8*t.fear:0)+CULTURE_RULES.hearsayWeight*hearsay(world,a,b.id)-.3*e.sadness-.2*e.anger-.2*e.fear);
}
/** One person's own answer today. Each side is asked separately; nobody's answer is
 * read from the other's, from a bond, or from yesterday. */
export const consents=(world,a,b)=>unit(world.seed,num(a.id),num(b.id),300000+day(world))<inclination(world,a,b);
export const mutualConsent=(world,a,b)=>{const x=consents(world,a,b),y=consents(world,b,a);if(x!==y)world.minds.refusals++;return x&&y;};
/** Extra room for doubt before wanting another child. */
export const childMargins=(world,h)=>world.regionalPsychology?{fear:R.fearMargin*h.mind.emotions.fear,grief:R.griefMargin*h.mind.emotions.sadness}:{};
/** People who matter here hold someone back; people who matter there, and a life
 * worse than they expect, draw them away. `leaves` says who is going or lives there. */
export function pullToStay(world,h,leaves,inhabited=false){
  if(!world.regionalPsychology)return 0;
  let stay=0,go=0;
  for(const [id,t] of Object.entries(h.mind.ties))if(t.died===null){const v=attachmentTo(world,h,id)-.5*t.resentment;if(leaves(id,t))go+=v;else if(t.at===placeOf(world))stay+=v;}
  stay=Math.max(0,stay);go=Math.max(0,go);
  return R.bondMargin*(stay-go)/(1+stay+go)-R.unhappyMargin*Math.max(0,.5-overallContentment(h))+placeMargin(world,h,inhabited);
}
/** Someone lonely here whose closest living person is, as far as they know, next door. */
export function misses(world,h){
  if(!world.regionalPsychology||contentment(h,'belonging')>=R.reunionBelonging)return null;
  let id=null,top=R.reunionTie;const here=placeOf(world);
  for(const [k,t] of Object.entries(h.mind.ties)){if(t.died!==null)continue;const v=attachmentTo(world,h,k);if(v>top){top=v;id=k;}}
  const t=id&&h.mind.ties[id];return t&&(world.regionalContact?Math.abs(t.at-here)>0&&Math.abs(t.at-here)<=2:Math.abs(t.at-here)===1)?{id,at:t.at}:null;
}
/** Children under 18 are looked after by whoever they are closest to, if willing. */
export const closestTo=(world,child)=>Object.entries(child.mind.ties).filter(([,t])=>t.died===null&&t.attachment>.05).sort((a,b)=>b[1].attachment-a[1].attachment||num(a[0])-num(b[0])).map(([id])=>id);

// --- reading and checking
export function mood(h){
  const e=h.mind.emotions,k=EMOTIONS.reduce((a,b)=>e[b]>e[a]?b:a);
  if(e[k]>=.15)return {word:{joy:'Happy',anger:'Angry',fear:'Afraid',sadness:'Grieving'}[k]==='Grieving'&&!/death/.test(h.mind.causes.sadness?.why??'')?'Sad':{joy:'Happy',anger:'Angry',fear:'Afraid',sadness:'Grieving'}[k],emotion:k,cause:h.mind.causes[k]??null};
  const c=overallContentment(h);return {word:c<.42?'Discontented':c>.55?'Content':'Calm',emotion:null,cause:null};
}
const ratio=v=>Number.isFinite(v)&&v>=0&&v<=1,count=v=>Number.isSafeInteger(v)&&v>=0,WHY=['death','news-of-death','birth','learned','discovered','company','quarrel','hunger','illness','made-up','rebuffed'];
export function validMind(h,world){
  if(!world.regionalPsychology)return h.mind===undefined;
  const m=h.mind,today=world.ecology.day,person=id=>/^human:[1-9]\d*$/.test(id)&&id!==h.id&&num(id)<world.population.nextHumanId,when=d=>count(d)&&d<=today,valley=n=>n===0||world.valleys.list.some(v=>v.n===n);
  return !!m&&Object.keys(m).length===(world.regionalCulture?7:5)&&!!m.raisedWith&&typeof m.raisedWith==='object'&&!Array.isArray(m.raisedWith)&&Object.entries(m.raisedWith).every(([id,v])=>person(id)&&v===true)&&validCulture(world,h,person,when)&&!!m.emotions&&Object.keys(m.emotions).length===EMOTIONS.length&&EMOTIONS.every(k=>ratio(m.emotions[k]))&&
    !!m.causes&&Object.entries(m.causes).every(([k,c])=>EMOTIONS.includes(k)&&m.emotions[k]>0&&!!c&&WHY.includes(c.why)&&(c.id===null||person(c.id))&&when(c.day))&&
    !!m.satisfaction&&Object.keys(m.satisfaction).length===DOMAINS.length&&DOMAINS.every(k=>ratio(m.satisfaction[k]?.now)&&ratio(m.satisfaction[k].expect))&&
    !!m.ties&&Object.keys(m.ties).length<=R.tieLimit&&Object.entries(m.ties).every(([id,t])=>person(id)&&!!t&&Object.keys(t).length===FEELINGS.length+(world.regionalCulture?5:4)&&(world.regionalCulture?t.row===null||when(t.row):t.row===undefined)&&FEELINGS.every(k=>ratio(t[k]))&&when(t.day)&&valley(t.at)&&typeof t.raised==='boolean'&&(t.died===null||when(t.died)));
}
export const validMinds=world=>world.regionalPsychology?!!world.minds&&Object.keys(world.minds).length===4&&Object.keys(initialMinds()).every(k=>count(world.minds[k])):world.minds===null;
