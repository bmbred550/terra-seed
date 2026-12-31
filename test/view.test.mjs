import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,createLivingWorld,serialize,dispatch} from '../src/core/world.mjs';
import {HEX_WIDTH_M,HEX_RADIUS_M} from '../src/core/grid.mjs';
import {landMesh,sphereMesh,skyMesh} from '../src/view/renderer.mjs';

test('procedural mesh is deterministic, finite, and spans exactly the soil footprint',()=>{
 const s=createWorld(),before=serialize(s),a=landMesh(s).data,b=landMesh(s).data;assert.deepEqual(a,b);assert.equal(serialize(s),before);assert.equal(a.length%27,0);
 let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<a.length;i+=9){for(let j=0;j<9;j++)assert.ok(Number.isFinite(a[i+j]));for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[i+j]);max[j]=Math.max(max[j],a[i+j]);}}
 assert.equal(min[1],-1);assert.ok(min[0]>=-.04&&min[2]>=-.04&&max[0]<=HEX_WIDTH_M+.04&&max[2]<=HEX_RADIUS_M*2+.04);assert.ok(max[1]>0&&max[1]<.12); // blades may lean slightly beyond soil edges
 const base=[]; for(let i=0;i<a.length;i+=9)if(a[i+1]<0)base.push(a.slice(i,i+3));
 assert.equal(Math.min(...base.map(p=>p[0])),0);assert.ok(Math.abs(Math.max(...base.map(p=>p[0]))-HEX_WIDTH_M)<1e-8);assert.equal(Math.min(...base.map(p=>p[2])),0);assert.ok(Math.abs(Math.max(...base.map(p=>p[2]))-2*HEX_RADIUS_M)<1e-8);
});
test('trimming grass reduces rendered blade count; different seeds change vegetation',()=>{const s=createWorld(),a=landMesh(s).data;dispatch(s,{type:'land.trim',id:'hex:0:0',fraction:.4});assert.ok(landMesh(s).data.length<a.length);assert.notDeepEqual(landMesh(createWorld({seed:17})).data,a);});
test('human marker sphere uses a unit radius and smooth finite normals',()=>{const data=sphereMesh().data;assert.ok(data.length>1000&&data.length%27===0);for(let i=0;i<data.length;i+=9){const p=data.slice(i,i+3),n=data.slice(i+3,i+6);assert.ok(Math.abs(Math.hypot(...p)-1)<1e-10);assert.deepEqual(p,n);}});

test('sky wireframe spans the exact metre above ground and extends with the plot',()=>{
  const s=createWorld(),before=serialize(s),a=skyMesh(s).data;
  assert.equal(serialize(s),before);assert.equal(a.length,24*9);
  const points=[];for(let i=0;i<a.length;i+=9)points.push(a.slice(i,i+3));
  assert.deepEqual([0,1,2].map(j=>Math.min(...points.map(p=>p[j]))),[0,0,0]);
  assert.deepEqual([0,1,2].map(j=>Math.max(...points.map(p=>p[j]))),[HEX_WIDTH_M,1,HEX_RADIUS_M*2]);
});

test('watershed renderer distinguishes wet and dry channel while leaving state unchanged',()=>{
  const w=createLivingWorld({refined:true}),before=serialize(w),wet=landMesh(w).data;
  assert.equal(serialize(w),before);
  w.ecology.hydrology.reaches[0].waterL=0;
  const dry=landMesh(w).data;
  assert.equal(wet.length,dry.length);assert.notDeepEqual(wet,dry);
});
