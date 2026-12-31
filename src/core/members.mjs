/** Transient set of the people really in this world, so checking that an actor is
 * genuine does not scan everybody. Rebuilt whenever the list changes. */
const cache=new WeakMap();
export function isMember(world,h){
  let c=cache.get(world);
  if(!c||c.people!==world.humans||c.size!==world.humans.length||c.day!==world.ecology?.day){c={people:world.humans,size:world.humans.length,day:world.ecology?.day,members:new Set(world.humans)};cache.set(world,c);}
  return c.members.has(h);
}
