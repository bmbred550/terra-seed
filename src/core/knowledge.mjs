import {noteTribeLesson} from './tribes.mjs';
/** G1 local experiments and paid instruction, scheduled once per simulated day.
 * Individual records are authoritative; no clan-wide duplicate unlock. */
import {traceTechnology} from './technology-state.mjs';
import {CRAFT_RULES as C} from './methods.mjs';
import {updateCraftTrials,tryCraftExperiments} from './craft.mjs';
import {LEARNABLE_METHODS,LEARNING_RULES as R,EXPERIMENTS,runningExperiment,methodsIn,knowsMethod,effectiveSkillHours,canTeach,methodInterest,learningView,lessonGapDays,studyReady,teachingClarity,beliefIn,changeBelief,knowledgeCensus,recordKnowledgeHistory} from './knowledge-state.mjs';
import {beginCultivationTrial,observeCultivationTrial,harvestCultivationTrial,weaveStorageTrial,localExperimenter,actualLearningActor} from './agriculture.mjs';
import {workCapacity,travelToCamp,needsFor} from './subsistence.mjs';
import {refuses,taught,withdrawn} from './mind.mjs';
import {learnedAsAdvised,wantsToLearn} from './advice.mjs';
import {isSymptomatic} from './disease-state.mjs';
import {FOOD_TYPES} from './ecology.mjs';

const sortPeople=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const free=(world,h)=>workCapacity(world,h)-h.subsistence.workHours-h.subsistence.travelHours-travelToCamp(world,h);
const local=(world,h)=>localExperimenter(world,h)&&travelToCamp(world,h)<=.02;
/** Could this person give a lesson today: here, well, willing to work, and either
 * already teaching today or with an hour left. Says nothing about being qualified. */
export const freeToTeach=(world,h)=>local(world,h)&&!isSymptomatic(h)&&(h.learning.lastLessonDay===world.ecology.day||free(world,h)>=R.lessonHours+travelToCamp(world,h));
const willingForLesson=(world,h,id,view=learningView(world,h,id))=>view.willing||wantsToLearn(world,h,id)&&view.reason==='Leaves it to others';
/** Both parties independently auto-intent, present, able, in same clan and
 * have time; no same-day lesson chain or instant technical proficiency. */
export function teachMethod(world,teacher,learner,id){
  if(!world.regionalKnowledge||teacher===learner||!actualLearningActor(world,teacher)||!actualLearningActor(world,learner)||!methodsIn(world).includes(id)||!local(world,teacher)||!local(world,learner)||
    teacher.clanId!==learner.clanId||!knowsMethod(world,teacher,id)||!canTeach(world,teacher,id)||
    learner.learning.methods[id].learnedDay!==null||studying(world,learner,id))return false;
  const day=world.ecology.day;
  if(teacher.learning.lastLessonDay===day||learner.learning.lastLessonDay===day)return false;
  const t=travelToCamp(world,teacher),l=travelToCamp(world,learner),m=learner.learning.methods[id];
  if(world.regionalLearning&&!willingForLesson(world,learner,id)||refuses(world,teacher,learner)||refuses(world,learner,teacher))return false;
  // G2: some people explain better, and teaching itself has to be learned. The
  // hours paid and what they were worth are kept apart.
  const g2=!!world.regionalLearning,clarity=g2?teachingClarity(world,teacher):1,done=g2?m.lessonProgress:m.instructionHours,hours=Math.min(R.lessonHours,(R.requiredInstructionHours-done)/clarity);
  if(!(hours>0)||free(world,teacher)<hours+t||free(world,learner)<hours+l)return false;
  teacher.subsistence.workHours+=hours;learner.subsistence.workHours+=hours;
  teacher.subsistence.travelHours+=t;learner.subsistence.travelHours+=l;
  teacher.learning.lastLessonDay=learner.learning.lastLessonDay=day;world.knowledge.instructionHours+=hours;
  if(g2){m.instructionHours+=hours;m.lessonProgress=Math.min(R.requiredInstructionHours,done+hours*clarity);teacher.learning.taughtHours+=hours;}
  else m.instructionHours=Math.min(R.requiredInstructionHours,done+hours);
  const progress=g2?m.lessonProgress:m.instructionHours;
  if(R.requiredInstructionHours-progress<1e-9){
    m[g2?'lessonProgress':'instructionHours']=R.requiredInstructionHours;m.learnedDay=day;m.source='instruction';m.teacherId=teacher.id;world.knowledge.transmissions[id]++;traceTechnology(world,'learned',id,{actor:learner.id,teacher:teacher.id,reason:'Completed existing method lessons',hours:m.instructionHours});
    // Learners take on part of their teacher's opinion, good or bad.
    if(g2&&EXPERIMENTS[id])changeBelief(world,learner,id,C.beliefFromTeacher*(beliefIn(world,teacher,id)-beliefIn(world,learner,id)));
  }
  noteTribeLesson(world,teacher,learner,hours,m.learnedDay===day);
  taught(world,teacher,learner,m.learnedDay===day);if(m.learnedDay===day)learnedAsAdvised(world,learner,id);
  return true;
}
function scheduleLessons(world,people){
  // At most two method passes over local people (no all-pairs relationships).
  const groups=new Map();for(const h of people)if(local(world,h)){if(!groups.has(h.clanId))groups.set(h.clanId,[]);groups.get(h.clanId).push(h);}
  const day=world.ecology.day;
  for(const group of groups.values())for(const id of LEARNABLE_METHODS){
    const teachers=group.filter(h=>knowsMethod(world,h,id)&&effectiveSkillHours(world,h,id)>=R.teacherPracticeHours&&h.learning.lastLessonDay!==day&&free(world,h)>=R.lessonHours+travelToCamp(world,h));
    const learners=group.filter(h=>h.learning.methods[id].learnedDay===null&&h.learning.lastLessonDay!==day&&free(world,h)>=R.lessonHours+travelToCamp(world,h)&&!(world.knowledge.trial?.actorId===h.id&&id==='cultivation'));
    for(let i=0;i<Math.min(teachers.length,learners.length);i++)teachMethod(world,teachers[i],learners[i],id);
  }
}
/** Someone testing a method finds out for themselves rather than taking lessons. */
const studying=(world,h,id)=>runningExperiment(world,id)?.actorId===h.id;
/** G2: each willing learner picks what to learn next: finish what was begun, then
 * whatever the fewest people know, then personal interest. The most practised
 * free teacher takes them. One lesson a day each, as in G1. Teachers wait in one
 * ordered queue per method; time only runs out during a day, so a teacher who
 * reaches the front without time is dropped for good. */
function scheduleChosenLessons(world,people,census){
  const day=world.ecology.day,groups=new Map();
  for(const h of people)if(local(world,h)){if(!groups.has(h.clanId))groups.set(h.clanId,[]);groups.get(h.clanId).push(h);}
  for(const [clanId,group] of groups){
    const hasTime=h=>h.learning.lastLessonDay!==day&&free(world,h)>=R.lessonHours+travelToCamp(world,h);
    const options=methodsIn(world).map(id=>({id,holders:census.lasting(clanId,id),next:0,
      teachers:group.filter(h=>canTeach(world,h,id)&&hasTime(h)).map(h=>({h,s:effectiveSkillHours(world,h,id)})).sort((a,b)=>b.s-a.s||sortPeople(a.h,b.h)).map(t=>t.h)})).filter(o=>o.teachers.length);
    if(!options.length)continue;
    const wishes=[];
    for(const h of group){
      if(!hasTime(h))continue;
      for(const o of options){
        const {id,holders}=o;
        const view=learningView(world,h,id,holders),last=h.learning.lastLessonDay,advised=wantsToLearn(world,h,id);
        if(!willingForLesson(world,h,id,view)||!advised&&last!==null&&day-last<lessonGapDays(view.interest)||studying(world,h,id))continue;
        wishes.push({h,id,option:o,holders,advised,started:h.learning.methods[id].instructionHours>0,interest:view.interest});
      }
    }
    wishes.sort((a,b)=>b.advised-a.advised||b.started-a.started||a.holders-b.holders||b.interest-a.interest||sortPeople(a.h,b.h));
    for(const {h,id,option:o} of wishes){
      while(o.next<o.teachers.length&&!hasTime(o.teachers[o.next]))o.next++;
      if(o.next>=o.teachers.length||!hasTime(h))continue;
      let i=o.next;while(i<o.teachers.length&&(o.teachers[i]===h||!hasTime(o.teachers[i])||refuses(world,h,o.teachers[i])||refuses(world,o.teachers[i],h)))i++;
      const teacher=o.teachers[i];
      if(teacher)teachMethod(world,teacher,h,id);
    }
  }
}
export function abandonKnowledgeTrial(world,h){
  if(world.regionalLearning)for(const id of Object.keys(EXPERIMENTS)){const t=runningExperiment(world,id);if(t?.actorId===h.id)t.actorId=null;}
  if(world.regionalKnowledge&&world.knowledge.trial?.actorId===h.id)world.knowledge.trial.actorId=null;
}
export function updateKnowledge(world){
  if(!world.regionalKnowledge)return;
  const e=world.ecology,k=world.knowledge,day=e.day;if(k.day===day)return;if(k.day!==day-1)throw new Error('Nonconsecutive knowledge day');k.day=day;
  const people=world.humans.filter(h=>localExperimenter(world,h)).sort(sortPeople);
  if(k.trial&&e.farming.sownDay!==k.trial.sownDay){traceTechnology(world,'trial-ended','cultivation',{actor:k.trial.actorId,reason:'Trial field ended without proof'});k.trialsFailed++;k.trial=null;}
  if(k.trial){
    const h=people.find(h=>h.id===k.trial.actorId);
    if(h){observeCultivationTrial(world,h);harvestCultivationTrial(world,h);}
  }
  if(world.regionalLearning)updateCraftTrials(world,new Map(people.map(h=>[h.id,h])));
  const census=world.regionalLearning?knowledgeCensus(world):null;
  if(census)recordKnowledgeHistory(world,census.holders);
  // Discretionary experimentation and lessons only when recent needs were
  // substantially met; the previous day's food is actual, not a promised yield.
  if(!e.lastDay||e.lastDay.energyDemandKcal<=0||e.lastDay.energyIntakeKcal<.95*e.lastDay.energyDemandKcal)return;
  const dailyDemand=world.humans.filter(h=>h.biology.status==='alive').reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0);
  const stock=Object.entries(e.store).reduce((n,[id,kg])=>n+kg*FOOD_TYPES[id].kcal,0);
  if(stock<dailyDemand)return;
  // In G2 the person most drawn to the work tries first, not the lowest identity.
  const keen=id=>world.regionalLearning?people.filter(h=>studyReady(world,h,id)&&!withdrawn(world,h)).map(h=>({h,i:methodInterest(world,h,id)})).sort((a,b)=>b.i-a.i||sortPeople(a.h,b.h)).map(a=>a.h):people;
  // One locally observable crop trial; no independent undiscovered acreage.
  if(!k.trial&&!people.some(h=>knowsMethod(world,h,'cultivation')||h.learning.methods.cultivation.learnedDay===day)){
    for(const h of keen('cultivation')){if(beginCultivationTrial(world,h))break;}
  }
  // Woven container is an independent real-material experiment, not a perk of farming.
  if(!people.some(h=>knowsMethod(world,h,'woven-storage')||h.learning.methods['woven-storage'].learnedDay===day)){
    for(const h of keen('woven-storage')){if(weaveStorageTrial(world,h))break;}
  }
  if(world.regionalLearning){tryCraftExperiments(world,keen,census.holders);scheduleChosenLessons(world,people,census);}
  else scheduleLessons(world,people);
}
