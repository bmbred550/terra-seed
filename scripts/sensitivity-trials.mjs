/** v0.4.10 paired sensitivity trials: how much each result leans on tending, plant
 * regrowth, harvesting, weather and who the founders were. Bad outcomes are
 * reported like good ones; nothing is tuned from here.
 * Usage: node scripts/sensitivity-trials.mjs [group] [seed] [years] [refined|contact|yield]
 * One JSON line per run. Groups run in this process; start several for speed. */
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {methodOverview} from '../src/core/knowledge-state.mjs';
import {isAlive} from '../src/core/biology.mjs';
import {ageYears} from '../src/core/life-events.mjs';
import {customs} from '../src/core/culture.mjs';
import {campOverview,viewValley} from '../src/core/valleys.mjs';
import {tieTo,overallContentment} from '../src/core/mind.mjs';
import {addFounders} from './founders-fixture.mjs';
const options={refined:true,regionalBiology:true,regionalAdaptation:true,regionalDisease:true,regionalAgriculture:true,regionalKnowledge:true,regionalEcologyRefinement:true,regionalDemography:true,lifeEvents:true,reproduction:true};
/** Ties strong on one side only, and on both, among living people. */
function bonds(w){let both=0,one=0,grudges=0;const people=w.humans.filter(isAlive);for(const a of people)for(const b of people)if(a.id<b.id){const x=tieTo(w,a,b.id),y=tieTo(w,b,a.id),s=(x?.attachment>.4)+(y?.attachment>.4);if(s===2)both++;else if(s===1)one++;if(x?.resentment>.5||y?.resentment>.5)grudges++;}return {closeBothWays:both,closeOneWay:one,grudges};}
const NINE=[19,22,24,27,30,33];
/** dry: [first year, years, share of normal rain]; climate: fixed offsets. */
export function run(label,seed,years,{founders=NINE,sensitivity=null,learning=true,psychology=false,culture=false,dry=null,climate={},newBalance=false,contact=false,yieldForecast=false}={}){
  const w=createLivingWorld({...options,regionalLearning:learning,regionalBalance:newBalance,regionalContact:contact,regionalYield:yieldForecast,regionalPsychology:psychology,regionalCulture:culture,seed,sensitivity});
  if(founders.length)addFounders(w,founders);
  Object.assign(w.climate,climate);
  const rain=w.climate.rainMmPerHour,first=new Set(w.humans.map(h=>h.id)),third=new Set(),living=[],startStock={},e0=w.ecology;
  for(const k of ['wildKg','seedKg','rootKg','soilNkg'])startStock[k]=e0.patches.reduce((n,p)=>n+p[k],0);
  let extinct=null,lowSeed=Infinity;
  for(let y=1;y<=years;y++){
    w.climate.rainMmPerHour=dry&&y>=dry[0]&&y<dry[0]+dry[1]?rain*dry[2]:rain;
    advanceDays(w,365);deserialize(serialize(w)); // every year must save and load
    for(const h of w.humans)if(h.demography.parentIds.length&&!h.demography.parentIds.some(id=>first.has(id)))third.add(h.id);
    const known=w.ecology.patches.filter(p=>w.ecology.knownPatches.includes(p.id));
    lowSeed=Math.min(lowSeed,known.reduce((n,p)=>n+p.seedKg,0)/known.reduce((n,p)=>n+p.landM2,0));
    living.push(w.humans.filter(isAlive).length);
    if(!living.at(-1)){extinct=y;break;}
  }
  // Shortages, hunting and the mass balance cover every valley; field, stock and
  // knowledge columns describe the founding one.
  const e=w.ecology,p=w.population,balance=ecologyBalance(e),places=[e,...w.valleys?.list.map(v=>v.ecology)??[]],m={};
  for(const x of places){for(const [k,v] of Object.entries(x.metrics))m[k]=(m[k]??0)+v;const b=ecologyBalance(x);if(Math.abs(b.dryKg)>.005||Math.abs(b.nitrogenKg)>.005||Math.abs(b.waterL)>.05)throw Error('Conservation residual '+JSON.stringify(b));}
  const round=(v,d=2)=>+v.toFixed(d),ages=w.humans.filter(isAlive).map(h=>Math.round(ageYears(h,w.tick))).sort((a,b)=>a-b);
  const out={label,seed,years,learning,...(newBalance?{regionalBalance:true}:{}),psychology:psychology?{...w.minds,contentment:round(w.humans.filter(isAlive).reduce((n,h,_,a)=>n+overallContentment(h)/a.length,0)),ties:round(w.humans.filter(isAlive).reduce((n,h,_,a)=>n+Object.keys(h.mind.ties).length/a.length,0),1),pairs:bonds(w)}:undefined,culture:culture?{...w.culture,customs:campOverview(w).filter(c=>c.people).map(c=>customs(viewValley(w,c.n)).map(x=>(x.mean>0?'+':'-')+x.key))}:undefined,founders:first.size,sensitivity,dry,climate:Object.keys(climate).length?climate:undefined,extinct,living:living.at(-1),peak:Math.max(...living),every10:living.filter((_,i)=>i%10===9),births:p.births,grandchildren:third.size,deaths:p.deathsByCause,ages,
    shortDays:{food:m.shortfallDays,protein:m.proteinShortfallDays,fat:m.fatShortfallDays,water:m.waterShortfallDays,persons:m.personDays},reserveHunted:m.reserveHunted,
    cropKgHa:e.farming.completedAreaM2?Math.round(e.farming.completedHarvestKg/e.farming.completedAreaM2*1e4):null,spoiledShare:round(e.ledger.spoiledKg/Math.max(1,e.ledger.harvestedKg),3),
    stockVsStart:Object.fromEntries(Object.entries(startStock).map(([k,v])=>[k,round(e.patches.reduce((n,p)=>n+p[k],0)/v)])),leanestKnownSeedGm2:round(lowSeed*1000,3),
    camps:campOverview(w).map(c=>[c.n,c.people]),visits:w.valleys?.visits,moved:w.valleys?.moves,longVisits:w.valleys?.longVisits,longMoves:w.valleys?.longMoves,
    methods:Object.fromEntries(methodOverview(w).map(r=>[r.id,[r.holders,r.practitioners,r.teachers]])),tests:w.knowledge.craftTrials,history:w.knowledge.history,balance};
  console.log(JSON.stringify(out));return out;
}
const [group,only,years,mode]=process.argv.slice(2);
if(mode!==undefined&&!['refined','contact','yield'].includes(mode))throw Error('Unknown balance mode');
const trial=(label,seed,years,options)=>run(label,seed,years,{...options,newBalance:mode!==undefined&&options?.learning!==false,contact:['contact','yield'].includes(mode)&&options?.learning!==false,yieldForecast:mode==='yield'&&options?.learning!==false});
const GROUPS={
  tending:(s,y)=>{for(const tending of [true,false])trial('tending '+(tending?'allowed':'impossible'),s,y,{sensitivity:{tending}});},
  regrowth:(s,y)=>{for(const wildRegrowth of [.5,.75,1.5])trial('wild regrowth x'+wildRegrowth,s,y,{sensitivity:{wildRegrowth}});},
  'regrowth-untended':(s,y)=>{for(const wildRegrowth of [.5,.75,1.5])trial('wild regrowth x'+wildRegrowth+', no tending',s,y,{sensitivity:{wildRegrowth,tending:false}});},
  harvest:(s,y)=>{for(const reserve of [0,3,6])trial('leaves '+reserve+'x the usual food standing',s,y,{sensitivity:{reserve}});},
  valleys:(s,y)=>{for(const valleys of [true,false])trial(valleys?'neighbouring valleys':'one valley only',s,y,{sensitivity:{valleys}});},
  crowding:(s,y)=>{for(const peakShare of [.13,.18,.25])trial('peak growth share '+peakShare,s,y,{sensitivity:{peakShare}});},
  digging:(s,y)=>{for(const digLoss of [0,.7])trial('digging loses '+digLoss+' of the plants',s,y,{sensitivity:{digLoss}});},
  drought:(s,y)=>{for(const crisisHunting of [true,false]){const o={sensitivity:{crisisHunting}},end=crisisHunting?'':', reserve never hunted';
    trial('three years at half rain from year 10'+end,s,y,{...o,dry:[10,3,.5]});trial('two years at a quarter of the rain from year 10'+end,s,y,{...o,dry:[10,2,.25]});}},
  'drought-one-valley':(s,y)=>{trial('three years at half rain from year 10, one valley only',s,y,{sensitivity:{valleys:false},dry:[10,3,.5]});trial('two years at a quarter of the rain from year 10, one valley only',s,y,{sensitivity:{valleys:false},dry:[10,2,.25]});},
  climate:(s,y)=>{trial('always 30% drier',s,y,{climate:{rainMmPerHour:.07}});trial('4 C colder',s,y,{climate:{temperatureC:14}});trial('4 C warmer',s,y,{climate:{temperatureC:22}});},
  cohorts:(s,y)=>{trial('six founders',s,y,{founders:[21,24,27]});trial('fifteen founders',s,y,{founders:[18,19,20,22,23,24,26,27,29,30,32,34]});trial('nine older founders',s,y,{founders:[34,37,40,42,44,46]});trial('nine young founders',s,y,{founders:[18,18,19,19,20,20]});},
  psychology:(s,y)=>{for(const psychology of [true,false])trial(psychology?'psychology and relationships':'G2 rules',s,y,{psychology});},
  'psychology-drought':(s,y)=>{for(const psychology of [true,false])trial('two years at a quarter of the rain from year 10'+(psychology?', psychology':', G2 rules'),s,y,{psychology,dry:[10,2,.25]});},
  culture:(s,y)=>{for(const culture of [true,false])trial(culture?'making up, hearsay and shared beliefs':'v0.5.0 rules',s,y,{psychology:true,culture});},
  'culture-drought':(s,y)=>{for(const culture of [true,false])trial('two years at a quarter of the rain from year 10'+(culture?', shared beliefs':', v0.5.0 rules'),s,y,{psychology:true,culture,dry:[10,2,.25]});},
  phasef:(s,y)=>trial('Phase F rules',s,y,{learning:false}),
  three:(s,y)=>trial('default three founders',s,y,{founders:[]})
};
if(group&&!GROUPS[group])throw Error('Unknown group '+group+'. Known: '+Object.keys(GROUPS).join(', '));
console.log(JSON.stringify({runtime:{node:process.version,v8:process.versions.v8,platform:process.platform,arch:process.arch}}));
for(const g of group?[group]:Object.keys(GROUPS))for(const s of only?[Number(only)]:[1,2,20261230])GROUPS[g](s,Number(years??60));
