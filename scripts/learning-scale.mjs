/** Throughput of a day with real gathering, farming, crafts, lessons, child care,
 * illness and household decisions at 100, 1,000 and 10,000 people. A synthetic
 * crowd: food, bins and skills are set up by the fixture, one camp serves all, and
 * the land could not feed them for long. It measures cost, not viability.
 * Usage: node scripts/learning-scale.mjs [count] */
import {createLivingWorld,expandWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {initialPopulation,initialDemography} from '../src/core/population.mjs';
import {initialOutlook} from '../src/core/household.mjs';
import {initialLearning,methodsIn} from '../src/core/knowledge-state.mjs';
import {initialAdaptation} from '../src/core/adaptation.mjs';
import {initialImmuneHistory} from '../src/core/disease-state.mjs';
import {initialBiology,initialNutrition,isAlive} from '../src/core/biology.mjs';
import {initialNeeds} from '../src/core/survival.mjs';
import {initialSubsistence} from '../src/core/subsistence.mjs';
import {ecologyTotals} from '../src/core/ecology.mjs';
import {FARM_RULES} from '../src/core/farm-state.mjs';
import {validCenter} from '../src/core/grid.mjs';
import {unit} from '../src/core/environment.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,reproduction:true,outbreakExperiment:true};
/** CLAN people share one clan; 25 is a set of households, count is the worst case. */
function crowd(count,startDay,CLAN){
  const w=createLivingWorld(options),spots=[];
  while(w.ecology.day<startDay)advanceDays(w,Math.min(365,startDay-w.ecology.day));
  if(count>5000)expandWorld(w,64,64); // standing room only
  for(let i=0;spots.length<count*1.3&&i<220;i++)for(let j=0;j<220;j++){const p={x:.15+i*.29,z:.15+j*.29};if(validCenter(w,p,.135))spots.push(p);}
  spots.sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z);if(spots.length<count)throw Error('No room for '+count);
  w.clans=Array.from({length:Math.ceil(count/CLAN)},(_,i)=>({id:'clan:'+(i+1),name:'Clan '+(i+1)}));
  const day=w.ecology.day,methods=methodsIn(w);
  w.humans=Array.from({length:count},(_,i)=>{
    const id='human:'+(i+1),clan=Math.floor(i/CLAN),place=i%25,base=Math.floor(i/25)*25,adult=place<15,age=adult?18+place*3.4+unit(1,i)*3:(place-15)*1.7+unit(1,i);
    // Two parents from the same clan for every child; adults hold a spread of skills.
    const parentIds=adult?[]:[base+1+(place-15)%5*2,base+2+(place-15)%5*2].map(n=>'human:'+n),learning=initialLearning(day,true);
    if(adult)methods.forEach((m,k)=>{
      if((place+k*3)%5>1&&unit(2,i,k)>.35)return;
      const hours=unit(3,i,k)*300;Object.assign(learning.methods[m],{learnedDay:Math.max(1,day-200),source:'experiment',practiceHours:hours,workedHours:hours});
    });
    const outlook=initialOutlook(w.seed,id,true);if(adult)Object.assign(outlook,{returnKcal:9e5,returnHours:450});
    if(outlook.seasonHours)Object.assign(outlook,{seasonKcal:[2e5,2e5,2e5,2e5],seasonHours:[110,110,110,110]});
    return {id,name:id,clanId:'clan:'+(clan+1),position:spots[i],radiusM:.135,target:null,needs:initialNeeds(id),
      biology:{...initialBiology(),ageAtStartYears:age,ageReferenceTick:w.tick,nutrition:initialNutrition(),disease:null},
      subsistence:initialSubsistence(true),adaptation:initialAdaptation(day),immuneHistory:initialImmuneHistory(),learning,outlook,demography:initialDemography(i%2?'sperm':'gestational',adult,parentIds)};
  });
  const events=w.epidemiology,cases=Math.ceil(count/50);
  for(let i=0;i<cases;i++)w.humans[(i*47)%count].biology.disease={kind:'environmental-illness',stage:'symptomatic',daysRemaining:3,severity:1+i%2,startedDay:day};
  Object.assign(events,{seededContactCases:0,contactAcquisitions:0,environmentalAcquisitions:cases,recovered:{contact:0,environmental:0},fatal:{contact:0,environmental:0},interrupted:{contact:0,environmental:0}});
  w.population=initialPopulation(w);w.population.enabledReproduction=true;
  const k=w.knowledge,held=Object.fromEntries(methods.map(m=>[m,w.humans.filter(h=>h.learning.methods[m].learnedDay!==null).length]));
  Object.assign(k,{trial:null,trialsStarted:held.cultivation,trialsFailed:0,discoveries:held,transmissions:Object.fromEntries(methods.map(m=>[m,0])),instructionHours:0,sowingTrial:null,pitTrial:null,tendingTrial:null});
  for(const [m,c] of Object.entries(k.craftTrials))Object.assign(c,{started:held[m],failed:0,...(c.inconclusive===undefined?{}:{inconclusive:0,abandoned:0})});
  // Stocks sized to the crowd so people have something real to gather and store.
  const e=w.ecology,f=e.farming,scale=Math.max(1,count/12);
  f.bins=Math.ceil(count*.9);f.pits=Math.ceil(count/20);
  e.store={seed:count*.5,root:count*.5,meat:count*.05,crop:count*3};
  for(const p of e.patches){p.seedKg*=scale;p.rootKg*=scale;p.grassKg+=p===e.patches[0]?f.bins:0;}
  for(const id of e.knownPatches){const p=e.patches.find(p=>p.id===id),o=e.observed[id];Object.assign(o,{seedKg:p.seedKg,rootKg:p.rootKg});}
  f.lastCare={demand:0,provided:0,unmet:0};
  for(const x of Object.keys(e.ledger))if(x!=='initial')e.ledger[x]=0;
  e.ledger.initial=ecologyTotals(e);
  return w;
}
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,only=Number(process.argv[2]);
console.log(JSON.stringify({node:process.version,v8:process.versions.v8,platform:process.platform,arch:process.arch}));
for(const [count,CLAN] of only?[[only,25]]:[[100,25],[1000,25],[10000,25],[1000,1000],[10000,10000]]){
  // Spring of the third year: sowing season, with care, gathering and lessons.
  const w=crowd(count,365*2+FARM_RULES.sowStart+2,CLAN),m=w.ecology.metrics,before=[m.labourHours,w.knowledge.instructionHours,w.ecology.farming.careProvidedHours],days=3,times=[];
  advanceDays(w,1);
  for(let d=0;d<days;d++){const a=performance.now();advanceDays(w,1);times.push(performance.now()-a);}
  const a=performance.now(),json=serialize(w),b=performance.now();let load=null;
  if(process.argv[3]!=='noload'){deserialize(json);load=Math.round(performance.now()-b);}
  const n=(days+1)*count,per=v=>+(v/n).toFixed(3);
  console.log(JSON.stringify({people:count,living:w.humans.filter(isAlive).length,clans:w.clans.length,dayMs:Math.round(mean(times)),usPerPersonDay:Math.round(1000*mean(times)/count),
    hoursPerPersonDay:{work:per(m.labourHours-before[0]),lessons:per(w.knowledge.instructionHours-before[1]),care:per(w.ecology.farming.careProvidedHours-before[2])},
    learnersTaught:w.humans.filter(h=>h.learning.lastLessonDay!==null).length,conceptions:w.population.conceptions,sownM2:Math.round(w.ecology.patches[0].farmM2),saveBytesPerPerson:Math.round(json.length/count),serializeMs:Math.round(b-a),loadMs:load}));
}
