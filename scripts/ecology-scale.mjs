/** Synthetic one-day regional throughput benchmark, stationary actors only.
 * Not a viable settlement, device benchmark or proof of million-agent support. */
import {createLivingWorld,expandWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {initialPopulation,initialDemography} from '../src/core/population.mjs';
import {initialOutlook} from "../src/core/household.mjs";
import {initialLearning,knowledgeReport} from '../src/core/knowledge-state.mjs';
import {initialImmuneHistory} from '../src/core/disease-state.mjs';
import {diseaseReport} from '../src/core/disease.mjs';
import {initialAdaptation} from '../src/core/adaptation.mjs';
import {initialBiology,initialNutrition} from '../src/core/biology.mjs';
import {initialNeeds} from '../src/core/survival.mjs';
import {initialSubsistence} from '../src/core/subsistence.mjs';
import {tileCenter} from '../src/core/grid.mjs';
for(const count of [100,1000,10000]){
  const regionalDemography=process.argv.includes("--household"),regionalEcologyRefinement=regionalDemography||process.argv.includes("--sustainability"),regionalKnowledge=regionalEcologyRefinement||process.argv.includes("--knowledge"),regionalAgriculture=regionalKnowledge||process.argv.includes("--agriculture"),regionalDisease=regionalAgriculture||process.argv.includes("--disease"),regionalAdaptation=regionalDisease||process.argv.includes("--adaptation"),regionalBiology=regionalAdaptation||process.argv.includes("--biology");
  const w=createLivingWorld({lifeEvents:false,refined:regionalBiology||process.argv.includes("--refined"),regionalBiology,regionalAdaptation,regionalDisease,regionalAgriculture,regionalKnowledge,regionalEcologyRefinement,regionalDemography,outbreakExperiment:regionalDisease});
  const seededDisease=w.humans[0].biology.disease;
  const side=Math.max(32,Math.ceil(Math.sqrt(count)));expandWorld(w,side,side);
  w.humans=Array.from({length:count},(_,i)=>{
    const id='human:'+(i+1),position=tileCenter(w.grid,w.cells[i]);
    return {id,name:id,clanId:'clan:1',position,radiusM:.135,target:null,needs:initialNeeds(id),
      biology:{...initialBiology(),ageAtStartYears:30,ageReferenceTick:0,disease:i===0?seededDisease:null,...(regionalBiology?{nutrition:initialNutrition()}:{})},subsistence:initialSubsistence(regionalAgriculture),...(regionalAdaptation?{adaptation:initialAdaptation()}:{ }),...(regionalDisease?{immuneHistory:initialImmuneHistory()}:{}),...(regionalKnowledge?{learning:initialLearning()}:{}),...(regionalDemography?{outlook:initialOutlook(w.seed,id,w.regionalLearning)}:{}),demography:initialDemography()};
  });
  w.population=initialPopulation(w);
  if(regionalDisease)advanceDays(w,3);
  const a=performance.now();advanceDays(w,1);const b=performance.now(),save=serialize(w),c=performance.now();deserialize(save);const d=performance.now();
  console.log(JSON.stringify({people:count,cells:w.cells.length,dayMs:Math.round(b-a),saveBytes:Buffer.byteLength(save),serializeMs:Math.round(c-b),loadMs:Math.round(d-c),shortfallPersonDays:w.ecology.metrics.shortfallDays,...(regionalDisease?{disease:diseaseReport(w)}:{}),...(regionalAgriculture?{care:w.ecology.farming.lastCare}:{}),...(regionalKnowledge?{knowledge:knowledgeReport(w)}:{})}));
}
