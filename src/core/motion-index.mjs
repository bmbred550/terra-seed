/** Transient swept-collision broad phase, never persisted.
 * Rebuilt at each public step; positions updated immediately in stable motion order.
 * Exact circle/segment narrow phase remains in world.mjs. */
import {isAlive} from './biology.mjs';
export function motionIndex(humans){
  const buckets=new Map(),key=(x,z)=>x+':'+z,cell=p=>key(Math.floor(p.x),Math.floor(p.z));
  let maxRadius=0;
  const add=h=>{const k=cell(h.position);if(!buckets.has(k))buckets.set(k,new Set());buckets.get(k).add(h);};
  for(const h of humans)if(isAlive(h)){add(h);maxRadius=Math.max(maxRadius,h.radiusM);}
  return {
    candidates(a,b,radius){
      const pad=radius+maxRadius,found=[];
      for(let z=Math.floor(Math.min(a.z,b.z)-pad);z<=Math.floor(Math.max(a.z,b.z)+pad);z++)
        for(let x=Math.floor(Math.min(a.x,b.x)-pad);x<=Math.floor(Math.max(a.x,b.x)+pad);x++)
          for(const h of buckets.get(key(x,z))??[])found.push(h);
      return found;
    },
    relocate(h,old){const a=cell(old),b=cell(h.position);if(a===b)return;buckets.get(a)?.delete(h);add(h);}
  };
}
