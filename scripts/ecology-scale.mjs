/** Synthetic one-day regional throughput benchmark, stationary actors only.
 * Not a viable settlement, device benchmark or proof of million-agent support. */
import {createLivingWorld,expandWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {initialPopulation,initialDemography} from '../src/core/population.mjs';
import {initialAdaptation} from '../src/core/adaptation.mjs';
import {initialBiology,initialNutrition} from '../src/core/biology.mjs';
import {initialNeeds} from '../src/core/survival.mjs';
import {initialSubsistence} from '../src/core/subsistence.mjs';
import {tileCenter} from '../src/core/grid.mjs';
for(const count of [100,1000,10000]){
  const regionalAdaptation=process.argv.includes("--adaptation"),regionalBiology=regionalAdaptation||process.argv.includes("--biology");
  const w=createLivingWorld({lifeEvents:false,refined:regionalBiology||process.argv.includes("--refined"),regionalBiology,regionalAdaptation});
  const side=Math.max(32,Math.ceil(Math.sqrt(count)));expandWorld(w,side,side);
  w.humans=Array.from({length:count},(_,i)=>{
    const id='human:'+(i+1),position=tileCenter(w.grid,w.cells[i]);
    return {id,name:id,clanId:'clan:1',position,radiusM:.135,target:null,needs:initialNeeds(id),
      biology:{...initialBiology(),ageAtStartYears:30,ageReferenceTick:0,...(regionalBiology?{nutrition:initialNutrition()}:{})},subsistence:initialSubsistence(),...(regionalAdaptation?{adaptation:initialAdaptation()}:{ }),demography:initialDemography()};
  });
  w.population=initialPopulation(w);
  const a=performance.now();advanceDays(w,1);const b=performance.now(),save=serialize(w),c=performance.now();deserialize(save);const d=performance.now();
  console.log(JSON.stringify({people:count,cells:w.cells.length,dayMs:Math.round(b-a),saveBytes:Buffer.byteLength(save),serializeMs:Math.round(c-b),loadMs:Math.round(d-c),shortfallPersonDays:w.ecology.metrics.shortfallDays}));
}
