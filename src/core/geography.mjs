/** Scenario geography, separate from dynamic ecology and surveyed resources. Flat prototype only. */
const profiles={
  loam:{soilTexture:'loam',drainage:'moderate',fertilityIndex:.65,capacityL:250,waterL:125,grassKgM2:.19},
  clay:{soilTexture:'clay',drainage:'slow',fertilityIndex:.60,capacityL:320,waterL:185,grassKgM2:.21},
  sand:{soilTexture:'sand',drainage:'fast',fertilityIndex:.35,capacityL:160,waterL:60,grassKgM2:.13},
  gravel:{soilTexture:'gravelly-loam',drainage:'fast',fertilityIndex:.45,capacityL:200,waterL:85,grassKgM2:.16}
};
/** Valleys lie side by side, this many tiles apart (see valleys.mjs): 1000 of land
 * and one of ridge. The soil pattern below repeats every 4 tiles, so a multiple of
 * 4 would give every valley the same ground. */
export const VALLEY_SPAN=1001;
export const landOffset=world=>(world.valleys?.here??0)*VALLEY_SPAN;
// Five illustrative flat temperate lowland profiles. Soil shares are integer
// weights (loam, clay, sand, gravel); climate offsets alter physical weather,
// never directly grant harvest, skills, deposits, or population.
export const REGIONAL_PROFILES=Object.freeze([
  {id:'fertile-lowland',label:'Fertile lowland',soil:[60,25,10,5],temp:0,rain:1.05},
  {id:'wet-lowland',label:'Wet clay lowland',soil:[25,60,10,5],temp:1,rain:1.35},
  {id:'dry-lowland',label:'Dry sandy lowland',soil:[15,10,65,10],temp:2,rain:.72},
  {id:'cool-lowland',label:'Cool lowland',soil:[40,25,15,20],temp:-4,rain:1.15},
  {id:'stony-lowland',label:'Stony lowland',soil:[15,15,15,55],temp:-1,rain:.9}
].map(p=>Object.freeze({...p,soil:Object.freeze(p.soil)})));
export function regionalProfile(world,n=world.valleys?.here??0){
  if(!world.regionalGeography)return null;
  const band=Math.floor((n+1)/2);return REGIONAL_PROFILES[((band%5)+5)%5];
}
// New cover is physical and coordinate-defined: a 60-column canopy strip in each selected 100-column patch of
// woodland, plus a downstream widening of the existing freshwater channel.
export function streamWidth(world,r,n=world?.valleys?.here??0){
  if(!world?.regionalSettlement||r<100)return 1;
  return ({'wet-lowland':20,'fertile-lowland':5,'cool-lowland':8,'stony-lowland':3,'dry-lowland':2})[regionalProfile(world,n).id];
}
export function woodlandAt(world,q,r,n=world?.valleys?.here??0){
  if(!world?.regionalSettlement)return false;
  const start=({'wet-lowland':600,'fertile-lowland':700,'cool-lowland':500,'stony-lowland':800,'dry-lowland':900})[regionalProfile(world,n).id];
  return q>=start&&r>=100&&q%100<60;
}
export function woodlandArea(world,p){
  let columns=0;for(let q=p.q;q<p.q+p.columns;q++)if(woodlandAt(world,q,p.r))columns++;
  return columns*p.rows;
}
export function geographyAt(world,q,r,n=world.valleys?.here??0){
  const g=geographyFor(world.seed,q+n*VALLEY_SPAN,r,{region:regionalProfile(world,n)});
  if(world.regionalSettlement){
    if(r>=100&&q>=1&&q<=streamWidth(world,r,n))g.geography.biome='freshwater-marsh';
    else if(woodlandAt(world,q,r,n))g.geography.biome='temperate-woodland';
  }
  return g;
}
export function geographyFor(seed,q,r,{legacy=false,region=null}={}){
  // Deterministic coordinate hash. Not a geological reconstruction or a discovered resource.
  const hash=(Math.imul(q+1,73856093)^Math.imul(r+1,19349663)^seed)>>>0;
  let key=legacy||q===0&&r===0?'loam':Object.keys(profiles)[hash%4];
  if(region){
    let h=Math.imul(hash^(hash>>>16),0x7feb352d)>>>0;
    h=Math.imul(h^(h>>>15),0x846ca68b)>>>0;
    let share=((h^(h>>>16))>>>0)%100;
    key=Object.keys(profiles)[region.soil.findIndex(w=>(share-=w)<0)];
  }
  const p=profiles[key];
  return {geography:{profileId:key,biome:'temperate-grassland',landform:'plain',elevationM:0,slopeDeg:0,
    soilTexture:p.soilTexture,drainage:p.drainage,fertilityIndex:p.fertilityIndex,surfaceWater:'none',
    climateZone:'temperate',...(region?{regionalProfile:region.id}:{}),bedrock:'unassessed',resourceSurvey:'unassessed'},
    capacityL:p.capacityL,waterL:p.waterL,grassKgM2:p.grassKgM2};
}
export function validGeography(g){
  const p=profiles[g?.profileId];
  return !!p&&Object.hasOwn(profiles,g.profileId)&&['temperate-grassland','temperate-woodland','freshwater-marsh'].includes(g.biome)&&(g.landform==='plain'&&g.surfaceWater==='none'||g.landform==='riverbank'&&g.surfaceWater==='river'||g.landform==='stream-channel'&&g.surfaceWater==='stream')&&g.elevationM===0&&g.slopeDeg===0&&
    g.soilTexture===p.soilTexture&&g.drainage===p.drainage&&g.fertilityIndex===p.fertilityIndex&&
    g.climateZone==='temperate'&&(g.regionalProfile===undefined||REGIONAL_PROFILES.some(p=>p.id===g.regionalProfile))&&g.bedrock==='unassessed'&&g.resourceSurvey==='unassessed';
}
