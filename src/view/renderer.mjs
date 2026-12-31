import {genderOf} from '../core/gender.mjs';
import {reachForCell,streamDepthM} from '../core/hydrology.mjs';
import {isAlive} from '../core/biology.mjs';
import {coordinate,tileVertices,tileCenter,pointInTile,tileAtPoint,boundaryEdges} from '../core/grid.mjs';
// A tiny dependency-free WebGL2 view. All coordinates come from the simulation.
const PI=Math.PI, FOV=42*PI/180;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const scale=(a,n)=>a.map(v=>v*n);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function multiply(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[c*4+row]+=a[k*4+row]*b[c*4+k];return r;}
function projection(aspect){const f=1/Math.tan(FOV/2),n=.025,far=2000;return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0]);}
function cameraView(eye,target){const f=norm(sub(target,eye)),r=norm(cross(f,[0,1,0])),u=cross(r,f);return {eye,f,r,u,m:new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1])};}
function random(seed){let n=seed>>>0;return ()=>{n=(n+0x6d2b79f5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
class MeshData {
  data=[];
  tri(a,b,c,color,normal=null){const n=normal||norm(cross(sub(b,a),sub(c,a)));for(const p of [a,b,c])this.data.push(...p,...n,...color);}
  quad(a,b,c,d,color,n){this.tri(a,b,c,color,n);this.tri(a,c,d,color,n);}
  box(x0,y0,z0,x1,y1,z1,color){
    const a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y0,z1],d=[x0,y0,z1],e=[x0,y1,z0],f=[x1,y1,z0],g=[x1,y1,z1],h=[x0,y1,z1];
    this.quad(e,h,g,f,color,[0,1,0]);this.quad(a,b,c,d,color,[0,-1,0]);this.quad(a,e,f,b,color,[0,0,-1]);this.quad(d,c,g,h,color,[0,0,1]);this.quad(a,d,h,e,color,[-1,0,0]);this.quad(b,f,g,c,color,[1,0,0]);
  }
}
function prism(m,world,c,y0,y1,color){
  const vertices=tileVertices(world.grid,c),center=tileCenter(world.grid,c);
  const at=(p,y)=>[p.x,y,p.z];
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length],normal=norm([b.z-a.z,0,a.x-b.x]);
    m.tri(at(center,y1),at(b,y1),at(a,y1),color,[0,1,0]);
    m.tri(at(center,y0),at(a,y0),at(b,y0),color,[0,-1,0]);
    m.quad(at(a,y0),at(a,y1),at(b,y1),at(b,y0),color,normal);
  }
}
// Overview: preserve exact tile surface and perimeter soil without allocating thousands
// of invisible grass blades or interior walls. Rendering only, never ecology.
const waterColor=(world,c)=>{const r=reachForCell(world,c);return r&&streamDepthM(r)<.03?[.36,.29,.21]:[.1,.39,.60];};
function overviewMesh(world){
  const m=new MeshData();
  for(const c of world.cells){
    const vertices=tileVertices(world.grid,c),center=tileCenter(world.grid,c);
    const coverage=clamp(c.grassKgM2/.19,0,1),wet=c.waterL/c.capacityL;
    const earth=[.43,.31,.22],grass=[.18+.13*(1-wet),.31+.12*wet,.105];
    const color=grass.map((n,i)=>n*coverage+earth[i]*(1-coverage));
    const at=(p,y=0)=>[p.x,y,p.z];
    for(let i=0;i<vertices.length;i++){
      const a=vertices[i],b=vertices[(i+1)%vertices.length];
      m.tri(at(center),at(b),at(a),(c.geography.surfaceWater==='stream'||world.ecology?.hydrology&&c.river||c.river&&(a.x+b.x)/2>center.x)?waterColor(world,c):color,[0,1,0]);
    }
  }
  for(const [a,b] of boundaryEdges(world)){
    const n=norm([b.z-a.z,0,a.x-b.x]);
    for(const [lo,hi,color] of [[-1,-.60,[.43,.31,.22]],[-.60,-.20,[.34,.24,.17]],[-.20,0,[.25,.18,.13]]])
      m.quad([a.x,lo,a.z],[a.x,hi,a.z],[b.x,hi,b.z],[b.x,lo,b.z],color,n);
  }
  return m;
}
function landMesh(world){if(world.cells.length>100)return overviewMesh(world);const m=new MeshData();
  for(const c of world.cells){
    const {q,r}=coordinate(c),rng=random(world.seed^Math.imul(q+1,99317)^Math.imul(r+1,71347));
    const v=tileVertices(world.grid,c),minX=Math.min(...v.map(p=>p.x)),maxX=Math.max(...v.map(p=>p.x)),minZ=Math.min(...v.map(p=>p.z)),maxZ=Math.max(...v.map(p=>p.z));
    const earth=c.geography.soilTexture==='sand'?[.57,.43,.27]:c.geography.soilTexture==='clay'?[.43,.27,.20]:c.geography.soilTexture==='gravelly-loam'?[.43,.41,.35]:[.43,.31,.22];
    prism(m,world,c,-1,-.60,earth);
    prism(m,world,c,-.60,-.20,earth.map(n=>n*.78));
    prism(m,world,c,-.20,-.045,earth.map(n=>n*.57));
    if(c.river||c.geography.surfaceWater==='stream'){
      prism(m,world,c,-.045,0,[.38,.33,.23]);
      const center=tileCenter(world.grid,c);
      const at=p=>[p.x,.003,p.z];
      for(let i=0;i<v.length;i++){
        const a=v[i],b=v[(i+1)%v.length];
        if(c.geography.surfaceWater==='stream'||world.ecology?.hydrology||(a.x+b.x)/2>center.x)m.tri(at(center),at(b),at(a),waterColor(world,c),[0,1,0]);
      }
      continue;
    }
    const coverage=clamp(c.grassKgM2/.19,0,1),wet=c.waterL/c.capacityL;
    const grassColor=[.18+.13*(1-wet),.31+.12*wet,.105];
    prism(m,world,c,-.045,0,grassColor.map((n,i)=>n*coverage+earth[i]*(1-coverage)));
    const count=Math.floor(780*clamp(c.grassKgM2/.19,0,1));
    for(let i=0;i<count;i++){
      let p;do{p={x:minX+rng()*(maxX-minX),z:minZ+rng()*(maxZ-minZ)};}while(!pointInTile(world.grid,c,p));
      const {x:a,z:b}=p,angle=rng()*2*PI,w=.004+rng()*.005,h=(.025+rng()*.083)*(.35+.65*coverage),bend=.012+rng()*.025;
      const tx=Math.cos(angle),tz=Math.sin(angle),shade=.68+rng()*.45;
      const col=[(.21+.1*(1-wet))*shade,(.39+.08*wet)*shade,.125*shade];
      m.tri([a-tx*w,0,b-tz*w],[a+tx*w,0,b+tz*w],[a-tz*bend,h,b+tx*bend],col,[tz,.6,-tx]);
    }
  }return m;
}
function addLine(m,a,b,y0,y1=y0){for(const [p,y] of [[a,y0],[b,y1]])m.data.push(p.x,y,p.z,0,1,0,1,1,1);}
// Wireframe sky follows the external perimeter, never blocks movement or picking.
function skyMesh(world){
  const m=new MeshData(),y=world.dimensions.skyHeightM;
  for(const [a,b] of boundaryEdges(world)){addLine(m,a,b,y);addLine(m,a,a,0,y);}
  return m;
}
function tileOutlineMesh(world,selected=null){
  const m=new MeshData();
  for(const c of world.cells){if(selected&&c.id!==selected)continue;const v=tileVertices(world.grid,c);for(let i=0;i<v.length;i++)addLine(m,v[i],v[(i+1)%v.length],.019);}
  return m;
}
function sphereMesh(){const m=new MeshData(),rings=24,cols=40;const p=(i,j)=>{const a=i/rings*PI,b=j/cols*2*PI;return [Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)];};
  // Vertex normals must be smooth. Avoid degenerate pole triangles.
  const t=(a,b,c)=>{for(const pos of [a,b,c])m.data.push(...pos,...pos,1,1,1);};
  for(let i=0;i<rings;i++)for(let j=0;j<cols;j++){const a=p(i,j),b=p(i+1,j),c=p(i+1,j+1),d=p(i,j+1);if(i<rings-1)t(a,b,c);if(i>0)t(a,c,d);}return m;
}
function discMesh(inner=0){const m=new MeshData();for(let i=0;i<64;i++){const a=i/64*2*PI,b=(i+1)/64*2*PI,p=(r,t)=>[r*Math.cos(t),0,r*Math.sin(t)];m.tri(p(inner,a),p(1,a),p(1,b),[1,1,1],[0,1,0]);if(inner)m.tri(p(inner,a),p(1,b),p(inner,b),[1,1,1],[0,1,0]);}return m;}
function buildProgram(gl){
  const vs=`#version 300 es
    precision highp float;layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNormal;layout(location=2)in vec3 aColor;
    uniform mat4 uVP;uniform vec3 uPosition;uniform vec3 uScale;uniform vec3 uTint;out vec3 vNormal;out vec3 vColor;out vec3 vPos;
    void main(){vPos=aPos*uScale+uPosition;vNormal=normalize(aNormal/uScale);vColor=aColor*uTint;gl_Position=uVP*vec4(vPos,1.0);}`;
  const fs=`#version 300 es
    precision highp float;in vec3 vNormal;in vec3 vColor;in vec3 vPos;uniform float uAlpha;uniform float uNoise;uniform float uUnlit;uniform vec3 uEye;out vec4 frag;
    void main(){vec3 n=normalize(vNormal);vec3 l=normalize(vec3(-.6,1.0,.4));float diffuse=max(dot(n,l),0.0);float spe=pow(max(dot(n,normalize(l+normalize(uEye-vPos))),0.0),24.0);float grain=fract(sin(dot(floor(vPos*420.0),vec3(12.9898,78.233,37.719)))*43758.5453);vec3 rgb=vColor*(.70+.49*diffuse)*mix(1.0,.85+.3*grain,uNoise)+vec3(.09*spe*(1.0-uNoise));rgb=mix(rgb,vColor,uUnlit);frag=vec4(clamp(rgb,0.0,1.0),uAlpha);}`;
  const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const p=gl.createProgram(),v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.deleteShader(v);gl.deleteShader(f);return p;
}
export const HUMAN_COLORS=['#e6bb65','#e6e3d8','#91b3c2'];
// Women in warm shades, men in cool ones, so a crowd can be read at a glance.
// The shade follows the person's own number, not their place in a list.
const GENDER_COLORS={female:['#e6bb65','#dc9560','#ecd08f'],male:['#91b3c2','#6f9bc4','#b4cbd3']};
export function humanColor(h){
  const n=Number(h.id.split(':')[1])-1,shades=GENDER_COLORS[genderOf(h)]??HUMAN_COLORS;
  return shades[n%shades.length];
}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
export class Renderer {
  constructor(canvas){
    this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl2',{antialias:true,alpha:false});if(!gl)throw Error('WebGL 2 is unavailable. Try a browser with hardware acceleration.');
    this.program=buildProgram(gl);this.uniform={};for(const k of ['VP','Position','Scale','Tint','Eye','Alpha','Noise','Unlit'])this.uniform[k]=gl.getUniformLocation(this.program,'u'+k);
    this.sphere=this.mesh(sphereMesh());this.disc=this.mesh(discMesh());this.ring=this.mesh(discMesh(.82));this.terrain=null;this.sky=null;this.outlines=null;this.selectedOutline=null;this.selectedKey='';this.skyKey='';this.landKey='';
    this.azimuth=.78;this.elevation=.58;this.distance=4.5;gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(.09,.125,.12,1);
  }
  mesh(m){const g=this.gl,vao=g.createVertexArray(),buffer=g.createBuffer();g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,buffer);g.bufferData(g.ARRAY_BUFFER,new Float32Array(m.data),g.STATIC_DRAW);for(let i=0;i<3;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,3,g.FLOAT,false,36,i*12);}g.bindVertexArray(null);return {vao,buffer,count:m.data.length/9};}
  deleteMesh(m){if(m){this.gl.deleteBuffer(m.buffer);this.gl.deleteVertexArray(m.vao);}}
  orbit(dx,dy){this.azimuth-=dx*.009;this.elevation=clamp(this.elevation+dy*.008,.13,1.37);}
  zoom(f){this.distance=clamp(this.distance*f,1.35,1000);}
  home(world){this.focusPoint=null;this.azimuth=.78;this.elevation=.58;this.distance=Math.max(3.2,Math.max(world.dimensions.widthM,world.dimensions.lengthM,world.dimensions.skyHeightM+world.dimensions.soilDepthM)*2.35);}
  focus(point){this.focusPoint={x:point.x,z:point.z};this.distance=4.7;}
  camera(world){const target=[this.focusPoint?.x??world.dimensions.widthM/2,(world.dimensions.skyHeightM-world.dimensions.soilDepthM)/2,this.focusPoint?.z??world.dimensions.lengthM/2];const eye=add(target,[this.distance*Math.cos(this.elevation)*Math.sin(this.azimuth),this.distance*Math.sin(this.elevation),this.distance*Math.cos(this.elevation)*Math.cos(this.azimuth)]);return cameraView(eye,target);}
  draw(mesh,position=[0,0,0],s=[1,1,1],tint=[1,1,1],noise=0,unlit=0,alpha=1,primitive=this.gl.TRIANGLES){const g=this.gl,u=this.uniform;g.uniform3fv(u.Position,position);g.uniform3fv(u.Scale,s);g.uniform3fv(u.Tint,tint);g.uniform1f(u.Noise,noise);g.uniform1f(u.Unlit,unlit);g.uniform1f(u.Alpha,alpha);g.bindVertexArray(mesh.vao);g.drawArrays(primitive,0,mesh.count);}
  render(world,selected){
    const g=this.gl,canvas=this.canvas,ratio=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.floor(canvas.clientWidth*ratio)),h=Math.max(1,Math.floor(canvas.clientHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const key=world.seed+'|'+(world.ecology?.hydrology?.reaches.map(r=>streamDepthM(r)<.03?'dry':'wet').join(',')??'legacy')+'|'+world.cells.map(c=>`${c.id}:${c.geography.surfaceWater}:${c.grassKgM2.toFixed(3)}:${(c.waterL/c.capacityL).toFixed(2)}`).join('|');
    if(this.landKey!==key){this.deleteMesh(this.terrain);this.terrain=this.mesh(landMesh(world));this.landKey=key;}
    const skyKey=JSON.stringify(world.grid);if(this.skyKey!==skyKey){this.deleteMesh(this.sky);this.deleteMesh(this.outlines);this.sky=this.mesh(skyMesh(world));this.outlines=this.mesh(tileOutlineMesh(world));this.skyKey=skyKey;this.selectedKey='';}
    const selectedKey=skyKey+selected;if(this.selectedKey!==selectedKey){this.deleteMesh(this.selectedOutline);this.selectedOutline=world.cells.some(c=>c.id===selected)?this.mesh(tileOutlineMesh(world,selected)):null;this.selectedKey=selectedKey;}
    const cam=this.camera(world);g.viewport(0,0,w,h);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.useProgram(this.program);g.uniformMatrix4fv(this.uniform.VP,false,multiply(projection(w/h),cam.m));g.uniform3fv(this.uniform.Eye,cam.eye);
    this.draw(this.terrain,[0,0,0],[1,1,1],[1,1,1],1);
    for(const human of world.humans){
      if(!isAlive(human))continue;
      const {x,z}=human.position,r=human.radiusM;
      // Compact contact shadows and selection markers deliberately differ from physical objects.
      this.draw(this.disc,[x,.002,z],[r*1.12,1,r*.97],[.12,.18,.10],0,1);
      if(human.id===selected)this.draw(this.ring,[x,.013,z],[r*1.48,1,r*1.48],[.94,.76,.39],0,1);
      const s=[r,r,r];this.draw(this.sphere,[x,r,z],s,rgb(humanColor(human)));
      if(human.target&&human.id===selected)this.draw(this.ring,[human.target.x,.012,human.target.z],[r*.5,1,r*.5],[1,.85,.55],0,1);
    }
    this.draw(this.outlines,[0,0,0],[1,1,1],[.39,.48,.29],0,1,1,g.LINES);
    if(this.selectedOutline)this.draw(this.selectedOutline,[0,.006,0],[1,1,1],[1,.85,.42],0,1,1,g.LINES);
    this.draw(this.sky,[0,0,0],[1,1,1],[.40,.56,.58],0,1,1,g.LINES);
  }
  pick(world,cx,cy){
    const rect=this.canvas.getBoundingClientRect(),nx=2*(cx-rect.left)/rect.width-1,ny=1-2*(cy-rect.top)/rect.height,cam=this.camera(world),factor=Math.tan(FOV/2),direction=norm(add(cam.f,add(scale(cam.r,nx*rect.width/rect.height*factor),scale(cam.u,ny*factor))));
    let best=null,depth=Infinity;
    for(const h of world.humans){if(!isAlive(h))continue;const center=[h.position.x,h.radiusM,h.position.z],v=sub(cam.eye,center),b=dot(v,direction),d=b*b-dot(v,v)+h.radiusM*h.radiusM;if(d<0)continue;const t=-b-Math.sqrt(d);if(t>0&&t<depth){best={kind:'human',id:h.id};depth=t;}}
    const t=-cam.eye[1]/direction[1];
    if(t>0&&t<depth){const p=add(cam.eye,scale(direction,t)),x=p[0],z=p[2];const cell=tileAtPoint(world,{x,z});if(cell)best={kind:'land',id:cell.id,point:{x,z}};}
    return best;
  }
  dispose(){for(const m of [this.terrain,this.sky,this.outlines,this.selectedOutline,this.sphere,this.disc,this.ring])this.deleteMesh(m);this.gl.deleteProgram(this.program);}
}

// Geometry builders are exported for headless contract checks; they never alter world state.
export {landMesh,sphereMesh,skyMesh,tileOutlineMesh};
