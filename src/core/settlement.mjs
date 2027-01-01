/** Optional settlement mechanics. All material and food quantities are dry mass.
 * No automatic shelter, jobs, knowledge, or capital from a biome label. */
import {regionalWeather} from './environment.mjs';
import {isAlive} from './biology.mjs';
import {ageYears} from './life-events.mjs';
const int=x=>Number.isSafeInteger(x)&&x>=0;
const finite=x=>Number.isFinite(x)&&x>=0;
export const STRUCTURES=Object.freeze({
  shelter:Object.freeze({stock:'shelters',built:'builtShelters',wear:'shelterWear',wood:3000,fibre:400,area:4,life:365,hours:4}),
  rack:Object.freeze({stock:'racks',built:'builtRacks',wear:'rackWear',wood:1000,fibre:200,area:2,life:180,hours:2})
});
export const builtArea=(e,p)=>e.settlement&&p===e.patches[0]?e.settlement.shelters*4+e.settlement.racks*2:0;
export const structureDryKg=e=>e.settlement?Object.values(STRUCTURES).reduce((n,r)=>n+e.settlement[r.stock]*(r.wood+r.fibre)/1000,0):0;
export function wearStructures(e){
  const s=e.settlement;
  for(const r of Object.values(STRUCTURES)){
    s[r.wear]+=s[r.stock]/r.life;
    while(s[r.wear]>=1&&s[r.stock]>0){s[r.wear]--;s[r.stock]--;e.patches[0].detritusKg+=(r.wood+r.fibre)/1000;}
    if(!s[r.stock])s[r.wear]=0;
  }
  for(const [id,x] of Object.entries(s.roles))if(e.day-x.day>90)delete s.roles[id];
}
export function validSettlement(w){
  const e=w.ecology,s=e.settlement;
  if(!w.regionalSettlement)return s===undefined&&e.patches.every(p=>p.woodKg===undefined&&p.woodlandM2===undefined&&p.renewedWoodG===undefined);
  if(!s||!['fishCaught','shelters','racks','builtShelters','builtRacks','woodCollectedG'].every(k=>int(s[k]))||
    !['fishHours','driedKg','buildHours','dryHours','driedTodayKg','shelterWear','rackWear'].every(k=>finite(s[k]))||
    s.driedTodayKg>s.racks+1e-8||!(s.dryDay===null||int(s.dryDay)&&s.dryDay<=e.day)||
    s.shelters>s.builtShelters||s.racks>s.builtRacks||s.shelterWear>=1||s.rackWear>=1||
    Math.abs(s.fishCaught*.005-e.hydrology.fishHarvestedKg)>1e-7||!s.fishSeen||!s.roles||Object.keys(s.roles).length>128)return false;
  return Object.entries(s.fishSeen).every(([id,x])=>e.hydrology.reaches.some(r=>r.id===id)&&int(x.day)&&x.day<=e.day&&int(x.count))&&
    Object.entries(s.roles).every(([id,x])=>/^human:[1-9][0-9]*$/.test(id)&&int(x.day)&&x.day<=e.day&&e.day-x.day<=90&&['fish','fishToday','build','dry','materials'].every(k=>finite(x[k]))&&x.fishToday<=x.fish);
}
export function recordSettlementWork(e,h,role,hours){
  if(!e.settlement)return;
  const roles=e.settlement.roles;
  if(!roles[h.id]&&Object.keys(roles).length>=128){
    const oldest=Object.keys(roles).sort((a,b)=>roles[a].day-roles[b].day||(a<b?-1:a>b?1:0))[0];delete roles[oldest];
  }
  const x=roles[h.id]??(roles[h.id]={day:e.day,fish:0,fishToday:0,build:0,dry:0,materials:0});
  if(x.day!==e.day)x.fishToday=0;x.day=e.day;x[role]+=hours;if(role==='fish')x.fishToday+=hours;
}
export const fishingRate=(e,h)=>{const x=e.settlement?.roles[h.id];return 12+Math.min(4,((x?.fish??0)-(x?.day===e.day?x.fishToday:0))*.03);};
/** Only sleeping/exposure protection for a finite number of residents; outdoor
 * work and climate familiarity still experience the actual weather. */
export function shelteredWeather(w,h,weather){
  if(!w.regionalSettlement||!w.ecology.settlement.shelters)return weather;
  const residents=w.humans.filter(x=>isAlive(x)&&!x.target).sort((a,b)=>{
    const age=x=>ageYears(x,w.tick),v=x=>age(x)<6?100-age(x):age(x)>65?age(x):0;
    return v(b)-v(a)||Number(a.id.split(':')[1])-Number(b.id.split(':')[1]);
  });
  if(!residents.slice(0,w.ecology.settlement.shelters*2).includes(h))return weather;
  const t=weather.temperatureC;
  return {...weather,temperatureC:t<18?t+(18-t)*.4:t>26?t-(t-26)*.25:t};
}
export function dryingWeather(w){const x=regionalWeather(w,w.ecology.day);return x.rainMm<2&&x.temperatureC>10&&x.sunlight>.35;}
export function settlementReport(e){
  if(!e.settlement)return null;const s=e.settlement;
  return {woodlandM2:e.patches.reduce((n,p)=>n+p.woodlandM2,0),standingWoodKg:e.patches.reduce((n,p)=>n+p.woodKg,0),renewedWoodG:e.patches.reduce((n,p)=>n+p.renewedWoodG,0),channelM2:e.hydrology.reaches.reduce((n,r)=>n+r.areaM2,0),
    fishCaught:s.fishCaught,fishHours:s.fishHours,driedKg:s.driedKg,shelters:s.shelters,racks:s.racks,builtShelters:s.builtShelters,builtRacks:s.builtRacks,buildHours:s.buildHours,dryHours:s.dryHours,woodCollectedG:s.woodCollectedG,
    roles:Object.values(s.roles).reduce((n,x)=>{const k=['fish','build','dry','materials'].sort((a,b)=>x[b]-x[a])[0];n[k]=(n[k]??0)+1;return n;},{})};
}
