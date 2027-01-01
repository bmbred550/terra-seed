import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,advanceDays,serialize,deserialize,expandWorld} from '../src/core/world.mjs';
import {regionalProfile,geographyAt} from '../src/core/geography.mjs';
import {regionalWeather,sampledSoil} from '../src/core/environment.mjs';
import {substrateWeights} from '../src/core/adaptation.mjs';
import {territoryGeographyAt} from '../src/core/territory.mjs';
import {withValley,visitValley,valleyRecord,viewValley} from '../src/core/valleys.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {stoneBalance,materialDeposit} from '../src/core/technology-state.mjs';
import {exchangeReport,exchangeQuote,freshQuote} from '../src/core/exchange.mjs';
import {resolveTechnologyVisits,updateTechnology} from '../src/core/technology.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {change} from '../src/core/mind.mjs';

const flags=Object.fromEntries(['refined','regionalBiology','regionalAdaptation','regionalDisease','regionalAgriculture','regionalKnowledge','regionalEcologyRefinement','regionalDemography','regionalLearning','regionalPsychology','regionalCulture','regionalBalance','regionalContact','regionalTechnology','regionalInvention','regionalTribes','regionalGeography','regionalExchange'].map(k=>[k,true]));
const make=(o={})=>createLivingWorld({...flags,seed:2,foundersPerTribe:9,tribeCount:5,lifeEvents:false,...o});
const roundtrip=w=>assert.equal(serialize(deserialize(serialize(w))),serialize(w));
const ledger=w=>{for(const e of [w.ecology,...w.valleys.list.map(v=>v.ecology)]){for(const n of Object.values(ecologyBalance(e)))assert.ok(Math.abs(n)<.03,String(n));assert.equal(stoneBalance(e.technology),0);}};
const rest=(w,h)=>Object.assign(h.subsistence,{workHours:h.adaptation.land.day===w.ecology.day?Object.values(h.adaptation.land.pending).reduce((a,b)=>a+b,0):0,travelHours:0,careHours:0,...needsFor(h,w.tick)});
test('regional profiles affect the same real soil, deposits, climate, hydrology and adaptation sample',()=>{
  const w=make(),ns=[0,...w.valleys.list.map(v=>v.n)];
  assert.equal(new Set(ns.map(n=>regionalProfile(w,n).id)).size,5);
  let profiles=[];
  for(const n of ns)withValley(w,n,()=>{
    const p=w.ecology.patches[0],geo=geographyAt(w,7,8);
    assert.equal(territoryGeographyAt(w,7,8).geography.profileId,geo.geography.profileId);
    assert.equal(territoryGeographyAt(w,500,500).geography.regionalProfile,regionalProfile(w).id);
    const soil=sampledSoil(w,p),weights=substrateWeights(w,p);
    assert.equal(p.capacityL,soil.capacity*p.landM2);assert.equal(p.fertility,soil.fertility);
    assert.deepEqual(w.ecology.technology.deposits[p.id],materialDeposit(w,p));
    assert.ok(Math.abs(Object.values(weights).reduce((a,b)=>a+b,0)-1)<1e-12);
    profiles.push({soil,weights,weather:Array.from({length:365},(_,i)=>regionalWeather(w,i+1))});
  });
  assert.ok(profiles[2].weights.gravel>profiles[0].weights.gravel); // stony valley
  assert.ok(profiles[1].weather.reduce((a,b)=>a+b.temperatureC,0)<profiles[0].weather.reduce((a,b)=>a+b.temperatureC,0));
  advanceDays(w,60);
  assert.notEqual(w.ecology.ledger.rainL,valleyRecord(w,4).ecology.ledger.rainL);
  assert.notEqual(w.ecology.ledger.riverDischargeL,valleyRecord(w,4).ecology.ledger.riverDischargeL);
  expandWorld(w,33,32);assert.equal(w.cells.find(c=>c.q===32).geography.regionalProfile,regionalProfile(w).id);
  assert.equal(viewValley(w,2).cells.find(c=>c.q===32).geography.regionalProfile,regionalProfile(w,2).id);
  ledger(w);roundtrip(w);
  const corrupt=JSON.parse(serialize(w));corrupt.ecology.patches[0].fertility=.1;assert.throws(()=>deserialize(JSON.stringify(corrupt)));
});
test('a new paid sighting materializes its local physical profile, not a stock refill',()=>{
  const w=make({tribeCount:1}),h=w.humans[0];rest(w,h);
  assert.ok(visitValley(w,h,-1));const v=valleyRecord(w,-1),stocks=serialize(v.ecology);
  rest(w,h);assert.ok(visitValley(w,h,-1));assert.equal(serialize(v.ecology),stocks);
  assert.equal(v.ecology.day,w.ecology.day);ledger(w);roundtrip(w);
});
function setup({food=false,poor=false}={}){
  const w=make({tribeCount:2}),v=w.humans[0],hosts=w.humans.filter(h=>h.valley===2),source=w.ecology,dest=valleyRecord(w,2).ecology;
  const put=(e,k,g)=>{assert.ok(e.technology.deposits[e.patches[0].id][k]>=g);e.technology.deposits[e.patches[0].id][k]-=g;e.technology.stock[k]+=g;};
  put(source,'stone',800);
  if(food){const kg=poor?1:7;dest.patches[0].seedKg-=kg/2;dest.patches[1].seedKg-=kg/2;dest.store.seed+=kg;}
  else put(dest,'wood',800);
  for(const h of [v,...hosts])rest(w,h);
  return {w,v,hosts,source,dest};
}
function meet({w,v}){
  assert.ok(visitValley(w,v,1));rest(w,v);
  const result=visitValley(w,v,2,{social:true});assert.ok(result);return result.met;
}
test('raw barter is bilateral, requires actual contact and both sides pay; exact masses and history survive reload',()=>{
  const f=setup(),{w,v,source,dest}=f;
  const before=serialize(w);resolveTechnologyVisits(w);assert.equal(serialize(w),before);
  const met=meet(f),hours=v.subsistence.workHours,hostHours=met[0].subsistence.workHours;
  resolveTechnologyVisits(w);
  assert.equal(source.technology.stock.stone,600);assert.equal(source.technology.stock.wood,200);
  assert.equal(dest.technology.stock.stone,200);assert.equal(dest.technology.stock.wood,600);
  assert.equal(exchangeReport(w).transactions,1);assert.equal(exchangeReport(w).sentG['raw:stone'],200);
  assert.equal(exchangeReport(w).sentG['raw:wood'],200);
  assert.ok(v.subsistence.workHours>hours);assert.ok(met[0].subsistence.workHours>hostHours);
  assert.equal(source.technology.tradeCount,1);
  const after=serialize(w);resolveTechnologyVisits(w);assert.equal(serialize(w),after);
  ledger(w);roundtrip(w);
  const bad=JSON.parse(after);bad.ecology.exchange.sentG['raw:stone']+=200;assert.throws(()=>deserialize(JSON.stringify(bad)));
});
test('food is exchanged as actual stock, never planting reserve; next-day balanced reserve protected',()=>{
  const f=setup({food:true}),{w,source,dest}=f;meet(f);resolveTechnologyVisits(w);
  assert.equal(exchangeReport(w).transactions,1);
  assert.equal(source.store.seed,.25);assert.equal(dest.store.seed,6.75);assert.equal(dest.technology.stock.stone,200);
  assert.equal(source.ledger.arrivedKg,.25);assert.equal(dest.ledger.departedKg,.25);
  ledger(w);roundtrip(w);
  const poor=setup({food:true,poor:true});meet(poor);resolveTechnologyVisits(poor.w);
  assert.equal(exchangeReport(poor.w).transactions,0);assert.equal(poor.dest.store.seed,1);ledger(poor.w);
});
test('unwilling or overworked host, disabled exchange and unpaid sighting cannot create a deal',()=>{
  for(const mode of ['refusal','work','look','disabled']){
    const f=setup(),{w,v,hosts}=f;
    if(mode==='disabled'){w.regionalExchange=false;delete w.ecology.exchange;for(const x of w.valleys.list)delete x.ecology.exchange;}
    if(mode==='look'){assert.ok(visitValley(w,v,1));rest(w,v);assert.equal(visitValley(w,v,2),null);}
    else{
      const met=meet(f);for(const h of met){if(mode==='refusal')change(w,h,v.id,{fear:1,resentment:1});if(mode==='work')h.subsistence.workHours=8;}
    }
    const before=serialize(w);resolveTechnologyVisits(w);assert.equal(serialize(w),before,mode);
    assert.equal(exchangeReport(w)?.transactions??0,0);ledger(w);
  }
});
test('v27 worlds migrate with both new modes off; deterministic replay with both flags enabled',()=>{
  const w=make({regionalGeography:false,regionalExchange:false,tribeCount:2}),old=JSON.parse(serialize(w));old.schemaVersion=27;delete old.regionalGeography;delete old.regionalExchange;
  assert.deepEqual(deserialize(JSON.stringify(old)),w);
  for(const key of ['regionalGeography','regionalExchange'])assert.throws(()=>make({regionalTribes:false,[key]:true}));
  const a=make({tribeCount:2}),b=deserialize(serialize(a));advanceDays(a,120);advanceDays(b,60);roundtrip(b);advanceDays(b,60);assert.equal(serialize(a),serialize(b));ledger(a);roundtrip(a);
});

test('paid discussion without a deal creates dated offers; preparation uses only witnessed requests and real work',()=>{
  const f=setup(),{w,v,source,dest}=f;
  source.technology.stock.stone-=350;source.technology.deposits[source.patches[0].id].stone+=350;
  assert.deepEqual(source.exchange.quotes,{});assert.deepEqual(dest.exchange.quotes,{});
  meet(f);const before=v.subsistence.workHours;resolveTechnologyVisits(w);
  assert.equal(exchangeReport(w).transactions,0);assert.ok(v.subsistence.workHours>before);
  assert.ok(freshQuote(source,2,0).wants.includes('raw:stone'));
  assert.ok(freshQuote(source,2,0).offers.some(o=>o.key==='raw:wood'));
  assert.equal(freshQuote(source,2,91),null);
  // Controlled physically funded preparation after a real request.
  for(const p of source.patches.slice(0,2)){p.seedKg-=3.5;source.store.seed+=3.5;}
  const worker=w.humans.find(h=>h.valley===0&&h!==v);
  rest(w,worker);worker.learning.study.plantHours=30;
  const initial=source.technology.stock.stone,hours=worker.subsistence.workHours;
  updateTechnology(w);
  assert.ok(source.technology.stock.stone>initial);assert.ok(worker.subsistence.workHours>hours);
  worker.learning.study.plantHours=0;ledger(w);roundtrip(w);
});
