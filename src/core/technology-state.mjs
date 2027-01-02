/** G3–G8: finite material goods and personal craft evidence. All masses are
 * integer grams; ecology still owns organic dry mass and nitrogen in kg. */
import {unit,soilSampleCoordinates} from './environment.mjs';
import {geographyAt,landOffset} from './geography.mjs';
import {powerIn} from './dmath.mjs';
import {generateDesigns,newInventionPerson,newInventionCamp,validInventionPerson,validInventionCamp,principleEvidence,INVENTION_RULES} from './invention.mjs';

export const MATERIALS=Object.freeze({
  stone:{label:'Suitable surface stone',hardness:1,flexibility:0,rateG:800},
  wood:{label:'Dry deadwood',hardness:.38,flexibility:.35,rateG:900},
  fibre:{label:'Dry plant fibre',hardness:.05,flexibility:1,rateG:500}
});
export const MATERIAL_KEYS=Object.keys(MATERIALS);
const recipe=(label,inputs,parts,requires,hours,life,uses,study)=>Object.freeze({label,inputs:Object.freeze(inputs),parts:Object.freeze(parts),requires:Object.freeze(requires),hours,life,uses:Object.freeze(uses),study});
const FIXED_TECHNOLOGIES=Object.freeze({
  'stone-flake':recipe('Stone cutting flake',{stone:350},[],[],.8,16,{seed:.10,bin:.14,'carve-vessel':.1},'plant'),
  'digging-stick':recipe('Shaped digging stick',{wood:650},[],[],1,32,{root:.15,sow:.10},'root'),
  cordage:recipe('Twisted fibre cord',{fibre:180},[],[],.9,0,{},'plant'),
  'bound-hoe':recipe('Bound digging tool',{wood:450},['stone-flake','cordage'],['stone-flake','digging-stick','cordage'],2,65,{root:.23,sow:.20},'root'),
  'reinforced-hoe':recipe('Reinforced digging tool',{fibre:120,wood:200},['bound-hoe'],['bound-hoe'],2.5,100,{root:.30,sow:.26},'root')
});
export const TECH_IDS=Object.freeze(Object.keys(FIXED_TECHNOLOGIES));
export const GENERATED_DESIGNS=generateDesigns(MATERIALS);
export const GENERATED_IDS=Object.freeze(Object.keys(GENERATED_DESIGNS));
export const CARGO_TECH_ID='carrying-basket',VESSEL_TECH_ID='carved-water-vessel';
export const TECHNOLOGIES=Object.freeze({...FIXED_TECHNOLOGIES,...GENERATED_DESIGNS,[CARGO_TECH_ID]:recipe('Bound fibre carrying basket',{fibre:400,wood:180},['cordage'],['cordage'],1.8,12,{'aid-carry':.5},'plant'),[VESSEL_TECH_ID]:recipe('Carved wooden water vessel',{wood:1200},[],['stone-flake','digging-stick'],3,30,{},'root')});
export const ALL_TECH_IDS=Object.freeze(Object.keys(TECHNOLOGIES));
const INVENTION_IDS=Object.freeze([...TECH_IDS,...GENERATED_IDS]);
const COOP_IDS=Object.freeze([...INVENTION_IDS,CARGO_TECH_ID]);
export const technologyIds=world=>world.regionalInstitutions?ALL_TECH_IDS:world.regionalCooperation?COOP_IDS:world.regionalInvention?INVENTION_IDS:TECH_IDS;
export const TECH_RULES=Object.freeze({historyLimit:160,annualLimit:200,lessonHours:.5,learnHours:4,teacherHours:6,refineHours:18,boundUseHours:80,refineUseHours:240,attemptGap:14,skillHalfDays:1825,skillCapHours:120,foodFraction:.95,spareReserveKcal:0.5,storageG:12000});
export const emptyMass=()=>({stone:0,wood:0,fibre:0});
export const addMass=(a,b)=>Object.fromEntries(MATERIAL_KEYS.map(k=>[k,(a[k]??0)+(b[k]??0)]));
export const organicG=m=>(m.wood??0)+(m.fibre??0);
export const int=n=>Number.isSafeInteger(n)&&n>=0;
const nonneg=n=>Number.isFinite(n)&&n>=0;
const date=(v,day)=>int(v)&&v<=day;
const nullableDate=(v,day)=>v===null||date(v,day);
const massValid=m=>m&&Object.keys(m).length===3&&MATERIAL_KEYS.every(k=>int(m[k]));
export const initialTechnologyPerson=(invention=false,cooperation=false,institutions=false,neighbours=false)=>({methods:{},lastActionDay:null,lastLessonDay:null,craftHours:0,lessonHours:0,...(cooperation?{carriedAidG:0}:{}),...(institutions?{waterTrips:0}:{}),...(neighbours?{soakDigs:0}:{}),...(invention?{invention:newInventionPerson()}: {})});
export const initialTechMethod=()=>({learnedDay:null,source:null,teacherId:null,attempts:0,lastAttemptDay:null,lessonHours:0,workedHours:0,usedHours:0,practiceHours:0,practiceDay:0,leadDay:null});
const counts=()=>({experiments:0,failures:0,productionFailures:0,discoveries:0,lessons:0,made:0,consumed:0,broken:0,repaired:0,imported:0,exported:0,lost:0,firstDay:null,firstActor:null,firstMadeDay:null,lastLossDay:null,holders:0,peakQuality:0});
/** Explicit small surface priors, NOT ore deposits or added forest. Stone is
 * sampled from gravelly substrate; deadwood is finite initial stream driftwood
 * and scattered dry branches. No invented wood regrowth. */
export function materialDeposit(world,p){
  const offset=landOffset(world);
  const gravel=soilSampleCoordinates(world.seed,p,offset).filter(({q,r})=>geographyAt(world,q,r).geography.profileId==='gravel').length/25;
  const variation=.5+unit(world.seed,p.q+offset,p.r,710);
  return {stone:Math.floor(p.landM2*gravel*35*variation),wood:Math.floor(p.landM2*(p.q===0?1.4:.15)*variation)};
}
export function initialTechnology(world,e){
  const deposits=Object.fromEntries(e.patches.map(p=>[p.id,materialDeposit(world,p)]));
  return {deposits,observed:{},stock:emptyMass(),goods:[],nextId:1,stoneInitialG:Object.values(deposits).reduce((n,p)=>n+p.stone,0),
    stoneInG:0,stoneOutG:0,stoneScrapG:0,history:[],milestones:{},annual:[],sequence:0,counts:Object.fromEntries(technologyIds(world).map(id=>[id,{...counts(),...(GENERATED_DESIGNS[id]?{fieldHours:0,fieldBenefitHours:0,fieldTestDay:null,effortHours:0}: {})}])),hours:0,lessonHours:0,tradeCount:0,assistedHours:0,estimatedSavedHours:0,legacySeen:{},...(world.regionalInvention?{invention:newInventionCamp()}: {})};
}
export function technologyDryKg(e){
  const t=e.technology;if(!t)return 0;
  return (Object.values(t.deposits).reduce((n,p)=>n+p.wood,0)+organicG(t.stock)+t.goods.reduce((n,x)=>n+organicG(x.mass),0))/1000;
}
export function stoneBalance(t){
  return Object.values(t.deposits).reduce((n,p)=>n+p.stone,0)+t.stock.stone+t.goods.reduce((n,x)=>n+x.mass.stone,0)+t.stoneScrapG+t.stoneOutG-t.stoneInG-t.stoneInitialG;
}
export const craftKnows=(h,id,day)=>h?.biology?.status==='alive'&&h.technology?.methods[id]?.learnedDay!=null&&h.technology.methods[id].learnedDay<day;
export function craftExperience(world,h,id){
  const m=h.technology?.methods[id];if(!m)return 0;
  const elapsed=Math.max(0,world.ecology.day-m.practiceDay);
  return Math.min(TECH_RULES.skillCapHours,m.practiceHours*powerIn(world)(2,-elapsed/TECH_RULES.skillHalfDays));
}
export function traceTechnology(world,type,id,details={}){
  const t=world.ecology.technology;if(!t)return;
  const e={seq:++t.sequence,day:world.ecology.day,type,method:id,...details};
  t.history.push(e);
  const key=type+':'+id;if(!Object.hasOwn(t.milestones,key))t.milestones[key]=e;
  if(t.history.length>TECH_RULES.historyLimit)t.history.shift();
}
/** At most one usable item is loaned for one transaction. The effect is
 * conservatively scaled down when less than one maximum workday remains. */
export function availableTool(world,application){
  if(!world.regionalTechnology)return null;
  let best=null,score=0,trial=null;
  for(const item of world.ecology.technology.goods){
    if(world.regionalInvention&&world.ecology.technology.invention.project?.reserved.includes(item.id))continue;
    const bonus=TECHNOLOGIES[item.kind].uses[application]??0;
    const factor=bonus*item.quality*Math.min(1,item.remaining/8);
    if(factor>score){score=factor;best=item;}
    // A usable new design needs real productive field evidence; give an
    // untested specimen a modest trial instead of judging by its formula alone.
    if(world.regionalInvention&&GENERATED_DESIGNS[item.kind]&&world.ecology.technology.counts[item.kind].fieldTestDay===null&&factor>=.035&&!trial)trial={item,bonus:factor};
  }
  return trial??(best?{item:best,bonus:score}:null);
}
export const toolFactor=(world,application)=>1+(availableTool(world,application)?.bonus??0);
export const techniqueLabel=id=>TECHNOLOGIES[id]?.label??id;
export function technologyReport(world){
  if(!world.regionalTechnology)return null;
  const t=world.ecology.technology,day=world.ecology.day,people=world.humans.filter(h=>h.biology.status==='alive');
  return {stock:{...t.stock},goods:t.goods.map(g=>({...g,mass:{...g.mass}})),hours:t.hours,lessonHours:t.lessonHours,tradeCount:t.tradeCount,assistedHours:t.assistedHours,estimatedSavedHours:t.estimatedSavedHours,
    methods:technologyIds(world).map(id=>({id,label:techniqueLabel(id),...t.counts[id],holders:people.filter(h=>h.technology.methods[id]?.learnedDay!=null).length,teachers:people.filter(h=>craftKnows(h,id,day)&&craftExperience(world,h,id)>=TECH_RULES.teacherHours).length,goods:t.goods.filter(g=>g.kind===id).length})),
    craftWorkers:people.filter(h=>h.technology.craftHours>0).map(h=>({id:h.id,name:h.name,hours:h.technology.craftHours})).sort((a,b)=>b.hours-a.hours||a.id.localeCompare(b.id,'en')),
    invention:world.regionalInvention?{...structuredClone(t.invention),principles:Object.fromEntries(['cutting','shaping','binding'].map(k=>[k,people.filter(h=>principleEvidence(h,day)[k]).length]))}:null,
    history:structuredClone(t.history).reverse(),milestones:structuredClone(Object.values(t.milestones)).sort((a,b)=>a.seq-b.seq),annual:t.annual.map(x=>({...x})),totalEvents:t.sequence};
}
export function validTechnologyPerson(world,h){
  const t=h.technology;if(!world.regionalTechnology)return t===undefined;
  const day=world.ecology.day;
  if(!t||!t.methods||(world.regionalInstitutions?!int(t.waterTrips):t.waterTrips!==undefined)||(world.regionalNeighbours?!int(t.soakDigs):t.soakDigs!==undefined)||(world.regionalCooperation?!int(t.carriedAidG)||t.carriedAidG%250!==0:t.carriedAidG!==undefined)||(world.regionalInvention?!validInventionPerson(t.invention):t.invention!==undefined)||!nullableDate(t.lastActionDay,day)||!nullableDate(t.lastLessonDay,day)||!nonneg(t.craftHours)||!nonneg(t.lessonHours))return false;
  let total=0,lessons=0;
  for(const [id,m] of Object.entries(t.methods)){
    if(!technologyIds(world).includes(id)||!m||!nullableDate(m.learnedDay,day)||!nullableDate(m.lastAttemptDay,day)||!nullableDate(m.leadDay,day)||!date(m.practiceDay,day)||!int(m.attempts)||!['lessonHours','workedHours','usedHours','practiceHours'].every(k=>nonneg(m[k]))||m.practiceHours>Math.min(TECH_RULES.skillCapHours,m.workedHours)+1e-8||m.lessonHours>TECH_RULES.learnHours+1e-8)return false;
    if(m.learnedDay===null?m.source!==null||m.teacherId!==null:m.source==='experiment'?m.attempts<1||m.teacherId!==null:m.source==='instruction'?m.lessonHours<TECH_RULES.learnHours-1e-8||typeof m.teacherId!=='string'||m.teacherId===h.id:true)return false;
    if(m.learnedDay!==null&&!TECHNOLOGIES[id].requires.every(k=>t.methods[k]?.learnedDay!=null&&t.methods[k].learnedDay<m.learnedDay))return false;
    total+=m.workedHours;lessons+=m.lessonHours;
  }
  return total<=t.craftHours+1e-8&&lessons<=t.lessonHours+1e-8;
}
function expectedMass(kind){
  const r=TECHNOLOGIES[kind];return r.parts.reduce((m,k)=>addMass(m,expectedMass(k)),addMass(emptyMass(),r.inputs));
}
export function validTechnology(world){
  const e=world.ecology,t=e?.technology;if(!world.regionalTechnology)return t===undefined;
  if(!t||!t.deposits||(world.regionalInvention?!validInventionCamp(t.invention,t.hours):t.invention!==undefined)||!t.observed||!massValid(t.stock)||!Array.isArray(t.goods)||!t.counts||!t.legacySeen||!Array.isArray(t.history)||!t.milestones||!Array.isArray(t.annual)||t.annual.length>TECH_RULES.annualLimit||t.history.length>TECH_RULES.historyLimit||!int(t.sequence)||!int(t.nextId)||t.nextId<1||!['stoneInitialG','stoneInG','stoneOutG','stoneScrapG','tradeCount'].every(k=>int(t[k]))||!['hours','lessonHours','assistedHours','estimatedSavedHours'].every(k=>nonneg(t[k])))return false;
  const day=e.day,patches=new Map(e.patches.map(p=>[p.id,p]));
  if(Object.keys(t.deposits).length!==patches.size||!Object.entries(t.deposits).every(([id,p])=>patches.has(id)&&p&&int(p.stone)&&int(p.wood)))return false;
  const original=e.patches.map(p=>materialDeposit(world,p));
  if(t.stoneInitialG!==original.reduce((n,p)=>n+p.stone,0)||e.patches.some((p,i)=>t.deposits[p.id].stone>original[i].stone||t.deposits[p.id].wood>original[i].wood+(p.renewedWoodG??0)))return false;
  if(!Object.entries(t.observed).every(([id,o])=>e.knownPatches.includes(id)&&date(o.day,day)&&massValid(o.mass)))return false;
  const ids=new Set();
  for(const g of t.goods){
    const r=TECHNOLOGIES[g?.kind];if(!r||!technologyIds(world).includes(g.kind)||typeof g.id!=='string'||!/^tool:-?[0-9]+:[1-9][0-9]*$/.test(g.id)||ids.has(g.id)||!massValid(g.mass)||!MATERIAL_KEYS.every(k=>g.mass[k]===expectedMass(g.kind)[k])||!date(g.createdDay,day)||typeof g.makerId!=='string'||!nonneg(g.quality)||g.quality<.35||g.quality>1||!nonneg(g.remaining)||g.remaining>r.life*g.quality+1e-8||r.life>0&&g.remaining<=0)return false;
    ids.add(g.id);
  }
  if(stoneBalance(t)!==0)return false;
  if(Object.keys(t.counts).length!==technologyIds(world).length||!technologyIds(world).every(id=>{const c=t.counts[id];return c&&['experiments','failures','productionFailures','discoveries','lessons','made','consumed','broken','repaired','imported','exported','lost','holders'].every(k=>int(c[k]))&&(!GENERATED_DESIGNS[id]||nonneg(c.effortHours)&&nonneg(c.fieldHours)&&nonneg(c.fieldBenefitHours)&&c.fieldBenefitHours<=c.fieldHours+1e-7&&nullableDate(c.fieldTestDay,day)&&(c.fieldHours===0||c.made+c.imported>0)&&(c.fieldTestDay===null?c.fieldHours<INVENTION_RULES.fieldTestHours:c.fieldHours>=INVENTION_RULES.fieldTestHours&&c.firstDay!==null&&c.firstDay<=c.fieldTestDay))&&c.experiments===c.failures+c.discoveries&&c.made+c.imported-c.exported-c.broken-c.consumed===t.goods.filter(g=>g.kind===id).length&&nullableDate(c.firstDay,day)&&nullableDate(c.firstMadeDay,day)&&nullableDate(c.lastLossDay,day)&&nonneg(c.peakQuality)&&c.peakQuality<=1&&(c.firstDay===null?c.firstActor===null:typeof c.firstActor==='string');}))return false;
  if(world.regionalInvention){
    const cs=GENERATED_IDS.map(id=>t.counts[id]);if(cs.reduce((n,c)=>n+c.fieldHours,0)>t.assistedHours+1e-7||cs.reduce((n,c)=>n+c.fieldBenefitHours,0)>t.estimatedSavedHours+1e-7||Math.abs(cs.reduce((n,c)=>n+c.effortHours,0)-t.invention.effortHours)>1e-7*Math.max(1,t.invention.effortHours))return false;
    const project=t.invention.project;
    if(project){
      const r=GENERATED_DESIGNS[project.id];
      if(!r||!date(project.startedDay,day)||day-project.startedDay>INVENTION_RULES.projectDays||!world.humans.some(h=>h.id===project.actorId)||project.reserved.length>r.parts.length)return false;
      const remaining=[...r.parts];for(const id of project.reserved){const g=t.goods.find(g=>g.id===id),i=g?remaining.indexOf(g.kind):-1;if(i<0)return false;remaining.splice(i,1);}
    }
  }
  const types=['discovered','learned','failed','refined','repaired','worn-out','lost','recovered','arrived','observed','imported','exported','trial-started','trial-ended',...(world.regionalInvention?['field-tested']:[])];
  const allowed=[...technologyIds(world),'cultivation','woven-storage','close-sowing','root-pit','wild-tending'];
  const validEvent=x=>x&&int(x.seq)&&x.seq>0&&x.seq<=t.sequence&&date(x.day,day)&&types.includes(x.type)&&allowed.includes(x.method)&&(!x.mass||massValid(x.mass))&&(x.actor==null||typeof x.actor==='string')&&(x.teacher==null||typeof x.teacher==='string')&&(x.hours===undefined||nonneg(x.hours))&&(x.quality===undefined||nonneg(x.quality)&&x.quality<=1);
  let year=0;
  if(!t.annual.every(a=>int(a.year)&&a.year>year&&(year=a.year)<=Math.floor(day/365)&&['discoveries','active','trials','failures','made','trades'].every(k=>int(a[k]))&&a.active<=allowed.length&&a.discoveries<=allowed.length))return false;
  if(Object.keys(t.milestones).length>types.length*allowed.length||!Object.entries(t.milestones).every(([k,x])=>validEvent(x)&&k===x.type+':'+x.method))return false;
  let last=t.sequence-t.history.length;
  return t.history.every(x=>validEvent(x)&&x.seq===++last);
}
export function validTechnologyWorld(world){
  if(!world.regionalTechnology)return true;
  const camps=[world.ecology,...world.valleys.list.map(v=>v.ecology)],ids=new Set();
  if(world.regionalInstitutions&&world.humans.reduce((n,h)=>n+h.technology.waterTrips,0)>camps.reduce((n,e)=>n+e.resilience.collectionTrips,0))return false;
  if(world.regionalCooperation&&world.humans.reduce((n,h)=>n+h.technology.carriedAidG,0)>camps.reduce((n,e)=>n+e.aid.sentG,0))return false;
  const serials=new Map([[0,world.ecology.technology.nextId],...world.valleys.list.map(v=>[v.n,v.ecology.technology.nextId])]);
  for(const e of camps)for(const g of e.technology.goods){
    if(ids.has(g.id))return false;ids.add(g.id);
    const [,n,i]=g.id.split(':');if(!serials.has(+n)||+i>=serials.get(+n))return false;
  }
  for(const id of technologyIds(world)){
    const discoveries=camps.reduce((n,e)=>n+e.technology.counts[id].discoveries,0),lessons=camps.reduce((n,e)=>n+e.technology.counts[id].lessons,0);
    if(camps.reduce((n,e)=>n+e.technology.counts[id].imported-e.technology.counts[id].exported,0)!==0||world.humans.filter(h=>h.technology.methods[id]?.source==='experiment').length>discoveries||world.humans.filter(h=>h.technology.methods[id]?.source==='instruction').length>lessons)return false;
  }
  if(world.regionalInvention){const work=camps.reduce((n,e)=>n+e.technology.invention.workHours,0),personal=world.humans.reduce((n,h)=>n+Object.values(h.technology.invention.work).reduce((a,b)=>a+b,0),0);if(personal>work+1e-7*Math.max(1,work))return false;}
  const lessons=camps.reduce((n,e)=>n+e.technology.lessonHours,0);
  return world.humans.reduce((n,h)=>n+h.technology.lessonHours,0)<=2*lessons+1e-7&&camps.reduce((n,e)=>n+e.technology.stoneInG-e.technology.stoneOutG,0)===0;
}

export function waterVessel(w){
  if(!w.regionalInstitutions)return null;
  return w.ecology.technology.goods.filter(g=>g.kind===VESSEL_TECH_ID&&g.remaining>0).sort((a,b)=>b.quality-a.quality||b.remaining-a.remaining)[0]??null;
}
export const vesselCapacity=g=>g?Math.min(8,2+6*g.quality):0;
