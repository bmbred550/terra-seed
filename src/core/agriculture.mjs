/** E10 explicitly enabled method experiments; no calendar unlock or automatic
 * crop/animal spawning. Wild seed and live animals are debited on establishment. */
import {landEfficiency,recordLandPractice} from './adaptation.mjs';
import {isAlive} from './biology.mjs';
import {workCapacity} from './subsistence.mjs';
import {tileAtPoint} from './grid.mjs';
import {patchForCell,storeRoom,SMALL_ANIMAL_BODY_DRY_KG,SMALL_ANIMAL_EDIBLE_DRY_KG} from './ecology.mjs';
export const METHOD_IDS=['cultivation','domestication'];
export function initialAgriculture(){return {knownMethods:[],cultivatorId:null,herderId:null,harvestedKg:0,meatHarvestedKg:0,captured:0};}
export function validAgriculture(world){
  const a=world.agriculture;if(a===null)return world.ecology===null;
  return !!a&&!!world.ecology&&Array.isArray(a.knownMethods)&&new Set(a.knownMethods).size===a.knownMethods.length&&a.knownMethods.every(k=>METHOD_IDS.includes(k))&&
    [a.cultivatorId,a.herderId].every(v=>v===null||world.humans.some(h=>h.id===v&&isAlive(h)))&&Number.isFinite(a.harvestedKg)&&a.harvestedKg>=0&&Number.isFinite(a.meatHarvestedKg)&&a.meatHarvestedKg>=0&&Number.isSafeInteger(a.captured)&&a.captured>=0;
}
/** Scenario/knowledge domain only. This records a real capability grant by an
 * experiment setup, not an unrestricted player technology unlock. */
export function enableMethod(world,id,actorId){
  const a=world.agriculture,h=world.humans.find(h=>h.id===actorId);
  if(!a||!METHOD_IDS.includes(id)||!isAlive(h))return {ok:false};
  if(!a.knownMethods.includes(id))a.knownMethods.push(id);
  a[id==='cultivation'?'cultivatorId':'herderId']=actorId;return {ok:true};
}
const localPatch=(world,h)=>patchForCell(world,tileAtPoint(world,h.position));
function worker(world,id,method,hours){
  const a=world.agriculture,h=world.humans.find(h=>h.id===id);
  if(!a.knownMethods.includes(method)||!isAlive(h)||!h.subsistence||h.needs.intent!=='auto'||h.subsistence.workHours+h.subsistence.travelHours+hours>workCapacity(world,h))return null;
  return h;
}
/** Today's physical, time and inventory constrained potential new sowing area.
 * No technique discovery and no claim that fertility index is an area fraction. */
export function cultivationAccess(world,h){
  const workerActor=h&&world.agriculture&&worker(world,h.id,'cultivation',0);
  const p=workerActor&&localPatch(world,workerActor);
  if(!p)return {accessibleM2:0,freeLandM2:0,seedLimitedM2:0,laborLimitedM2:0,hoursPerM2:.02};
  const freeLandM2=Math.max(0,p.landM2-p.farmM2-p.pastureM2),seedLimitedM2=world.ecology.store.seed/.004;
  const hoursPerM2=.02/landEfficiency(world,workerActor,p);
  const laborLimitedM2=Math.max(0,workCapacity(world,workerActor)-workerActor.subsistence.workHours-workerActor.subsistence.travelHours)/hoursPerM2;
  return {accessibleM2:Math.min(freeLandM2,seedLimitedM2,laborLimitedM2),freeLandM2,seedLimitedM2,laborLimitedM2,hoursPerM2};
}
export function sow(world,id,areaM2){
  if(!world.agriculture||!Number.isFinite(areaM2)||areaM2<=0)return {ok:false};
  const actor=world.humans.find(h=>h.id===id),quote=world.regionalAdaptation?cultivationAccess(world,actor):null;
  if(quote&&areaM2>quote.accessibleM2)return {ok:false};
  const hours=areaM2*(quote?.hoursPerM2??.02),h=worker(world,id,'cultivation',hours);
  if(!h)return {ok:false};
  const p=localPatch(world,h),seed=areaM2*.004,e=world.ecology;
  if(!p||areaM2+p.farmM2+p.pastureM2>p.landM2||e.store.seed<seed)return {ok:false};
  e.store.seed-=seed;p.cropKg+=seed;p.farmM2+=areaM2;h.subsistence.workHours+=hours;recordLandPractice(world,h,p,hours);return {ok:true};
}
export function capture(world,id,count){
  if(!world.agriculture||!Number.isSafeInteger(count)||count<=0)return {ok:false};
  const hours=count*2,h=worker(world,id,'domestication',hours);
  if(!h)return {ok:false};
  const p=localPatch(world,h);
  const newPasture=Math.max(0,105*(p?.domestic+count)- (p?.pastureM2??0));
  if(!p||p.herbivores<count||p.farmM2+p.pastureM2+newPasture>p.landM2||h.subsistence.workHours+h.subsistence.travelHours+hours+newPasture*.01>workCapacity(world,h))return {ok:false};
  p.pastureM2+=newPasture;p.herbivores-=count;p.domestic+=count;world.agriculture.captured+=count;
  // Recruitment reserve from an entirely removed wild cohort becomes litter.
  if(!p.herbivores){p.detritusKg+=p.herbivoreRecruitment*.8;p.herbivoreRecruitment=0;}
  h.subsistence.workHours+=hours+newPasture*.01;return {ok:true};
}
export function updateAgriculture(world){
  const a=world.agriculture;if(!a)return;
  const e=world.ecology;
  if(a.cultivatorId){
    const h=worker(world,a.cultivatorId,'cultivation',1),p=h&&localPatch(world,h);
    if(p){
      if(p.farmM2===0)sow(world,h.id,50);
      else if(p.cropKg>p.farmM2*.04&&p.cropFoodKg>.02){
        const mass=Math.min(p.cropFoodKg*.35,.8,storeRoom(e));p.cropFoodKg-=mass;e.store.crop+=mass;e.ledger.harvestedKg+=mass;e.metrics.harvestKg+=mass;
        a.harvestedKg+=mass;h.subsistence.workHours++;recordLandPractice(world,h,p,1);
      }else if(p.cropKg===0&&e.store.seed>=p.farmM2*.004){
        const seed=p.farmM2*.004;e.store.seed-=seed;p.cropKg+=seed;h.subsistence.workHours++;recordLandPractice(world,h,p,1);
      }
    }
  }
  if(a.herderId){
    const h=worker(world,a.herderId,'domestication',2),p=h&&localPatch(world,h);
    if(p&&p.domestic===0)capture(world,h.id,1);
    else if(p&&p.domestic>2&&storeRoom(e)>=SMALL_ANIMAL_EDIBLE_DRY_KG){p.domestic--;e.store.meat+=SMALL_ANIMAL_EDIBLE_DRY_KG;p.detritusKg+=SMALL_ANIMAL_BODY_DRY_KG-SMALL_ANIMAL_EDIBLE_DRY_KG;e.ledger.harvestedKg+=SMALL_ANIMAL_EDIBLE_DRY_KG;e.metrics.harvestKg+=SMALL_ANIMAL_EDIBLE_DRY_KG;a.meatHarvestedKg+=SMALL_ANIMAL_EDIBLE_DRY_KG;h.subsistence.workHours+=2;}
  }
}
