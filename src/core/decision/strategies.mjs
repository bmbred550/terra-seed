import {hypot} from '../dmath.mjs';
import {tileWaypoints} from '../grid.mjs';
import {motivations} from './motivations.mjs';
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
/** Plans are short, contingent sequences, not a persistent queue. Replan at each minute. */
export function survivalPlans(context){
  const {needs,observation,grid,position}=context;
  const plans=[];
  for(const motivation of motivations(needs)){
    const {action,goal}=motivation;
    if(action==='eat'||action==='drink'){
      const key=action==='eat'?'foodKg':'drinkingWaterL',meter=action==='eat'?'hunger':'thirst';
      const label=action==='eat'?'food':'water';
      const local=observation.cells.find(c=>(c.accessible||action==='drink'&&c.waterAccessible)&&c[key]>0);
      if(needs[meter]<=0&&needs.intent===action){
        plans.push({motivation,goal,strategy:'already-satisfied',action:'observe',steps:['observe'],outcome:'observe'});
        continue;
      }
      plans.push({motivation,goal,strategy:'consume-local',action,steps:[action],targetId:local?.id??null,outcome:action,waiting:'waiting-'+label});
      // Existing behavior: seek only when local stock is absent. Targets come from observations.
      if(!local&&needs[meter]>0){
        for(const c of observation.cells.filter(c=>!(c.accessible||action==='drink'&&c.waterAccessible)&&c[key]>0)){
          const points=tileWaypoints(grid,c).sort((a,b)=>distance(a,position)-distance(b,position)||a.x-b.x||a.z-b.z);
          for(const target of points)plans.push({motivation,goal,strategy:'seek-then-consume',action:'move',steps:['move',action],targetId:c.id,target,outcome:'seek-'+label,waiting:'waiting-'+label});
        }
      }
    }else plans.push({motivation,goal,strategy:action==='rest'?'rest-in-place':'observe-local',action,steps:[action],outcome:action});
  }
  return plans;
}
