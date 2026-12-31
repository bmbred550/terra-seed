/** Spatial topology independent of the renderer. Hex coordinates are axial q/r, metres are x/z. */
import {hypot} from './dmath.mjs';
export const TILE_AREA_M2=1;
export const HEX_RADIUS_M=Math.sqrt(2/(3*Math.sqrt(3)));
export const HEX_WIDTH_M=Math.sqrt(3)*HEX_RADIUS_M;
const EPS=1e-8;
const HEX_DIRS=[[1,-1],[1,0],[0,1],[-1,1],[-1,0],[0,-1]];
const SQUARE_DIRS=[[0,-1],[1,0],[0,1],[-1,0]];
export const coordinate=(c)=>({q:c.q??c.x,r:c.r??c.z});
export const tileId=(kind,q,r)=>`${kind==='hex'?'hex':'land'}:${q}:${r}`;
export function gridDimensions(kind,columns,rows){
  return {widthM:kind==='hex'?HEX_WIDTH_M*(columns+(rows-1)/2):columns,
    lengthM:kind==='hex'?HEX_RADIUS_M*(2+1.5*(rows-1)):rows,soilDepthM:1,skyHeightM:1};
}
export function tileCenter(grid,c){
  const {q,r}=coordinate(c);
  return grid.kind==='hex'?{x:HEX_WIDTH_M*(q+r/2+.5),z:HEX_RADIUS_M*(1+1.5*r)}:{x:q+.5,z:r+.5};
}
export function tileVertices(grid,c){
  const {q,r}=coordinate(c);
  if(grid.kind==='square')return [{x:q,z:r},{x:q+1,z:r},{x:q+1,z:r+1},{x:q,z:r+1}];
  const center=tileCenter(grid,c);
  const w=HEX_WIDTH_M/2,h=HEX_RADIUS_M;return [[0,-h],[w,-h/2],[w,h/2],[0,h],[-w,h/2],[-w,-h/2]].map(([x,z])=>({x:center.x+x,z:center.z+z}));
}
export function neighborCoordinates(grid,c){
  const {q,r}=coordinate(c);return (grid.kind==='hex'?HEX_DIRS:SQUARE_DIRS).map(([dq,dr])=>({q:q+dq,r:r+dr}));
}
const hasCoord=(grid,q,r)=>Number.isInteger(q)&&Number.isInteger(r)&&q>=0&&r>=0&&q<grid.columns&&r<grid.rows;
export function getTile(world,q,r){
  if(!hasCoord(world.grid,q,r))return null;
  const id=tileId(world.grid.kind,q,r);
  const c=world.cells[r*world.grid.columns+q];
  return c?.id===id?c:world.cells.find(c=>c.id===id)??null;
}
export function neighbors(world,c){
  return neighborCoordinates(world.grid,c).map(({q,r})=>getTile(world,q,r)).filter(Boolean);
}
const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
function pointIn(vertices,p){return vertices.every((a,i)=>cross(a,vertices[(i+1)%vertices.length],p)>=-EPS);}
export const pointInTile=(grid,c,p)=>pointIn(tileVertices(grid,c),p);
function pointSegment(p,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz;
  const t=den?Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/den)):0;
  return hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);
}
export function tileDistance(grid,c,p){
  const v=tileVertices(grid,c);
  return pointIn(v,p)?0:Math.min(...v.map((a,i)=>pointSegment(p,a,v[(i+1)%v.length])));
}
/** Tie breaking on a shared edge is stable, so supplies cannot be consumed from two tiles at once. */
export function tileAtPoint(world,p){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return null;
  if(world.grid.kind==='square'){
    return getTile(world,Math.floor(p.x),Math.floor(p.z));
  }
  const r=(p.z-HEX_RADIUS_M)/(1.5*HEX_RADIUS_M),q=p.x/HEX_WIDTH_M-.5-r/2;
  const cells=[];
  for(let dr=-1;dr<=1;dr++)for(let dq=-1;dq<=1;dq++){
    const c=getTile(world,Math.round(q)+dq,Math.round(r)+dr);
    if(c&&pointInTile(world.grid,c,p))cells.push(c);
  }
  return cells.sort((a,b)=>a.r-b.r||a.q-b.q)[0]??null;
}
/** Local broad-phase query followed by exact polygon distance.
 * Inverse axial bounds cover the entire circle plus a tile circumradius.
 * Iteration order is row-major; callers apply their own stable tie ordering.
 */
export function tilesWithinDistance(world,p,radius){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(radius)||radius<0)return [];
  const g=world.grid,hex=g.kind==='hex';
  const r=hex?(p.z-HEX_RADIUS_M)/(1.5*HEX_RADIUS_M):p.z-.5;
  const q=hex?p.x/HEX_WIDTH_M-.5-r/2:p.x-.5;
  const reach=radius+(hex?HEX_RADIUS_M:Math.SQRT1_2)+EPS;
  const dr=hex?reach/(1.5*HEX_RADIUS_M):reach;
  const dq=hex?reach/HEX_WIDTH_M+dr/2:reach;
  const found=[];
  for(let row=Math.max(0,Math.floor(r-dr));row<=Math.min(g.rows-1,Math.ceil(r+dr));row++)
    for(let col=Math.max(0,Math.floor(q-dq));col<=Math.min(g.columns-1,Math.ceil(q+dq));col++){
      const c=getTile(world,col,row);
      if(c&&tileDistance(g,c,p)<=radius)found.push(c);
    }
  return found;
}
/** Only perimeter edges obstruct travel: shared tile seams are not walls. */
export function boundaryEdges(world){
  const edges=[];
  for(const c of world.cells){
    const v=tileVertices(world.grid,c),adj=neighborCoordinates(world.grid,c);
    for(let i=0;i<v.length;i++)if(!hasCoord(world.grid,adj[i].q,adj[i].r))edges.push([v[i],v[(i+1)%v.length]]);
  }
  return edges;
}
const boundaryCache=new WeakMap();
function perimeter(world){
  const key=`${world.grid.kind}:${world.grid.columns}:${world.grid.rows}`;
  const prev=boundaryCache.get(world);
  if(prev?.key===key)return prev.edges;
  const edges=boundaryEdges(world);boundaryCache.set(world,{key,edges});return edges;
}
export function validCenter(world,p,radius){
  if(world.grid.kind==='square')return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=radius-EPS&&p.z>=radius-EPS&&p.x<=world.dimensions.widthM-radius+EPS&&p.z<=world.dimensions.lengthM-radius+EPS;
  return !!tileAtPoint(world,p)&&perimeter(world).every(([a,b])=>pointSegment(p,a,b)>=radius-EPS);
}
function segmentDistance(a,b,c,d){
  const a1=cross(a,b,c),a2=cross(a,b,d),b1=cross(c,d,a),b2=cross(c,d,b);
  if(a1*a2<0&&b1*b2<0)return 0;
  return Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b));
}
export function clearTerrainPath(world,a,b,radius){
  if(!validCenter(world,b,radius))return false;
  return world.grid.kind==='square'||perimeter(world).every(([c,d])=>segmentDistance(a,b,c,d)>=radius-EPS);
}
export function tileWaypoints(grid,c){
  const center=tileCenter(grid,c);
  return [center,...tileVertices(grid,c).map(p=>({x:center.x+(p.x-center.x)*.46,z:center.z+(p.z-center.z)*.46}))];
}
