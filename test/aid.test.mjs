import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,serialize,deserialize,advanceDays} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {foundValley,visitValley} from '../src/core/valleys.mjs';
import {aidLot,aidBalanced} from '../src/core/exchange.mjs';
import {resolveTechnologyVisits} from '../src/core/technology.mjs';
import {needsFor} from '../src/core/subsistence.mjs';
import {change} from '../src/core/mind.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
const make=(extra={})=>createLivingWorld({...SCENARIOS.aid,seed:2,tribeCount:1,foundersPerTribe:9,lifeEvents:false,...extra});
const rest=(w,h)=>Object.assign(h.subsistence,{workHours:0,travelHours:0,careHours:0,...needsFor(h,w.tick)});
function fixture(){
  const w=make(),visitor=w.humans[0],hosts=w.humans.slice(-2),camp=foundValley(w,1,hosts[0]),source=w.ecology,dest=camp.ecology;
  for(const h of hosts)h.valley=1;
  // Controlled stock fixture: convert existing modeled biomass into food;
  // not an autonomous production outcome.
  let left=12;
  for(const p of dest.patches){const n=Math.min(left,p.seedKg);p.seedKg-=n;dest.store.meat+=n;left-=n;}
  assert.ok(left<1e-8);
  for(const h of w.humans)rest(w,h);
  return {w,visitor,hosts,source,dest};
}
test('Q3: a real same-tribe surplus lot improves the recipient and protects three days of donor nutrition',()=>{
  const {w,source,dest,hosts}=fixture(),others=w.humans.filter(h=>h.valley===0);
  assert.deepEqual(aidLot(w,dest,source,hosts,others),{key:'food:meat',grams:250});
  assert.equal(aidLot(w,source,dest,others,hosts),null);
  assert.equal(aidLot(w,dest,source,hosts,[{...others[0],tribeId:'tribe:999'}]),null);
  assert.equal(aidLot(w,{...dest,store:{...dest.store,meat:.25}},source,hosts,others),null);
});
test('Q3: paid encounter transfers exactly one aid lot, both parties pay, no barter is recorded',()=>{
  const {w,source,dest,visitor,hosts}=fixture(),sent=dest.store.meat,received=source.store.meat;
  resolveTechnologyVisits(w);assert.equal(dest.store.meat,sent);
  const visit=visitValley(w,visitor,1,{social:true});assert.ok(visit?.met.length);
  const hours=visitor.subsistence.workHours,hostHours=hosts.reduce((n,h)=>n+h.subsistence.workHours,0);
  resolveTechnologyVisits(w);
  assert.equal(dest.store.meat,sent-.25);assert.equal(source.store.meat,received+.25);
  assert.equal(dest.aid.sentG,250);assert.equal(source.aid.receivedG,250);
  assert.equal(source.exchange.transactions,0);assert.ok(aidBalanced(w));
  assert.ok(visitor.subsistence.workHours>hours);assert.ok(hosts.reduce((n,h)=>n+h.subsistence.workHours,0)>hostHours);
  for(const e of [source,dest])assert.ok(Math.abs(ecologyBalance(e).dryKg)<1e-5);
  resolveTechnologyVisits(w);assert.equal(dest.aid.sentG,250);
  const s=serialize(w);assert.equal(serialize(deserialize(s)),s);
});
test('Q3: schema 33 migrates off; deterministic enabled replay and conservation validation',()=>{
  const old=make({regionalAid:false}),obj=JSON.parse(serialize(old));obj.schemaVersion=33;delete obj.regionalAid;
  assert.deepEqual(deserialize(JSON.stringify(obj)),old);
  const a=make(),b=deserialize(serialize(a));advanceDays(a,30);advanceDays(b,15);advanceDays(b,15);assert.equal(serialize(a),serialize(b));
  const bad=JSON.parse(serialize(a));bad.ecology.aid.sentG=250;assert.throws(()=>deserialize(JSON.stringify(bad)));
});

test('Q3: refusal, no eligible host or mere distant sighting cannot create aid',()=>{
  for(const mode of ['refusal','overwork','sighting']){
    const {w,visitor,hosts,source,dest}=fixture();
    assert.ok(visitValley(w,visitor,1,{social:mode!=='sighting'}));
    for(const h of hosts){if(mode==='refusal')change(w,h,visitor.id,{fear:1,resentment:1});if(mode==='overwork')h.subsistence.workHours=8;}
    resolveTechnologyVisits(w);
    assert.equal(source.aid.receivedG,0);assert.equal(dest.aid.sentG,0);
  }
});
