/** Cost of a simulated day when many people live in many camps rather than one. A
 * four-year-old camp of nine is copied into neighbouring valleys with new
 * identities, so every camp gathers, farms, teaches, cares and decides for itself.
 * It measures cost, not viability. Usage: node scripts/valley-scale.mjs [camps ...] */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {initialPopulation} from '../src/core/population.mjs';
import {initialEpidemiology} from '../src/core/disease.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,community:true,regionalPsychology:!process.argv.includes('--without-psychology'),regionalCulture:!process.argv.includes('--without-psychology')&&!process.argv.includes('--without-culture'),regionalAdvice:!process.argv.includes('--without-psychology')&&!process.argv.includes('--without-culture')&&!process.argv.includes('--without-advice'),lifeEvents:false};
const base=createLivingWorld({...options,sensitivity:{valleys:false}});for(let y=0;y<4;y++)advanceDays(base,365);
function spread(camps){
  const w=structuredClone(base),size=base.humans.length,day=w.ecology.day;w.sensitivity=null;w.population.enabledReproduction=true;
  for(let c=1;c<camps;c++){
    // The ground differs from what the copied camp grew up on; only the cost matters here.
    const id=x=>x&&'human:'+(Number(x.split(':')[1])+c*size),knowledge=structuredClone(base.knowledge);
    for(const k of ['trial','sowingTrial','pitTrial','tendingTrial'])if(knowledge[k])knowledge[k].actorId=id(knowledge[k].actorId);
    const river=base.cells.find(x=>x.river);
    w.valleys.list.push({n:c,firstSeenDay:day,foundedDay:day,source:structuredClone({river:river.river,supplies:river.supplies}),ecology:structuredClone(base.ecology),agriculture:structuredClone(base.agriculture),knowledge});
    for(const h of base.humans){const x=structuredClone(h);x.id=x.name=id(h.id);x.valley=c;if(x.mind){x.mind.raisedWith=Object.fromEntries(Object.keys(x.mind.raisedWith).map(k=>[id(k),true]));x.mind.ties=Object.fromEntries(Object.entries(x.mind.ties).map(([k,t])=>[id(k),{...t,at:c}]));for(const f of Object.values(x.mind.causes))f.id=id(f.id);if(x.mind.heard)x.mind.heard=Object.fromEntries(Object.entries(x.mind.heard).map(([k,t])=>[id(k),{...t,from:id(t.from)}]));}for(const m of Object.values(x.learning.methods))m.teacherId=id(m.teacherId);w.humans.push(x);}
  }
  const p=w.population;w.population={...initialPopulation(w),enabledReproduction:true};w.population.births=0;
  w.epidemiology={...initialEpidemiology(w.seed),day};for(const h of w.humans){h.biology.disease=null;h.immuneHistory.lastContactRecoveryDay=null;}
  return w;
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch}));
for(const camps of process.argv.slice(2).some(Number)?process.argv.slice(2).map(Number).filter(Boolean):[1,11,111,1111]){
  const w=spread(camps),people=w.humans.length;advanceDays(w,1);
  const a=performance.now(),days=5;advanceDays(w,days);const dayMs=(performance.now()-a)/days,json=serialize(w);deserialize(json);
  console.log(JSON.stringify({camps,people,living:w.humans.filter(isAlive).length,valleys:w.valleys.list.length+1,dayMs:+dayMs.toFixed(1),usPerPersonDay:Math.round(1000*dayMs/people),saveKB:Math.round(json.length/1024)}));
}
