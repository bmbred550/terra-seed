/** Read-only demographic checkpoints. The sampled gates are diagnostic snapshots,
 * not the actual daily encounter scheduler; no probabilities or state are changed.
 * Run node scripts/demography-audit.mjs SEED YEARS [normal|drought] [baseline|refined|contact|yield]. */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {campOverview,withValley} from '../src/core/valleys.mjs';
import {childOutlook,householdProjection} from '../src/core/household.mjs';
import {kin,reproductiveAbility,willing} from '../src/core/population.mjs';
import {inclination} from '../src/core/mind.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
const [seedArg='2',yearsArg='60',scenario='normal',mode='baseline']=process.argv.slice(2),seed=Number(seedArg),years=Number(yearsArg);
if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(years)||years<1||!['normal','drought'].includes(scenario)||!['baseline','refined','contact','yield'].includes(mode))throw Error('Invalid audit options');
const flags=['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','reproduction','community'];
let w=createLivingWorld({seed,regionalBalance:mode!=='baseline',regionalContact:mode==='contact'||mode==='yield',regionalYield:mode==='yield',...Object.fromEntries(flags.map(f=>[f,true]))});
const founders=new Set(w.humans.map(h=>h.id)),seenBirths=new Set(),grandchildren=new Set(),rain=w.climate.rainMmPerHour;
const age=h=>ageYears(h,w.tick),adult=h=>age(h)>=18&&age(h)<=(h.demography.role==='gestational'?45:65),raised=(a,b)=>a.mind.raisedWith[b.id]||b.mind.raisedWith[a.id];
const stage=()=>({samples:0,adults:0,wants:0,ready:0,willing:0,pairs:0,sameCamp:0,unrelated:0,notRaised:0,bothWant:0,physical:0,bothWilling:0,bothInclined:0,reason:{},yieldEvidence:{},generationPairs:{possible:0,local:0,safeguarded:0,mutuallyInclined:0}});
let gates=stage(),checkpoints=[],extinct=null,peak=w.humans.length;
function sample(){
 const people=w.humans.filter(isAlive),adults=people.filter(adult),willingIds=new Set();
 gates.samples++;gates.adults+=adults.length;peak=Math.max(peak,people.length);
 for(const c of campOverview(w).filter(c=>c.people))withValley(w,c.n,()=>{
  const projections=new Map();
  for(const h of w.humans.filter(h=>isAlive(h)&&adult(h))){
   const p=projections.get(h.clanId)??householdProjection(w,h.clanId);projections.set(h.clanId,p);
   gates.wants+=+h.demography.wantsChild;
   const o=childOutlook(w,h,p);if(o.yieldEvidence)gates.yieldEvidence[o.yieldEvidence]=(gates.yieldEvidence[o.yieldEvidence]??0)+1;if(o.ready)gates.ready++;else if(h.demography.wantsChild)gates.reason[o.reason]=(gates.reason[o.reason]??0)+1;
   if(willing(w,h,p)){gates.willing++;willingIds.add(h.id);}
  }
 });
 // Offline small-world audit only: never run this pair scan inside simulation.
 for(const a of adults.filter(h=>h.demography.role==='gestational'))for(const b of adults.filter(h=>h.demography.role==='sperm')){
  const next=!founders.has(a.id)&&!founders.has(b.id),local=a.valley===b.valley;
  if(next&&!kin(a,b)&&!raised(a,b))gates.generationPairs.possible++;
  gates.pairs++;if(!local)continue;gates.sameCamp++;
  if(kin(a,b))continue;gates.unrelated++;
  if(raised(a,b)){if(next)gates.generationPairs.safeguarded++;continue;}
  gates.notRaised++;if(next)gates.generationPairs.local++;
  if(!a.demography.wantsChild||!b.demography.wantsChild)continue;gates.bothWant++;
  withValley(w,a.valley,()=>{
   if(!reproductiveAbility(w,a,b))return;gates.physical++;
   if(!willingIds.has(a.id)||!willingIds.has(b.id))return;gates.bothWilling++;
   if(inclination(w,a,b)>0&&inclination(w,b,a)>0){gates.bothInclined++;if(next)gates.generationPairs.mutuallyInclined++;}
  });
 }
}
for(let y=1;y<=years;y++){
 w.climate.rainMmPerHour=scenario==='drought'&&y>=10&&y<12?rain*.25:rain;
 for(let m=0;m<12;m++){
  advanceDays(w,m===11?35:30);sample();
  for(const h of w.humans)if(h.demography.parentIds.length&&!seenBirths.has(h.id)){seenBirths.add(h.id);if(h.demography.parentIds.length===2&&h.demography.parentIds.every(id=>!founders.has(id)))grandchildren.add(h.id);}
 }
 if(y%10===0||y===years||!w.humans.some(isAlive)){
  checkpoints.push({year:y,living:w.humans.filter(isAlive).length,births:w.population.births,grandchildren:grandchildren.size,camps:campOverview(w).filter(c=>c.people).length,gates});gates=stage();
 }
 if(!w.humans.some(isAlive)){extinct=y;break;}
 w=deserialize(serialize(w));
}
const metrics={};
for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)]){
 const b=ecologyBalance(e);if(Math.abs(b.dryKg)>.005||Math.abs(b.nitrogenKg)>.005||Math.abs(b.waterL)>.05)throw Error('Conservation residual '+JSON.stringify(b));
 for(const [k,v] of Object.entries(e.metrics))metrics[k]=(metrics[k]??0)+v;
}
const living=w.humans.filter(isAlive),result={seed,years,scenario,mode,node:process.version,living:living.length,sampledPeak:peak,births:w.population.births,grandchildren:grandchildren.size,observedBirths:seenBirths.size,contact:{visits:w.valleys.visits,moves:w.valleys.moves,longVisits:w.valleys.longVisits??0,longMoves:w.valleys.longMoves??0},extinct,deaths:w.population.deathsByCause,camps:campOverview(w).filter(c=>c.people).map(c=>[c.n,c.people]),yieldSurveys:metrics.yieldSurveyVisits??0,shortDays:{food:metrics.shortfallDays,protein:metrics.proteinShortfallDays,fat:metrics.fatShortfallDays,water:metrics.waterShortfallDays,persons:metrics.personDays},checkpoints};
console.log(JSON.stringify(result));
