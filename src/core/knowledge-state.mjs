/** Phase G1: compact individual knowledge and separate task-specific practical skill.
 * No calendar unlock or global competence. Stable IDs extend incrementally. */
export const LEARNABLE_METHODS=Object.freeze(['cultivation','woven-storage']);
export const LEARNING_RULES=Object.freeze({
  cultivationStudyDays:12,cultivationStudyHours:12,cultivationStudySpan:60,
  weavingStudyDays:12,weavingStudyHours:24,weavingStudySpan:30,
  trialAreaM2:50,trialObservationHours:.5,trialObservationInterval:21,trialObservations:2,trialYieldRatio:1.25,
  weavingTrialHours:4,weavingRejectKg:1,lessonHours:1,requiredInstructionHours:16,teacherPracticeHours:8,
  skillHalfHours:600,skillLossHalfDays:1825,skillCapHours:2400,skillBonus:.15
});
const R=LEARNING_RULES,nonneg=x=>Number.isFinite(x)&&x>=0,dayValid=(x,day)=>Number.isSafeInteger(x)&&x>=0&&x<=day;
const methodRecord=day=>({learnedDay:null,source:null,teacherId:null,instructionHours:0,practiceHours:0,pendingHours:0,practiceDay:day});
export function initialLearning(day=0){
  return {methods:Object.fromEntries(LEARNABLE_METHODS.map(k=>[k,methodRecord(day)])),study:{plantDays:0,plantHours:0,seedDays:0,seedHours:0,seedSeasonMask:0,firstPlantDay:null,lastPlantDay:null,firstSeedDay:null,lastSeedDay:null},lastLessonDay:null};
}
export function initialKnowledge(){return {day:0,trial:null,trialsStarted:0,trialsFailed:0,discoveries:{cultivation:0,'woven-storage':0},transmissions:{cultivation:0,'woven-storage':0},instructionHours:0};}
export function knowsMethod(world,h,id){
  if(!world.regionalKnowledge||h?.biology?.status!=='alive'||!LEARNABLE_METHODS.includes(id))return false;
  const m=h.learning?.methods[id];return !!m&&m.learnedDay!==null&&m.learnedDay<world.ecology.day;
}
export function effectiveSkillHours(world,h,id){
  if(!world.regionalKnowledge||!h?.learning||!LEARNABLE_METHODS.includes(id))return 0;
  const m=h.learning.methods[id],day=Math.min(world.ecology.day,h.biology.death?Math.floor(h.biology.death.tick/345600):world.ecology.day),elapsed=Math.max(0,day-m.practiceDay);
  return Math.min(R.skillCapHours,(m.practiceHours+(elapsed?m.pendingHours:0))*2**(-elapsed/R.skillLossHalfDays));
}
export const skillProficiency=(world,h,id)=>1-2**(-effectiveSkillHours(world,h,id)/R.skillHalfHours);
export const skillFactor=(world,h,id)=>world.regionalKnowledge?1+R.skillBonus*skillProficiency(world,h,id):1;
/** Called only by committed production transactions; same-day credits are pending. */
export function recordSkillPractice(world,h,id,hours){
  if(!world.regionalKnowledge||h.biology.status!=='alive'||!LEARNABLE_METHODS.includes(id)||!Number.isFinite(hours)||hours<=0)return 0;
  const day=world.ecology.day,m=h.learning.methods[id],already=LEARNABLE_METHODS.reduce((n,k)=>n+(h.learning.methods[k].practiceDay===day?h.learning.methods[k].pendingHours:0),0);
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
  if(kind==='seed'){
    if(s.firstSeedDay===null)s.firstSeedDay=day;
    if(s.lastSeedDay!==day){s.seedDays=Math.min(255,s.seedDays+1);s.lastSeedDay=day;}
    s.seedHours=Math.min(255,s.seedHours+hours);const season=Math.floor((day%365)/122);s.seedSeasonMask|=1<<season;
  }
}
export function studyReady(world,h,id){
  if(!world.regionalKnowledge||!h?.learning||h.biology.status!=='alive')return false;
  const s=h.learning.study,day=world.ecology.day;
  if(h.learning.methods[id]?.learnedDay!==null)return false;
  if(id==='cultivation')return s.seedDays>=R.cultivationStudyDays&&s.seedHours>=R.cultivationStudyHours&&s.firstSeedDay!==null&&day-s.firstSeedDay>=R.cultivationStudySpan&&(s.seedSeasonMask&(s.seedSeasonMask-1))!==0;
  if(id==='woven-storage')return s.plantDays>=R.weavingStudyDays&&s.plantHours>=R.weavingStudyHours&&s.firstPlantDay!==null&&day-s.firstPlantDay>=R.weavingStudySpan;
  return false;
}
export function validLearning(h,world){
  if(!world.regionalKnowledge)return h.learning===undefined;
  const day=world.ecology.day,k=h.learning,s=k?.study;
  if(!k||!s||!k.methods||Object.keys(k.methods).length!==LEARNABLE_METHODS.length||!(k.lastLessonDay===null||dayValid(k.lastLessonDay,day)))return false;
  if(!['plantDays','seedDays','seedSeasonMask'].every(p=>Number.isSafeInteger(s[p])&&s[p]>=0&&s[p]<=255)||s.seedSeasonMask>7||s.seedDays>s.plantDays||!['plantHours','seedHours'].every(p=>nonneg(s[p])&&s[p]<=255)||s.seedHours>s.plantHours+1e-8)return false;
  for(const p of ['Plant','Seed']){
    const first=s['first'+p+'Day'],last=s['last'+p+'Day'],n=s[p.toLowerCase()+'Days'];
    if(n===0?(first!==null||last!==null):(!dayValid(first,day)||!dayValid(last,day)||last<first||n>last-first+1))return false;
  }
  let pending=0;
  for(const id of LEARNABLE_METHODS){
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
  const day=world.ecology.day,integer=x=>Number.isSafeInteger(x)&&x>=0;
  if(!k||k.day!==day||!integer(k.trialsStarted)||!integer(k.trialsFailed)||!nonneg(k.instructionHours)||!['discoveries','transmissions'].every(p=>k[p]&&LEARNABLE_METHODS.every(id=>integer(k[p][id]))))return false;
  const t=k.trial,p=world.ecology.patches[0];
  if(k.trialsStarted!==k.trialsFailed+k.discoveries.cultivation+(t?1:0)||k.discoveries['woven-storage']>world.ecology.farming.bins||LEARNABLE_METHODS.reduce((n,id)=>n+k.transmissions[id],0)*R.requiredInstructionHours>k.instructionHours+1e-8)return false;
  if(t&&(!(t.actorId===null||world.humans.some(h=>h.id===t.actorId&&h.biology.status==='alive'&&h.learning.methods.cultivation.learnedDay===null))||!dayValid(t.sownDay,day)||t.sownDay!==world.ecology.farming.sownDay||Math.abs(p.farmM2-R.trialAreaM2)>1e-8||!nonneg(t.plantedKg)||t.plantedKg!==R.trialAreaM2*.004||!nonneg(t.harvestedKg)||!integer(t.observations)||t.observations>R.trialObservations||!(t.lastObservedDay===null||dayValid(t.lastObservedDay,day)&&t.lastObservedDay>=t.sownDay)||!nonneg(t.maxBiomassKg)||t.maxBiomassKg<t.plantedKg||t.harvestedKg>world.agriculture.harvestedKg+1e-8||(t.observations===0)!==(t.lastObservedDay===null)||t.observations>0&&t.lastObservedDay<t.sownDay+t.observations*R.trialObservationInterval))return false;
  const counts=Object.fromEntries(LEARNABLE_METHODS.map(id=>[id,{experiment:0,instruction:0}]));
  let hours=0;
  for(const h of world.humans)for(const id of LEARNABLE_METHODS){const m=h.learning.methods[id];if(m.source)counts[id][m.source]++;hours+=m.instructionHours;}
  return LEARNABLE_METHODS.every(id=>counts[id].experiment<=k.discoveries[id]&&counts[id].instruction<=k.transmissions[id])&&hours<=k.instructionHours+1e-8;
}
export function knowledgeReport(world){
  if(!world.regionalKnowledge)return null;
  const holders=Object.fromEntries(LEARNABLE_METHODS.map(id=>[id,0]));
  for(const h of world.humans)for(const id of LEARNABLE_METHODS)if(h.biology.status==='alive'&&h.learning.methods[id].learnedDay!==null)holders[id]++;
  return {holders,discoveries:world.knowledge.discoveries,transmissions:world.knowledge.transmissions,trial:world.knowledge.trial,trialsFailed:world.knowledge.trialsFailed,instructionHours:world.knowledge.instructionHours};
}
