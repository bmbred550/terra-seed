/** Phase G1: compact individual knowledge and separate task-specific practical skill.
 * No calendar unlock or global competence. Stable IDs extend incrementally. */
import {METHODS,CRAFT_RULES as C,methodIds} from './methods.mjs';
import {FARM_RULES} from './farm-state.mjs';
import {unit} from './environment.mjs';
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
const R=LEARNING_RULES,nonneg=x=>Number.isFinite(x)&&x>=0,dayValid=(x,day)=>Number.isSafeInteger(x)&&x>=0&&x<=day;
const methodRecord=day=>({learnedDay:null,source:null,teacherId:null,instructionHours:0,practiceHours:0,pendingHours:0,practiceDay:day});
export function initialLearning(day=0,expanded=false){
  return {methods:Object.fromEntries(methodIds(expanded).map(k=>[k,methodRecord(day)])),study:{...(expanded?{rootDays:0,rootHours:0,lastRootDay:null}:{}),plantDays:0,plantHours:0,seedDays:0,seedHours:0,seedSeasonMask:0,firstPlantDay:null,lastPlantDay:null,firstSeedDay:null,lastSeedDay:null},lastLessonDay:null};
}
/** Where each G2 experiment is recorded while it runs. */
export const EXPERIMENTS=Object.freeze({'close-sowing':'sowingTrial','root-pit':'pitTrial','wild-tending':'tendingTrial'});
export const runningExperiment=(world,id)=>id==='cultivation'?world.knowledge.trial:world.knowledge[EXPERIMENTS[id]]??null;
const zeroCounts=expanded=>Object.fromEntries(methodIds(expanded).map(k=>[k,0]));
export function initialKnowledge(expanded=false){return {day:0,trial:null,trialsStarted:0,trialsFailed:0,discoveries:zeroCounts(expanded),transmissions:zeroCounts(expanded),instructionHours:0,
  ...(expanded?{sowingTrial:null,lastSowingFailDay:null,pitTrial:null,tendingTrial:null,tended:{},craftTrials:Object.fromEntries(Object.keys(EXPERIMENTS).map(k=>[k,{started:0,failed:0}]))}:{})};}
export function knowsMethod(world,h,id){
  if(!world.regionalKnowledge||h?.biology?.status!=='alive'||!methodsIn(world).includes(id))return false;
  const m=h.learning?.methods[id];return !!m&&m.learnedDay!==null&&m.learnedDay<world.ecology.day;
}
export function effectiveSkillHours(world,h,id){
  if(!world.regionalKnowledge||!h?.learning||!methodsIn(world).includes(id))return 0;
  const m=h.learning.methods[id],day=Math.min(world.ecology.day,h.biology.death?Math.floor(h.biology.death.tick/345600):world.ecology.day),elapsed=Math.max(0,day-m.practiceDay);
  return Math.min(R.skillCapHours,(m.practiceHours+(elapsed?m.pendingHours:0))*2**(-elapsed/R.skillLossHalfDays));
}
export const skillProficiency=(world,h,id)=>1-2**(-effectiveSkillHours(world,h,id)/R.skillHalfHours);
export const skillFactor=(world,h,id)=>world.regionalKnowledge?1+R.skillBonus*skillProficiency(world,h,id):1;
/** Called only by committed production transactions; same-day credits are pending. */
export function recordSkillPractice(world,h,id,hours){
  if(!world.regionalKnowledge||h.biology.status!=='alive'||!methodsIn(world).includes(id)||!Number.isFinite(hours)||hours<=0)return 0;
  const day=world.ecology.day,m=h.learning.methods[id],already=methodsIn(world).reduce((n,k)=>n+(h.learning.methods[k].practiceDay===day?h.learning.methods[k].pendingHours:0),0);
  const credit=Math.max(0,Math.min(hours,8-already,h.subsistence.workHours-already));
  if(!credit)return 0;
  if(m.practiceDay!==day){m.practiceHours=effectiveSkillHours(world,h,id);m.pendingHours=0;m.practiceDay=day;}
  m.pendingHours+=credit;return credit;
}
/** Positive actual plant harvest plus paid work, not proximity to a tile label.
 * Bounded evidence counters; a failed excursion never supplies evidence. */
export function recordPlantStudy(world,h,kind,hours,kg){
  if(!world.regionalKnowledge||!['seed','root'].includes(kind)||kg<=0||hours<=0)return;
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
  // Someone who has worked a field through at least one finished season.
  if(id==='close-sowing')return effectiveSkillHours(world,h,'cultivation')>=C.closePracticeHours&&world.ecology.farming.ordinaryAreaM2>=C.closeBaselineM2&&
    (world.knowledge.lastSowingFailDay===null||world.ecology.day-world.knowledge.lastSowingFailDay>=C.closeRetryDays);
  // Someone who has dug many roots and has lost part of them in the open stash.
  if(id==='root-pit')return s.rootDays>=C.pitStudyDays&&s.rootHours>=C.pitStudyHours;
  // Someone who has gathered in the same places for years.
  if(id==='wild-tending')return s.plantDays>=C.tendStudyDays&&s.firstPlantDay!==null&&day-s.firstPlantDay>=C.tendStudySpan;
  return false;
}
/** Seed used per m² by this person today. More seed is real seed, not a bonus. */
export const sowsClosely=(world,h)=>!!world.regionalLearning&&(world.knowledge.sowingTrial?.actorId!=null&&world.knowledge.sowingTrial.sownDay===world.ecology.farming.sownDay||knowsMethod(world,h,'close-sowing'));
export const sowingKgM2=(world,h)=>h&&sowsClosely(world,h)?C.closeSeedKgM2:FARM_RULES.seedKgM2;

/** Stable personal pull toward one kind of work, from seed and identity only. It
 * affects who tries things and who asks for lessons, never how well they work. */
export const methodInterest=(world,h,id)=>unit(world.seed,Number(h.id.split(':')[1]),80+EXPANDED_METHODS.indexOf(id));
/** Living people in one clan who know a method and are likely to keep it for a while. */
export const lastingHolders=(world,clanId,id)=>world.humans.filter(h=>h.clanId===clanId&&h.biology.status==='alive'&&h.learning.methods[id].learnedDay!==null&&(ageYears(h,world.tick)??30)<C.holderAge).length;
export const canTeach=(world,h,id)=>knowsMethod(world,h,id)&&effectiveSkillHours(world,h,id)>=R.teacherPracticeHours;
/** One person's own position on learning a method, separate from whether a teacher
 * has time today. Nobody has to learn everything; a method few people hold is
 * worth learning even for someone not drawn to it. */
export function learningView(world,h,id,holders=lastingHolders(world,h.clanId,id)){
  const m=h.learning.methods[id],interest=methodInterest(world,h,id),no=reason=>({willing:false,interest,holders,reason});
  if(m.learnedDay!==null)return no('Knows it');
  const missing=METHODS[id].requires.find(k=>!knowsMethod(world,h,k));
  if(missing)return no('Needs '+METHODS[missing].label.toLowerCase()+' first');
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
  let pending=0;
  for(const id of methodsIn(world)){
    const m=k.methods[id];
    if(!m||!dayValid(m.practiceDay,day)||!nonneg(m.practiceHours)||m.practiceHours>R.skillCapHours||!nonneg(m.pendingHours)||m.pendingHours>8||!nonneg(m.instructionHours)||m.instructionHours>R.requiredInstructionHours)return false;
    if(m.practiceDay===day)pending+=m.pendingHours;
    if(m.learnedDay===null){if(m.source!==null||m.teacherId!==null||m.instructionHours>=R.requiredInstructionHours)return false;}
    else if(!dayValid(m.learnedDay,day)||!['experiment','instruction'].includes(m.source)||m.source==='experiment'&&m.teacherId!==null||m.source==='instruction'&&(!/^human:[1-9]\d*$/.test(m.teacherId??'')||m.teacherId===h.id||m.instructionHours!==R.requiredInstructionHours))return false;
  }
  return pending<=h.subsistence.workHours+1e-8;
}
export function validKnowledge(world){
  const k=world.knowledge;if(!world.regionalKnowledge)return k===null;
  const methods=methodsIn(world),credit=world.regionalLearning?1+C.teacherBonus:1;
  const day=world.ecology.day,integer=x=>Number.isSafeInteger(x)&&x>=0;
  if(!k||k.day!==day||!integer(k.trialsStarted)||!integer(k.trialsFailed)||!nonneg(k.instructionHours)||!['discoveries','transmissions'].every(p=>k[p]&&Object.keys(k[p]).length===methods.length&&methods.every(id=>integer(k[p][id]))))return false;
  const t=k.trial,p=world.ecology.patches[0];
  if(k.trialsStarted!==k.trialsFailed+k.discoveries.cultivation+(t?1:0)||!world.regionalLearning&&k.discoveries['woven-storage']>world.ecology.farming.bins||methods.reduce((n,id)=>n+k.transmissions[id],0)*R.requiredInstructionHours>k.instructionHours*credit+1e-8)return false;
  if(world.regionalLearning?!validCraftTrials(world):['sowingTrial','lastSowingFailDay','pitTrial','tendingTrial','tended','craftTrials'].some(p=>k[p]!==undefined))return false;
  if(t&&(!(t.actorId===null||world.humans.some(h=>h.id===t.actorId&&h.biology.status==='alive'&&h.learning.methods.cultivation.learnedDay===null))||!dayValid(t.sownDay,day)||t.sownDay!==world.ecology.farming.sownDay||Math.abs(p.farmM2-R.trialAreaM2)>1e-8||!nonneg(t.plantedKg)||t.plantedKg!==R.trialAreaM2*.004||!nonneg(t.harvestedKg)||!integer(t.observations)||t.observations>R.trialObservations||!(t.lastObservedDay===null||dayValid(t.lastObservedDay,day)&&t.lastObservedDay>=t.sownDay)||!nonneg(t.maxBiomassKg)||t.maxBiomassKg<t.plantedKg||t.harvestedKg>world.agriculture.harvestedKg+1e-8||(t.observations===0)!==(t.lastObservedDay===null)||t.observations>0&&t.lastObservedDay<t.sownDay+t.observations*R.trialObservationInterval))return false;
  const counts=Object.fromEntries(methods.map(id=>[id,{experiment:0,instruction:0}]));
  let hours=0;
  for(const h of world.humans)for(const id of methods){const m=h.learning.methods[id];if(m.source)counts[id][m.source]++;hours+=m.instructionHours;}
  return methods.every(id=>counts[id].experiment<=k.discoveries[id]&&counts[id].instruction<=k.transmissions[id])&&hours<=k.instructionHours*credit+1e-8;
}
function validCraftTrials(world){
  const k=world.knowledge,f=world.ecology.farming,day=world.ecology.day,c=k.craftTrials,count=x=>Number.isSafeInteger(x)&&x>=0;
  const actor=(t,id)=>t.actorId===null||world.humans.some(h=>h.id===t.actorId&&h.biology.status==='alive'&&h.learning.methods[id].learnedDay===null);
  if(!c||Object.keys(c).length!==Object.keys(EXPERIMENTS).length)return false;
  for(const id of Object.keys(EXPERIMENTS)){
    const t=k[EXPERIMENTS[id]];
    if(t===undefined||!c[id]||!count(c[id].started)||!count(c[id].failed)||c[id].started!==c[id].failed+k.discoveries[id]+(t?1:0)||t&&!actor(t,id))return false;
  }
  const known=world.ecology.knownPatches,g=k.tendingTrial;
  if(!k.tended||!Object.entries(k.tended).every(([id,d])=>known.includes(id)&&dayValid(d,day)))return false;
  if(g&&(!known.includes(g.patchId)||!known.includes(g.controlId)||g.patchId===g.controlId||!dayValid(g.startDay,day)||!dayValid(g.lastVisitDay,day)||g.lastVisitDay<g.startDay||!count(g.visits)||g.visits>C.tendVisits||!nonneg(g.tendedKg)||!nonneg(g.controlKg)))return false;
  const s=k.sowingTrial,p=k.pitTrial;
  if(!(k.lastSowingFailDay===null?c['close-sowing'].failed===0:dayValid(k.lastSowingFailDay,day)&&c['close-sowing'].failed>0))return false;
  if(s&&(!dayValid(s.sownDay,day)||f.sownDay!==null&&f.sownDay!==s.sownDay||!nonneg(s.areaBeforeM2)||s.areaBeforeM2<=0||s.areaBeforeM2>f.completedAreaM2+1e-8||!nonneg(s.grownBeforeKg)||s.grownBeforeKg>f.completedHarvestKg+f.cropLostKg+1e-6))return false;
  return !p||dayValid(p.dugDay,day)&&['openKgDays','openLostKg','pitKgDays','pitLostKg'].every(x=>nonneg(p[x]))&&p.openLostKg<=p.openKgDays&&p.pitLostKg<=p.pitKgDays;
}
export function knowledgeReport(world){
  if(!world.regionalKnowledge)return null;
  const holders=Object.fromEntries(methodsIn(world).map(id=>[id,0]));
  for(const h of world.humans)for(const id of methodsIn(world))if(h.biology.status==='alive'&&h.learning.methods[id].learnedDay!==null)holders[id]++;
  return {holders,discoveries:world.knowledge.discoveries,transmissions:world.knowledge.transmissions,trial:world.knowledge.trial,trialsFailed:world.knowledge.trialsFailed,instructionHours:world.knowledge.instructionHours};
}
/** Read-only community overview for the inspector: who holds each method, who
 * could teach it today, who is part way through, and any running experiment. */
export function methodOverview(world){
  if(!world.regionalKnowledge)return [];
  const alive=world.humans.filter(h=>h.biology.status==='alive'),k=world.knowledge;
  return methodsIn(world).map(id=>({id,label:METHODS[id].label,requires:METHODS[id].requires,
    holders:alive.filter(h=>h.learning.methods[id].learnedDay!==null).length,teachers:alive.filter(h=>canTeach(world,h,id)).length,
    learners:alive.filter(h=>h.learning.methods[id].learnedDay===null&&h.learning.methods[id].instructionHours>0).length,
    experiment:!!runningExperiment(world,id),known:k.discoveries[id]>0}));
}
