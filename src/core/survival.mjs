import {tileAtPoint,tileDistance,tileWaypoints,coordinate} from './grid.mjs';
/** Illustrative game meters (not a physiological model). One update per simulated minute. */
export const SURVIVAL_INTERVAL=240;
export const OBSERVATION_RADIUS_M=.75;
export const INTENTS=['auto','eat','drink','rest','observe'];
const DECISIONS=['observe','eat','drink','rest','moving','seek-food','seek-water','waiting-food','waiting-water'];
const DEFINITIONS=[
  {hunger:68,thirst:28,energy:78},
  {hunger:35,thirst:72,energy:72},
  {hunger:25,thirst:32,energy:30}
];
const clamp=n=>Math.min(100,Math.max(0,n));
const finiteRange=(n,lo,hi)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const compareId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;

export function initialNeeds(id){
  const n=DEFINITIONS[Number(id.split(':')[1])-1]??{hunger:30,thirst:30,energy:80};
  return {...n,intent:'auto',lastDecision:'observe'};
}
export function initialSupplies(x,z){
  // Explicit starter rations, not products of the grass or soil. Expansion is not a refill.
  return {foodKg:z===0&&x===0?.30:0,drinkingWaterL:z===0&&x===0?.45:0};
}
export function validNeeds(n){
  return !!n&&finiteRange(n.hunger,0,100)&&finiteRange(n.thirst,0,100)&&finiteRange(n.energy,0,100)&&INTENTS.includes(n.intent)&&DECISIONS.includes(n.lastDecision);
}
export function validSupplies(s){
  return !!s&&finiteRange(s.foodKg,0,Number.MAX_SAFE_INTEGER)&&finiteRange(s.drinkingWaterL,0,Number.MAX_SAFE_INTEGER);
}
/** Current local knowledge, read-only and detached. Ground is flat in this milestone; no LOS occluders. */
export function observeHuman(world,id){
  const h=world.humans.find(e=>e.id===id);if(!h)return null;
  const current=tileAtPoint(world,h.position);
  const cells=world.cells.filter(c=>tileDistance(world.grid,c,h.position)<=OBSERVATION_RADIUS_M)
    .sort((a,b)=>tileDistance(world.grid,a,h.position)-tileDistance(world.grid,b,h.position)||compareId(a,b))
    .map(c=>({id:c.id,...coordinate(c),geography:{...c.geography},foodKg:c.supplies.foodKg,drinkingWaterL:c.supplies.drinkingWaterL,accessible:c.id===current?.id}));
  const humans=world.humans.filter(o=>o.id!==id&&dist(o.position,h.position)<=OBSERVATION_RADIUS_M)
    .sort(compareId).map(o=>({id:o.id,position:{...o.position}}));
  return {radiusM:OBSERVATION_RADIUS_M,cells,humans};
}
export function setIntent(h,intent){
  if(!INTENTS.includes(intent))return false;
  h.needs.intent=intent;return true;
}
function choices(n){
  if(n.intent!=='auto')return [n.intent];
  // Try the most urgent unmet need first; an unavailable resource must not block other useful actions.
  const list=[];
  if(n.thirst>=60)list.push('drink');
  if(n.hunger>=60)list.push('eat');
  if(list.length===2&&n.hunger>n.thirst)list.reverse();
  if(n.energy<=40||(n.lastDecision==='rest'&&n.energy<65))list.push('rest');
  return list.length?list:['observe'];
}
function consumeOrSeek(world,h,observation,action,emit,dispatch){
  const key=action==='eat'?'foodKg':'drinkingWaterL', label=action==='eat'?'food':'water';
  const portion=action==='eat'?.10:.15;
  const meter=action==='eat'?'hunger':'thirst';
  const local=observation.cells.find(c=>c.accessible&&c[key]>0);
  if(local){
    const c=world.cells.find(c=>c.id===local.id);
    // Cannot take more than available or is useful. Consumption is atomic in stable agent order.
    const taken=Math.min(portion,c.supplies[key],h.needs[meter]*portion/35);
    if(taken<=0)return 'observe';
    c.supplies[key]=Math.max(0,c.supplies[key]-taken);
    h.needs[meter]=clamp(h.needs[meter]-taken/portion*35);
    emit(world,action==='eat'?'human.ate':'human.drank',{entityId:h.id,cellId:c.id,[key]:taken});
    return action;
  }
  if(h.needs[meter]<=0)return 'observe';
  // A small local waypoint search, not full pathfinding; existing movement validation is authoritative.
  for(const c of observation.cells.filter(c=>!c.accessible&&c[key]>0)){
    const candidates=tileWaypoints(world.grid,c)
      .sort((a,b)=>dist(h.position,a)-dist(h.position,b)||a.x-b.x||a.z-b.z);
    for(const target of candidates){
      if(dispatch(world,{type:'human.move',id:h.id,target}).ok)return 'seek-'+label;
    }
  }
  return 'waiting-'+label;
}
export function updateSurvival(world,emit,dispatch){
  // Everyone's needs change before decisions. Stable IDs resolve competition for limited supplies.
  const ordered=[...world.humans].sort(compareId);
  for(const h of ordered){
    const n=h.needs;n.hunger=clamp(n.hunger+.08);n.thirst=clamp(n.thirst+.15);n.energy=clamp(n.energy-.12);
  }
  for(const h of ordered){
    const n=h.needs,prior=n.lastDecision;
    let activity;
    if(h.target)activity='moving';
    else {
      const observed=observeHuman(world,h.id);
      for(const choice of choices(n)){
        if(choice==='eat'||choice==='drink'){
          const result=consumeOrSeek(world,h,observed,choice,emit,dispatch);
          if(result.startsWith('waiting-')){activity??=result;continue;}
          activity=result;break;
        }
        if(choice==='rest'){n.energy=clamp(n.energy+1.2);activity='rest';break;}
        activity='observe';break;
      }
    }
    n.lastDecision=activity;
    if(activity!==prior&&activity!=='eat'&&activity!=='drink')emit(world,'human.decision',{entityId:h.id,activity});
  }
}
