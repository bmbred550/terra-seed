/** Synthetic dispatch benchmark, not a viable settlement or a full-day benchmark.
 * Every actor has up to 20 directed ties, so we can inspect advice fan-out without
 * conflating ecology, population movement or render performance. Run: npm run advice:scale */
import {createHash} from 'node:crypto';
import {createLivingWorld,dispatch} from '../src/core/world.mjs';
import {initialAdvice} from '../src/core/advice.mjs';
import {FEELINGS,MIND_RULES} from '../src/core/mind.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,regionalLearning:true,regionalPsychology:true,regionalCulture:true,regionalAdvice:true,seed:2,lifeEvents:false};
const make=(n)=>{
  const w=createLivingWorld(options),base=w.humans[0];
  w.humans=Array.from({length:n},(_,i)=>{
    const h=structuredClone(base);h.id='human:'+(i+1);h.advice=initialAdvice(w.seed,h.id);
    for(let j=1;j<=Math.min(n-1,MIND_RULES.tieLimit);j++){
      const id='human:'+((i+j)%n+1);
      h.mind.ties[id]={...Object.fromEntries(FEELINGS.map(k=>[k,(i+j)%17/20])),day:0,at:0,raised:false,died:null,row:null};
    }
    return h;
  });
  return w;
};
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,scope:'synthetic camp-wide advice dispatch only'}));
const sizes=process.argv.slice(2).map(Number);
for(const n of sizes.length?sizes:[100,1000,5000,10000]){
  if(!Number.isSafeInteger(n)||n<2)throw new RangeError('Provide a population of at least two');
  const w=make(n),t=performance.now(),r=dispatch(w,{type:'advice.suggest',topic:'store'}),ms=performance.now()-t;
  if(!r.ok||r.answers.length!==n)throw new Error('Incomplete response');
  console.log(JSON.stringify({people:n,ms:+ms.toFixed(1),yes:r.yes,no:r.no,answerDigest:createHash('sha256').update(JSON.stringify(r)).digest('hex').slice(0,16)}));
}
