/** Experimental estimated recurring food supply. All inputs are delivered harvest
 * and the camp's own paid observations, never true unseen stocks or future growth.
 * Incomplete windows cannot establish a new yield estimate. */
export const YIELD_RULES=Object.freeze({yearDays:365,maxObservationAge:90,maxSeasonOffset:30,minCoverage:.5});
const nonneg=x=>Number.isFinite(x)&&x>=0;
export const initialYieldEvidence=()=>({elapsed:0,harvestKcal:0,start:{},last:null,previous:null});
export function recordYield(world,kcal){if(world.regionalYield)world.ecology.yieldEvidence.harvestKcal+=kcal;}

/** Keep only recent, paid observations. Values supplied by knownWildFood use the
 * existing protected reserve and never inspect its true standing food. */
function snapshot(world,wild){
  const day=world.ecology.day,e=world.ecology,rows={};
  for(const row of wild.patches??[])if(day-row.day<=YIELD_RULES.maxObservationAge)rows[row.id]={day:row.day,kcal:row.kcal};
  return rows;
}
export function rememberYield(world,wild,occupied){
  if(!world.regionalYield)return;
  const e=world.ecology,y=e.yieldEvidence,R=YIELD_RULES;
  if(!occupied){e.yieldEvidence=initialYieldEvidence();return;}
  // The first settled day starts a window. Its yield was already delivered,
  // so do not count it against a stock snapshot taken after that delivery.
  if(y.elapsed===0){y.start=snapshot(world,wild);y.harvestKcal=0;y.elapsed=1;return;}
  y.elapsed++;
  if(y.elapsed<=R.yearDays)return;
  const end=snapshot(world,wild);let compared=0,delta=0;
  for(const row of wild.patches??[]){
    const a=y.start[row.id],b=end[row.id];
    if(!a||!b||Math.abs(b.day-a.day-R.yearDays)>R.maxSeasonOffset)continue;
    compared+=row.areaM2;delta+=b.kcal-a.kcal;
  }
  // No extrapolation across unobserved land. Positive net stock change is
  // evidence of potential regrowth only on comparable land. Negative change
  // corrects for harvesting down standing stock. This is an estimate, not a
  // guaranteed maximum sustainable yield.
  const coverage=wild.areaM2>0?compared/wild.areaM2:0;
  y.previous=y.last;
  y.last=coverage>=R.minCoverage?{kcal:Math.max(0,y.harvestKcal+delta),coverage,harvestKcal:y.harvestKcal,observedDeltaKcal:delta}:null;
  y.start=end;y.harvestKcal=0;y.elapsed=1;
}
export function recurringYield(world){
  const y=world.ecology.yieldEvidence;
  return world.regionalYield&&y?.last&&y.previous?Math.min(y.last.kcal,y.previous.kcal)/YIELD_RULES.yearDays:null;
}
export function validYieldEvidence(world){
  const e=world.ecology,y=e.yieldEvidence;
  if(!world.regionalYield)return y===undefined;
  const R=YIELD_RULES,known=new Set(e.knownPatches),row=x=>x===null||!!x&&nonneg(x.kcal)&&nonneg(x.coverage)&&x.coverage<=1&&x.coverage>=R.minCoverage&&nonneg(x.harvestKcal)&&Number.isFinite(x.observedDeltaKcal)&&x.kcal===Math.max(0,x.harvestKcal+x.observedDeltaKcal);
  if(!y||!Number.isSafeInteger(y.elapsed)||y.elapsed<0||y.elapsed>Math.min(R.yearDays,e.day+1)||!nonneg(y.harvestKcal)||!y.start||typeof y.start!=='object'||Array.isArray(y.start)||!row(y.last)||!row(y.previous))return false;
  if(y.elapsed===0)return y.harvestKcal===0&&Object.keys(y.start).length===0&&y.last===null&&y.previous===null;
  const began=e.day-y.elapsed+1;
  return Object.entries(y.start).every(([id,x])=>known.has(id)&&x&&Number.isSafeInteger(x.day)&&x.day>=Math.max(0,began-R.maxObservationAge)&&x.day<=began&&nonneg(x.kcal));
}
