// Phase A test parameters preserve the established survival thresholds and priority tiers.
// Scores are utility inputs, not probabilities. Manual intent is a request, never physical ability.
export function motivations(needs){
  const manual=needs.intent!=='auto';
  const need=(action,goal,value,active,tier)=>({
    action,goal,tier,willingness:manual?(needs.intent===action?1:0):active?value/100:0,
    reason:manual?(needs.intent===action?'Manual intent':'Different manual intent'):active?'Active need':'Below activation threshold'
  });
  const result=[
    need('drink','hydrate',needs.thirst,needs.thirst>=60,2),
    need('eat','nourish',needs.hunger,needs.hunger>=60,2),
    need('rest','recover',100-needs.energy,needs.energy<=40||(needs.lastDecision==='rest'&&needs.energy<65),1)
  ];
  const idle=manual?needs.intent==='observe':result.every(m=>m.willingness===0);
  result.push({action:'observe',goal:'understand-surroundings',tier:0,willingness:idle?1:0,reason:idle?'No competing active need or manual observation':'Higher-priority need or different manual intent'});
  return result;
}
