import {noteCompact,declineCompact,outreachResult,finishOutreach} from './institutions.mjs';
import {policyFor} from './governance.mjs';
import {naturalArableArea} from './agriculture.mjs';
import {regionalWeather} from './environment.mjs';
import {STRUCTURES,builtArea,dryingWeather,recordSettlementWork} from './settlement.mjs';
import {exchangeQuote,matchExchange,negotiateExchange,noteExchange,rememberQuote,freshQuote,EXCHANGE_RULES,aidLot,AID_RULES,aidDelegation} from './exchange.mjs';
import {noteTribeLesson,noteTribeTrade,noteTribeAid} from './tribes.mjs';
/** G3–G7. Autonomous, bounded craft decisions use observed local needs and
 * inventories; writers recheck real time, material, actor and site first. */
import {MATERIALS,MATERIAL_KEYS,TECHNOLOGIES,TECH_IDS,ALL_TECH_IDS,GENERATED_IDS,GENERATED_DESIGNS,technologyIds,TECH_RULES as R,emptyMass,addMass,organicG,initialTechMethod,CARGO_TECH_ID,VESSEL_TECH_ID,craftKnows,craftExperience,traceTechnology,availableTool} from './technology-state.mjs';
import {isAlive} from './biology.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {ageYears} from './life-events.mjs';
import {isMember} from './members.mjs';
import {unit} from './environment.mjs';
import {needsFor,workCapacity,travelToCamp,travelToPatch,noticePatch} from './subsistence.mjs';
import {FOOD_TYPES} from './ecology.mjs';
import {refuses,withdrawn,change} from './mind.mjs';
import {withValley} from './valleys.mjs';
import {recordLateWork} from './household.mjs';
import {methodsIn} from './knowledge-state.mjs';
import {PURPOSES,APPLICATIONS,INVENTION_RULES as I,designEvidence as generatedEvidence,designPreference,problemHours,newProblemHours,costlyDesign} from './invention.mjs';
import {seasonalOutlook,seasonalPolicy,enactedPolicy,recordMilestone} from './strategy.mjs';

const totalMass=m=>MATERIAL_KEYS.reduce((n,k)=>n+m[k],0);
const actorNumber=h=>Number(h.id.split(':')[1]);
const day=w=>w.ecology.day;
const state=w=>w.ecology.technology;
const reserved=(e,g)=>e.technology.invention?.project?.reserved.includes(g.id)??false;
const chargeDesign=(t,id,hours)=>{t.invention.effortHours+=hours;t.counts[id].effortHours+=hours;};
const stable=(a,b)=>actorNumber(a)-actorNumber(b);
const record=(h,id)=>h.technology.methods[id]??(h.technology.methods[id]=initialTechMethod());
const knows=(w,h,id)=>craftKnows(h,id,day(w));
const fed=(w,h)=>{const n=needsFor(h,w.tick),s=h.subsistence;return s.energyKcal>=R.foodFraction*n.energyKcal&&s.waterL>=R.foodFraction*n.waterL&&s.proteinKg+1e-10>=R.foodFraction*n.proteinKg&&s.fatKg+1e-10>=R.foodFraction*n.fatKg;};
const local=(w,h)=>w.regionalTechnology&&isMember(w,h)&&isAlive(h)&&!h.target&&h.valley===w.valleys.here&&h.needs.intent==='auto'&&ageYears(h,w.tick)>=12&&!isSymptomatic(h)&&fed(w,h)&&!withdrawn(w,h);
const spare=(w,h)=>Math.max(0,workCapacity(w,h)-h.subsistence.workHours-h.subsistence.travelHours);
const canPay=(w,h,work,travel=travelToCamp(w,h))=>local(w,h)&&Number.isFinite(work)&&work>0&&Number.isFinite(travel)&&travel>=0&&work+travel<=spare(w,h)+1e-9;
const pay=(w,h,hours,travel=travelToCamp(w,h))=>{h.subsistence.workHours+=hours;h.subsistence.travelHours+=travel;state(w).hours+=hours;h.technology.lastActionDay=day(w);};
const willing=(w,h,id)=>unit(w.seed,actorNumber(h),ALL_TECH_IDS.indexOf(id),733)>.10||h.technology.methods[id]?.leadDay!=null;
const needEvidence=(h,r)=>r.study==='root'?h.learning.study.rootHours>=20:h.learning.study.plantHours>=30;
const prerequisites=(w,h,id)=>TECHNOLOGIES[id].requires.every(k=>knows(w,h,k));
const designEvidence=(w,h,id)=>GENERATED_DESIGNS[id]?w.regionalInvention&&generatedEvidence(h,GENERATED_DESIGNS[id].design,day(w)):id===VESSEL_TECH_ID?w.regionalInstitutions&&h.technology.waterTrips>=3&&(h.technology.methods['digging-stick']?.workedHours??0)>=1:id===CARGO_TECH_ID?w.regionalCooperation&&h.technology.carriedAidG>=750&&(h.technology.methods.cordage?.workedHours??0)>=.9:id==='bound-hoe'?(h.technology.methods['digging-stick']?.usedHours??0)>=R.boundUseHours:id==='reinforced-hoe'?(h.technology.methods['bound-hoe']?.usedHours??0)>=R.refineUseHours&&craftExperience(w,h,'bound-hoe')>=R.refineHours:true;
function discard(w,m){
  state(w).stoneScrapG+=m.stone;w.ecology.patches[0].detritusKg+=organicG(m)/1000;
}
function takeGoods(w,goods){const t=state(w);for(const item of goods)t.goods.splice(t.goods.indexOf(item),1);}
function components(w,id){
  const t=state(w),project=t.invention?.project,goods=t.goods,parts=[];
  for(const kind of TECHNOLOGIES[id].parts){
    const g=goods.filter(x=>x.kind===kind&&!parts.includes(x)&&(!reserved(w.ecology,x)||project?.id===id)).sort((a,b)=>Number(reserved(w.ecology,b))-Number(reserved(w.ecology,a))||b.quality-a.quality||a.createdDay-b.createdDay)[0];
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
  if(w.regionalSettlement&&grams>0){recordSettlementWork(w.ecology,h,'materials',hours);if(kind==='wood')w.ecology.settlement.woodCollectedG+=grams;}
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
  if(id===VESSEL_TECH_ID&&!availableTool(w,'carve-vessel'))return false;
  if(!r||!w.regionalTechnology||!technologyIds(w).includes(id)||!local(w,h)||h.technology.lastActionDay===day(w)||!prerequisites(w,h,id)||!willing(w,h,id))return false;
  if(r.design&&state(w).invention.project&&state(w).invention.project.actorId!==h.id&&state(w).invention.project.id===id)return false;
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
  const attempt=(existing?.attempts??0)+1,noise=unit(w.seed,actorNumber(h),day(w),810+ALL_TECH_IDS.indexOf(id)*7);
  const avg=parts.length?parts.reduce((n,g)=>n+g.quality,0)/parts.length:.65;
  const suitability=r.design?r.fit:id==='stone-flake'?MATERIALS.stone.hardness:id==='cordage'?MATERIALS.fibre.flexibility:(MATERIALS.wood.hardness+1-MATERIALS.wood.flexibility)/1.03;
  const quality=Math.min(1,suitability*(.12+.43*noise+.30*Math.min(1,(experience+(experiment?Math.min(8,attempt-1):5))/30)+.22*avg+(existing?.leadDay!=null?.07:0)));
  const ok=quality>=.35;
  pay(w,h,hours);h.technology.craftHours+=hours;
  if(id===VESSEL_TECH_ID)wearTool(w,h,'carve-vessel',hours);
  if(r.design){chargeDesign(t,id,hours);if(experiment)h.technology.invention.attemptAt[r.design.purpose]=problemHours(h,r.design.purpose);}
  const m=record(h,id);m.workedHours+=hours;m.practiceHours=Math.min(R.skillCapHours,experience+hours);m.practiceDay=day(w);
  for(const [k,g] of Object.entries(r.inputs))t.stock[k]-=g;takeGoods(w,parts);for(const part of parts)t.counts[part.kind].consumed++;
  if(r.design&&t.invention.project?.id===id)t.invention.project=null;
  const c=t.counts[id];
  if(experiment){m.attempts++;m.lastAttemptDay=day(w);c.experiments++;}
  if(!ok){
    discard(w,inputs);if(experiment)c.failures++;else c.productionFailures++;
    traceTechnology(w,'failed',id,{actor:h.id,reason:experiment?'Prototype failed its functional test':'Workmanship failed',hours,mass:inputs,quality});return true;
  }
  if(experiment){
    m.learnedDay=day(w);m.source='experiment';m.teacherId=null;c.discoveries++;
    traceTechnology(w,'discovered',id,{actor:h.id,reason:existing?.leadDay!=null?'Imitated a witnessed design':r.design?'Composed '+r.design.principles.join(' + ')+' for '+r.design.purpose:id===VESSEL_TECH_ID?'Repeated downstream water collection; tested a carved vessel':id===CARGO_TECH_ID?'Repeated paid food carrying; tested bound fibre basket':r.parts.length?'Combined existing components':'Tested a practical work problem',hours,mass:inputs,quality});
  }
  const g={id:'tool:'+w.valleys.here+':'+t.nextId++,kind:id,mass:inputs,quality,remaining:r.life*quality,createdDay:day(w),makerId:h.id};
  t.goods.push(g);c.made++;recordMilestone(w,h,'crafts');
  const previous=c.peakQuality;c.peakQuality=Math.max(previous,quality);
  if(c.firstDay===null){c.firstDay=day(w);c.firstActor=h.id;}
  if(c.firstMadeDay===null)c.firstMadeDay=day(w);
  if(!experiment&&(previous===0||quality>=previous+.06))traceTechnology(w,'refined',id,{actor:h.id,reason:'Better working specimen',hours,mass:inputs,quality});
  return true;
}
/** Real replacement parts for worn goods; spent material becomes litter or
 * stone scrap. Repairs restore only the original item's remaining service. */
export function repairTechnology(w,h,g){
  if(!w.regionalTechnology||!local(w,h)||h.technology.lastActionDay===day(w)||!state(w).goods.includes(g)||reserved(w.ecology,g)||!knows(w,h,g.kind))return false;
  const r=TECHNOLOGIES[g.kind],full=r.life*g.quality;
  if(!r.life||g.remaining>full*.55)return false;
  const k=g.mass.fibre>=40?'fibre':g.mass.wood>=100?'wood':'stone',grams=k==='fibre'?40:k==='wood'?100:80,hours=.5;
  if(state(w).stock[k]<grams||g.mass[k]<grams||!canPay(w,h,hours))return false;
  pay(w,h,hours);h.technology.craftHours+=hours;if(r.design)chargeDesign(state(w),g.kind,hours);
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
  const productive=Math.max(0,Math.min(1,productiveFraction));
  if(w.regionalInvention&&APPLICATIONS.includes(application)){const actual=hours*productive;h.technology.invention.work[application]+=actual;state(w).invention.workHours+=actual;}
  const pick=availableTool(w,application);if(!pick)return;
  const {item,bonus}=pick,t=state(w),used=Math.min(hours,item.remaining);
  item.remaining-=used;t.assistedHours+=used;t.estimatedSavedHours+=hours*bonus*Math.max(0,Math.min(1,productiveFraction));
  record(h,item.kind).usedHours+=used;recordMilestone(w,h,'serviceHours',used*productive);
  if(w.regionalInvention&&GENERATED_DESIGNS[item.kind]&&productive>0){
    const c=t.counts[item.kind];c.fieldHours+=used*productive;c.fieldBenefitHours+=hours*bonus*productive;
    if(c.fieldTestDay===null&&c.fieldHours>=I.fieldTestHours){c.fieldTestDay=day(w);traceTechnology(w,'field-tested',item.kind,{actor:h.id,reason:'Productive field use: '+application,hours:c.fieldHours,quality:item.quality});}
  }
  if(item.remaining<=1e-9){takeGoods(w,[item]);discard(w,item.mass);t.counts[item.kind].broken++;if(t.counts[item.kind].broken===1)traceTechnology(w,'worn-out',item.kind,{actor:h.id,reason:'Service life exhausted'});}
}
/** Wear a real container after paid downstream travel and actual collection. */
export function useWaterVessel(w,h,g,travel){
  if(!w.regionalInstitutions||!isMember(w,h)||!isAlive(h)||h.valley!==w.valleys.here||!Number.isFinite(travel)||travel<=0||travel>h.subsistence.travelHours+1e-8||g?.kind!==VESSEL_TECH_ID||!state(w).goods.includes(g))return false;
  const t=state(w),used=Math.min(travel,g.remaining);g.remaining-=used;record(h,g.kind).usedHours+=used;recordMilestone(w,h,'serviceHours',used);
  if(g.remaining<=1e-9){takeGoods(w,[g]);discard(w,g.mass);t.counts[g.kind].broken++;if(t.counts[g.kind].broken===1)traceTechnology(w,'worn-out',g.kind,{actor:h.id,reason:'Water transport service exhausted'});}
  return true;
}
const teacherQualified=(w,h,id)=>knows(w,h,id)&&craftExperience(w,h,id)>=R.teacherHours;
function lessonPossible(w,teacher,learner,id){
  const m=learner.technology.methods[id];
  return teacher!==learner&&teacherQualified(w,teacher,id)&&m?.learnedDay==null&&prerequisites(w,learner,id)&&willing(w,learner,id)&&!refuses(w,teacher,learner)&&!refuses(w,learner,teacher)&&teacher.technology.lastLessonDay!==day(w)&&learner.technology.lastLessonDay!==day(w);
}
function finishLesson(w,teacher,learner,id,hours,sourceValley){
  const m=record(learner,id);m.lessonHours=Math.min(R.learnHours,m.lessonHours+hours);learner.technology.lessonHours+=hours;teacher.technology.lessonHours+=hours;
  teacher.technology.lastLessonDay=learner.technology.lastLessonDay=day(w);state(w).lessonHours+=hours;
  noteTribeLesson(w,teacher,learner,hours,m.lessonHours>=R.learnHours-1e-9);
  if(m.lessonHours>=R.learnHours-1e-9){
    m.learnedDay=day(w);m.source='instruction';m.teacherId=teacher.id;state(w).counts[id].lessons++;
    const c=state(w).counts[id];if(c.firstDay===null){c.firstDay=day(w);c.firstActor=learner.id;}
    traceTechnology(w,'learned',id,{actor:learner.id,teacher:teacher.id,from:sourceValley,hours:m.lessonHours,reason:sourceValley===w.valleys.here?'Local instruction':'Instruction on a paid visit'});
  }
}
export function teachTechnology(w,teacher,learner,id){
  if(!w.regionalTechnology||!technologyIds(w).includes(id)||!local(w,teacher)||!local(w,learner)||!lessonPossible(w,teacher,learner,id))return false;
  const hours=Math.min(R.lessonHours,R.learnHours-(learner.technology.methods[id]?.lessonHours??0));
  if(!canPay(w,teacher,hours)||!canPay(w,learner,hours))return false;
  pay(w,teacher,hours);pay(w,learner,hours);finishLesson(w,teacher,learner,id,hours,w.valleys.here);return true;
}
/** A generated design is a response to work, not one more item on a
 * research checklist. Allocate a small share of observed productive work to
 * design/part preparation; shortfalls still block the ordinary craft pass.
 * One pool per purpose, never a target for every theoretical combination. */
function tryInvention(w,available,target){
  const t=state(w),inv=t.invention,room=inv.workHours*I.effortFraction-inv.effortHours;
  if(room<2||!available.length)return false;
  const options=[];
  if(inv.project){
    const p=inv.project,h=available.find(a=>a.id===p.actorId),r=GENERATED_DESIGNS[p.id];
    if(day(w)-p.startedDay>I.projectDays||!r||!w.humans.some(a=>isAlive(a)&&a.id===p.actorId)){inv.project=null;}
    else if(!h||h.technology.lastActionDay===day(w)||!canPay(w,h,r.hours+.25))return false;
    else {if(costlyDesign(t.counts[p.id])&&knows(w,h,p.id)){inv.project=null;return false;}return prepareProject(w,h,p.id,r,available);}
  }
  for(const purpose of Object.keys(PURPOSES)){
    const goods=t.goods.filter(g=>GENERATED_DESIGNS[g.kind]?.design.purpose===purpose);
    if(goods.length>=Math.max(1,Math.ceil(target/2)))continue;
    const localMethods=GENERATED_IDS.filter(id=>GENERATED_DESIGNS[id].design.purpose===purpose);
    const wearPressure=localMethods.some(id=>{const c=t.counts[id];return c.fieldHours>=20&&(c.broken+.5*c.repaired)*25>=c.fieldHours&&GENERATED_DESIGNS[id].design.joint==='single';})&&!localMethods.some(id=>GENERATED_DESIGNS[id].design.joint==='double'&&t.counts[id].fieldTestDay!==null);
    const reliable=localMethods.some(id=>!costlyDesign(t.counts[id])&&t.counts[id].fieldTestDay!==null&&t.counts[id].fieldBenefitHours/t.counts[id].fieldHours>=I.minimumUsefulBenefit&&available.some(h=>knows(w,h,id)));
    for(const id of localMethods){
      const r=GENERATED_DESIGNS[id],c=t.counts[id];
      if(r.hours+.25>room||costlyDesign(c))continue;
      for(const h of available){
        if(h.technology.lastActionDay===day(w)||!prerequisites(w,h,id)||!willing(w,h,id)||!canPay(w,h,r.hours+.25))continue;
        const known=knows(w,h,id),m=h.technology.methods[id];
        const reinforce=!known&&wearPressure&&r.design.joint==='double'&&newProblemHours(h,purpose)>=2*I.additionalProblemHours;
        if(!known&&(reliable&&!reinforce||m?.learnedDay!=null||!needEvidence(h,r)||!designEvidence(w,h,id)||m?.lastAttemptDay!=null&&day(w)-m.lastAttemptDay<R.attemptGap))continue;
        if(known&&(costlyDesign(c)||!available.some(a=>problemHours(a,purpose)>=I.minProblemHours)))continue;
        // Prefer a tested design when the task is already served. If actual
        // field benefit was weak, fresh first-hand work can motivate a variant.
        const observed=c.fieldHours>0?c.fieldBenefitHours/c.fieldHours:0;
        const established=known&&(c.fieldTestDay===null||observed>=I.minimumUsefulBenefit);
        const score=(reinforce?4.5:established?4:known?1:2)+Math.min(2,newProblemHours(h,purpose)/160)+designPreference(h,id,r,c,t.stock,wearPressure)+Math.min(.5,observed);
        options.push({id,r,h,score});
      }
    }
  }
  options.sort((a,b)=>b.score-a.score||stable(a.h,b.h)||ALL_TECH_IDS.indexOf(a.id)-ALL_TECH_IDS.indexOf(b.id));
  // Start one real short project. Its reservation is a claim on existing
  // camp objects only; no copying inputs. When no action can start, release.
  for(const {id,r,h} of options.slice(0,12)){
    inv.project={id,actorId:h.id,startedDay:day(w),reserved:[]};
    if(prepareProject(w,h,id,r,available))return true;
    inv.project=null;
  }
  return false;
}
function prepareProject(w,h,id,r,available){
  const t=state(w),project=t.invention.project;
  // Reserve only actual, distinct required goods. The local project can
  // therefore accumulate a joint without the next harvest wearing it out.
  const outstanding=[...r.parts];
  for(const rid of project.reserved){const g=t.goods.find(g=>g.id===rid);if(!g){t.invention.project=null;return false;}outstanding.splice(outstanding.indexOf(g.kind),1);}
  for(const g of t.goods.filter(g=>!reserved(w.ecology,g)).sort((a,b)=>b.quality-a.quality||a.createdDay-b.createdDay)){
    const i=outstanding.indexOf(g.kind);if(i!==-1){project.reserved.push(g.id);outstanding.splice(i,1);}
  }
  if(outstanding.length){
    const kind=outstanding[0],base=TECHNOLOGIES[kind];
    const maker=available.filter(a=>a.technology.lastActionDay!==day(w)&&knows(w,a,kind)&&canPay(w,a,base.hours)).sort((a,b)=>craftExperience(w,b,kind)-craftExperience(w,a,kind)||stable(a,b))[0];
    if(!maker)return false;
    const before=t.hours,serial=t.nextId,missing=Object.entries(base.inputs).find(([k,g])=>t.stock[k]<g);
    const done=missing?collectFor(w,maker,missing[0],missing[1]-t.stock[missing[0]]+Math.min(200,missing[1])):makeTechnology(w,maker,kind);
    if(done){chargeDesign(t,id,t.hours-before);const g=t.goods.find(x=>x.id==='tool:'+w.valleys.here+':'+serial&&x.kind===kind);if(g)project.reserved.push(g.id);return true;}
    return false;
  }
  const missing=Object.entries(r.inputs).find(([k,g])=>t.stock[k]<g);
  if(missing){const before=t.hours;if(collectFor(w,h,missing[0],missing[1]-t.stock[missing[0]]+Math.min(200,missing[1]))){chargeDesign(t,id,t.hours-before);return true;}return false;}
  return makeTechnology(w,h,id);
}
/** A camp doesn't need a full-time craft role until spare time and demand
 * support it. One bounded craft and one lesson pass per inhabited camp/day.
 * Craft hours, not age/gender/title, determine who specialises. */
/** Simple shelter/rack assembly requires previously learned binding and actual
 * spare labor and materials. No construction knowledge granted by ownership. */
export function buildStructure(w,h,kind){
  const e=w.ecology,s=e?.settlement,r=STRUCTURES[kind],p=e?.patches[0];
  if(!w.regionalSettlement||!Object.hasOwn(STRUCTURES,kind)||!canPay(w,h,r.hours)||h.technology.lastActionDay===day(w)||ageYears(h,w.tick)<18||!knows(w,h,'cordage')||
    state(w).stock.wood<r.wood||state(w).stock.fibre<r.fibre||p.farmM2+p.pastureM2+builtArea(e,p)+r.area>p.landM2-p.woodlandM2||p.farmM2>naturalArableArea(w,p)-r.area)return false;
  pay(w,h,r.hours);state(w).stock.wood-=r.wood;state(w).stock.fibre-=r.fibre;s[r.stock]++;s[r.built]++;s.buildHours+=r.hours;recordSettlementWork(e,h,'build',r.hours);return true;
}
/** A drying rack processes at most 1 dry kg per day. Moisture removal is not
 * additional edible dry mass; no claim of real-world food safety. */
export function dryFood(w,h,kind,kg){
  const e=w.ecology,s=e?.settlement,hours=kg*2;
  if(!w.regionalSettlement||!['meat','fish'].includes(kind)||!Number.isFinite(kg)||kg<=0||!canPay(w,h,hours)||h.technology.lastActionDay===day(w)||ageYears(h,w.tick)<18||!knows(w,h,'cordage')||!dryingWeather(w)||
    e.store[kind]<kg||kg+(s.dryDay===day(w)?s.driedTodayKg:0)>s.racks+1e-8)return false;
  pay(w,h,hours);if(s.dryDay!==day(w)){s.dryDay=day(w);s.driedTodayKg=0;}
  e.store[kind]-=kg;e.store[kind==='fish'?'driedFish':'driedMeat']+=kg;s.driedKg+=kg;s.driedTodayKg+=kg;s.dryHours+=hours;recordSettlementWork(e,h,'dry',hours);return true;
}
function settlementWork(w,available){
  if(!w.regionalSettlement)return false;
  const e=w.ecology,s=e.settlement,t=state(w),people=w.humans.filter(isAlive).length,food=e.store.fish+e.store.meat;
  const qualified=available.filter(h=>ageYears(h,w.tick)>=18&&knows(w,h,'cordage'));
  const preservation=h=>policyFor(w,h)==='preserve'||w.strategy&&seasonalPolicy(w,h);
  const workers=role=>qualified.slice().sort((a,b)=>Number(preservation(b))-Number(preservation(a))||(s.roles[b.id]?.[role]??0)-(s.roles[a.id]?.[role]??0)||stable(a,b));
  if(food>=.1&&s.racks&&dryingWeather(w)){
    for(const h of workers('dry')){
      const kind=e.store.fish>e.store.meat?'fish':'meat',kg=Math.min(e.store[kind],Math.max(0,s.racks-(s.dryDay===day(w)?s.driedTodayKg:0)),Math.max(0,spare(w,h)-travelToCamp(w,h))/2);
      if(kg>=.1&&dryFood(w,h,kind,kg)){if(preservation(h))e.governance.preserveActions++;enactedPolicy(w,h,'food');return true;}
    }
  }
  const cold=regionalWeather(w,day(w)).temperatureC<12;
  // Respond to observed local cold or perishable surplus, not a fixed build queue.
  // Preparation must address an observed use: recent paid fishing practice,
  // or actual surplus. Do not allocate a scarce rack to an abstract score.
  const fishEvidence=Object.values(s.roles).some(r=>e.day-r.day<=30&&r.fish>=2);
  const prepared=w.strategy&&qualified.some(preservation)&&fishEvidence&&seasonalOutlook(w).reserveDays>=3;
  const kind=(food>=.5||food>=.1&&qualified.some(preservation)||prepared)&&s.racks===0?'rack':cold&&s.shelters*2<people?'shelter':null;
  if(!kind)return false;
  const r=STRUCTURES[kind];
  for(const h of workers('build')){
    const missing=['wood','fibre'].find(k=>t.stock[k]<r[k]);
    if(missing){if(collectFor(w,h,missing,r[missing]-t.stock[missing]))return true;}
    else if(buildStructure(w,h,kind)){if(kind==='rack'&&preservation(h)){e.governance.preserveActions++;enactedPolicy(w,h,'food');}return true;}
  }
  return false;
}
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
  if(w.strategy&&available.some(h=>seasonalPolicy(w,h))&&settlementWork(w,available))return;
  const amount=id=>t.goods.filter(g=>g.kind===id).length;
  const holders=id=>people.some(h=>h.technology.methods[id]?.learnedDay!=null);
  // Lessons before discretionary production when a willing apprentice exists.
  for(const id of technologyIds(w)){
    const teachers=available.filter(h=>teacherQualified(w,h,id)).sort((a,b)=>craftExperience(w,b,id)-craftExperience(w,a,id)||stable(a,b));
    const learners=available.filter(h=>h.technology.methods[id]?.learnedDay==null&&prerequisites(w,h,id)).sort((a,b)=>(b.technology.methods[id]?.lessonHours??0)-(a.technology.methods[id]?.lessonHours??0)||stable(a,b));
    const teacher=teachers[0],learner=learners.find(h=>teacher&&lessonPossible(w,teacher,h,id)&&canPay(w,h,R.lessonHours));
    if(teacher&&learner&&teachTechnology(w,teacher,learner,id))break;
  }
  // Maintain existing usable goods before attempting replacement designs.
  for(const g of t.goods)if(!reserved(w.ecology,g)&&g.remaining>0&&g.remaining<2){
    const h=available.filter(h=>knows(w,h,g.kind)).sort((a,b)=>craftExperience(w,b,g.kind)-craftExperience(w,a,g.kind)||stable(a,b))[0];
    if(h&&repairTechnology(w,h,g))return;
  }
  // One bounded batch of material may be prepared for an actual recently
  // expressed request, if this camp also wants a material/food the other
  // side offered. No production based on unseen inventories or global demand.
  if(w.regionalExchange&&day(w)%EXCHANGE_RULES.prepareEveryDays===0){
    const q=exchangeQuote(w,w.ecology,w.humans),e=w.ecology;
    for(const n of Object.keys(e.exchange.quotes).map(Number).sort((a,b)=>a-b)){
      const other=freshQuote(e,n,day(w));if(!other||!other.offers.some(o=>q.wants.includes(o.key)))continue;
      const kind=MATERIAL_KEYS.find(k=>other.wants.includes('raw:'+k)&&t.stock[k]<EXCHANGE_RULES.rawReserveG+EXCHANGE_RULES.rawG&&!q.wants.includes('raw:'+k));
      if(!kind)continue;
      const grams=EXCHANGE_RULES.rawReserveG+EXCHANGE_RULES.rawG-t.stock[kind];
      const h=available.find(h=>h.technology.lastActionDay!==day(w)&&ageYears(h,w.tick)>=18&&h.learning.study.plantHours>=30);
      if(h&&collectFor(w,h,kind,grams))return;
    }
  }
  if(settlementWork(w,available))return;
  if(w.regionalInvention&&tryInvention(w,available,target))return;
  // Prioritise experiments whose prerequisites and parts exist, then replenish
  // missing stock. Known tools pass down through actual craft/teaching.
  const vesselPlans=w.regionalInstitutions&&people.some(h=>h.technology.waterTrips>=3||h.technology.methods[VESSEL_TECH_ID]?.learnedDay!=null&&w.ecology.resilience.collectionTrips>=3)?[VESSEL_TECH_ID]:[];
  const plans=(w.regionalCooperation&&people.some(h=>h.technology.carriedAidG>=750||h.technology.methods[CARGO_TECH_ID]?.learnedDay!=null&&(w.ecology.aid.sentG+w.ecology.aid.receivedG)>=750)?[...TECH_IDS,CARGO_TECH_ID,...vesselPlans]:[...TECH_IDS,...vesselPlans]).map((id,i)=>({id,i,known:holders(id),count:amount(id),parts:components(w,id)}))
    .filter(x=>x.parts&&(!x.known||x.count<(x.id==='cordage'?1:target)))
    .sort((a,b)=>Number(a.known)-Number(b.known)||a.count-b.count||b.i-a.i);
  for(const {id} of plans){
    const r=TECHNOLOGIES[id],candidates=available.filter(h=>h.technology.lastActionDay!==day(w)&&prerequisites(w,h,id)&&willing(w,h,id)&&(h.technology.methods[id]?.learnedDay==null?needEvidence(h,r)&&designEvidence(w,h,id)&&(h.technology.methods[id]?.lastAttemptDay==null||day(w)-h.technology.methods[id].lastAttemptDay>=R.attemptGap):knows(w,h,id)))
      .sort((a,b)=>Number(knows(w,b,id))-Number(knows(w,a,id))||craftExperience(w,b,id)-craftExperience(w,a,id)||unit(w.seed,actorNumber(b),ALL_TECH_IDS.indexOf(id),733)-unit(w.seed,actorNumber(a),ALL_TECH_IDS.indexOf(id),733)||stable(a,b));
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
  if(w.regionalInvention&&t.invention.project&&(!people.some(h=>h.id===t.invention.project.actorId)||day(w)-t.invention.project.startedDay>I.projectDays))t.invention.project=null;
  for(const id of technologyIds(w)){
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
    const unique=technologyIds(w).filter(id=>t.counts[id].firstDay!==null).length+methodsIn(w).filter(id=>old.history[id].firstDay!==null||old.discoveries[id]>0||old.transmissions[id]>0||t.legacySeen[id]>0||Boolean(t.milestones['arrived:'+id])).length;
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
export function noteTechnologyVisit(w,visitor,host,from,to,purpose=null){
  if(!w.regionalTechnology||!visitor||!host||from===to||w.valleys.here!==from||!isMember(w,visitor)||host.valley!==to||visitor.valley!==from||!(w.valleys.entered?.humans??w.humans).includes(host))return;
  let list=encounters.get(w);if(!list)encounters.set(w,list=[]);
  list.push({visitor,host,from,to,purpose});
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
function transferLot(from,to,lot){
  const [type,k]=lot.key.split(':');
  if(type==='raw')transferRaw(from,to,k,lot.grams);
  else{
    const kg=lot.grams/1000;
    from.store[k]-=kg;to.store[k]+=kg;from.ledger.departedKg+=kg;to.ledger.arrivedKg+=kg;
  }
}
function attemptAid(w,v,h,from,to,source,dest){
  if(!w.regionalAid||ageYears(v,w.tick)<18||ageYears(h,w.tick)<18)return false;
  const cross=v.tribeId!==h.tribeId;if(cross&&!w.regionalCooperation)return false;
  const a=w.humans.filter(x=>x.valley===from&&isAlive(x)),b=w.humans.filter(x=>x.valley===to&&isAlive(x));
  // At an actual willing encounter only. The visitor pays round-trip carry
  // work, whichever direction the one physical lot travels.
  const gift=(!cross||aidDelegation(w,a,v,h))?aidLot(w,source,dest,a,b,cross):null,back=gift||cross&&!aidDelegation(w,b,h,v)?null:aidLot(w,dest,source,b,a,cross);
  if(!gift&&!back)return false;
  const donors=gift?a:b,receiver=gift?h:v;
  if(donors.some(x=>ageYears(x,w.tick)>=18&&refuses(w,x,receiver)))return false;
  const hours=AID_RULES.meetingHours,basket=w.regionalCooperation?withValley(w,from,()=>availableTool(w,'aid-carry')):null,carry=Math.abs(to-from)*AID_RULES.grams/1000*.15/(1+(basket?.bonus??0));
  if(!withValley(w,from,()=>canPay(w,v,hours+carry))||!withValley(w,to,()=>canPay(w,h,hours))||refuses(w,v,h)||refuses(w,h,v))return false;
  campPay(w,from,v,hours+carry);campPay(w,to,h,hours);
  const donor=gift?source:dest,recipient=gift?dest:source,lot=gift??back;
  transferLot(donor,recipient,lot);donor.aid.sentG+=lot.grams;recipient.aid.receivedG+=lot.grams;
  if(w.regionalCooperation){
    v.technology.carriedAidG+=lot.grams;
    if(cross){donor.aid.crossSentG+=lot.grams;recipient.aid.crossReceivedG+=lot.grams;noteTribeAid(w,gift?v:h,gift?h:v,lot.grams);const fulfilled=noteCompact(w,v,h,from,to);for(const a of [v,h]){recordMilestone(w,a,'exchanges');if(fulfilled)recordMilestone(w,a,'fulfilled');}}
    // Only the two adults who actually negotiated learn from the gift.
    const grateful=gift?h:v,helper=gift?v:h;
    withValley(w,grateful.valley,()=>{const t=change(w,grateful,helper.id,{trust:w.regionalNeighbours?.08:.035,respect:.02});t.at=helper.valley;});
    if(basket)withValley(w,from,()=>wearTool(w,v,'aid-carry',carry));
    if(back)withValley(w,from,()=>{if(policyFor(w,v)==='seek-aid')enactedPolicy(w,v,'outreach');});
  }
  v.technology.lastLessonDay=h.technology.lastLessonDay=day(w);
  return true;
}
function attemptResourceExchange(w,v,h,from,to,source,dest){
  if(!w.regionalExchange||ageYears(v,w.tick)<18||ageYears(h,w.tick)<18)return false;
  // Only at a real encounter after both camps' daily work. Each side
  // evaluates its own finite surplus/need and presents a local quote.
  const a=withValley(w,from,()=>exchangeQuote(w,source,w.humans));
  const b=withValley(w,to,()=>exchangeQuote(w,dest,w.humans));
  const deal=w.regionalInstitutions?negotiateExchange(w,source,dest,w.humans.filter(h=>h.valley===from),w.humans.filter(h=>h.valley===to),a,b):matchExchange(a,b),today=day(w);
  // A paid discussion can refresh knowledge even without a matched bargain.
  // Don't replace each old technology meeting with repeated failed quotes.
  const old=source.exchange.quotes[to],oldOther=dest.exchange.quotes[from];
  const refresh=(!old||today-old.day>=EXCHANGE_RULES.quoteDays)&&(!oldOther||today-oldOther.day>=EXCHANGE_RULES.quoteDays);
  if(!deal&&(!refresh||!a.offers.length&&!b.offers.length))return false;
  const hours=EXCHANGE_RULES.meetingHours,carry=w.regionalSettlement&&deal?Math.abs(to-from)*(deal.give.grams+deal.take.grams)/1000*.15:0;
  if(!withValley(w,from,()=>canPay(w,v,hours+carry))||!withValley(w,to,()=>canPay(w,h,hours))||refuses(w,v,h)||refuses(w,h,v))return false;
  campPay(w,from,v,hours+carry);campPay(w,to,h,hours);
  rememberQuote(source,today,to,b);rememberQuote(dest,today,from,a);
  v.technology.lastLessonDay=h.technology.lastLessonDay=today;
  if(!deal)return true;
  transferLot(source,dest,deal.give);transferLot(dest,source,deal.take);
  v.technology.lastLessonDay=h.technology.lastLessonDay=day(w);
  source.technology.tradeCount++;dest.technology.tradeCount++;
  noteExchange(source,day(w),to,v.id,h.id,deal.give,deal.take);
  noteExchange(dest,day(w),from,h.id,v.id,deal.take,deal.give);
  noteTribeTrade(w,v,h);
  if(w.regionalInstitutions){
    // Reward only the real participants' experienced fair bargain, not a
    // global tribe reputation or fabricated long-term relationship.
    for(const [a,b] of [[v,h],[h,v]])withValley(w,a.valley,()=>{const t=change(w,a,b.id,{trust:w.regionalNeighbours?.06:.025,respect:.01});t.at=b.valley;});
    const fulfilled=noteCompact(w,v,h,from,to);if(v.tribeId!==h.tribeId)for(const a of [v,h]){recordMilestone(w,a,'exchanges');if(fulfilled)recordMilestone(w,a,'fulfilled');}withValley(w,from,()=>{if(policyFor(w,v)==='outreach')enactedPolicy(w,v,'outreach');});}
  return true;
}
export function resolveTechnologyVisits(w){
  const list=encounters.get(w)??[];encounters.delete(w);
  if(!w.regionalTechnology)return;
  if(w.regionalInstitutions)list.sort((a,b)=>Number(!!b.purpose)-Number(!!a.purpose));
  for(const {visitor:v,host:h,from,to,purpose} of list){
    if(!isAlive(v)||!isAlive(h)||v.valley!==from||h.valley!==to||v.technology.lastLessonDay===day(w)||h.technology.lastLessonDay===day(w))continue;
    const source=at(w,from),dest=at(w,to);if(!source||!dest)continue;
    // A trip undertaken for aid or a compact uses the meeting for that
    // purpose before any unrelated lesson. The visit is still costly if no
    // qualified partner or feasible terms exist.
    if(w.regionalInstitutions&&purpose){
      if(declineCompact(w,v,h,from,to)){outreachResult(w,source,purpose,v,to,'declined');continue;}
      if(refuses(w,v,h)||refuses(w,h,v)||!withValley(w,from,()=>canPay(w,v,.25))||!withValley(w,to,()=>canPay(w,h,.25))){outreachResult(w,source,purpose,v,to,'unavailable');continue;}
      const received=source.aid.receivedG,trades=source.exchange.transactions;
      if(attemptAid(w,v,h,from,to,source,dest)){outreachResult(w,source,purpose,v,to,source.aid.receivedG>received?'aid-received':'aid-sent');continue;}
      if(attemptResourceExchange(w,v,h,from,to,source,dest)){outreachResult(w,source,purpose,v,to,source.exchange.transactions>trades?'barter':'quote-only');continue;}
      outreachResult(w,source,purpose,v,to,'no-agreement');continue;
    }
    // Actual meeting with this person; no broadcast of a destination's knowledge.
    const id=withValley(w,from,()=>technologyIds(w).find(k=>h.technology.methods[k]?.learnedDay!=null&&lessonPossible(w,h,v,k)));
    const hours=id?Math.min(R.lessonHours,R.learnHours-(v.technology.methods[id]?.lessonHours??0)):.25;
    if(w.regionalInstitutions&&declineCompact(w,v,h,from,to))continue;
    if(!withValley(w,from,()=>canPay(w,v,hours))||!withValley(w,to,()=>canPay(w,h,hours))||refuses(w,v,h)||refuses(w,h,v))continue;
    if(id&&withValley(w,to,()=>teacherQualified(w,h,id))){
      campPay(w,from,v,hours);campPay(w,to,h,hours);
      withValley(w,from,()=>finishLesson(w,h,v,id,hours,to));continue;
    }
    if(attemptAid(w,v,h,from,to,source,dest))continue;
    if(attemptResourceExchange(w,v,h,from,to,source,dest))continue;
    // View the item in a real encounter. Offer a spare finished thing for
    // a real batch of raw material; both sides need what the other offers.
    const seen=dest.technology.goods.find(g=>!reserved(dest,g)&&!source.technology.goods.some(x=>x.kind===g.kind)&&(v.technology.methods[g.kind]?.learnedDay==null||v.technology.methods[g.kind]?.usedHours>0));
    if(!seen)continue;
    const offer=dest.technology.goods.filter(g=>g.kind===seen.kind&&!reserved(dest,g)).length>1;
    const k=MATERIAL_KEYS.find(k=>source.technology.stock[k]>=400&&dest.technology.stock[k]<200&&totalMass(dest.technology.stock)+200<=R.storageG);
    const swap=source.technology.goods.find(g=>!reserved(source,g)&&source.technology.goods.filter(x=>x.kind===g.kind&&!reserved(source,x)).length>1&&!dest.technology.goods.some(x=>x.kind===g.kind));
    campPay(w,from,v,hours);campPay(w,to,h,hours);
    v.technology.lastLessonDay=h.technology.lastLessonDay=day(w);
    const m=record(v,seen.kind);m.leadDay=day(w);
    withValley(w,from,()=>traceTechnology(w,'observed',seen.kind,{actor:v.id,teacher:h.id,from:to,hours,reason:'Examined a visitor-demonstrated object'}));
    if(offer&&(k||swap)&&ageYears(v,w.tick)>=18&&ageYears(h,w.tick)>=18){
      transferTool(dest,source,seen);if(k)transferRaw(source,dest,k,200);else transferTool(source,dest,swap);
      const c=source.technology.counts[seen.kind];if(c.firstDay===null){c.firstDay=day(w);c.firstActor=v.id;}
      if(!k){const other=dest.technology.counts[swap.kind];if(other.firstDay===null){other.firstDay=day(w);other.firstActor=h.id;}}
      source.technology.tradeCount++;dest.technology.tradeCount++;noteTribeTrade(w,v,h);
      withValley(w,from,()=>traceTechnology(w,'imported',seen.kind,{actor:v.id,teacher:h.id,from:to,mass:seen.mass,paid:k?{[k]:200}:{tool:swap.kind}}));
      withValley(w,to,()=>traceTechnology(w,'exported',seen.kind,{actor:h.id,to:from,mass:seen.mass,received:k?{[k]:200}:{tool:swap.kind}}));
    }
  }
  finishOutreach(w);
}
