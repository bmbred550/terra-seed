/** G1 local experiments and paid instruction, scheduled once per simulated day.
 * Individual records are authoritative; no clan-wide duplicate unlock. */
import {LEARNABLE_METHODS,LEARNING_RULES as R,knowsMethod,studyReady,effectiveSkillHours} from './knowledge-state.mjs';
import {beginCultivationTrial,observeCultivationTrial,harvestCultivationTrial,weaveStorageTrial,localExperimenter,actualLearningActor} from './agriculture.mjs';
import {workCapacity,travelToCamp,needsFor} from './subsistence.mjs';
import {FOOD_TYPES} from './ecology.mjs';

const sortPeople=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const free=(world,h)=>workCapacity(world,h)-h.subsistence.workHours-h.subsistence.travelHours-travelToCamp(world,h);
const local=(world,h)=>localExperimenter(world,h)&&travelToCamp(world,h)<=.02;
/** Both parties independently auto-intent, present, able, in same clan and
 * have time; no same-day lesson chain or instant technical proficiency. */
export function teachMethod(world,teacher,learner,id){
  if(!world.regionalKnowledge||teacher===learner||!actualLearningActor(world,teacher)||!actualLearningActor(world,learner)||!LEARNABLE_METHODS.includes(id)||!local(world,teacher)||!local(world,learner)||
    teacher.clanId!==learner.clanId||!knowsMethod(world,teacher,id)||effectiveSkillHours(world,teacher,id)<R.teacherPracticeHours||
    learner.learning.methods[id].learnedDay!==null||world.knowledge.trial?.actorId===learner.id&&id==='cultivation')return false;
  const day=world.ecology.day;
  if(teacher.learning.lastLessonDay===day||learner.learning.lastLessonDay===day)return false;
  const t=travelToCamp(world,teacher),l=travelToCamp(world,learner),m=learner.learning.methods[id],hours=Math.min(R.lessonHours,R.requiredInstructionHours-m.instructionHours);
  if(hours<=0||free(world,teacher)<hours+t||free(world,learner)<hours+l)return false;
  teacher.subsistence.workHours+=hours;learner.subsistence.workHours+=hours;
  teacher.subsistence.travelHours+=t;learner.subsistence.travelHours+=l;
  teacher.learning.lastLessonDay=learner.learning.lastLessonDay=day;m.instructionHours+=hours;world.knowledge.instructionHours+=hours;
  if(m.instructionHours>=R.requiredInstructionHours){m.learnedDay=day;m.source='instruction';m.teacherId=teacher.id;world.knowledge.transmissions[id]++;}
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
export function abandonKnowledgeTrial(world,h){
  if(world.regionalKnowledge&&world.knowledge.trial?.actorId===h.id)world.knowledge.trial.actorId=null;
}
export function updateKnowledge(world){
  if(!world.regionalKnowledge)return;
  const e=world.ecology,k=world.knowledge,day=e.day;if(k.day===day)return;if(k.day!==day-1)throw new Error('Nonconsecutive knowledge day');k.day=day;
  const people=world.humans.filter(h=>localExperimenter(world,h)).sort(sortPeople),p=e.patches[0];
  if(k.trial&&e.farming.sownDay!==k.trial.sownDay){k.trialsFailed++;k.trial=null;}
  if(k.trial){
    const h=people.find(h=>h.id===k.trial.actorId);
    if(h){observeCultivationTrial(world,h);harvestCultivationTrial(world,h);}
  }
  // Discretionary experimentation and lessons only when recent needs were
  // substantially met; the previous day's food is actual, not a promised yield.
  if(!e.lastDay||e.lastDay.energyDemandKcal<=0||e.lastDay.energyIntakeKcal<.95*e.lastDay.energyDemandKcal)return;
  const dailyDemand=world.humans.filter(h=>h.biology.status==='alive').reduce((n,h)=>n+needsFor(h,world.tick).energyKcal,0);
  const stock=Object.entries(e.store).reduce((n,[id,kg])=>n+kg*FOOD_TYPES[id].kcal,0);
  if(stock<dailyDemand)return;
  // One locally observable crop trial; no independent undiscovered acreage.
  if(!k.trial&&!people.some(h=>knowsMethod(world,h,'cultivation')||h.learning.methods.cultivation.learnedDay===day)){
    for(const h of people){if(beginCultivationTrial(world,h))break;}
  }
  // Woven container is an independent real-material experiment, not a perk of farming.
  if(!people.some(h=>knowsMethod(world,h,'woven-storage')||h.learning.methods['woven-storage'].learnedDay===day)){
    for(const h of people){if(weaveStorageTrial(world,h))break;}
  }
  scheduleLessons(world,people);
}
