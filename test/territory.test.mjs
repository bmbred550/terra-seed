import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,createEcologyTestWorld,deserialize,serialize,dispatch,expandWorld,step} from '../src/core/world.mjs';
import {territoryBudget,territoryPatches,territoryGeographyAt,ECOLOGY_TEST_TERRITORY} from '../src/core/territory.mjs';
import {tileCenter,tileDistance,tilesWithinDistance,validCenter} from '../src/core/grid.mjs';
import {landMesh} from '../src/view/renderer.mjs';

test('ecology territory has exact hectare patches, 1024 detailed hexes, one river and no new food',()=>{
  const s=createEcologyTestWorld(),old=createWorld({river:true,lifeEvents:true});
  assert.equal(s.cells.length,1024);assert.deepEqual(s.territory,ECOLOGY_TEST_TERRITORY);
  assert.deepEqual(s.cells.slice(0,2),old.cells);
  assert.deepEqual(s.humans,old.humans);
  assert.equal(s.cells.filter(c=>c.river).length,1);
  assert.equal(s.cells.reduce((n,c)=>n+c.supplies.foodKg,0),.3);
  assert.equal(s.grid.tileAreaM2,1);assert.equal(s.dimensions.soilDepthM,1);assert.equal(s.dimensions.skyHeightM,1);
  const patches=territoryPatches(s);
  assert.equal(patches.length,100);assert.equal(new Set(patches.map(p=>p.id)).size,100);
  assert.ok(patches.every(p=>p.areaM2===10000&&p.areaM2===p.detailedM2+p.reservedM2));
  assert.equal(patches.reduce((n,p)=>n+p.areaM2,0),1000000);
  assert.equal(patches.reduce((n,p)=>n+p.detailedM2,0),1024);
  assert.equal(patches.reduce((n,p)=>n+p.reservedM2,0),998976);
  assert.equal(validCenter(s,tileCenter(s.grid,{q:999,r:999}),.135),false);
});
test('territory sizing is a conditional budget, not food creation',()=>{
  const b=territoryBudget(3,1e6);
  assert.deepEqual(b,{annualDemandKcal:2628000,targetKcal:3285000,assumedAnnualYieldKcal:3500000,minimumAreaM2:938572});
  assert.ok(territoryBudget(4,1e6).targetKcal>b.assumedAnnualYieldKcal);
  assert.throws(()=>territoryBudget(-1,1e6));
});
test('reserved geography is detached, deterministic and matches additive expansion',()=>{
  const s=createEcologyTestWorld(),sample=territoryGeographyAt(s,32,12);
  assert.equal(sample.materialized,false);assert.equal(territoryGeographyAt(s,1,0).geography.surfaceWater,'river');
  assert.equal(territoryGeographyAt(s,1000,0),null);
  const before=serialize(s);sample.geography.biome='changed';assert.equal(serialize(s),before);
  const expected=territoryGeographyAt(s,32,12).geography;
  const old=s.cells[0],humans=structuredClone(s.humans);
  expandWorld(s,33,33);assert.equal(s.cells[0],old);assert.deepEqual(s.humans,humans);
  assert.deepEqual(territoryGeographyAt(s,32,12),{q:32,r:12,materialized:true,geography:expected});
  assert.equal(territoryPatches(s).reduce((n,p)=>n+p.detailedM2,0),1089);
});
test('schema v6 round trips region; migration preserves v5 states and rejects invalid metadata',()=>{
  const s=createEcologyTestWorld();
  step(s,240);assert.deepEqual(deserialize(serialize(s)),s);
  const fixture=createWorld({river:true,lifeEvents:true});
  const v5=structuredClone(fixture);v5.schemaVersion=5;delete v5.territory;
  assert.deepEqual(deserialize(serialize(v5)),fixture);
  for(const change of [s=>delete s.territory,s=>s.territory.rows=999,s=>s.territory.patchSize=0,s=>s.territory.id='invalid']){
    const bad=structuredClone(s);change(bad);assert.throws(()=>deserialize(serialize(bad)));
  }
  const before=serialize(s);assert.equal(dispatch(s,{type:'world.expand',columns:1001,rows:32}).ok,false);assert.equal(serialize(s),before);
});
test('localized tile observation matches full scan for both topologies, edges and varied radii',()=>{
  for(const topology of ['hex','square']){
    const w=createWorld({topology,width:32,length:32});
    for(const c of [w.cells[0],w.cells[15],w.cells[511],w.cells.at(-1)]){
      const center=tileCenter(w.grid,c);
      for(const p of [center,{x:center.x+.4,z:center.z-.25},{x:center.x-.8,z:center.z+.4}]){
        for(const radius of [0,.75,2.1,50]){
          const expected=w.cells.filter(t=>tileDistance(w.grid,t,p)<=radius).map(t=>t.id);
          assert.deepEqual(tilesWithinDistance(w,p,radius).map(t=>t.id),expected);
        }
      }
    }
  }
});
test('large detailed map uses bounded overview vertex budget and no state mutation',()=>{
  const s=createEcologyTestWorld(),before=serialize(s),m=landMesh(s);
  assert.ok(m.data.length/9<30000);
  assert.ok(m.data.every(Number.isFinite));
  assert.deepEqual(m.data,landMesh(s).data);assert.equal(serialize(s),before);
  assert.ok(m.data.some((v,i)=>i%9===1&&v===-1));
});
