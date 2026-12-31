import {hypot} from './dmath.mjs';
import {tileAtPoint,tileDistance,coordinate,tilesWithinDistance} from './grid.mjs';
import {riverWaterAccessible} from './river.mjs';
import {isAlive} from './biology.mjs';
import {chooseAction} from './decision/engine.mjs';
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
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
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
  const h=world.humans.find(e=>e.id===id);if(!isAlive(h))return null;
  const current=tileAtPoint(world,h.position);
  const cells=tilesWithinDistance(world,h.position,OBSERVATION_RADIUS_M)
    .sort((a,b)=>tileDistance(world.grid,a,h.position)-tileDistance(world.grid,b,h.position)||compareId(a,b))
    .map(c=>({id:c.id,...coordinate(c),geography:{...c.geography},foodKg:c.supplies.foodKg,drinkingWaterL:c.supplies.drinkingWaterL,accessible:c.id===current?.id,waterAccessible:riverWaterAccessible(world,h,c)}));
  const humans=world.humans.filter(o=>isAlive(o)&&o.id!==id&&dist(o.position,h.position)<=OBSERVATION_RADIUS_M)
    .sort(compareId).map(o=>({id:o.id,position:{...o.position}}));
  return {radiusM:OBSERVATION_RADIUS_M,cells,humans};
}
export function setIntent(h,intent){
  if(!isAlive(h)||!INTENTS.includes(intent))return false;
  h.needs.intent=intent;return true;
}
// Diagnostic cache only: not serialized and never consulted when making decisions.
const traces=new WeakMap();
function contextFor(world,h,validateMove){
  return {needs:{...h.needs},observation:observeHuman(world,h.id),grid:{...world.grid},
    position:{...h.position},checkMove:target=>validateMove(world,h.id,target)};
}
export function inspectDecision(world,id,validateMove){
  const h=world.humans.find(e=>e.id===id);if(!h)return null;
  if(!isAlive(h))return {source:'terminal life state',tick:h.biology.death.tick,activity:'dead',selected:null,candidates:[]};
  const actual=traces.get(world)?.get(id);
  if(actual)return structuredClone({...actual,source:'last decision'});
  if(h.target)return {source:'current movement',tick:world.tick,activity:'moving',selected:null,candidates:[]};
  return {source:'preview (not executed)',tick:world.tick,...chooseAction(contextFor(world,h,validateMove))};
}
function executeSurvival(world,h,command,emit,dispatch){
  if(!isAlive(h)||h.target)return {ok:false,reason:'Deceased or already moving'};
  switch(command.type){
    case 'move':return dispatch(world,{type:'human.move',id:h.id,target:command.target});
    case 'observe':return {ok:true};
    case 'rest':h.needs.energy=clamp(h.needs.energy+1.2);return {ok:true};
    case 'eat':
    case 'drink':{
      const eat=command.type==='eat',key=eat?'foodKg':'drinkingWaterL',meter=eat?'hunger':'thirst',portion=eat?.10:.15;
      const local=tileAtPoint(world,h.position),c=world.cells.find(c=>c.id===command.cellId);
      if(!c||(c.id!==local?.id&&(eat||!riverWaterAccessible(world,h,c))))return {ok:false,reason:'Not on the requested tile'};
      const taken=Math.min(portion,c.supplies[key],h.needs[meter]*portion/35);
      if(taken<=0)return {ok:false,reason:'No usable supply or unmet need'};
      c.supplies[key]=Math.max(0,c.supplies[key]-taken);
      if(!eat&&c.river)c.river.consumedL+=taken;
      h.needs[meter]=clamp(h.needs[meter]-taken/portion*35);
      emit(world,eat?'human.ate':'human.drank',{entityId:h.id,cellId:c.id,[key]:taken});
      return {ok:true};
    }
    default:return {ok:false,reason:'Unsupported survival command'};
  }
}
export function updateSurvival(world,emit,dispatch,validateMove){
  // Everyone's needs change before decisions. Stable IDs resolve competition for limited supplies.
  const ordered=world.humans.filter(isAlive).sort(compareId);
  for(const h of ordered){
    const n=h.needs;n.hunger=clamp(n.hunger+.08);n.thirst=clamp(n.thirst+.15);n.energy=clamp(n.energy-.12);
  }
  for(const h of ordered){
    const n=h.needs,prior=n.lastDecision;
    const trace=h.target?{activity:'moving',selected:null,candidates:[]}:
      chooseAction(contextFor(world,h,validateMove),{execute:command=>executeSurvival(world,h,command,emit,dispatch)});
    const {activity}=trace;
    if(!traces.has(world))traces.set(world,new Map());
    traces.get(world).set(h.id,{tick:world.tick,...trace});
    n.lastDecision=activity;
    if(activity!==prior&&activity!=='eat'&&activity!=='drink')emit(world,'human.decision',{entityId:h.id,activity});
  }
}
