/** Gender as the game shows it, read from the reproductive role a person was born
 * with or arrived with; it is not stored twice. It decides who can carry or father
 * a child. It gives nobody more or less strength, skill, knowledge or say. Null
 * for people from old worlds that never recorded it. */
import {ageYears} from './life-events.mjs';
import {isAlive} from './biology.mjs';
export const genderOf=h=>({gestational:'female',sperm:'male'})[h?.demography?.role]??null;
export function genderWord(h,tick){
  const g=genderOf(h);if(!g)return null;
  const adult=(ageYears(h,tick)??30)>=18;
  return g==='female'?(adult?'Woman':'Girl'):adult?'Man':'Boy';
}
/** Living people by gender and age group, for display. */
export function genderCounts(world){
  const n={Woman:0,Man:0,Girl:0,Boy:0,unknown:0};
  for(const h of world.humans)if(isAlive(h))n[genderWord(h,world.tick)??'unknown']++;
  return n;
}
