/** Pure condition definitions and capability queries; fictional game parameters. */
export const CONDITION_RULES=Object.freeze({
  'environmental-illness':Object.freeze({incubationDays:0,symptomDays:3,ledger:'environmental'}),
  'contact-illness':Object.freeze({incubationDays:3,symptomDays:4,ledger:'contact'})
});
export const SYMPTOM_RULES=Object.freeze({
  1:Object.freeze({damage:4,work:.70,movement:.85,label:'Mild'}),
  2:Object.freeze({damage:8,work:.35,movement:.60,label:'Moderate'}),
  3:Object.freeze({damage:14,work:0,movement:.30,label:'Severe'})
});
export const PROTECTION_DAYS=180;
export const MAX_CONTACT_PROTECTION=.80;
export const isSymptomatic=h=>!!h?.biology?.disease&&h.biology.disease.stage!=='incubating';
export function diseaseWorkFactor(h){
  const d=h.biology.disease;
  return !isSymptomatic(h)?1:d.kind==='generic-illness'?0:SYMPTOM_RULES[d.severity].work;
}
export function diseaseMovementFactor(h){
  const d=h.biology.disease;
  return !isSymptomatic(h)?1:d.kind==='generic-illness'?.65:SYMPTOM_RULES[d.severity].movement;
}
export function validDisease(d,day,regionalDisease,alive){
  if(d===null)return true;
  if(!regionalDisease)return !!d&&d.kind==='generic-illness'&&Number.isInteger(d.daysRemaining)&&d.daysRemaining>=1&&d.daysRemaining<=3;
  const r=CONDITION_RULES[d?.kind];
  if(!r||!Object.hasOwn(CONDITION_RULES,d.kind)||Object.keys(d).length!==5||!Number.isSafeInteger(d.startedDay)||d.startedDay<0||d.startedDay>day)return false;
  if(d.stage==='incubating'){
    if(d.kind!=='contact-illness'||d.severity!==0||!Number.isInteger(d.daysRemaining)||d.daysRemaining<1||d.daysRemaining>r.incubationDays)return false;
    return !alive||d.daysRemaining===r.incubationDays-(day-d.startedDay);
  }
  if(d.stage!=='symptomatic'||!Number.isInteger(d.severity)||!SYMPTOM_RULES[d.severity]||!Number.isInteger(d.daysRemaining)||d.daysRemaining<1||d.daysRemaining>r.symptomDays)return false;
  return !alive||d.daysRemaining===r.symptomDays-(day-d.startedDay-r.incubationDays);
}
export function initialImmuneHistory(){return {lastContactRecoveryDay:null};}
export function validImmuneHistory(v,day){
  return !!v&&Object.keys(v).length===1&&(v.lastContactRecoveryDay===null||Number.isSafeInteger(v.lastContactRecoveryDay)&&v.lastContactRecoveryDay>=CONDITION_RULES['contact-illness'].incubationDays+CONDITION_RULES['contact-illness'].symptomDays&&v.lastContactRecoveryDay<=day);
}
export function contactProtection(h,day){
  const prior=h.immuneHistory?.lastContactRecoveryDay;
  if(prior===null||prior===undefined)return 0;
  return MAX_CONTACT_PROTECTION*Math.max(0,Math.min(1,1-(day-prior)/PROTECTION_DAYS));
}
