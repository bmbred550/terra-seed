import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize} from '../src/core/world.mjs';
import {geographyAt,woodlandArea,streamWidth} from '../src/core/geography.mjs';
import {territoryGeographyAt} from '../src/core/territory.mjs';
import {ecologyBalance,storeRoom,advanceEnvironment} from '../src/core/ecology.mjs';
import {gatherMixed,fishAt,needsFor,balancedMeal} from '../src/core/subsistence.mjs';
import {withValley,visitValley} from '../src/core/valleys.mjs';
import {initialTechMethod,stoneBalance} from '../src/core/technology-state.mjs';
import {buildStructure,dryFood,collectMaterial,resolveTechnologyVisits} from '../src/core/technology.mjs';
import {settlementReport,shelteredWeather,dryingWeather,wearStructures,fishingRate} from '../src/core/settlement.mjs';
import {exchangeReport,exchangeQuote} from '../src/core/exchange.mjs';

const flags=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalBalance','regionalContact','regionalTechnology','regionalInvention','regionalTribes','regionalGeography','regionalExchange','regionalSettlement'].map(k=>[k,true]));
const make=(opts={})=>createLivingWorld({...flags,seed:2,tribeCount:3,foundersPerTribe:9,lifeEvents:false,...opts});
const rest=(w,h)=>{if(h.adaptation.land.day===w.ecology.day)for(const k of Object.keys(h.adaptation.land.pending))h.adaptation.land.pending[k]=0;for(const m of Object.values(h.learning.methods))if(m.practiceDay===w.ecology.day)m.pendingHours=0;Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});};
const balance=w=>{for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)]){for(const k of Object.values(ecologyBalance(e)))assert.ok(Math.abs(k)<.03,String(k));assert.equal(stoneBalance(e.technology),0);}};
const save=w=>assert.equal(serialize(deserialize(serialize(w))),serialize(w));
test('physical woodland mosaics and widened reaches exactly partition land area; no free grain',()=>{
  const w=make();
  for(const n of [0,2,-2])withValley(w,n,()=>{
    let land=0,wood=0;for(const p of w.ecology.patches){land+=p.landM2;wood+=p.woodlandM2;assert.equal(p.woodlandM2,woodlandArea(w,p));if(p.woodlandM2)assert.equal(p.woodKg,p.woodlandM2*4);}
    const channel=w.ecology.hydrology.reaches.reduce((m,r)=>m+r.areaM2,0);
    assert.equal(land+channel,w.territory.columns*w.territory.rows);assert.ok(wood>0);
    assert.equal(territoryGeographyAt(w,2,120).geography.biome,'freshwater-marsh');
    assert.equal(geographyAt(w,2,120).geography.biome,'freshwater-marsh');
    assert.equal(w.ecology.hydrology.reaches[1].areaM2,streamWidth(w,100)*100);
    assert.equal(Object.values(w.ecology.store).reduce((a,b)=>a+b,0),0);
  });balance(w);save(w);
  const other=make({regionalSettlement:false});assert.equal(other.ecology.settlement,undefined);
});
test('wood renewal transfers living stock into deadwood; growth and decay reconcile',()=>{
  const w=make({tribeCount:1}),p=w.ecology.patches.find(p=>p.woodlandM2>0);
  const first=p.renewedWoodG;advanceDays(w,20);assert.ok(p.renewedWoodG>first);assert.ok(p.woodKg>0);
  assert.ok(settlementReport(w.ecology).renewedWoodG>0);balance(w);save(w);
});
test('fishing requires paid observation, local actor, time, storage; live stock, offal and meal reconcile',()=>{
  const w=make({tribeCount:1}),h=w.humans[0],e=w.ecology,p=e.patches[0],r=e.hydrology.reaches[0];rest(w,h);
  const before=serialize(w);assert.equal(fishAt(w,h,p,1).ok,false);assert.equal(serialize(w),before);
  assert.ok(gatherMixed(w,h,p,[{kind:'root',hours:.2}]).ok);
  const old=r.fish,offal=r.detritusKg,work=h.subsistence.workHours,room=storeRoom(e);
  const x=fishAt(w,h,p,1);assert.ok(x.ok&&x.count>0);
  assert.equal(r.fish,old-x.count);assert.ok(Math.abs(r.detritusKg-offal-x.count*.003)<1e-9);assert.equal(e.store.fish,x.count*.005);
  assert.ok(Math.abs(storeRoom(e)-(room-x.harvestedKg))<1e-8);assert.equal(h.subsistence.workHours,work+1);assert.equal(fishingRate(e,h),12);
  assert.ok(balancedMeal(e,{energyKcal:2000,proteinKg:.05,fatKg:.05}).fish>0);
  const frozen=serialize(w);assert.equal(fishAt(w,{...h},p,1).ok,false);assert.equal(fishAt(w,h,p,Infinity).ok,false);assert.equal(serialize(w),frozen);balance(w);save(w);
});
test('structures and preservation consume real materials and paid labor, protect finite residents, return material on wear',()=>{
  const w=make({tribeCount:1});advanceDays(w,1);
  const h=w.humans[0],e=w.ecology,t=e.technology,p=e.patches[0];rest(w,h);
  assert.equal(buildStructure(w,h,'shelter'),false);
  // Controlled knowledge fixture, not a grant in ordinary gameplay.
  h.technology.methods.cordage={...initialTechMethod(),learnedDay:0,source:'experiment',attempts:1,lastAttemptDay:0};Object.assign(t.counts.cordage,{experiments:1,discoveries:1,firstDay:0,firstActor:h.id});
  const put=(k,g)=>{if(k==='fibre')p.grassKg-=g/1000;else t.deposits[p.id][k]-=g;t.stock[k]+=g;};
  put('wood',4000);put('fibre',600);h.technology.lastActionDay=null;
  assert.ok(buildStructure(w,h,'shelter'));assert.equal(t.stock.wood,1000);assert.equal(t.stock.fibre,200);assert.equal(e.settlement.shelters,1);
  assert.equal(w.humans.filter(x=>shelteredWeather(w,x,{temperatureC:0}).temperatureC>0).length,2);
  // Fixture uses another previously instructed eligible builder and conserved stock.
  const h2=w.humans[1];rest(w,h2);h2.technology.methods.cordage={...initialTechMethod(),learnedDay:0,source:'experiment',attempts:1,lastAttemptDay:0};t.counts.cordage.experiments++;t.counts.cordage.discoveries++;h2.technology.lastActionDay=null;
  assert.ok(buildStructure(w,h2,'rack'));assert.equal(t.stock.wood,0);assert.equal(t.stock.fibre,0);
  const h3=w.humans[2];rest(w,h3);h3.technology.methods.cordage={...initialTechMethod(),learnedDay:0,source:'experiment',attempts:1,lastAttemptDay:0};t.counts.cordage.experiments++;t.counts.cordage.discoveries++;h3.technology.lastActionDay=null;
  w.climate.temperatureC=30;w.climate.rainMmPerHour=0;assert.ok(dryingWeather(w));
  p.herbivores--;p.detritusKg+=.28;e.store.meat+=.52;
  const stock=e.store.meat;assert.ok(dryFood(w,h3,'meat',.25));assert.equal(e.store.meat,stock-.25);assert.equal(e.store.driedMeat,.25);assert.equal(e.settlement.driedKg,.25);
  assert.equal(dryFood(w,h3,'meat',.25),false);
  e.settlement.shelterWear=.999;const litter=p.detritusKg;wearStructures(e);assert.equal(e.settlement.shelters,0);assert.ok(Math.abs(p.detritusKg-litter-3.4)<1e-8);balance(w);
});
test('a three-valley visit requires both intervening sightings, food and spare time',()=>{
  const w=make({tribeCount:1}),h=w.humans[0];rest(w,h);
  assert.equal(visitValley(w,h,3,{social:true}),null);
  assert.ok(visitValley(w,h,1));rest(w,h);
  assert.equal(visitValley(w,h,3,{social:true}),null);
  assert.ok(visitValley(w,h,2,{social:true}));rest(w,h);
  assert.ok(visitValley(w,h,3,{social:true}));assert.equal(w.valleys.threeValleyVisits,1);assert.ok(h.subsistence.travelHours>4);
  balance(w);save(w);
});
test('settlement save migration off, deterministic replay, invalid added stocks rejected',()=>{
  const old=make({regionalSettlement:false,tribeCount:2}),raw=JSON.parse(serialize(old));raw.schemaVersion=28;delete raw.regionalSettlement;assert.deepEqual(deserialize(JSON.stringify(raw)),old);
  assert.throws(()=>make({regionalGeography:false}));assert.throws(()=>make({regionalExchange:false}));
  const a=make({tribeCount:2}),b=deserialize(serialize(a));advanceDays(a,90);advanceDays(b,45);const c=deserialize(serialize(b));advanceDays(c,45);assert.equal(serialize(a),serialize(c));balance(a);save(a);
  for(const corrupt of [s=>s.ecology.patches[0].woodKg=1,s=>s.ecology.store.fish+=1,s=>s.ecology.settlement.fishCaught++,s=>s.valleys.threeValleyVisits=999999,s=>s.ecology.settlement.shelters++]){const x=JSON.parse(serialize(a));corrupt(x);assert.throws(()=>deserialize(JSON.stringify(x)));}
});

test('dried and aquatic foods use bilateral exchange keys and actual local reserve protections',()=>{
  const w=make({tribeCount:2}),v=w.humans[0],source=w.ecology,dest=w.valleys.list.find(x=>x.n===2).ecology;
  const p=source.patches[0];source.technology.deposits[p.id].stone-=800;source.technology.stock.stone+=800;
  // Controlled seller stock from actual animal bodies, not an invented reserve.
  for(const q of dest.patches.slice(0,3)){q.herbivores-=4;q.detritusKg+=1.12;dest.store.driedMeat+=2.08;}
  for(const h of w.humans)rest(w,h);
  const quote=withValley(w,2,()=>exchangeQuote(w,dest,w.humans));assert.ok(quote.offers.some(x=>x.key==='food:driedMeat'));
  assert.ok(visitValley(w,v,1));rest(w,v);const visit=visitValley(w,v,2,{social:true});assert.ok(visit);
  const pre=v.subsistence.workHours;resolveTechnologyVisits(w);assert.equal(exchangeReport(w).transactions,1);
  assert.ok(v.subsistence.workHours>pre+.25);assert.equal(exchangeReport(w).sentG['raw:stone'],200);
  assert.equal(exchangeReport(w).sentG['food:driedMeat'],250);assert.equal(source.store.driedMeat,.25);balance(w);save(w);
});

test('dried foods decay more slowly, with all lost dry mass returned to litter',()=>{
  const w=make({tribeCount:1}),e=w.ecology,p=e.patches[0];p.herbivores-=2;p.detritusKg+=.56;e.store.meat=.52;e.store.driedMeat=.52;
  advanceEnvironment(w);assert.ok(Math.abs(e.store.meat-.52*.92)<1e-9);assert.ok(Math.abs(e.store.driedMeat-.52*.994)<1e-9);balance(w);
});
