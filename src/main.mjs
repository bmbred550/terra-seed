import {createWorld,dispatch,step,TICK_SECONDS} from './core/world.mjs';
import {Clock} from './core/clock.mjs';
import {saveWorld,loadWorld} from './core/storage.mjs';
import {Renderer,HUMAN_COLORS} from './view/renderer.mjs';
const $=id=>document.getElementById(id);
let state=createWorld(),selected={kind:'land',id:'land:0:0'},clock=new Clock(),renderer=null,drag=null,mode='select';
const button=(id,fn)=>$(id).addEventListener('click',fn);
const status=message=>{$('status').textContent=message;};
const el=(tag,cls,content)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(content!==undefined)a.textContent=content;return a;};
const fmtTime=ticks=>{const sec=Math.floor(ticks*TICK_SECONDS);return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');};
try{renderer=new Renderer($('scene'));renderer.home(state);}catch(e){$('webgl-error').hidden=false;$('webgl-error').textContent=e.message;}
let humanKey='',inspectorKey='',eventKey='';
function select(s){selected=s;mode='select';inspectorKey='';updateUI();status(s.kind==='human'?'Choose coordinates or use Move on terrain.':'Inspect this 1 m² land cell.');}
function act(action,message){const result=dispatch(state,action);if(!result.ok){status(result.reason);return result;}status(message);updateUI();return result;}
function requestMove(x,z){const r=act({type:'human.move',id:selected.id,target:{x,z}},'Movement accepted. Run or step the simulation.');if(r.ok)mode='select';return r;}
function stats(container,values){const row=el('div','stats');for(const [label,value] of values){const stat=el('div','stat');stat.append(el('span','',label),el('strong','',value));row.append(stat);}container.append(row);}
function actionButton(container,label,fn){const b=el('button','',label);b.type='button';b.addEventListener('click',fn);container.append(b);return b;}
function updateUI(){
  const seconds=fmtTime(state.tick),d=state.dimensions;$('clock').textContent=seconds;$('ticks').textContent=`Tick ${state.tick} · ${clock.paused?'Paused':'Running'}`;$('play').textContent=clock.paused?'▶ Run':'Ⅱ Pause';$('dimensions').textContent=`${d.widthM} × ${d.lengthM} × ${d.soilDepthM} m`;document.querySelector('.view-label small').textContent=`${d.widthM*d.lengthM} m² surface · ${d.widthM*d.lengthM*d.soilDepthM} m³ soil`;
  document.querySelector('.count').textContent=`${state.humans.length} humans`;
  const hk=JSON.stringify([selected,state.humans.map(h=>[h.id,h.name,!!h.target])]);
  if(hk!==humanKey){humanKey=hk;const list=$('human-list');list.replaceChildren();for(const [i,h] of state.humans.entries()){const b=el('button','human');b.setAttribute('aria-pressed',String(selected.id===h.id));const orb=el('span','orb');orb.style.setProperty('--orb',HUMAN_COLORS[i%HUMAN_COLORS.length]);b.append(orb,el('span','name',h.name),el('span','mode',h.target?'Moving':'Idle'));b.onclick=()=>select({kind:'human',id:h.id});list.append(b);}}
  const item=selected.kind==='human'?state.humans.find(h=>h.id===selected.id):state.cells.find(c=>c.id===selected.id);if(!item){selected={kind:'land',id:state.cells[0].id};inspectorKey='';return updateUI();}
  const key=selected.id+':'+selected.kind;const panel=$('inspector');
  if(key!==inspectorKey){inspectorKey=key;panel.replaceChildren();$('selection-kind').textContent=selected.kind==='human'?'Individual':'Terrain';panel.append(el('p','inspector-title',selected.kind==='human'?item.name:`Plot ${item.x+1}, ${item.z+1}`));const metrics=el('div','metrics');metrics.id='metrics';panel.append(metrics);
    if(selected.kind==='human'){
      const coords=el('div','coords');for(const [id,value,max] of [['X',item.position.x,d.widthM],['Z',item.position.z,d.lengthM]]){const label=el('label','',`${id} (m)`),input=el('input');input.type='number';input.step='.01';input.min=String(item.radiusM);input.max=String(max-item.radiusM);input.value=value.toFixed(2);input.id='move-'+id;label.append(input);coords.append(label);}panel.append(coords);const actions=el('div','actions');actionButton(actions,'Move to X/Z',()=>{const x=$('move-X').valueAsNumber,z=$('move-Z').valueAsNumber;requestMove(x,z);});actionButton(actions,'Move on terrain',()=>{mode='move';status('Click or tap an unoccupied point on the grassland.');});actionButton(actions,'Stop',()=>act({type:'human.stop',id:selected.id},'Movement stopped.'));panel.append(actions);
    }else{const actions=el('div','actions');actionButton(actions,'Water + 10 L',()=>act({type:'land.water',id:selected.id,litres:10},'Water added (excess drains outside the current model).'));actionButton(actions,'Trim grass',()=>act({type:'land.trim',id:selected.id,fraction:.4},'40% of grass biomass removed.'));panel.append(actions);}
  }
  const values=selected.kind==='human'?[['Position X',item.position.x.toFixed(2)+' m'],['Position Z',item.position.z.toFixed(2)+' m'],['Clan','First clan'],['Activity',item.target?'Moving':'Idle']]:[['Dimensions','1 × 1 m'],['Soil depth',item.soilDepthM.toFixed(1)+' m'],['Grass biomass',item.grassKgM2.toFixed(3)+' kg'],['Soil water',item.waterL.toFixed(1)+' L'],['Moisture',Math.round(item.waterL/item.capacityL*100)+'%'],['Temperature',state.climate.temperatureC+' °C']];
  const metrics=$('metrics');const mk=JSON.stringify(values);if(metrics.dataset.key!==mk){metrics.dataset.key=mk;metrics.replaceChildren();stats(metrics,values);}
  const ek=JSON.stringify(state.events.slice(-5));if(ek!==eventKey){eventKey=ek;const list=$('event-list');list.replaceChildren();for(const e of state.events.slice(-5).reverse()){const row=el('li');row.append(el('span','',fmtTime(e.tick)),el('div','',e.type.replaceAll('.',' ').replaceAll('_',' ')+(e.entityId?` · ${e.entityId.replace('human:','Human ')}`:'')));list.append(row);}}
}
button('play',()=>{clock.paused=!clock.paused;updateUI();});button('step',()=>{clock.paused=true;step(state);updateUI();});$('speed').onchange=e=>{clock.speed=Number(e.target.value);};
button('save',()=>{try{saveWorld(localStorage,state);status('World saved on this browser.');}catch(e){status(`Save failed: ${e.message}`);}});
function replaceState(s){state=s;clock.reset();selected={kind:'land',id:s.cells[0].id};mode='select';inspectorKey='';renderer?.home(s);updateUI();}
button('load',()=>{try{const s=loadWorld(localStorage);if(!s){status('No saved world yet.');return;}replaceState(s);status('Saved world restored.');}catch(e){status(`Load failed: ${e.message}`);}});
button('reset',()=>{if(confirm('Start a new world? Unsaved changes will be lost. Your last saved world is retained.')){replaceState(createWorld());status('New world created.');}});
button('zoom-in',()=>renderer?.zoom(.83));button('zoom-out',()=>renderer?.zoom(1.2));button('home',()=>renderer?.home(state));
const scene=$('scene');scene.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,id:e.pointerId};scene.setPointerCapture(e.pointerId);});
scene.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;renderer?.orbit(dx,dy);drag.x=e.clientX;drag.y=e.clientY;});
scene.addEventListener('pointercancel',()=>{drag=null;});scene.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const click=Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5;drag=null;if(!click)return;const hit=renderer?.pick(state,e.clientX,e.clientY);if(!hit)return;if(mode==='move'&&selected.kind==='human'&&hit.kind==='land'){requestMove(hit.point.x,hit.point.z);return;}select(hit);});
scene.addEventListener('wheel',e=>{e.preventDefault();renderer?.zoom(Math.exp(e.deltaY*.001));},{passive:false});
let last=performance.now();function frame(now){const ticks=clock.update(state,(now-last)/1000);last=now;if(ticks)updateUI();renderer?.render(state,selected.id);requestAnimationFrame(frame);}updateUI();requestAnimationFrame(frame);
