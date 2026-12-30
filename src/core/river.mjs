import {tileAtPoint,tileDistance,neighbors} from './grid.mjs';
/** A small riverbank access point fed by an explicit upstream boundary. No full hydrology yet. */
export const RIVER_CAPACITY_L=1;
export const RIVER_INFLOW_L_PER_MINUTE=.06;
export function configureRiver(cell){
  cell.geography={...cell.geography,landform:'riverbank',surfaceWater:'river'};
  cell.grassKgM2=0;
  cell.supplies.drinkingWaterL=RIVER_CAPACITY_L;
  cell.river={capacityL:RIVER_CAPACITY_L,inflowLPerMinute:RIVER_INFLOW_L_PER_MINUTE,inflowL:0,outflowL:0,consumedL:0};
}
export function updateRiver(cell){
  if(!cell.river)return;
  const r=cell.river,amount=r.inflowLPerMinute;
  const overflow=Math.max(0,cell.supplies.drinkingWaterL+amount-r.capacityL);
  r.inflowL+=amount;r.outflowL+=overflow;
  cell.supplies.drinkingWaterL=Math.min(r.capacityL,cell.supplies.drinkingWaterL+amount);
}
export function validRiver(cell){
  const r=cell.river;
  if(cell.geography.surfaceWater!=='river')return r===undefined;
  if(!r||r.capacityL!==RIVER_CAPACITY_L||r.inflowLPerMinute!==RIVER_INFLOW_L_PER_MINUTE||cell.grassKgM2!==0)return false;
  if(!['inflowL','outflowL','consumedL'].every(k=>Number.isFinite(r[k])&&r[k]>=0&&r[k]<=Number.MAX_SAFE_INTEGER))return false;
  if(cell.supplies.drinkingWaterL>r.capacityL)return false;
  const balance=r.capacityL+r.inflowL-r.outflowL-r.consumedL;
  return Math.abs(balance-cell.supplies.drinkingWaterL)<=1e-8*Math.max(1,r.inflowL);
}

export const RIVER_REACH_M=.75;
// Bank access is from the river tile or an adjacent tile within the same local observation radius.
export function riverWaterAccessible(world,h,cell){
  if(!cell?.river)return false;
  const current=tileAtPoint(world,h.position);
  return !!current&&(current.id===cell.id||neighbors(world,current).some(c=>c.id===cell.id)&&tileDistance(world.grid,cell,h.position)<=RIVER_REACH_M);
}
