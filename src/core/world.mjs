/** Canonical SI units: x/z horizontal metres; y up; grass surface y=0. */
export const SCHEMA_VERSION = 1;
export const TICK_SECONDS = 0.25;
export const ECOLOGY_INTERVAL = 240; // one simulated minute
export const HUMAN_RADIUS_M = 0.135; // symbolic marker, not anatomical scale
const SPEED_M_S = 0.4;
const EPS = 1e-8;
export const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const copy = value => JSON.parse(JSON.stringify(value));
const finite = n => typeof n === 'number' && Number.isFinite(n);
const pos = p => !!p && finite(p.x) && finite(p.z);
const integer = n => Number.isSafeInteger(n);
const inRange = (v,lo,hi) => finite(v) && v >= lo && v <= hi;
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const point = (x,z) => ({x,z});
const event = (s,type,details={}) => {
  s.events.push({id:s.nextEventId++, tick:s.tick, type, ...details});
  // Debug/event window only; canonical save has no dependence on this history.
  if (s.events.length > 200) s.events.splice(0,s.events.length-200);
};
export const cellId = (x,z) => `land:${x}:${z}`;
export function makeCell(x,z) {
  return {id:cellId(x,z), x,z, surfaceY:0, soilDepthM:1, grassKgM2:0.19, waterL:125, capacityL:250, organicKgM2:5.5};
}
export function createWorld({seed=20261230,width=2,length=1}={}) {
  if (!integer(width)||!integer(length)||width<2||length<1||width*length>10000||!integer(seed)||seed<0||seed>0xffffffff) throw new RangeError('Invalid initial world dimensions or seed');
  const cells=[];
  for(let z=0;z<length;z++) for(let x=0;x<width;x++) cells.push(makeCell(x,z));
  const s={schemaVersion:SCHEMA_VERSION, seed, tick:0, nextEventId:1, dimensions:{widthM:width,lengthM:length,soilDepthM:1}, climate:{temperatureC:18,rainMmPerHour:0,sunlight:0.75}, cells, humans:[
    {id:'human:1',name:'Human 01',clanId:'clan:1',position:point(.37,.32),radiusM:HUMAN_RADIUS_M,target:null},
    {id:'human:2',name:'Human 02',clanId:'clan:1',position:point(.94,.70),radiusM:HUMAN_RADIUS_M,target:null},
    {id:'human:3',name:'Human 03',clanId:'clan:1',position:point(1.57,.35),radiusM:HUMAN_RADIUS_M,target:null}
  ], clans:[{id:'clan:1',name:'First clan'}], events:[]};
  event(s,'world.created',{seed}); return s;
}
function validCenter(s,p,r){return pos(p)&&p.x>=r-EPS&&p.z>=r-EPS&&p.x<=s.dimensions.widthM-r+EPS&&p.z<=s.dimensions.lengthM-r+EPS;}
function clear(s,h,p){return s.humans.every(other=>other.id===h.id||distance(other.position,p)>=h.radiusM+other.radiusM-EPS);}
// Linear continuous movement: do not tunnel through occupied space.
function clearPath(s,h,p){
  const a=h.position,dx=p.x-a.x,dz=p.z-a.z,den=dx*dx+dz*dz;
  return s.humans.every(o=>{
    if(o.id===h.id)return true;
    const t=den?clamp(((o.position.x-a.x)*dx+(o.position.z-a.z)*dz)/den,0,1):0;
    return distance(o.position,point(a.x+t*dx,a.z+t*dz))>=h.radiusM+o.radiusM-EPS;
  });
}
/** All user/system actions cross the same validation boundary. Rejection changes nothing. */
export function dispatch(state,action){
  if(!action||typeof action!=='object')return {ok:false,reason:'Invalid action.'};
  switch(action.type){
    case 'human.move': {
      const h=state.humans.find(e=>e.id===action.id);
      if(!h)return {ok:false,reason:'Unknown human.'};
      if(!validCenter(state,action.target,h.radiusM)) return {ok:false,reason:'Target outside grassland or too close to its edge.'};
      if(!clear(state,h,action.target)) return {ok:false,reason:'Target occupied by another human.'};
      if(!clearPath(state,h,action.target)) return {ok:false,reason:'Path obstructed. Choose a waypoint.'};
      h.target=point(action.target.x,action.target.z); event(state,'human.move.requested',{entityId:h.id,target:{...h.target}});return {ok:true};
    }
    case 'human.stop':{
      const h=state.humans.find(e=>e.id===action.id);if(!h)return {ok:false,reason:'Unknown human.'};
      h.target=null;event(state,'human.stopped',{entityId:h.id});return {ok:true};
    }
    case 'land.water':{
      const c=state.cells.find(e=>e.id===action.id);
      if(!c||!finite(action.litres)||action.litres<=0||action.litres>250)return {ok:false,reason:'Invalid land or water amount.'};
      const added=Math.min(c.capacityL-c.waterL,action.litres); c.waterL+=added;
      event(state,'land.watered',{cellId:c.id,addedL:added,overflowL:action.litres-added});return {ok:true,addedL:added};
    }
    case 'land.trim':{
      const c=state.cells.find(e=>e.id===action.id);
      if(!c||!inRange(action.fraction,0,1))return {ok:false,reason:'Invalid land or trim fraction.'};
      const removed=c.grassKgM2*action.fraction;c.grassKgM2-=removed;
      event(state,'land.trimmed',{cellId:c.id,removedKg:removed});return {ok:true,removedKg:removed};
    }
    default:return {ok:false,reason:'Unsupported action.'};
  }
}
/** Fixed-step runner. The caller chooses how many ticks, the renderer never changes state. */
export function step(state,count=1){
  if(!integer(count)||count<0||count>100000||!integer(state.tick+count))throw new RangeError('Invalid tick count');
  for(let n=0;n<count;n++){
    state.tick++;
    // Stable entity order and explicit collisions. A blocked agent stops, not teleports.
    for(const h of state.humans){
      if(!h.target)continue;
      const d=distance(h.position,h.target);
      const t=d===0?1:Math.min(1,SPEED_M_S*TICK_SECONDS/d);
      const p=point(h.position.x+(h.target.x-h.position.x)*t,h.position.z+(h.target.z-h.position.z)*t);
      if(!validCenter(state,p,h.radiusM)||!clearPath(state,h,p)){h.target=null;event(state,'human.blocked',{entityId:h.id});continue;}
      h.position=p;
      if(t===1){h.target=null;event(state,'human.arrived',{entityId:h.id});}
    }
    if(state.tick%ECOLOGY_INTERVAL===0)updateEcology(state);
  }
  return state;
}
function updateEcology(s){
  // Deliberately coarse bounded placeholder, not a calibrated ecology model.
  for(const c of s.cells){
    const rainL=s.climate.rainMmPerHour/60; // 1 mm rain over a m² = 1 L
    const evapL=Math.max(0,s.climate.temperatureC)*s.climate.sunlight*.00055;
    c.waterL=clamp(c.waterL+rainL-evapL,0,c.capacityL);
    const moisture=c.waterL/c.capacityL;
    const ideal=clamp(1-Math.abs(s.climate.temperatureC-18)/25,0,1);
    const growth=.000025*ideal*s.climate.sunlight*clamp(moisture*2,0,1)*(1-c.grassKgM2/.35);
    const decay=moisture<.1?.000045:0;
    c.grassKgM2=clamp(c.grassKgM2+growth-decay,0,.35);
  }
}
/** Expanding in +x/+z keeps old cell IDs, positions and state unchanged. */
export function expandWorld(s,width,length){
  if(!integer(width)||!integer(length)||width<s.dimensions.widthM||length<s.dimensions.lengthM||width*length>10000)throw new RangeError('Invalid expansion');
  if(width===s.dimensions.widthM&&length===s.dimensions.lengthM)return s;
  const ids=new Set(s.cells.map(c=>c.id));
  for(let z=0;z<length;z++)for(let x=0;x<width;x++)if(!ids.has(cellId(x,z)))s.cells.push(makeCell(x,z));
  s.cells.sort((a,b)=>a.z-b.z||a.x-b.x);
  s.dimensions.widthM=width;s.dimensions.lengthM=length;event(s,'world.expanded',{widthM:width,lengthM:length});return s;
}
export function snapshot(s){return copy(s);}
export function serialize(s){return JSON.stringify(s);}
/** Strict save boundary. Add explicit migrations when the schema changes. */
export function deserialize(json){
  const s=JSON.parse(json);
  if(!s||s.schemaVersion!==SCHEMA_VERSION)throw new Error('Unsupported world schema');
  const d=s.dimensions;
  if(!d||!integer(d.widthM)||!integer(d.lengthM)||d.widthM<2||d.lengthM<1||d.widthM*d.lengthM>10000||d.soilDepthM!==1||!integer(s.tick)||s.tick<0||!integer(s.seed)||s.seed<0||s.seed>0xffffffff||!integer(s.nextEventId)||s.nextEventId<1)throw new Error('Invalid world metadata');
  if(!s.climate||!inRange(s.climate.temperatureC,-80,80)||!inRange(s.climate.rainMmPerHour,0,1000)||!inRange(s.climate.sunlight,0,1))throw new Error('Invalid climate');
  if(!Array.isArray(s.cells)||s.cells.length!==d.widthM*d.lengthM)throw new Error('Invalid terrain');
  const unique=new Set();
  for(const c of s.cells){
    if(!c||!integer(c.x)||!integer(c.z)||c.x<0||c.z<0||c.x>=d.widthM||c.z>=d.lengthM||c.id!==cellId(c.x,c.z)||unique.has(c.id)||c.surfaceY!==0||c.soilDepthM!==1||!finite(c.capacityL)||c.capacityL<=0||!inRange(c.waterL,0,c.capacityL)||!inRange(c.grassKgM2,0,.35)||!finite(c.organicKgM2)||c.organicKgM2<0)throw new Error('Invalid land cell');unique.add(c.id);
  }
  if(!Array.isArray(s.clans)||!Array.isArray(s.humans)||!Array.isArray(s.events)||s.events.length>200)throw new Error('Invalid entities or events');
  const clanIds=new Set();for(const c of s.clans){if(!c||typeof c.id!=='string'||!c.id||typeof c.name!=='string'||clanIds.has(c.id))throw new Error('Invalid clan');clanIds.add(c.id);}
  const humanIds=new Set();for(const h of s.humans){if(!h||typeof h.id!=='string'||!h.id||typeof h.name!=='string'||humanIds.has(h.id)||!clanIds.has(h.clanId)||!inRange(h.radiusM,.01,.5)||!validCenter(s,h.position,h.radiusM)||(h.target!==null&&!validCenter(s,h.target,h.radiusM)))throw new Error('Invalid human');humanIds.add(h.id);}
  for(const h of s.humans)if(!clear(s,h,h.position))throw new Error('Overlapping humans');
  let last=0;for(const e of s.events){if(!e||!integer(e.id)||e.id<=last||e.id>=s.nextEventId||!integer(e.tick)||e.tick<0||e.tick>s.tick||typeof e.type!=='string')throw new Error('Invalid event');last=e.id;}
  return s;
}
