import {createLivingWorld,advanceDays,dispatch,serialize,deserialize} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {strategyReport,recommendStrategy} from '../src/core/strategy.mjs';
import {localInfluence} from '../src/core/tribes.mjs';
import {withValley} from '../src/core/valleys.mjs';
const seed=Number(process.argv[2]??1),years=Number(process.argv[3]??5),mode=process.argv[4]??'adaptive';
let w=createLivingWorld({...SCENARIOS.institutions,seed});let proposals=0;
for(let year=0;year<years;year++){
  for(let elapsed=0;elapsed<365;){
    if(mode!=='none'){
      const camps=[...new Set(w.humans.filter(h=>isAlive(h)&&h.tribeId===w.strategy.tribe).map(h=>h.valley))];
      for(const n of camps){
        const policy=withValley(w,n,()=>{const local=w.humans.filter(h=>isAlive(h)&&h.tribeId===w.strategy.tribe),id=localInfluence(w,local)[0]?.id,leader=local.find(h=>h.id===id)??local[0];return mode==='seasonal'?'seasonal':recommendStrategy(w,leader);});
        if(dispatch(w,{type:'governance.propose',valley:n,policy}).ok)proposals++;
      }
    }
    const days=Math.min(30,365-elapsed);advanceDays(w,days);elapsed+=days;
  }
  const r=strategyReport(w),e=[w.ecology,...w.valleys.list.map(v=>v.ecology)],out={seed,mode,year:year+1,proposals,living:r.people,accepted:e.reduce((n,e)=>n+e.governance.accepted,0),rejected:e.reduce((n,e)=>n+e.governance.rejected,0),enacted:r.enacted,annual:r.lastYear,milestone:r.milestone};
  console.log(JSON.stringify(out));const s=serialize(w);w=deserialize(s);if(s!==serialize(w))throw Error('Save mismatch');
}
