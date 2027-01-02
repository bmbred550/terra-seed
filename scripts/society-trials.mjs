import {recommendStrategy,strategyReport,playerAffiliation} from '../src/core/strategy.mjs';
import {viewValley} from '../src/core/valleys.mjs';
import {settlementReport} from '../src/core/settlement.mjs';
import {exchangeReport} from '../src/core/exchange.mjs';
import {regionalProfile} from '../src/core/geography.mjs';
/** Real world trials: seed, years, initial groups, adults/group.
 * Annual snapshots are diagnostic only, never fed back into gameplay. */
import {createLivingWorld,advanceDays,serialize,deserialize,dispatch} from '../src/core/world.mjs';
import {tribeReport,localInfluence} from '../src/core/tribes.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {stoneBalance} from '../src/core/technology-state.mjs';
const [seed=2,years=10,count=5,size=20]=process.argv.slice(2,6).map(Number);
const mode=process.argv[6]??"observer";if(!["observer","adaptive","short-sighted","player"].includes(mode))throw Error("Invalid mode");
const forestMode=process.argv[7]??"forest-on";if(!["forest-on","forest-off"].includes(forestMode))throw Error("Invalid forest mode");
const strategyMode=process.argv[8]??'strategy-off';if(!['strategy-off','strategy-on'].includes(strategyMode))throw Error('Invalid strategy mode');
if(![seed,years,count,size].every(Number.isSafeInteger)||years<1)throw Error('Invalid arguments');
const flags=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalBalance','regionalContact','regionalTechnology','regionalInvention','regionalTribes','reproduction'].map(k=>[k,true]));
let w=createLivingWorld({...flags,regionalGeography:true,regionalExchange:true,regionalSettlement:true,regionalForestFood:forestMode==="forest-on",regionalAdvice:true,governanceMode:mode,regionalStrategy:strategyMode==='strategy-on',seed,tribeCount:count,foundersPerTribe:size}),peak=count*size,annual=[];
for(let year=1;year<=years;year++){
  for(let month=0;month<12;month++){
    if(mode==='player')for(const {n,ecology:e} of [{n:0,ecology:w.ecology},...w.valleys.list]){
      if(w.humans.some(h=>h.valley===n&&h.tribeId===playerAffiliation(w)&&h.biology.status==='alive'))
        {
        const local=viewValley(w,n),leader=local.humans.find(h=>h.id===localInfluence(local,local.humans).find(h=>h.tribeId===playerAffiliation(w))?.id);
        const policy=strategyMode==='strategy-off'?(e.store.meat+e.store.fish>=.5?'preserve':'reserve'):
          recommendStrategy(local,leader);
        dispatch(w,{type:'governance.propose',valley:n,policy});
      }
    }
    advanceDays(w,month===11?35:30);peak=Math.max(peak,w.population.founders+w.population.births-w.population.deaths);}
  const camps=[w.ecology,...w.valleys.list.map(v=>v.ecology)];
  for(const e of camps){
    const b=ecologyBalance(e),age=Math.max(1,e.day/7300);
    if(Math.abs(b.dryKg)>.005*age||Math.abs(b.nitrogenKg)>.005*age||Math.abs(b.waterL)>.05*age||stoneBalance(e.technology)!==0)throw Error('Ledger mismatch '+JSON.stringify(b));
  }
  const s=serialize(w);w=deserialize(s);if(serialize(w)!==s)throw Error('Replay mismatch');
  const r=tribeReport(w),sum=k=>camps.reduce((n,e)=>n+e.metrics[k],0);
  const snapshot={year,living:w.population.founders+w.population.births-w.population.deaths,births:w.population.births,deaths:w.population.deaths,active:r.active,totalGroups:r.groups.length,splits:r.groups.filter(g=>g.parent!==null).length,merged:r.groups.filter(g=>g.successor!==null).length,extinct:r.groups.filter(g=>g.endedDay!==null&&g.successor===null).length,relations:r.relations.length,encounters:r.relations.reduce((n,e)=>n+e.encounters,0)/2,lessons:r.relations.reduce((n,e)=>n+e.lessons,0),trades:r.relations.reduce((n,e)=>n+e.trades,0)/2,visits:w.valleys.visits,moves:w.valleys.moves,occupied:new Set(r.groups.flatMap(g=>g.valleys)).size,discoveredValleys:camps.length,foodShortfall:sum('shortfallDays'),waterShortfall:sum('waterShortfallDays'),fatShortfall:sum('fatShortfallDays'),proteinShortfall:sum('proteinShortfallDays'),resourceDeals:exchangeReport(w)?.transactions??0,transferredG:exchangeReport(w)?.sentG??{},regional:[{n:0,ecology:w.ecology},...w.valleys.list].filter(v=>w.humans.some(h=>h.valley===v.n&&h.biology.status==='alive')).map(({n,ecology:e})=>({n,profile:regionalProfile(w,n)?.id??'uniform',living:w.humans.filter(h=>h.valley===n&&h.biology.status==='alive').length,rainL:e.ledger.rainL,harvestKg:e.ledger.harvestedKg,shortfall:e.metrics.shortfallDays})),methods:r.groups.map(g=>[g.id,g.people,g.methods.length,g.influence.length])};
  const reports=camps.map(e=>settlementReport(e)).filter(Boolean);snapshot.threeValleyVisits=w.valleys.threeValleyVisits??0;snapshot.settlement=reports.length?Object.fromEntries(Object.keys(reports[0]).filter(k=>k!=='roles').map(k=>[k,reports.reduce((n,r)=>n+r[k],0)])):null;const playerGroup=r.groups.find(g=>g.id==='tribe:1');snapshot.playerTribeLiving=playerGroup?.people??0;snapshot.playerTribeEndedDay=playerGroup?.endedDay??null;snapshot.playerTribeSuccessor=playerGroup?.successor??null;snapshot.governance=Object.fromEntries(["meetings","accepted","rejected","hours","discretionaryTrips","preserveActions"].map(k=>[k,camps.reduce((n,e)=>n+e.governance[k],0)]));snapshot.strategy=strategyReport(w);annual.push(snapshot);if(year%5===0||year===1||year===years||snapshot.living===0)console.error(JSON.stringify(snapshot));
  if(!snapshot.living)break;
}
console.log(JSON.stringify({seed,years,count,size,mode,forestMode,strategyMode,node:process.version,peak,deaths:w.population.deathsByCause,final:annual.at(-1),annual}));
