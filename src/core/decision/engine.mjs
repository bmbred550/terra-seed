import {survivalActions} from './registry.mjs';
import {survivalPlans} from './strategies.mjs';
const score=value=>{if(!Number.isFinite(value)||value<0||value>1)throw new RangeError('Decision score must be in [0,1]');return value;};
/** Generic pure evaluator. A definition may add skill/technology or belief factors later.
 * A hard feasibility gate cannot be overridden by willingness or a nonzero ability score.
 */
export function evaluatePlans(context,plans,registry=survivalActions){
  return plans.map((plan,index)=>{
    const definition=registry.get(plan.action);
    if(!definition)throw new Error('Unregistered action: '+plan.action);
    const a=definition.ability(context,plan),w=definition.willingness(context,plan);
    const ability=score(a.score),willingness=score(w.score);
    return {...plan,index,category:definition.category,ability,willingness,feasible:a.feasible===true,
      abilityReason:a.reason,willingnessReason:w.reason,priority:a.feasible===true?ability*willingness:0};
  }).sort((a,b)=>b.motivation.tier-a.motivation.tier||b.priority-a.priority||b.willingness-a.willingness||a.index-b.index);
}
/** Evaluate and attempt viable plans in order. The executor revalidates the structured command.
 * Failed candidates may fall back to another plan; no speculative state writes here.
 */
export function chooseAction(context,{plans=survivalPlans(context),registry=survivalActions,execute}={}){
  const candidates=evaluatePlans(context,plans,registry);
  let selected=null,waiting=null;
  for(const c of candidates){
    if(c.willingness<=0)continue;
    if(c.waiting&&!waiting)waiting=c.waiting;
    if(!c.feasible||c.ability<=0)continue;
    const command=registry.get(c.action).command(c);
    const result=execute?execute(command):{ok:true};
    if(result.ok){selected=c;break;}
    c.executionReason=result.reason??'Execution rejected';
  }
  return {candidates,selected,activity:selected?.outcome??waiting??'observe'};
}
