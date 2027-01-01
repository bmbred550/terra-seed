/** G3–G7. Autonomous, bounded craft decisions use observed local needs and
 * inventories; writers recheck real time, material, actor and site first. */
import {MATERIALS,MATERIAL_KEYS,TECHNOLOGIES,TECH_IDS,TECH_RULES as R,emptyMass,addMass,organicG,initialTechMethod,craftKnows,craftExperience,traceTechnology,availableTool} from './technology-state.mjs';
import {isAlive} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {ageYears} from './life-events.mjs';
import {isMember} from './members.mjs';
import {unit} from './environment.mjs';
import {needsFor,workCapacity,travelToCamp,travelToPatch,noticePatch} from './subsistence.mjs';
import {FOOD_TYPES} from './ecology.mjs';
import {refuses,withdrawn} from './mind.mjs';
import {withValley} from './valleys.mjs';
import {recordLateWork} from './household.mjs';
import {methodsIn} from './knowledge-state.mjs';

const totalMass=m=>MATERIAL_KEYS.reduce((n,k)=>n+m[k],0);
const actorNumber=h=>Number(h.id.split(':')[1]);
const day=w=>w.ecology.day;
const state=w=>w.ecology.technology;
const stable=(a,b)=>actorNumber(a)-actorNumber(b);
const record=(h,id)=>h.technology.methods[id]??(h.technology.methods[id]=initialTechMethod());
const knows=(w,h,id)=>craftKnows(h,id,day(w));
const fed=(w,h)=>{const n=needsFor(h,w.tick),s=h.subsistence;return s.energyKcal>=R.foodFraction*n.energyKcal&&s.waterL>=R.foodFraction*n.waterL&&s.proteinKg+1e-10>=R.foodFraction*n.proteinKg&&s.fatKg+1e-10>=R.foodFraction*n.fatKg;};
const local=(w,h)=>w.regionalTechnology&&isMember(w,h)&&isAlive(h)&&!h.target&&h.valley===w.valleys.here&&h.needs.intent==='auto'&&ageYears(h,w.tick)>=12&&!isSymptomatic(h)&&fed(w,h)&&!withdrawn(w,h);
const spare=(w,h)=>Math.max(0,workCapacity(w,h)-h.subsistence.workHours-h.subsistence.travelHours);
const canPay=(w,h,work,travel=travelToCamp(w,h))=>local(w,h)&&Number.isFinite(work)&&work>0&&Number.isFinite(travel)&&travel>=0&&work+travel<=spare(w,h)+1e-9;
const pay=(w,h,hours,travel=travelToCamp(w,h))=>{h.subsistence.workHours+=hours;h.subsistence.travelHours+=travel;state(w).hours+=hours;h.technology.lastActionDay=day(w);};
const willing=(w,h,id)=>unit(w.seed,actorNumber(h),TECH_IDS.indexOf(id),733)>.10||h.technology.methods[id]?.leadDay!=null;
const needEvidence=(h,r)=>r.study==='root'?h.learning.study.rootHours>=20:h.learning.study.plantHours>=30;
const prerequisites=(w,h,id)=>TECHNOLOGIES[id].requires.every(k=>knows(w,h,k));
const designEvidence=(w,h,id)=>id==='bound-hoe'?(h.technology.methods['digging-stick']?.usedHours??0)>=R.boundUseHours:id==='reinforced-hoe'?(h.technology.methods['bound-hoe']?.usedHours??0)>=R.refineUseHours&&craftExperience(w,h,'bound-hoe')>=R.refineHours:true;
function discard(w,m){
  state(w).stoneScrapG+=m.stone;w.ecology.patches[0].detritusKg+=organicG(m)/1000;
}
function takeGoods(w,goods){const t=state(w);for(const item of goods)t.goods.splice(t.goods.indexOf(item),1);}
function components(w,id){
  const goods=state(w).goods,parts=[];
  for(const kind of TECHNOLOGIES[id].parts){
    const g=goods.filter(x=>x.kind===kind&&!parts.includes(x)).sort((a,b)=>b.quality-a.quality||a.createdDay-b.createdDay)[0];
    if(!g)return null;parts.push(g);
  }
  return parts;
}
/** Paid gather/survey. Planner chooses only a known site and a remembered
 * impression; a stale impression can produce nothing. Grass is not a second
 * fibre stock. A paid visit creates the first material observation. */
export function collectMaterial(w,h,p,kind,hours){
  if(!MATERIAL_KEYS.includes(kind)||!w.regionalTechnology||!local(w,h)||!w.ecology.patches.includes(p)||!w.ecology.knownPatches.includes(p.id)||h?.technology?.lastActionDay===day(w)||!canPay(w,h,hours,travelToPatch(w,h,p)))return false;
  const t=state(w),d=t.deposits[p.id],room=Math.max(0,R.storageG-totalMass(t.stock));
  if(room===0)return false;
  const available=kind==='fibre'?Math.floor(Math.max(0,p.grassKg-p.landM2*.02)*1000):d[kind];
  const grams=Math.min(room,available,Math.floor(hours*MATERIALS[kind].rateG));
  if(!Number.isSafeInteger(grams)||grams<0)return false;
  pay(w,h,hours,travelToPatch(w,h,p));h.subsistence.lastPatchId=p.id;
  if(kind==='fibre')p.grassKg-=grams/1000;else d[kind]-=grams;
  t.stock[kind]+=grams;
  const estimate=(mass,k)=>Math.floor(Math.max(0,mass)*(.85+.3*unit(w.seed,actorNumber(h),day(w),w.ecology.patches.indexOf(p)*3+k)));
  t.observed[p.id]={day:day(w),mass:{stone:estimate(d.stone,0),wood:estimate(d.wood,1),fibre:estimate(Math.max(0,p.grassKg-p.landM2*.02)*1000,2)}};
  if(grams===0)t.observed[p.id].mass[kind]=0;
  noticePatch(w,h,p);
  return true;
}
function collectFor(w,h,kind,grams){
  const e=w.ecology,t=state(w),hours=Math.max(.25,grams/MATERIALS[kind].rateG);
  const candidates=e.patches.filter(p=>e.knownPatches.includes(p.id)&&canPay(w,h,hours,travelToPatch(w,h,p))).map(p=>({p,o:t.observed[p.id],travel:travelToPatch(w,h,p)}))
    .filter(x=>!x.o||x.o.mass[kind]>0||day(w)-x.o.day>90).sort((a,b)=>(a.o?.mass[kind]===0)-(b.o?.mass[kind]===0)||a.travel-b.travel||a.p.q-b.p.q||a.p.r-b.p.r);
  return !!candidates.length&&collectMaterial(w,h,candidates[0].p,kind,hours);
}
/** One complete tangible prototype incl. a short functional test. Unknown
 * designs may fail or succeed; the result is workmanship, not research points.
 * Materials and parts are committed even if the prototype fails. */
export function makeTechnology(w,h,id){
  const r=TECHNOLOGIES[id];
  if(!r||!w.regionalTechnology||!local(w,h)||h.technology.lastActionDay===day(w)||!prerequisites(w,h,id)||!willing(w,h,id))return false;
  const existing=h.technology.methods[id],learned=existing?.learnedDay!=null,experiment=!learned;
  if(experiment&&(!needEvidence(h,r)||!designEvidence(w,h,id)))return false;
  if(learned&&!knows(w,h,id)||experiment&&existing?.lastAttemptDay!=null&&day(w)-existing.lastAttemptDay<R.attemptGap)return false;
  const t=state(w),parts=components(w,id),experience=craftExperience(w,h,id);
  // One paid session; experienced makers can finish faster but not for free.
  const hours=r.hours*(1-.25*Math.min(1,experience/40))+(experiment?.25:0);
  if(!parts||!canPay(w,h,hours)||Object.entries(r.inputs).some(([k,g])=>t.stock[k]<g))return false;
  const inputs=parts.reduce((m,g)=>addMass(m,g.mass),addMass(emptyMass(),r.inputs));
  // The observed prototype may be unfit. A better worked specimen can be made
  // without unlocking a new technology. Recombination uses actual components.
  const attempt=(existing?.attempts??0)+1,noise=unit(w.seed,actorNumber(h),day(w),810+TECH_IDS.indexOf(id)*7);
  const avg=parts.length?parts.reduce((n,g)=>n+g.quality,0)/parts.length:.65;
  const suitability=id==='stone-flake'?MATERIALS.stone.hardness:id==='cordage'?MATERIALS.fibre.flexibility:(MATERIALS.wood.hardness+1-MATERIALS.wood.flexibility)/1.03;
  const quality=Math.min(1,suitability*(.12+.43*noise+.30*Math.min(1,(experience+(experiment?Math.min(8,attempt-1):5))/30)+.22*avg+(existing?.leadDay!=null?.07:0)));
  const ok=quality>=.35;
  pay(w,h,hours);h.technology.craftHours+=hours;
  const m=record(h,id);m.workedHours+=hours;m.practiceHours=Math.min(R.skillCapHours,experience+hours);m.practiceDay=day(w);
  for(const [k,g] of Object.entries(r.inputs))t.stock[k]-=g;takeGoods(w,parts);for(const part of parts)t.counts[part.kind].consumed++;
  const c=t.counts[id];
  if(experiment){m.attempts++;m.lastAttemptDay=day(w);c.experiments++;}
  if(!ok){
    discard(w,inputs);if(experiment)c.failures++;else c.productionFailures++;
    traceTechnology(w,'failed',id,{actor:h.id,reason:experiment?'Prototype failed its functional test':'Workmanship failed',hours,mass:inputs,quality});return true;
  }
  if(experiment){
    m.learnedDay=day(w);m.source='experiment';m.teacherId=null;c.discoveries++;
    traceTechnology(w,'discovered',id,{actor:h.id,reason:existing?.leadDay!=null?'Imitated a witnessed design':r.parts.length?'Combined existing components':'Tested a practical work problem',hours,mass:inputs,quality});
  }
  const g={id:'tool:'+w.valleys.here+':'+t.nextId++,kind:id,mass:inputs,quality,remaining:r.life*quality,createdDay:day(w),makerId:h.id};
  t.goods.push(g);c.made++;
  const previous=c.peakQuality;c.peakQuality=Math.max(previous,quality);
  if(c.firstDay===null){c.firstDay=day(w);c.firstActor=h.id;}
  if(c.firstMadeDay===null)c.firstMadeDay=day(w);
  if(!experiment&&(previous===0||quality>=previous+.06))traceTechnology(w,'refined',id,{actor:h.id,reason:'Better working specimen',hours,mass:inputs,quality});
  return true;
}
/** Real replacement parts for worn goods; spent material becomes litter or
 * stone scrap. Repairs restore only the original item's remaining service. */
export function repairTechnology(w,h,g){
  if(!w.regionalTechnology||!local(w,h)||h.technology.lastActionDay===day(w)||!state(w).goods.includes(g)||!knows(w,h,g.kind))return false;
  const r=TECHNOLOGIES[g.kind],full=r.life*g.quality;
  if(!r.life||g.remaining>full*.55)return false;
  const k=g.mass.fibre>=40?'fibre':g.mass.wood>=100?'wood':'stone',grams=k==='fibre'?40:k==='wood'?100:80,hours=.5;
  if(state(w).stock[k]<grams||g.mass[k]<grams||!canPay(w,h,hours))return false;
  pay(w,h,hours);h.technology.craftHours+=hours;
  const m=record(h,g.kind),experience=craftExperience(w,h,g.kind);m.workedHours+=hours;m.practiceHours=Math.min(R.skillCapHours,experience+hours);m.practiceDay=day(w);
  state(w).stock[k]-=grams;discard(w,{...emptyMass(),[k]:grams});
  g.remaining=Math.min(full,g.remaining+full*.45);state(w).counts[g.kind].repaired++;
  if(state(w).counts[g.kind].repaired===1)traceTechnology(w,'repaired',g.kind,{actor:h.id,hours,mass:{...emptyMass(),[k]:grams}});
  return true;
}
/** Commit only after a successful existing work transaction. No extra yield
 * is granted here; callers use the exact same conservative quote for planning
 * and execution. A worn item is replaced by physical scrap/litter. */
export function wearTool(w,h,application,hours,productiveFraction=1){
  if(!w.regionalTechnology||!isMember(w,h)||!isAlive(h)||h.valley!==w.valleys.here||!Number.isFinite(productiveFraction)||!Number.isFinite(hours)||hours<=0||hours>h.subsistence.workHours+1e-8)return;
  const pick=availableTool(w,application);if(!pick)return;
  const {item,bonus}=pick,t=state(w),used=Math.min(hours,item.remaining);
  item.remaining-=used;t.assistedHours+=used;t.estimatedSavedHours+=hours*bonus*Math.max(0,Math.min(1,productiveFraction));
  record(h,item.kind).usedHours+=used;
  if(item.remaining<=1e-9){takeGoods(w,[item]);discard(w,item.mass);t.counts[item.kind].broken++;if(t.counts[item.kind].broken===1)traceTechnology(w,'worn-out',item.kind,{actor:h.id,reason:'Service life exhausted'});}
}
const teacherQualified=(w,h,id)=>knows(w,h,id)&&craftExperience(w,h,id)>=R.teacherHours;
function lessonPossible(w,teacher,learner,id){
  const m=learner.technology.methods[id];
  return teacher!==learner&&teacherQualified(w,teacher,id)&&m?.learnedDay==null&&prerequisites(w,learner,id)&&willing(w,learner,id)&&!refuses(w,teacher,learner)&&!refuses(w,learner,teacher)&&teacher.technology.lastLessonDay!==day(w)&&learner.technology.lastLessonDay!==day(w);
}
function finishLesson(w,teacher,learner,id,hours,sourceValley){
  const m=record(learner,id);m.lessonHours=Math.min(R.learnHours,m.lessonHours+hours);learner.technology.lessonHours+=hours;teacher.technology.lessonHours+=hours;
  teacher.technology.lastLessonDay=learner.technology.lastLessonDay=day(w);state(w).lessonHours+=hours;
  if(m.lessonHours>=R.learnHours-1e-9){
    m.learnedDay=day(w);m.source='instruction';m.teacherId=teacher.id;state(w).counts[id].lessons++;
    const c=state(w).counts[id];if(c.firstDay===null){c.firstDay=day(w);c.firstActor=learner.id;}
    traceTechnology(w,'learned',id,{actor:learner.id,teacher:teacher.id,from:sourceValley,hours:m.lessonHours,reason:sourceValley===w.valleys.here?'Local instruction':'Instruction on a paid visit'});
  }
}
export function teachTechnology(w,teacher,learner,id){
  if(!w.regionalTechnology||!TECH_IDS.includes(id)||!local(w,teacher)||!local(w,learner)||!lessonPossible(w,teacher,learner,id))return false;
  const hours=Math.min(R.lessonHours,R.learnHours-(learner.technology.methods[id]?.lessonHours??0));
  if(!canPay(w,teacher,hours)||!canPay(w,learner,hours))return false;
  pay(w,teacher,hours);pay(w,learner,hours);finishLesson(w,teacher,learner,id,hours,w.valleys.here);return true;
}
/** A camp doesn't need a full-time craft role until spare time and demand
 * support it. One bounded craft and one lesson pass per inhabited camp/day.
 * Craft hours, not age/gender/title, determine who specialises. */
export function updateTechnology(w){
  if(!w.regionalTechnology)return;
  const t=state(w),people=w.humans.filter(h=>local(w,h)).sort(stable);
  if(!people.length)return;
  const food=Object.entries(w.ecology.store).reduce((n,[k,kg])=>n+kg*FOOD_TYPES[k].kcal,0),demand=w.humans.filter(isAlive).reduce((n,h)=>n+needsFor(h,w.tick).energyKcal,0);
  if(food<demand*R.spareReserveKcal)return;
  const available=people.filter(h=>h.technology.lastActionDay!==day(w)&&spare(w,h)>=.3);
  // Keep a modest, demand-proportional pool: components for assembly or a
  // reserve tool for simultaneous workers; never manufacture for a score.
  const target=Math.max(1,Math.ceil(people.length/4));
  const amount=id=>t.goods.filter(g=>g.kind===id).length;
  const holders=id=>people.some(h=>h.technology.methods[id]?.learnedDay!=null);
  // Lessons before discretionary production when a willing apprentice exists.
  for(const id of TECH_IDS){
    const teachers=available.filter(h=>teacherQualified(w,h,id)).sort((a,b)=>craftExperience(w,b,id)-craftExperience(w,a,id)||stable(a,b));
    const learners=available.filter(h=>h.technology.methods[id]?.learnedDay==null&&prerequisites(w,h,id)).sort((a,b)=>(b.technology.methods[id]?.lessonHours??0)-(a.technology.methods[id]?.lessonHours??0)||stable(a,b));
    const teacher=teachers[0],learner=learners.find(h=>teacher&&lessonPossible(w,teacher,h,id)&&canPay(w,h,R.lessonHours));
    if(teacher&&learner&&teachTechnology(w,teacher,learner,id))break;
  }
  // Maintain existing usable goods before attempting replacement designs.
  for(const g of t.goods)if(g.remaining>0&&g.remaining<2){
    const h=available.filter(h=>knows(w,h,g.kind)).sort((a,b)=>craftExperience(w,b,g.kind)-craftExperience(w,a,g.kind)||stable(a,b))[0];
    if(h&&repairTechnology(w,h,g))return;
  }
  // Prioritise experiments whose prerequisites and parts exist, then replenish
  // missing stock. Known tools pass down through actual craft/teaching.
  const plans=TECH_IDS.map((id,i)=>({id,i,known:holders(id),count:amount(id),parts:components(w,id)}))
    .filter(x=>x.parts&&(!x.known||x.count<(x.id==='cordage'?1:target)))
    .sort((a,b)=>Number(a.known)-Number(b.known)||a.count-b.count||b.i-a.i);
  for(const {id} of plans){
    const r=TECHNOLOGIES[id],candidates=available.filter(h=>h.technology.lastActionDay!==day(w)&&prerequisites(w,h,id)&&willing(w,h,id)&&(h.technology.methods[id]?.learnedDay==null?needEvidence(h,r)&&designEvidence(w,h,id)&&(h.technology.methods[id]?.lastAttemptDay==null||day(w)-h.technology.methods[id].lastAttemptDay>=R.attemptGap):knows(w,h,id)))
      .sort((a,b)=>Number(knows(w,b,id))-Number(knows(w,a,id))||craftExperience(w,b,id)-craftExperience(w,a,id)||unit(w.seed,actorNumber(b),TECH_IDS.indexOf(id),733)-unit(w.seed,actorNumber(a),TECH_IDS.indexOf(id),733)||stable(a,b));
    for(const h of candidates){
      const missing=Object.entries(r.inputs).find(([k,g])=>t.stock[k]<g);
      if(missing){if(collectFor(w,h,missing[0],missing[1]-t.stock[missing[0]]+Math.min(200,missing[1])))return;}
      else if(makeTechnology(w,h,id))return;
    }
  }
}
/** Record retention/loss once the day's local changes have happened. Historical
 * IDs are evidence labels, never live references or permission to teach. */
export function closeTechnologyDay(w){
  if(!w.regionalTechnology)return;
  const t=state(w),people=w.humans.filter(isAlive);
  for(const id of TECH_IDS){
    const c=t.counts[id],n=people.filter(h=>h.technology.methods[id]?.learnedDay!=null).length;
    if(n===0&&c.holders>0){c.lost++;c.lastLossDay=day(w);traceTechnology(w,'lost',id,{reason:'No living local holder'});}
    if(n>0&&c.firstDay===null){c.firstDay=day(w);c.firstActor=people.find(h=>h.technology.methods[id]?.learnedDay!=null).id;traceTechnology(w,'arrived',id,{actor:c.firstActor,reason:'A holder arrived from another camp'});}
    if(n>0&&c.holders===0&&c.firstDay!==null&&c.lost)traceTechnology(w,'recovered',id,{reason:'A living holder returned or rediscovered it'});
    c.holders=n;
  }
  for(const id of methodsIn(w)){
    const n=people.filter(h=>h.learning.methods[id].learnedDay!==null).length,prior=t.legacySeen[id]??0;
    if(prior>0&&n===0)traceTechnology(w,'lost',id,{reason:'No living local holder'});
    if(n>0&&prior===0&&!t.milestones['discovered:'+id]&&!t.milestones['learned:'+id]&&!t.milestones['arrived:'+id])traceTechnology(w,'arrived',id,{actor:people.find(h=>h.learning.methods[id].learnedDay!==null).id,reason:'A holder arrived from another camp'});
    t.legacySeen[id]=n;
  }
  if(day(w)%365===0){
    const cs=Object.values(t.counts),old=w.knowledge;
    const unique=TECH_IDS.filter(id=>t.counts[id].firstDay!==null).length+methodsIn(w).filter(id=>old.history[id].firstDay!==null||old.discoveries[id]>0||old.transmissions[id]>0||t.legacySeen[id]>0||Boolean(t.milestones['arrived:'+id])).length;
    const count=key=>cs.reduce((n,c)=>n+c[key],0);
    t.annual.push({year:day(w)/365,discoveries:unique,active:countActive(t),trials:count('experiments')+old.trialsStarted+Object.values(old.craftTrials).reduce((n,c)=>n+c.started,0),failures:count('failures')+old.trialsFailed+Object.values(old.craftTrials).reduce((n,c)=>n+c.failed+c.inconclusive+c.abandoned,0),made:count('made'),trades:t.tradeCount});
    if(t.annual.length>R.annualLimit)t.annual.shift();
  }
}
const countActive=t=>Object.values(t.counts).filter(c=>c.holders>0).length+Object.values(t.legacySeen).filter(n=>n>0).length;
/** Village contact is already paid for and bounded. Defer extra teaching or
 * trade until BOTH camps have completed their normal daily work, so neither
 * host nor visitor can spend hours before a daily reset erases them. */
const encounters=new WeakMap();
export function noteTechnologyVisit(w,visitor,host,from,to){
  if(!w.regionalTechnology||!visitor||!host||from===to||w.valleys.here!==from||!isMember(w,visitor)||host.valley!==to||visitor.valley!==from||!(w.valleys.entered?.humans??w.humans).includes(host))return;
  let list=encounters.get(w);if(!list)encounters.set(w,list=[]);
  list.push({visitor,host,from,to});
}
function campPay(w,n,h,hours){
  return withValley(w,n,()=>{
    if(!canPay(w,h,hours))return false;
    const old=h.subsistence.workHours+h.subsistence.travelHours,travel=travelToCamp(w,h);
    pay(w,h,hours,travel);w.ecology.metrics.labourHours+=hours;w.ecology.metrics.travelHours+=travel;
    recordLateWork(w,h,old);
    return true;
  });
}
const at=(w,n)=>n===0?w.ecology:w.valleys.list.find(v=>v.n===n)?.ecology;
function transferTool(from,to,g){
  const a=from.technology,b=to.technology;
  a.goods.splice(a.goods.indexOf(g),1);b.goods.push(g);
  a.counts[g.kind].exported++;b.counts[g.kind].imported++;
  a.stoneOutG+=g.mass.stone;b.stoneInG+=g.mass.stone;
  from.ledger.departedKg+=organicG(g.mass)/1000;to.ledger.arrivedKg+=organicG(g.mass)/1000;
}
function transferRaw(from,to,k,grams){
  from.technology.stock[k]-=grams;to.technology.stock[k]+=grams;
  if(k==='stone'){from.technology.stoneOutG+=grams;to.technology.stoneInG+=grams;}
  else {from.ledger.departedKg+=grams/1000;to.ledger.arrivedKg+=grams/1000;}
}
export function resolveTechnologyVisits(w){
  const list=encounters.get(w)??[];encounters.delete(w);
  if(!w.regionalTechnology)return;
  for(const {visitor:v,host:h,from,to} of list){
    if(!isAlive(v)||!isAlive(h)||v.valley!==from||h.valley!==to||v.technology.lastLessonDay===day(w)||h.technology.lastLessonDay===day(w))continue;
    const source=at(w,from),dest=at(w,to);if(!source||!dest)continue;
    // Actual meeting with this person; no broadcast of a destination's knowledge.
    const id=withValley(w,from,()=>TECH_IDS.find(k=>h.technology.methods[k]?.learnedDay!=null&&lessonPossible(w,h,v,k)));
    const hours=id?Math.min(R.lessonHours,R.learnHours-(v.technology.methods[id]?.lessonHours??0)):.25;
    if(!withValley(w,from,()=>canPay(w,v,hours))||!withValley(w,to,()=>canPay(w,h,hours))||refuses(w,v,h)||refuses(w,h,v))continue;
    if(id&&withValley(w,to,()=>teacherQualified(w,h,id))){
      campPay(w,from,v,hours);campPay(w,to,h,hours);
      withValley(w,from,()=>finishLesson(w,h,v,id,hours,to));continue;
    }
    // View the item in a real encounter. Offer a spare finished thing for
    // a real batch of raw material; both sides need what the other offers.
    const seen=dest.technology.goods.find(g=>!source.technology.goods.some(x=>x.kind===g.kind)&&(v.technology.methods[g.kind]?.learnedDay==null||v.technology.methods[g.kind]?.usedHours>0));
    if(!seen)continue;
    const offer=dest.technology.goods.filter(g=>g.kind===seen.kind).length>1;
    const k=MATERIAL_KEYS.find(k=>source.technology.stock[k]>=400&&dest.technology.stock[k]<200&&totalMass(dest.technology.stock)+200<=R.storageG);
    const swap=source.technology.goods.find(g=>source.technology.goods.filter(x=>x.kind===g.kind).length>1&&!dest.technology.goods.some(x=>x.kind===g.kind));
    campPay(w,from,v,hours);campPay(w,to,h,hours);
    v.technology.lastLessonDay=h.technology.lastLessonDay=day(w);
    const m=record(v,seen.kind);m.leadDay=day(w);
    withValley(w,from,()=>traceTechnology(w,'observed',seen.kind,{actor:v.id,teacher:h.id,from:to,hours,reason:'Examined a visitor-demonstrated object'}));
    if(offer&&(k||swap)&&ageYears(v,w.tick)>=18&&ageYears(h,w.tick)>=18){
      transferTool(dest,source,seen);if(k)transferRaw(source,dest,k,200);else transferTool(source,dest,swap);
      const c=source.technology.counts[seen.kind];if(c.firstDay===null){c.firstDay=day(w);c.firstActor=v.id;}
      if(!k){const other=dest.technology.counts[swap.kind];if(other.firstDay===null){other.firstDay=day(w);other.firstActor=h.id;}}
      source.technology.tradeCount++;dest.technology.tradeCount++;
      withValley(w,from,()=>traceTechnology(w,'imported',seen.kind,{actor:v.id,teacher:h.id,from:to,mass:seen.mass,paid:k?{[k]:200}:{tool:swap.kind}}));
      withValley(w,to,()=>traceTechnology(w,'exported',seen.kind,{actor:h.id,to:from,mass:seen.mass,received:k?{[k]:200}:{tool:swap.kind}}));
    }
  }
}
