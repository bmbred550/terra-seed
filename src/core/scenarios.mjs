/** The worlds offered under "New world". Each keeps the rules it was released with.
 * Rules were added one on top of another, so a world is described by the last layer
 * it uses plus whatever differs from that. */
export const RULE_LAYERS=Object.freeze(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalAdvice','regionalBalance','regionalContact','regionalTechnology','regionalInvention']);
const upTo=(last,extra={})=>({...Object.fromEntries(RULE_LAYERS.slice(0,RULE_LAYERS.indexOf(last)+1).map(k=>[k,true])),lifeEvents:true,reproduction:true,...extra});
const tribes=(count,size,extra={})=>upTo('regionalInvention',{community:true,regionalTribes:true,tribeCount:count,foundersPerTribe:size,...extra});
const regions={regionalGeography:true,regionalExchange:true},settled={...regions,regionalSettlement:true};
const society={...settled,regionalForestFood:true,governanceMode:'player',regionalStrategy:true};
const still={lifeEvents:false,reproduction:false};
export const DEFAULT_SCENARIO='neighbours';
export const SCENARIOS=Object.freeze({
  neighbours:tribes(3,15,{...society,regionalRebalance:true,regionalResilience:true,regionalAid:true,regionalCooperation:true,regionalInstitutions:true,regionalNeighbours:true}),
  institutions:tribes(3,15,{...society,regionalRebalance:true,regionalResilience:true,regionalAid:true,regionalCooperation:true,regionalInstitutions:true}),
  cooperation:tribes(3,15,{...society,regionalRebalance:true,regionalResilience:true,regionalAid:true,regionalCooperation:true}),
  aid:tribes(3,15,{...society,regionalRebalance:true,regionalResilience:true,regionalAid:true}),
  resilience:tribes(3,15,{...society,regionalRebalance:true,regionalResilience:true}),
  peoples:tribes(3,15,{...society,regionalRebalance:true}),
  'peoples-large':tribes(5,20,{...society,regionalRebalance:true}),
  'nine-v15':upTo('regionalInvention',{community:true,regionalRebalance:true}),
  society:tribes(3,15,society),settlement:tribes(5,20,settled),'settlement-small':tribes(3,15,settled),
  diverse:tribes(5,20,regions),tribal:tribes(5,20),
  regional:upTo('regionalInvention',{community:true}),'technology-v25':upTo('regionalTechnology',{community:true}),'contact-v24':upTo('regionalContact',{community:true}),
  small:upTo('regionalInvention'),control:upTo('regionalInvention',still),'yield-trial':upTo('regionalContact',{community:true,regionalYield:true}),
  'phase-i-v23':upTo('regionalBalance',{community:true}),'phase-i-v22':upTo('regionalAdvice',{community:true}),'phase-h2-v20':upTo('regionalCulture',{community:true}),'phase-h-v19':upTo('regionalPsychology',{community:true}),'phase-g2-v18':upTo('regionalLearning',{community:true}),
  'phase-f-v15':upTo('regionalDemography'),'refined-v14':upTo('regionalEcologyRefinement'),'phase-g1-v13':upTo('regionalKnowledge'),'phase-e-v12':upTo('regionalAgriculture'),
  farm:upTo('regionalAgriculture',{...still,agricultureExperiment:true}),'farm-population':upTo('regionalAgriculture',{agricultureExperiment:true}),
  'phase-d-v11':upTo('regionalDisease'),outbreak:upTo('regionalDisease',{...still,outbreakExperiment:true}),'phase-c-v10':upTo('regionalAdaptation'),'phase-b-v9':upTo('regionalBiology'),'watershed-v8':upTo('refined'),legacy:{lifeEvents:true,reproduction:true}
});
