import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,serialize,deserialize,advanceDays,SCHEMA_VERSION} from '../src/core/world.mjs';
import {SCENARIOS} from '../src/core/scenarios.mjs';
import {visitValley,viewValley} from '../src/core/valleys.mjs';
import {change,tieTo,hosted,knownIn,liking,MIND_RULES} from '../src/core/mind.mjs';
import {dailySubsistence} from '../src/core/subsistence.mjs';
import {ecologyBalance} from '../src/core/ecology.mjs';
import {childOutlook} from '../src/core/household.mjs';
const make=(extra={})=>createLivingWorld({...SCENARIOS.neighbours,seed:4,tribeCount:2,foundersPerTribe:9,lifeEvents:false,...extra});
const meetOnce=w=>{const [h]=w.humans,o=w.humans.find(x=>x.tribeId!==h.tribeId),t=change(w,h,o.id,{familiarity:.02});t.at=o.valley;return [h,o];};

test('neighbours: rules need institutions, older saves stay off, and replay is exact',()=>{
  assert.throws(()=>make({regionalInstitutions:false}),RangeError);
  const old=make({regionalNeighbours:false}),x=JSON.parse(serialize(old));x.schemaVersion=36;delete x.regionalNeighbours;
  const up=deserialize(JSON.stringify(x));assert.equal(up.schemaVersion,SCHEMA_VERSION);assert.equal(up.regionalNeighbours,false);assert.deepEqual(up,old);
  const a=make();advanceDays(a,70);const b=deserialize(serialize(a));advanceDays(a,70);advanceDays(b,70);assert.equal(serialize(a),serialize(b));
});
test('neighbours: a person met once in another camp is remembered for a season, then forgotten',()=>{
  const still=(extra,days)=>{const w=make({...extra,sensitivity:{valleys:false}}),[h,o]=meetOnce(w);for(let d=0;d<days;d+=10)advanceDays(w,10);return !!h.mind.ties[o.id];};
  assert.equal(still({regionalNeighbours:false},60),false);
  assert.equal(still({},60),true);assert.equal(still({},430),false);
});
test('neighbours: a full circle of people at home does not push out everybody elsewhere',()=>{
  for(const on of [true,false]){
    const w=make({foundersPerTribe:24,regionalNeighbours:on}),[h,o]=meetOnce(w);
    for(const x of w.humans.filter(x=>x!==h&&x.valley===h.valley))change(w,h,x.id,{familiarity:.5,attachment:.3});
    assert.ok(Object.keys(h.mind.ties).length<=MIND_RULES.tieLimit);assert.equal(!!h.mind.ties[o.id],on);
  }
});
test('neighbours: a visitor asks for the person they know; only people who take to each other grow closer',()=>{
  const w=make(),[h]=w.humans,there=w.humans.filter(x=>x.valley===2),o=there.at(-1),t=change(w,h,o.id,{familiarity:.3,trust:.1});t.at=2;
  assert.equal(knownIn(w,h,2),o.id);assert.equal(knownIn(w,h,1),null);
  change(w,h,o.id,{resentment:.9}).at=2;assert.equal(knownIn(w,h,2),null);h.mind.ties[o.id].resentment=0;
  advanceDays(w,1);for(const x of w.humans)Object.assign(x.subsistence,{workHours:0,travelHours:0,careHours:0});
  assert.ok(visitValley(w,h,1));Object.assign(h.subsistence,{workHours:0,travelHours:0});
  const seen=visitValley(w,h,2,{social:true});assert.ok(seen);assert.equal(seen.met[0].id,o.id);
  const a=w.humans[1],cold=there.find(x=>liking(w,a,x)<=0),warm=there.find(x=>liking(w,a,x)>0);
  hosted(w,a,cold);assert.equal(a.mind.ties[cold.id],undefined);hosted(w,a,warm);assert.ok(tieTo(w,a,warm.id).trust>0);
});
test('neighbours: with no vessel, thirsty children are walked to the water and nothing is created',()=>{
  const drank=on=>{
    const w=make({tribeCount:1,regionalNeighbours:on}),e=w.ecology;advanceDays(w,1);
    const child=w.humans.at(-1);child.biology.ageAtStartYears=8;
    const h=e.hydrology,r=h.reaches[0];h.groundwaterL+=r.waterL+h.bufferL;h.groundwaterNkg+=r.dissolvedNkg+h.bufferNkg;r.waterL=r.dissolvedNkg=h.bufferL=h.bufferNkg=0;
    dailySubsistence(w,()=>{});const b=ecologyBalance(e);assert.ok(Math.abs(b.waterL)<.01);assert.ok(Math.abs(b.nitrogenKg)<.001);
    return child.subsistence.waterL;
  };
  assert.equal(drank(false),0);assert.ok(drank(true)>1);
});
test('neighbours: a hole in the dry stream bed gives little, costs work, and only moves groundwater',()=>{
  const day=(on,share=1)=>{
    const w=make({tribeCount:1,regionalNeighbours:on}),e=w.ecology,h=e.hydrology;advanceDays(w,1);
    for(const r of h.reaches){h.groundwaterL+=r.waterL;h.groundwaterNkg+=r.dissolvedNkg;r.waterL=r.dissolvedNkg=0;}
    h.groundwaterL+=h.bufferL;h.groundwaterNkg+=h.bufferNkg;h.bufferL=h.bufferNkg=0;
    const kept=h.groundwaterL*(1-share);h.groundwaterL-=kept;e.ledger.riverDischargeL+=kept;
    dailySubsistence(w,()=>{});const b=ecologyBalance(e);assert.ok(Math.abs(b.waterL)<.01);assert.ok(Math.abs(b.nitrogenKg)<.001);
    return {w,drunk:w.humans.reduce((n,x)=>n+x.subsistence.waterL,0),r:e.resilience};
  };
  assert.equal(day(false).drunk,0);
  const wet=day(true);assert.ok(wet.drunk>0);assert.ok(Math.abs(wet.drunk-wet.r.soakL)<1e-9);assert.ok(wet.r.soakDigs>0);
  assert.ok(wet.r.soakL<wet.r.soakDigs*12);assert.ok(wet.w.humans.some(x=>x.subsistence.workHours>=1));
  const poor=day(true,.0001);assert.ok(poor.r.soakL<1);assert.ok(poor.r.soakDigs>0);
});
test('neighbours: people who just arrived count the food around their own camp, as they count food next door',()=>{
  const outlook=on=>{
    const w=make({regionalNeighbours:on});advanceDays(w,40);
    const local=viewValley(w,0),[h]=local.humans;
    for(const x of local.humans)if(x.outlook?.land)x.outlook.land.last=null;
    return childOutlook(local,h).landSecurity;
  };
  const before=outlook(false),now=outlook(true);assert.ok(Number.isFinite(before)&&Number.isFinite(now));assert.ok(now>before,`${now} > ${before}`);
});
