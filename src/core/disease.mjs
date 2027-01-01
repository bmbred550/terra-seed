import {shelteredWeather} from './settlement.mjs';
/** Phase D day-level abstract epidemic system. NOT a real pathogen model. */
import {powerIn} from './dmath.mjs';
import {isAlive,damageHealth,nutritionCapacity} from './biology.mjs';
import {ageYears,regionalLifeRisks} from './life-events.mjs';
import {nursedDamage} from './household.mjs';
import {CONDITION_RULES,SYMPTOM_RULES,contactProtection} from './disease-state.mjs';

const KINDS=['contact','environmental'];
const counts=()=>({contact:0,environmental:0});
const int=n=>Number.isSafeInteger(n)&&n>=0;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const sorted=hs=>hs.filter(isAlive).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
export const CONTACT_GRID_M=2;
export function initialEpidemiology(seed){
  return {day:0,rngState:(seed^0x9e3779b9)>>>0,seededContactCases:0,contactAcquisitions:0,environmentalAcquisitions:0,
    recovered:counts(),fatal:counts(),interrupted:counts()};
}
function random(e){e.rngState=(Math.imul(e.rngState,1664525)+1013904223)>>>0;return e.rngState/4294967296;}
export function susceptibility(h,age){
  const early=age<5?.20*(1-age/5):0,older=.30*clamp((age-50)/50,0,1);
  return clamp(1+early+older+.45*(1-nutritionCapacity(h))+.25*(1-h.biology.health/100),1,1.8);
}
function severity(h,age){
  const risk=susceptibility(h,age);
  return h.biology.health<35||risk>=1.55?3:risk>=1.25||h.biology.health<65?2:1;
}
/** Four bilinear nodes per actor. No pair enumeration or accumulating contact graph.
 * Smooth fictional encounter load, not a medical transmission distance. */
function nodes(p){
  const x=p.x/CONTACT_GRID_M,z=p.z/CONTACT_GRID_M,i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;
  return [[i,j,(1-a)*(1-b)],[i+1,j,a*(1-b)],[i,j+1,(1-a)*b],[i+1,j+1,a*b]];
}
const key=(x,z)=>x+':'+z;
export function contactPressureIndex(people){
  const load=new Map();
  for(const h of people)if(isAlive(h)&&h.biology.disease?.kind==='contact-illness'&&h.biology.disease.stage==='symptomatic')
    for(const [x,z,w] of nodes(h.position))if(w){const k=key(x,z);load.set(k,(load.get(k)??0)+w);}
  return {pressure(p){return 2*nodes(p).reduce((n,[x,z,w])=>n+w*(load.get(key(x,z))??0),0);}};
}
/** Provisional bounded game chance. Protection responds only to recovered contact illness. */
export function contactAcquisitionChance(h,age,day,pressure,power=Math.pow){
  if(!isAlive(h)||h.biology.disease||!Number.isFinite(pressure)||pressure<=0)return 0;
  return Math.min(.35,1-power(1-.12,pressure*susceptibility(h,age)*(1-contactProtection(h,day))));
}
function acquire(world,h,kind,emit,seeded=false){
  const e=world.epidemiology,day=world.ecology.day,r=CONDITION_RULES[kind];
  if(!world.regionalDisease||!r||!isAlive(h)||h.biology.disease)return false;
  h.biology.disease={kind,stage:r.incubationDays?'incubating':'symptomatic',daysRemaining:r.incubationDays||r.symptomDays,
    severity:r.incubationDays?0:severity(h,ageYears(h,world.tick)??30),startedDay:day};
  if(kind==='contact-illness'){if(seeded)e.seededContactCases++;else e.contactAcquisitions++;}
  else e.environmentalAcquisitions++;
  emit(world,'disease.acquired',{entityId:h.id,condition:kind,source:seeded?'scenario':kind==='contact-illness'?'local-contact':'environmental'});
  return true;
}
/** Trusted scenario setup only; no user infection action, no later automatic imports. */
export function seedContactOutbreak(world,emit){
  if(!world.regionalDisease||world.ecology.day!==0||world.epidemiology.seededContactCases!==0)return false;
  const h=sorted(world.humans)[0];return !!h&&acquire(world,h,'contact-illness',emit,true);
}
export function diseaseReport(world){
  const e=world.epidemiology;if(!e)return null;
  let incubating=0,symptomaticContact=0,symptomaticEnvironmental=0,protectedPeople=0;
  for(const h of world.humans)if(isAlive(h)){
    const d=h.biology.disease;
    if(d?.kind==='contact-illness'){if(d.stage==='incubating')incubating++;else symptomaticContact++;}
    else if(d?.kind==='environmental-illness')symptomaticEnvironmental++;
    if(contactProtection(h,world.ecology.day)>0)protectedPeople++;
  }
  return {incubating,symptomaticContact,symptomaticEnvironmental,protectedPeople,
    contactCases:e.seededContactCases+e.contactAcquisitions,environmentalCases:e.environmentalAcquisitions,
    contactAcquisitions:e.contactAcquisitions,recoveries:e.recovered.contact+e.recovered.environmental,
    diseaseDeaths:e.fatal.contact+e.fatal.environmental};
}
export function validEpidemiology(world){
  const e=world.epidemiology;
  if(!world.regionalDisease)return e===null;
  if(!e||!world.ecology||!world.population||e.day!==world.ecology.day||!int(e.day)||!int(e.rngState)||e.rngState>0xffffffff||
    !['seededContactCases','contactAcquisitions','environmentalAcquisitions'].every(k=>int(e[k]))||e.seededContactCases>1||e.contactAcquisitions>0&&e.seededContactCases===0||
    !['recovered','fatal','interrupted'].every(k=>e[k]&&Object.keys(e[k]).length===2&&KINDS.every(t=>int(e[k][t]))))return false;
  const r=diseaseReport(world);
  if(world.humans.filter(h=>h.immuneHistory.lastContactRecoveryDay!==null).length>e.recovered.contact)return false;
  return r.contactCases===r.incubating+r.symptomaticContact+e.recovered.contact+e.fatal.contact+e.interrupted.contact&&
    r.environmentalCases===r.symptomaticEnvironmental+e.recovered.environmental+e.fatal.environmental+e.interrupted.environmental&&
    r.diseaseDeaths===(world.population.deathsByCause?.disease??0);
}
/** Called once by the world terminal event writer; dead active records freeze,
 * but the case ledger closes them exactly once irrespective of future pruning. */
export function recordDiseaseDeath(world,h,cause){
  if(!world.regionalDisease||!h.biology.disease)return;
  const k=CONDITION_RULES[h.biology.disease.kind].ledger,e=world.epidemiology;
  (cause==='disease'?e.fatal:e.interrupted)[k]++;
}
/** One completed daily boundary, after actual subsistence, before ageing/accident.
 * Take infectious snapshot before processing; new symptoms/contacts do not cascade. */
export function updateDisease(world,emit,weather){
  if(!world.regionalDisease)return;
  const e=world.epidemiology,day=world.ecology.day;
  if(e.day===day)return;
  if(e.day!==day-1)throw new Error('Nonconsecutive disease day');
  const people=sorted(world.humans),source=contactPressureIndex(people);
  for(const h of people){
    const age=ageYears(h,world.tick)??30,d=h.biology.disease;
    if(d){
      const r=CONDITION_RULES[d.kind];
      if(d.stage==='incubating'){
        if(--d.daysRemaining===0){
          d.stage='symptomatic';d.daysRemaining=r.symptomDays;d.severity=severity(h,age);
          emit(world,'disease.symptoms',{entityId:h.id,condition:d.kind,severity:d.severity});
        }
      }else{
        damageHealth(world,h,nursedDamage(world,h,SYMPTOM_RULES[d.severity].damage),'disease',emit);
        if(!isAlive(h))continue;
        if(--d.daysRemaining===0){
          h.biology.disease=null;e.recovered[r.ledger]++;
          if(r.ledger==='contact')h.immuneHistory.lastContactRecoveryDay=day;
          emit(world,'disease.recovered',{entityId:h.id,condition:d.kind});
        }
      }
      continue; // no second case at recovery boundary
    }
    const p=contactAcquisitionChance(h,age,day,source.pressure(h.position),powerIn(world));
    if(p>0&&random(e)<p){acquire(world,h,'contact-illness',emit);continue;}
    if(world.lifeEvents&&random(e)<regionalLifeRisks(age,h,shelteredWeather(world,h,weather)).illness)acquire(world,h,'environmental-illness',emit);
  }
  e.day=day;
}
