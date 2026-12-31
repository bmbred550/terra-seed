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
export function geographyFor(seed,q,r,{legacy=false}={}){
  // Deterministic coordinate hash. Not a geological reconstruction or a discovered resource.
  const hash=(Math.imul(q+1,73856093)^Math.imul(r+1,19349663)^seed)>>>0;
  const key=legacy||q===0&&r===0?'loam':Object.keys(profiles)[hash%4];
  const p=profiles[key];
  return {geography:{profileId:key,biome:'temperate-grassland',landform:'plain',elevationM:0,slopeDeg:0,
    soilTexture:p.soilTexture,drainage:p.drainage,fertilityIndex:p.fertilityIndex,surfaceWater:'none',
    climateZone:'temperate',bedrock:'unassessed',resourceSurvey:'unassessed'},
    capacityL:p.capacityL,waterL:p.waterL,grassKgM2:p.grassKgM2};
}
export function validGeography(g){
  const p=profiles[g?.profileId];
  return !!p&&Object.hasOwn(profiles,g.profileId)&&g.biome==='temperate-grassland'&&(g.landform==='plain'&&g.surfaceWater==='none'||g.landform==='riverbank'&&g.surfaceWater==='river'||g.landform==='stream-channel'&&g.surfaceWater==='stream')&&g.elevationM===0&&g.slopeDeg===0&&
    g.soilTexture===p.soilTexture&&g.drainage===p.drainage&&g.fertilityIndex===p.fertilityIndex&&
    g.climateZone==='temperate'&&g.bedrock==='unassessed'&&g.resourceSurvey==='unassessed';
}
