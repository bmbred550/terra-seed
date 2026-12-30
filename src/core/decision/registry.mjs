// Categories are extension contracts, not enabled actions. Crime is deliberately not a category.
export const ACTION_CATEGORIES=Object.freeze(['survival','movement','production','exchange','knowledge','social','reproduction','conflict']);
export function createActionRegistry(definitions){
  const entries=new Map();
  for(const d of definitions){
    if(!d||typeof d.id!=='string'||!d.id||entries.has(d.id)||!ACTION_CATEGORIES.includes(d.category)||typeof d.ability!=='function'||typeof d.willingness!=='function'||typeof d.command!=='function')throw new Error('Invalid or duplicate action definition');
    entries.set(d.id,Object.freeze({...d}));
  }
  return Object.freeze({get:id=>entries.get(id),list:()=>[...entries.values()]});
}
const feasible=(ok,reason)=>({score:ok?1:0,feasible:ok,reason});
const desire=(_context,plan)=>({score:plan.motivation.willingness,reason:plan.motivation.reason});
const consume=(id,key,meter)=>({
  id,category:'survival',willingness:desire,
  ability:({observation,needs},plan)=>{
    const cell=observation.cells.find(c=>c.id===plan.targetId&&(c.accessible||id==='drink'&&c.waterAccessible));
    return feasible(!!cell&&cell[key]>0&&needs[meter]>0,
      !cell||!cell[key]?'No accessible '+(id==='eat'?'food':'drinking water'):needs[meter]<=0?'Need already satisfied':'Local stock and unmet need');
  },
  command:plan=>({type:id,cellId:plan.targetId})
});
export const survivalActions=createActionRegistry([
  consume('eat','foodKg','hunger'),consume('drink','drinkingWaterL','thirst'),
  {id:'rest',category:'survival',ability:()=>feasible(true,'Rest is supported in this fixture'),willingness:desire,command:()=>({type:'rest'})},
  {id:'observe',category:'knowledge',ability:()=>feasible(true,'Local observation is available'),willingness:desire,command:()=>({type:'observe'})},
  {id:'move',category:'movement',willingness:desire,
    ability:({checkMove},plan)=>{const r=plan.target?checkMove(plan.target):{ok:false,reason:'No observed destination'};return r.ok?{score:r.ability??1,feasible:true,reason:'Validated movement route; health and energy capacity'}:feasible(false,r.reason);},
    command:plan=>({type:'move',target:plan.target})}
]);

/** Reserved production adapter. A future domain supplies method-specific checks and a
 * finite resource transaction executor. This only constructs a proposal, never produces anything.
 */
export function productionAction({methodId,ability,willingness}){
  if(typeof methodId!=='string'||!methodId||typeof ability!=='function'||typeof willingness!=='function')throw new Error('Invalid production method');
  return {id:'produce:'+methodId,category:'production',ability,willingness,
    command:plan=>({type:'produce',methodId,siteId:plan.targetId,parameters:plan.parameters??{}})};
}
