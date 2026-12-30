import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,dispatch,expandWorld,step,serialize,deserialize,snapshot} from '../src/core/world.mjs';
import {HEX_RADIUS_M,HEX_WIDTH_M,coordinate,tileId,tileCenter,tileVertices,tileAtPoint,tileDistance,neighbors,boundaryEdges,validCenter,clearTerrainPath} from '../src/core/grid.mjs';
import {observeHuman} from '../src/core/survival.mjs';
import {tileOutlineMesh,skyMesh} from '../src/view/renderer.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const tile=(s,q,r)=>s.cells.find(c=>c.id===tileId(s.grid.kind,q,r));
test('regular founding hex has six equal edges and exact one-square-metre area',()=>{
 const s=createWorld(),c=s.cells[0],v=tileVertices(s.grid,c);
 assert.equal(s.grid.kind,'hex');assert.equal(c.id,'hex:0:0');assert.equal(v.length,6);
 let twiceArea=0;for(let i=0;i<6;i++){const a=v[i],b=v[(i+1)%6];near(Math.hypot(a.x-b.x,a.z-b.z),HEX_RADIUS_M);twiceArea+=a.x*b.z-a.z*b.x;}
 near(twiceArea/2,1);near(s.dimensions.widthM,HEX_WIDTH_M);near(s.dimensions.lengthM,2*HEX_RADIUS_M);
 for(const h of s.humans)assert.ok(validCenter(s,h.position,h.radiusM));
});
test('axial neighbor relations are reciprocal and six-way, including diagonal contacts',()=>{
 const s=createWorld({width:3,length:3}),c=tile(s,1,1),adj=neighbors(s,c);
 assert.deepEqual(new Set(adj.map(t=>t.id)),new Set(['hex:2:0','hex:2:1','hex:1:2','hex:0:2','hex:0:1','hex:1:0']));
 for(const n of adj){assert.ok(neighbors(s,n).includes(c));near(Math.hypot(tileCenter(s.grid,n).x-tileCenter(s.grid,c).x,tileCenter(s.grid,n).z-tileCenter(s.grid,c).z),HEX_WIDTH_M);}
 assert.equal(boundaryEdges(s).length,22);
});
test('tile picking rejects bounding-box corners; shared edges resolve to one stable tile',()=>{
 const s=createWorld({width:2,length:1}),a=tile(s,0,0),b=tile(s,1,0),ac=tileCenter(s.grid,a),bc=tileCenter(s.grid,b);
 assert.equal(tileAtPoint(s,{x:.01,z:.01}),null);
 assert.equal(tileAtPoint(s,ac),a);assert.equal(tileAtPoint(s,bc),b);
 const mid={x:(ac.x+bc.x)/2,z:ac.z};assert.equal(tileAtPoint(s,mid),a);near(tileDistance(s.grid,b,mid),0);
 assert.equal(validCenter(s,{x:.05,z:.05},.135),false);assert.equal(validCenter(s,mid,.135),true);
 assert.equal(boundaryEdges(s).length,10);
});
test('agents cross shared hex edges without collision with artificial tile walls',()=>{
 const s=createWorld({width:2,length:1}),h=s.humans[0];
 h.position=tileCenter(s.grid,s.cells[0]);s.humans[1].position={x:.25,z:.4};s.humans[2].position={x:.30,z:.85};
 const target=tileCenter(s.grid,s.cells[1]);
 assert.equal(dispatch(s,{type:'human.move',id:h.id,target}).ok,true);
 step(s,30);assert.deepEqual(h.position,target);assert.equal(tileAtPoint(s,h.position).id,'hex:1:0');
 assert.equal(observeHuman(s,h.id).cells.filter(c=>c.accessible).length,1);
});
test('swept movement rejects paths that cut across a concave perimeter',()=>{
 const s=createWorld({width:1,length:3});
 // Find a genuine non-convex boundary shortcut using valid sample centres.
 const points=[];for(let z=.15;z<s.dimensions.lengthM;z+=.08)for(let x=.15;x<s.dimensions.widthM;x+=.08){const p={x,z};if(validCenter(s,p,.135))points.push(p);}
 let blocked=null;
 outer:for(const a of points)for(const b of points)if(!clearTerrainPath(s,a,b,.135)){blocked=[a,b];break outer;}
 assert.ok(blocked,'must find a pair of legal centres whose swept path exits the hex union');
 assert.ok(validCenter(s,blocked[0],.135));assert.ok(validCenter(s,blocked[1],.135));
});
test('expansion preserves existing tile geography, resources and positions; generation is order-independent',()=>{
 const a=createWorld({seed:44}),b=createWorld({seed:44,width:3,length:3}),old=snapshot(a);
 assert.equal(dispatch(a,{type:'world.expand',columns:2,rows:2}).ok,true);
 expandWorld(a,3,3);assert.deepEqual(a.cells,b.cells);assert.deepEqual(a.cells[0],old.cells[0]);assert.deepEqual(a.humans,old.humans);
 assert.ok(new Set(a.cells.map(c=>c.geography.profileId)).size>=3);assert.equal(a.cells.reduce((n,c)=>n+c.supplies.foodKg,0),.3);
 const before=serialize(a);assert.equal(dispatch(a,{type:'world.expand',columns:1,rows:1}).ok,false);assert.equal(serialize(a),before);
 assert.deepEqual(deserialize(serialize(a)),a);
});
test('v2 migration preserves square identities, geography-independent simulation quantities and positions',()=>{
 const s=createWorld({topology:'square',width:2,length:2});step(s,240);const old=snapshot(s);delete old.grid;old.schemaVersion=2;for(const c of old.cells)delete c.geography;
 const m=deserialize(JSON.stringify(old));assert.deepEqual(m,s);assert.equal(m.grid.kind,'square');assert.equal(m.cells[0].id,'land:0:0');
});
test('invalid grid metadata, coordinates and geography are rejected',()=>{
 for(const change of [s=>s.grid.tileAreaM2=2,s=>s.grid.columns=3,s=>s.cells[0].q=4,s=>s.cells[0].geography.soilTexture='made-up',s=>s.cells[0].geography.elevationM=1,s=>s.cells[0].geography.resourceSurvey='gold'] ){
 const s=createWorld();change(s);assert.throws(()=>deserialize(serialize(s)));}
});
test('hex outlines and sky are generated from the same topology without mutating state',()=>{
 const s=createWorld({width:2,length:2}),before=serialize(s);
 const outline=tileOutlineMesh(s),selected=tileOutlineMesh(s,'hex:0:0'),sky=skyMesh(s);
 assert.equal(outline.data.length,4*6*2*9);assert.equal(selected.data.length,6*2*9);
 assert.equal(sky.data.length,boundaryEdges(s).length*4*9);assert.equal(serialize(s),before);
});
