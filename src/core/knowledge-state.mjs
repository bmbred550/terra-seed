/** Phase G1: compact individual knowledge and separate task-specific practical skill.
 * No calendar unlock or global competence. Stable IDs extend incrementally. */
import {powerIn} from './dmath.mjs';
import {METHODS,CRAFT_RULES as C,methodIds} from './methods.mjs';
import {FARM_RULES} from './farm-state.mjs';
import {unit} from './environment.mjs';
import {initialField,validField,fieldMemory} from './observation.mjs';
import {ageYears} from './life-events.mjs';
export const LEARNABLE_METHODS=Object.freeze(methodIds(false));
const EXPANDED_METHODS=Object.freeze(methodIds(true));
/** Methods, each with its own practical skill, that exist in this world's rule set. */
export const methodsIn=world=>world.regionalLearning?EXPANDED_METHODS:LEARNABLE_METHODS;

export const LEARNING_RULES=Object.freeze({
  cultivationStudyDays:12,cultivationStudyHours:12,cultivationStudySpan:60,
  weavingStudyDays:12,weavingStudyHours:24,weavingStudySpan:30,
  trialAreaM2:50,trialObservationHours:.5,trialObservationInterval:21,trialObservations:2,trialYieldRatio:1.25,
  weavingTrialHours:4,weavingRejectKg:1,lessonHours:1,requiredInstructionHours:16,teacherPracticeHours:8,
  skillHalfHours:600,skillLossHalfDays:1825,skillCapHours:2400,skillBonus:.15
});
const CLARITY_MAX=C.clarityMin+C.clarityAptitude+C.clarityExperience;
const R=LEARNING_RULES,nonneg=x=>Number.isFinite(x)&&x>=0,dayValid=(x,day)=>Number.isSafeInteger(x)&&x>=0&&x<=day;
// G2 keeps real hours apart from what they were worth: instructionHours are paid
// lesson hours and lessonProgress is what got across; workedHours never decay and
// practiceHours are the fading skill they left. In G1 progress equals hours.
const methodRecord=(day,expanded)=>({learnedDay:null,source:null,teacherId:null,instructionHours:0,practiceHours:0,pendingHours:0,practiceDay:day,...(expanded?{lessonProgress:0,workedHours:0}:{})});
export function initialLearning(day=0,expanded=false){
  return {methods:Object.fromEntries(methodIds(expanded).map(k=>[k,methodRecord(day,expanded)])),study:{...(expanded?{rootDays:0,rootHours:0,lastRootDay:null}:{}),plantDays:0,plantHours:0,seedDays:0,seedHours:0,seedSeasonMask:0,firstPlantDay:null,lastPlantDay:null,firstSeedDay:null,lastSeedDay:null},lastLessonDay:null,...(expanded?{taughtHours:0,field:initialField(),beliefs:{}}:{})};
}
/** Where each G2 experiment is recorded while it runs. */
export const EXPERIMENTS=Object.freeze({'close-sowing':'sowingTrial','root-pit':'pitTrial','wild-tending':'tendingTrial'});
export const runningExperiment=(world,id)=>id==='cultivation'?world.knowledge.trial:world.knowledge[EXPERIMENTS[id]]??null;
const zeroCounts=expanded=>Object.fromEntries(methodIds(expanded).map(k=>[k,0]));
export function initialKnowledge(expanded=false){return {day:0,trial:null,trialsStarted:0,trialsFailed:0,discoveries:zeroCounts(expanded),transmissions:zeroCounts(expanded),instructionHours:0,
  ...(expanded?{sowingTrial:null,pitTrial:null,tendingTrial:null,tended:{},craftTrials:Object.fromEntries(Object.keys(EXPERIMENTS).map(k=>[k,initialCraftCount()])),history:Object.fromEntries(methodIds(true).map(k=>[k,{firstDay:null,lostDay:null,timesLost:0}]))}:{})};}
export const initialCraftCount=()=>({started:0,failed:0,inconclusive:0,abandoned:0,last:null});
export function knowsMethod(world,h,id){
  if(!world.regionalKnowledge||h?.biology?.status!=='alive'||!methodsIn(world).includes(id))return false;
  const m=h.learning?.methods[id];return !!m&&m.learnedDay!==null&&m.learnedDay<world.ecology.day;
}
export function effectiveSkillHours(world,h,id){
  if(!world.regionalKnowledge||!h?.learning||!methodsIn(world).includes(id))return 0;
  const m=h.learning.methods[id],day=Math.min(world.ecology.day,h.biology.death?Math.floor(h.biology.death.tick/345600):world.ecology.day),elapsed=Math.max(0,day-m.practiceDay);
  return Math.min(R.skillCapHours,(m.practiceHours+(elapsed?m.pendingHours:0))*powerIn(world)(2,-elapsed/R.skillLossHalfDays));
}
export const skillProficiency=(world,h,id)=>1-powerIn(world)(2,-effectiveSkillHours(world,h,id)/R.skillHalfHours);
export const skillFactor=(world,h,id)=>!world.regionalKnowledge?1:METHODS[id].expanded?C.noviceFactor+C.craftSkillGain*skillProficiency(world,h,id):1+R.skillBonus*skillProficiency(world,h,id);
/** Called only by committed production transactions; same-day credits are pending. */
export function recordSkillPractice(world,h,id,hours){
  if(!world.regionalKnowledge||h.biology.status!=='alive'||!methodsIn(world).includes(id)||!Number.isFinite(hours)||hours<=0)return 0;
  const day=world.ecology.day,m=h.learning.methods[id],already=methodsIn(world).reduce((n,k)=>n+(h.learning.methods[k].practiceDay===day?h.learning.methods[k].pendingHours:0),0);
  const credit=Math.max(0,Math.min(hours,8-already,h.subsistence.workHours-already));
  if(!credit)return 0;
  if(m.practiceDay!==day){m.practiceHours=effectiveSkillHours(world,h,id);m.pendingHours=0;m.practiceDay=day;}
  m.pendingHours+=credit;if(world.regionalLearning)m.workedHours+=credit;return credit;
}
/** Positive actual plant harvest plus paid work, not proximity to a tile label.
 * Bounded evidence counters; a failed excursion never supplies evidence. */
export function recordPlantStudy(world,h,kind,hours,kg){
  if(!world.regionalKnowledge||!['seed','root'].includes(kind)||!(kg>0&&hours>0&&Number.isFinite(kg)&&Number.isFinite(hours)))return;
  const s=h.learning.study,day=world.ecology.day;
  if(s.firstPlantDay===null)s.firstPlantDay=day;
  if(s.lastPlantDay!==day){s.plantDays=Math.min(255,s.plantDays+1);s.lastPlantDay=day;}
  s.plantHours=Math.min(255,s.plantHours+hours);
  if(kind==='root'&&world.regionalLearning){
    if(s.lastRootDay!==day){s.rootDays=Math.min(255,s.rootDays+1);s.lastRootDay=day;}
    s.rootHours=Math.min(255,s.rootHours+hours);
  }
  if(kind==='seed'){
    if(s.firstSeedDay===null)s.firstSeedDay=day;
    if(s.lastSeedDay!==day){s.seedDays=Math.min(255,s.seedDays+1);s.lastSeedDay=day;}
    s.seedHours=Math.min(255,s.seedHours+hours);const season=Math.floor((day%365)/122);s.seedSeasonMask|=1<<season;
  }
}
export function studyReady(world,h,id){
  if(!world.regionalKnowledge||!h?.learning||h.biology.status!=='alive')return false;
  const s=h.learning.study,day=world.ecology.day;
  if(h.learning.methods[id]?.learnedDay!==null||!METHODS[id].requires.every(k=>knowsMethod(world,h,k)))return false;
  if(id==='cultivation')return s.seedDays>=R.cultivationStudyDays&&s.seedHours>=R.cultivationStudyHours&&s.firstSeedDay!==null&&day-s.firstSeedDay>=R.cultivationStudySpan&&(s.seedSeasonMask&(s.seedSeasonMask-1))!==0;
  if(id==='woven-storage')return s.plantDays>=R.weavingStudyDays&&s.plantHours>=R.weavingStudyHours&&s.firstPlantDay!==null&&day-s.firstPlantDay>=R.weavingStudySpan;
  if(!world.regionalLearning||beliefIn(world,h,id)<=C.doubt)return false;
  // Someone who remembers how ordinary fields they worked in turned out.
  if(id==='close-sowing')return effectiveSkillHours(world,h,'cultivation')>=C.closePracticeHours&&fieldMemory(world,h).ordinaryN>=C.closeOwnSeasons;
  // Someone who has dug many roots and has lost part of them in the open stash.
  if(id==='root-pit')return s.rootDays>=C.pitStudyDays&&s.rootHours>=C.pitStudyHours;
  // Someone who has gathered in the same places for years.
  if(id==='wild-tending')return s.plantDays>=C.tendStudyDays&&s.firstPlantDay!==null&&day-s.firstPlantDay>=C.tendStudySpan;
  return false;
}
/** One person's present opinion of a method, -1 (useless) to 1 (worth it). Apart
 * from knowing how, and it fades: zero means no opinion. */
export function beliefIn(world,h,id){
  const b=h.learning?.beliefs?.[id];
  return b?b.view*powerIn(world)(2,-Math.max(0,world.ecology.day-b.day)/C.beliefHalfDays):0;
}
export function changeBelief(world,h,id,by){
  if(!world.regionalLearning||!Number.isFinite(by)||!by)return;
  h.learning.beliefs[id]={view:Math.max(-1,Math.min(1,beliefIn(world,h,id)+by)),day:world.ecology.day};
}
/** Someone who knows close sowing drops it if their own fields say it does not pay. */
export function prefersCloseSowing(world,h){
  if(!knowsMethod(world,h,'close-sowing')||beliefIn(world,h,'close-sowing')<=C.doubt)return false;
  const m=fieldMemory(world,h);return m.closeN<2||m.ordinaryN<1||m.closeMean>=m.ordinaryMean*C.closeKeepRatio;
}
/** Seed used per m² by this person today. More seed is real seed, not a bonus. */
export const sowsClosely=(world,h)=>!!world.regionalLearning&&(world.knowledge.sowingTrial?.actorId!=null&&world.knowledge.sowingTrial.sownDay===world.ecology.farming.sownDay||prefersCloseSowing(world,h));
export const sowingKgM2=(world,h)=>h&&sowsClosely(world,h)?C.closeSeedKgM2:FARM_RULES.seedKgM2;

/** Stable personal pull toward one kind of work, from seed and identity only. It
 * affects who tries things and who asks for lessons, never how well they work. */
export const methodInterest=(world,h,id)=>unit(world.seed,Number(h.id.split(':')[1]),80+EXPANDED_METHODS.indexOf(id));
/** Living people in one clan who know a method and are likely to keep it for a while. */
export const lastingHolders=(world,clanId,id)=>world.humans.filter(h=>h.clanId===clanId&&h.biology.status==='alive'&&h.learning.methods[id].learnedDay!==null&&(ageYears(h,world.tick)??30)<C.holderAge).length;
/** Four separate standings. Knowing how is not doing it reliably, and neither is
 * being ready to teach it; being free today is a matter of time and place. */
export const teacherPractice=id=>METHODS[id].expanded?C.craftTeacherHours:R.teacherPracticeHours;
export const isPractitioner=(world,h,id)=>knowsMethod(world,h,id)&&effectiveSkillHours(world,h,id)>=C.practitionerHours;
export const canTeach=(world,h,id)=>knowsMethod(world,h,id)&&effectiveSkillHours(world,h,id)>=teacherPractice(id);
/** How much of a paid lesson hour gets across: the person's own knack plus
 * experience of teaching. Skill at the work itself does not enter. */
export const teachingClarity=(world,h)=>C.clarityMin+C.clarityAptitude*unit(world.seed,Number(h.id.split(':')[1]),95)+C.clarityExperience*(1-powerIn(world)(2,-h.learning.taughtHours/C.clarityHalfHours));
/** One pass over the people: who holds what, per clan, for the daily scheduler. */
export function knowledgeCensus(world){
  const ids=methodsIn(world),blank=()=>Object.fromEntries(ids.map(k=>[k,0])),holders=blank(),lasting=new Map();
  for(const h of world.humans){
    if(h.biology.status!=='alive')continue;
    let clan=lasting.get(h.clanId);if(!clan)lasting.set(h.clanId,clan=blank());
    const young=(ageYears(h,world.tick)??30)<C.holderAge;
    for(const id of ids)if(h.learning.methods[id].learnedDay!==null){holders[id]++;if(young)clan[id]++;}
  }
  return {holders,lasting:(clanId,id)=>lasting.get(clanId)?.[id]??0};
}
/** One person's own position on learning a method, separate from whether a teacher
 * has time today. Nobody has to learn everything; a method few people hold is
 * worth learning even for someone not drawn to it. */
export function learningView(world,h,id,holders=lastingHolders(world,h.clanId,id)){
  const m=h.learning.methods[id],interest=methodInterest(world,h,id),no=reason=>({willing:false,interest,holders,reason});
  if(m.learnedDay!==null)return no('Knows it');
  const missing=METHODS[id].requires.find(k=>!knowsMethod(world,h,k));
  if(missing)return no('Needs '+METHODS[missing].label.toLowerCase()+' first');
  if(beliefIn(world,h,id)<=C.doubt)return no('Doubts it is worth doing');
  if(m.instructionHours>0)return {willing:true,interest,holders,reason:'Wants to finish learning it'};
  if(interest>=C.interestThreshold)return {willing:true,interest,holders,reason:'Interested'};
  if(holders<C.safeHolders)return {willing:true,interest,holders,reason:'Few people know it'};
  return no('Leaves it to others');
}
/** Days between lessons someone is happy with: every day if keen, else fewer. */
export const lessonGapDays=interest=>1+Math.floor((1-interest)*C.maxLessonGapDays);

export function validLearning(h,world){
  if(!world.regionalKnowledge)return h.learning===undefined;
  const day=world.ecology.day,k=h.learning,s=k?.study;
  if(!k||!s||!k.methods||Object.keys(k.methods).length!==methodsIn(world).length||!(k.lastLessonDay===null||dayValid(k.lastLessonDay,day)))return false;
  if(!['plantDays','seedDays','seedSeasonMask'].every(p=>Number.isSafeInteger(s[p])&&s[p]>=0&&s[p]<=255)||s.seedSeasonMask>7||s.seedDays>s.plantDays||!['plantHours','seedHours'].every(p=>nonneg(s[p])&&s[p]<=255)||s.seedHours>s.plantHours+1e-8)return false;
  for(const p of ['Plant','Seed']){
    const first=s['first'+p+'Day'],last=s['last'+p+'Day'],n=s[p.toLowerCase()+'Days'];
    if(n===0?(first!==null||last!==null):(!dayValid(first,day)||!dayValid(last,day)||last<first||n>last-first+1))return false;
  }
  if(world.regionalLearning?(!Number.isSafeInteger(s.rootDays)||s.rootDays<0||s.rootDays>s.plantDays||!nonneg(s.rootHours)||s.rootHours>s.plantHours+1e-8||(s.rootDays===0?s.lastRootDay!==null:!dayValid(s.lastRootDay,day))):s.rootDays!==undefined)return false;
  if(world.regionalLearning?!nonneg(k.taughtHours)||!validField(k.field,day)||!k.beliefs||!Object.entries(k.beliefs).every(([id,b])=>EXPERIMENTS[id]&&b&&Number.isFinite(b.view)&&Math.abs(b.view)<=1&&dayValid(b.day,day)):['taughtHours','field','beliefs'].some(p=>k[p]!==undefined))return false;
  let pending=0;
  for(const id of methodsIn(world)){
    const m=k.methods[id];
    if(!m||!dayValid(m.practiceDay,day)||!nonneg(m.practiceHours)||m.practiceHours>R.skillCapHours||!nonneg(m.pendingHours)||m.pendingHours>8||!nonneg(m.instructionHours)||m.instructionHours>R.requiredInstructionHours/(world.regionalLearning?C.clarityMin:1)+1e-8)return false;
    if(m.practiceDay===day)pending+=m.pendingHours;
    const g2=world.regionalLearning,progress=g2?m.lessonProgress:m.instructionHours;
    if(g2?!nonneg(progress)||progress>R.requiredInstructionHours||progress>m.instructionHours*CLARITY_MAX+1e-8||progress<m.instructionHours*C.clarityMin-1e-8||!nonneg(m.workedHours)||m.practiceHours+m.pendingHours>m.workedHours+1e-6:m.lessonProgress!==undefined||m.workedHours!==undefined)return false;
    if(m.learnedDay===null){if(m.source!==null||m.teacherId!==null||progress>=R.requiredInstructionHours)return false;}
    else if(!dayValid(m.learnedDay,day)||!['experiment','instruction'].includes(m.source)||m.source==='experiment'&&m.teacherId!==null||m.source==='instruction'&&(!/^human:[1-9]\d*$/.test(m.teacherId??'')||m.teacherId===h.id||progress!==R.requiredInstructionHours))return false;
  }
  return pending<=h.subsistence.workHours+1e-8;
}
export function validKnowledge(world){
  const k=world.knowledge;if(!world.regionalKnowledge)return k===null;
  const methods=methodsIn(world),credit=world.regionalLearning?CLARITY_MAX:1,apart=!!world.valleys?.list.length;
  const day=world.ecology.day,integer=x=>Number.isSafeInteger(x)&&x>=0;
  if(!k||k.day!==day||!integer(k.trialsStarted)||!integer(k.trialsFailed)||!nonneg(k.instructionHours)||!['discoveries','transmissions'].every(p=>k[p]&&Object.keys(k[p]).length===methods.length&&methods.every(id=>integer(k[p][id]))))return false;
  const t=k.trial,p=world.ecology.patches[0];
  if(k.trialsStarted!==k.trialsFailed+k.discoveries.cultivation+(t?1:0)||!world.regionalLearning&&k.discoveries['woven-storage']>world.ecology.farming.bins||!apart&&methods.reduce((n,id)=>n+k.transmissions[id],0)*R.requiredInstructionHours>k.instructionHours*credit+1e-8)return false;
  if(world.regionalLearning?!validCraftTrials(world):['sowingTrial','pitTrial','tendingTrial','tended','craftTrials','history'].some(p=>k[p]!==undefined))return false;
  if(t&&(!(t.actorId===null||world.humans.some(h=>h.id===t.actorId&&h.biology.status==='alive'&&h.learning.methods.cultivation.learnedDay===null))||!dayValid(t.sownDay,day)||t.sownDay!==world.ecology.farming.sownDay||Math.abs(p.farmM2-R.trialAreaM2)>1e-8||!nonneg(t.plantedKg)||t.plantedKg!==R.trialAreaM2*.004||!nonneg(t.harvestedKg)||!integer(t.observations)||t.observations>R.trialObservations||!(t.lastObservedDay===null||dayValid(t.lastObservedDay,day)&&t.lastObservedDay>=t.sownDay)||!nonneg(t.maxBiomassKg)||t.maxBiomassKg<t.plantedKg||t.harvestedKg>world.agriculture.harvestedKg+1e-8||(t.observations===0)!==(t.lastObservedDay===null)||t.observations>0&&t.lastObservedDay<t.sownDay+t.observations*R.trialObservationInterval))return false;
  return apart||validLearningTotals(world,[k]);
}
/** Nobody knows more than was discovered or taught somewhere. People carry what they
 * know between camps, so with several camps this holds for all of them together. */
export function validLearningTotals(world,camps){
  const methods=methodsIn(world),credit=world.regionalLearning?CLARITY_MAX:1,total=f=>camps.reduce((n,k)=>n+f(k),0),taught=total(k=>k.instructionHours),slack=1e-8+1e-10*taught; // adding many hours in another order rounds differently
  if(methods.reduce((n,id)=>n+total(k=>k.transmissions[id]),0)*R.requiredInstructionHours>taught*credit+slack)return false;
  const counts=Object.fromEntries(methods.map(id=>[id,{experiment:0,instruction:0}]));
  let hours=0;
  for(const h of world.humans)for(const id of methods){const m=h.learning.methods[id];if(m.source)counts[id][m.source]++;hours+=m.instructionHours;}
  return methods.every(id=>counts[id].experiment<=total(k=>k.discoveries[id])&&counts[id].instruction<=total(k=>k.transmissions[id]))&&hours<=taught+slack;
}
const VERDICTS=['worked','no-benefit','inconclusive','abandoned'];
function validCraftTrials(world){
  const k=world.knowledge,f=world.ecology.farming,day=world.ecology.day,c=k.craftTrials,count=x=>Number.isSafeInteger(x)&&x>=0;
  const actor=(t,id)=>t.actorId===null||world.humans.some(h=>h.id===t.actorId&&h.biology.status==='alive'&&h.learning.methods[id].learnedDay===null);
  if(!c||Object.keys(c).length!==Object.keys(EXPERIMENTS).length)return false;
  for(const id of Object.keys(EXPERIMENTS)){
    const t=k[EXPERIMENTS[id]],n=c[id];
    if(t===undefined||!n||!['started','failed','inconclusive','abandoned'].every(p=>count(n[p]))||n.started!==n.failed+n.inconclusive+n.abandoned+k.discoveries[id]+(t?1:0)||t&&!actor(t,id))return false;
    if(!(n.last===null||VERDICTS.includes(n.last.verdict)&&dayValid(n.last.day,day)&&(n.last.ratio===null||nonneg(n.last.ratio))))return false;
  }
  if(!k.history||!methodsIn(world).every(id=>{const x=k.history[id];return x&&(x.firstDay===null?x.lostDay===null&&x.timesLost===0:dayValid(x.firstDay,day)&&(x.lostDay===null||dayValid(x.lostDay,day)&&x.timesLost>0))&&count(x.timesLost);}))return false;
  const known=world.ecology.knownPatches,g=k.tendingTrial,s=k.sowingTrial,p=k.pitTrial;
  if(!k.tended||!Object.entries(k.tended).every(([id,d])=>known.includes(id)&&dayValid(d,day)))return false;
  if(g&&(!known.includes(g.patchId)||!known.includes(g.controlId)||g.patchId===g.controlId||typeof g.clearing!=='boolean'||!dayValid(g.startDay,day)||!(g.lastLookDay===null||dayValid(g.lastLookDay,day)&&g.lastLookDay>=g.startDay)||!count(g.year)||g.year>Math.floor(day/365)+1||!count(g.looks)||g.looks>C.tendLooks||!count(g.years)||g.years>=C.tendTrialYears||g.looks+g.years>0&&g.lastLookDay===null||!['tendedTraceKg','controlTraceKg','tendedSeen','controlSeen'].every(x=>nonneg(g[x]))))return false;
  if(s&&(!dayValid(s.startDay,day)||!dayValid(s.sownDay,day)||s.sownDay<s.startDay||f.sownDay!==null&&f.sownDay<s.sownDay||!count(s.seasons)||s.seasons>C.closeTrialSeasons||!count(s.looks)||s.looks>C.closeLooks||!(s.lastLookDay===null?s.looks===0:dayValid(s.lastLookDay,day))||typeof s.counted!=='boolean'))return false;
  return !p||dayValid(p.dugDay,day)&&count(p.looks)&&p.looks<C.pitLooks&&(p.lastLookDay===null?p.looks===0:dayValid(p.lastLookDay,day)&&p.lastLookDay>=p.dugDay+C.pitLookGapDays)&&['openKgDays','openLostKg','pitKgDays','pitLostKg','openSeen','pitSeen'].every(x=>nonneg(p[x]))&&p.openLostKg<=p.openKgDays&&p.pitLostKg<=p.pitKgDays;
}
export function knowledgeReport(world){
  if(!world.regionalKnowledge)return null;
  const holders=Object.fromEntries(methodsIn(world).map(id=>[id,0]));
  for(const h of world.humans)for(const id of methodsIn(world))if(h.biology.status==='alive'&&h.learning.methods[id].learnedDay!==null)holders[id]++;
  return {holders,discoveries:world.knowledge.discoveries,transmissions:world.knowledge.transmissions,trial:world.knowledge.trial,trialsFailed:world.knowledge.trialsFailed,instructionHours:world.knowledge.instructionHours};
}
/** Whether a finished experiment by this person really stands behind a claim. Reads
 * only the physical record of paid visits and what the person saw; today's visit
 * must be the last one. Returns the seen ratio, or null when anything is missing. */
export function experimentEvidence(world,h,id){
  const t=EXPERIMENTS[id]&&runningExperiment(world,id),day=world.ecology.day;
  if(!t||t.actorId!==h?.id||t.lastLookDay!==day||!(h.subsistence.workHours>0))return null;
  if(id==='close-sowing'){
    const m=fieldMemory(world,h);
    return t.seasons>=C.closeTrialSeasons&&t.counted&&t.looks>=C.closeLooks&&m.closeN>0&&m.ordinaryMean>0?m.closeMean/m.ordinaryMean:null;
  }
  if(id==='root-pit')return t.looks>=C.pitLooks&&world.ecology.farming.pits>0&&t.openSeen>0?t.pitSeen/t.openSeen:null;
  return !t.clearing&&t.years>=C.tendTrialYears-1&&t.looks>=C.tendLooks&&t.controlSeen>0?t.tendedSeen/t.controlSeen:null;
}
/** What the person concludes. Honest noise means this can be wrong either way. */
export function verdictFor(id,ratio){
  if(ratio===null||!Number.isFinite(ratio))return 'inconclusive';
  if(id==='root-pit')return ratio<=C.pitLossRatio?'worked':ratio>=C.pitNoGainRatio?'no-benefit':'inconclusive';
  return ratio>=(id==='close-sowing'?C.closeYieldRatio:C.tendGrowthRatio)?'worked':ratio<=1?'no-benefit':'inconclusive';
}
/** Read-only community overview for the inspector. The four counts are different
 * things and each is contained in the one before: who knows a method, who has the
 * practice to do it reliably, who could teach it, and who could give a lesson
 * today (free: supplied by the caller, who knows about time and place). */
export function methodOverview(world,free=()=>true){
  if(!world.regionalKnowledge)return [];
  const alive=world.humans.filter(h=>h.biology.status==='alive'),k=world.knowledge;
  return methodsIn(world).map(id=>{
    const row={id,label:METHODS[id].label,requires:METHODS[id].requires,holders:0,practitioners:0,teachers:0,availableTeachers:0,learners:0,
      experiment:!!runningExperiment(world,id),known:k.discoveries[id]>0,history:k.history?.[id]??null,trials:k.craftTrials?.[id]??null};
    for(const h of alive){
      const m=h.learning.methods[id];
      if(m.learnedDay===null){if(m.instructionHours>0)row.learners++;continue;}
      row.holders++;
      if(isPractitioner(world,h,id))row.practitioners++;
      if(canTeach(world,h,id)){row.teachers++;if(free(h))row.availableTeachers++;}
    }
    return row;
  });
}
/** Daily note of when a method first appeared here and when its last holder died. */
export function recordKnowledgeHistory(world,holders){
  for(const [id,x] of Object.entries(world.knowledge.history)){
    if(holders[id]>0){x.firstDay??=world.ecology.day;x.lostDay=null;}
    else if(x.firstDay!==null&&x.lostDay===null){x.lostDay=world.ecology.day;x.timesLost++;}
  }
}
