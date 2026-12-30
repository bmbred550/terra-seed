import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,serialize,dispatch} from '../src/core/world.mjs';
import {landMesh,sphereMesh} from '../src/view/renderer.mjs';

test('procedural mesh is deterministic, finite, and spans exactly the soil footprint',()=>{
 const s=createWorld(),before=serialize(s),a=landMesh(s).data,b=landMesh(s).data;assert.deepEqual(a,b);assert.equal(serialize(s),before);assert.equal(a.length%27,0);
 let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<a.length;i+=9){for(let j=0;j<9;j++)assert.ok(Number.isFinite(a[i+j]));for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[i+j]);max[j]=Math.max(max[j],a[i+j]);}}
 assert.equal(min[1],-1);assert.ok(min[0]>=-.04&&min[2]>=-.04&&max[0]<=2.04&&max[2]<=1.04);assert.ok(max[1]>0&&max[1]<.12); // blades may lean slightly beyond soil edges
 const base=[]; for(let i=0;i<a.length;i+=9)if(a[i+1]<0)base.push(a.slice(i,i+3));
 assert.equal(Math.min(...base.map(p=>p[0])),0);assert.equal(Math.max(...base.map(p=>p[0])),2);assert.equal(Math.min(...base.map(p=>p[2])),0);assert.equal(Math.max(...base.map(p=>p[2])),1);
});
test('trimming grass reduces rendered blade count; different seeds change vegetation',()=>{const s=createWorld(),a=landMesh(s).data;dispatch(s,{type:'land.trim',id:'land:0:0',fraction:.4});assert.ok(landMesh(s).data.length<a.length);assert.notDeepEqual(landMesh(createWorld({seed:17})).data,a);});
test('human marker sphere uses a unit radius and smooth finite normals',()=>{const data=sphereMesh().data;assert.ok(data.length>1000&&data.length%27===0);for(let i=0;i<data.length;i+=9){const p=data.slice(i,i+3),n=data.slice(i+3,i+6);assert.ok(Math.abs(Math.hypot(...p)-1)<1e-10);assert.deepEqual(p,n);}});
