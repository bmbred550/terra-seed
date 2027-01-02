import {policyFor} from './core/governance.mjs';
import {needsAid} from './core/exchange.mjs';
import {seasonalOutlook,strategyReport,playerAffiliation,STRATEGIC_POLICIES,recommendStrategy,MILESTONES} from './core/strategy.mjs';
import {settlementReport} from './core/settlement.mjs';
import {exchangeReport} from './core/exchange.mjs';
import {tribeReport,localInfluence} from './core/tribes.mjs';
import {principleEvidence,problemHours,costlyDesign} from './core/invention.mjs';
import {technologyReport,technologyIds,TECHNOLOGIES,GENERATED_IDS,craftExperience} from './core/technology-state.mjs';
import {EXPERIMENTS,beliefIn,methodsIn,knowledgeReport,methodOverview,learningView,skillProficiency,knowsMethod} from './core/knowledge-state.mjs';
import {freeToTeach} from './core/knowledge.mjs';
import {METHODS,CRAFT_RULES} from './core/methods.mjs';
import {cultivationAccess,naturalArableArea,expectedCropYield} from './core/agriculture.mjs';
import {storageCapacity} from './core/farm-state.mjs';
import {diseaseReport} from './core/disease.mjs';
import {contactProtection,SYMPTOM_RULES} from './core/disease-state.mjs';
import {SUBSTRATES,effectiveLandHours,practiceFamiliarity,landFamiliarity,landEfficiency} from './core/adaptation.mjs';
import {childOutlook,productiveFraction} from './core/household.mjs';
import {genderOf,genderWord,genderCounts} from './core/gender.mjs';
import {ageYears} from './core/life-events.mjs';
import {isAlive,BIOLOGY_RULES,NUTRITION_RULES,movementCapacity,nutritionCapacity} from './core/biology.mjs';
import {coordinate,neighbors,tileAtPoint,tileCenter} from './core/grid.mjs';
import {createLivingWorld,createEcologyTestWorld,advanceDays,dispatch,step,TICK_SECONDS,validateMove} from './core/world.mjs';
import {SCENARIOS,DEFAULT_SCENARIO} from './core/scenarios.mjs';
import {observeHuman,inspectDecision,SURVIVAL_INTERVAL,INTENTS} from './core/survival.mjs';
import {patchForCell,FOOD_TYPES} from './core/ecology.mjs';
import {reachForCell,streamDepthM,isChannelCell} from './core/hydrology.mjs';
import {MAX_VIEW_CELLS} from './core/territory.mjs';
import {viewValley,valleyRecord,campOverview,valleyName} from './core/valleys.mjs';
import {mood,tieTo,contentment,DOMAINS} from './core/mind.mjs';
import {VALUES,VALUE_KEYS,customs,standing} from './core/culture.mjs';
import {TOPICS,ADVICE_RULES,voiceLeft,deference} from './core/advice.mjs';
import {Clock} from './core/clock.mjs';
import {saveWorldChunked,loadWorldChunked} from './core/storage.mjs';
import {Renderer,humanColor} from './view/renderer.mjs';
const $=id=>document.getElementById(id);
let whole=createLivingWorld(SCENARIOS[DEFAULT_SCENARIO]),shown=0,state=viewValley(whole,0),selected={kind:'land',id:whole.cells[0].id},clock=new Clock(),renderer=null,drag=null,mode='select';
const button=(id,fn)=>$(id).addEventListener('click',fn);
const status=message=>{$('status').textContent=message;};
const el=(tag,cls,content)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(content!==undefined)a.textContent=content;return a;};
const activities={'observe':'Observing','eat':'Eating','drink':'Drinking','rest':'Resting','moving':'Moving','seek-food':'Seeking food','seek-water':'Seeking water','waiting-food':'Need food','waiting-water':'Need water','dead':'Deceased'};
const activity=h=>!isAlive(h)?'Deceased':h.target?'Moving':activities[h.needs.lastDecision];
const wholeAge=h=>{const a=ageYears(h,h.biology.death?.tick??state.tick);return a===null||a===undefined?null:Math.floor(a);};
const fmtTime=ticks=>{const sec=Math.floor(ticks*TICK_SECONDS);return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');};
try{renderer=new Renderer($('scene'));renderer.home(state);renderer.focus(tileCenter(state.grid,state.cells[0]));}catch(e){$('webgl-error').hidden=false;$('webgl-error').textContent=e.message;}
const when=ticks=>state.ecology?'Year '+(Math.floor(ticks/345600/365)+1)+', day '+(Math.floor(ticks/345600)%365+1):fmtTime(ticks);
let humanKey='',inspectorKey='',eventKey='';
/** `whole` is the simulated world; `state` is the camp on screen, read only. */
function sync(){
  const person=selected.kind==='human'?whole.humans.find(h=>h.id===selected.id):null;
  if(person?.valley!==undefined)shown=person.valley; // follow somebody who moves
  if(shown&&!valleyRecord(whole,shown))shown=0;
  state=viewValley(whole,shown);
}
function showCamp(n){shown=n;selected={kind:'land',id:whole.cells[0].id};mode='select';inspectorKey='';humanKey='';knowledgeKey='';renderer?.home(state);updateUI();renderer?.focus(tileCenter(state.grid,state.cells[0]));status('Showing '+valleyName(n)+'.');}
let campKey='';
function updateCamps(){
  const camps=campOverview(whole),settled=camps.filter(c=>c.foundedDay!==null),panel=$('camps-panel');panel.hidden=settled.length<2&&!(whole.regionalContact&&camps.length>1);if(panel.hidden){$('exchange-panel').hidden=true;return;}
  const report=exchangeReport(whole),local=report?.camps.find(c=>c.n===shown);
  const sr=settlementReport(state.ecology??{});
  const key=JSON.stringify([sr,shown,settled.map(c=>[c.n,c.people,Math.round(c.foodKg),c.water,c.downstreamL,c.waterDepartures,c.soakL,c.aid]),camps.length,whole.regionalContact?whole.valleys.longVisits:0,whole.regionalContact?whole.valleys.longMoves:0,whole.regionalTribes?whole.valleys.news[shown]:null,report?.transactions??null,local?.quotes??null,whole.regionalGeography]);if(key===campKey)return;campKey=key;
  const list=$('camp-list');list.replaceChildren();
  for(const c of settled){
    const b=el('button','human');b.type='button';b.setAttribute('aria-pressed',String(c.n===shown));const name=el('span','name',valleyName(c.n)+(c.profile?' · '+c.profile:''));
    name.append(el('small','who',c.people?c.people+(c.people===1?' person':' people')+' · '+Math.round(c.foodKg)+' kg food · '+(c.n===0?'here from the start':'settled in year '+(Math.floor(c.foundedDay/365)+1)):'Nobody lives here now'));
    if(whole.regionalResilience&&c.people)name.append(el('small','who',c.water?'Water seen: '+Math.round(c.water.litres)+' L (day '+c.water.day+') · '+Math.round(c.downstreamL)+' L collected downstream · '+c.waterDepartures+' water-driven departures'+(c.soakL?' · '+Math.round(c.soakL)+' L dug from the dry stream bed':''):'No local water observation yet'));
    if(c.aid)name.append(el('small','who','Food aid: '+(c.aid.sentG/1000).toFixed(2)+' kg sent · '+(c.aid.receivedG/1000).toFixed(2)+' kg received'));
    b.append(name);b.addEventListener('click',()=>showCamp(c.n));list.append(b);
  }
  const looked=camps.length-settled.length,note=looked?looked+(looked===1?' more valley has':' more valleys have')+' been visited, but not settled.':'';
  const sightings=whole.regionalTribes?Object.entries(whole.valleys.news[shown]??{}).filter(([,v])=>v.people>0).map(([n,v])=>valleyName(Number(n))+': '+v.people+' people sighted (year '+(Math.floor(v.day/365)+1)+')').join('; '):'';
  $('exchange-panel').hidden=!report;
  if(report){
    $('exchange-summary').textContent=report.transactions+' resource deals worldwide · '+local.transactions+' at this camp';
    const list=$('exchange-totals');list.replaceChildren();
    for(const [k,g] of Object.entries(local.sentG))if(g||local.receivedG[k])list.append(el('li','',k.replace(':',' · ')+': sent '+(g/1000).toFixed(2)+' kg, received '+(local.receivedG[k]/1000).toFixed(2)+' kg'));
    if(!list.children.length)list.append(el('li','muted','No resource barter recorded yet.'));
    const quotes=$('exchange-quotes');quotes.replaceChildren();
    for(const [n,q] of Object.entries(local.quotes)){
      const age=whole.ecology.day-q.day;
      quotes.append(el('li','',valleyName(Number(n))+' · '+age+' days ago'+(age>90?' (stale)':'')+': offered '+(q.offers.map(o=>o.key.replace(':',' ')).join(', ')||'nothing')+'; wanted '+(q.wants.map(k=>k.replace(':',' ')).join(', ')||'nothing')));
    }
    if(!quotes.children.length)quotes.append(el('li','muted','No paid exchange discussions recorded.'));
    const recent=$('exchange-recent');recent.replaceChildren();
    for(const r of [...local.recent].reverse().slice(0,10))recent.append(el('li','', 'Year '+(Math.floor(r.day/365)+1)+' · '+valleyName(r.partner)+': '+r.give.grams+' g '+r.give.key.replace(':',' ')+' for '+r.take.grams+' g '+r.take.key.replace(':',' ')));
  }
  $('camp-note').textContent=[note,sightings,whole.regionalContact?'Regional visits beyond adjacent valley: '+whole.valleys.longVisits+' · people relocated: '+whole.valleys.longMoves:'',sr?'Local woodland: '+(sr.woodlandM2/10000).toFixed(1)+' ha · freshwater: '+(sr.channelM2/10000).toFixed(2)+' ha · fish caught: '+sr.fishCaught+' · wood collected: '+(sr.woodCollectedG/1000).toFixed(1)+' kg · shelters: '+sr.shelters+' ('+(sr.shelters*2)+' places) · racks: '+sr.racks+' · dried food: '+sr.driedKg.toFixed(2)+' kg · three-valley visits: '+whole.valleys.threeValleyVisits:''].filter(Boolean).join(' ');
}
const narrow=matchMedia('(max-width:760px)'),touch=matchMedia('(pointer:coarse)');
function select(s){selected=s;mode='select';inspectorKey='';updateUI();if(narrow.matches&&s.kind==='human')$('inspector').parentElement.scrollIntoView({block:'start',behavior:'smooth'});status(s.kind==='human'?whole.regionalAdvice?'You can suggest something to them.':'Set a survival intent or choose a movement target.':'Inspect this tile’s geography and resources.');}
function act(action,message){const result=dispatch(whole,action.type.startsWith('land.')?{...action,valley:shown}:action);if(!result.ok){status(result.reason);return result;}status(message);updateUI();return result;}
function requestMove(x,z){
  if(whole.regionalAdvice){const r=say({id:selected.id,topic:'walk',target:{x,z}});if(r.ok)mode='select';else if(/obstructed|occupied/i.test(r.reason))status('Someone is in the way. Tap another place.');return r;}
  const r=act({type:'human.move',id:selected.id,target:{x,z}},'Movement accepted. Run or step the simulation.');if(r.ok)mode='select';return r;}
function stats(container,values){const row=el('div','stats');for(const [label,value] of values){const stat=el('div','stat');stat.append(el('span','',label),el('strong','',value));row.append(stat);}container.append(row);}
function actionButton(container,label,fn){const b=el('button','',label);b.type='button';b.addEventListener('click',fn);container.append(b);return b;}
const readable=s=>s.replaceAll('-',' ');
function showDecision(panel,trace){
  const key=JSON.stringify(trace);if(panel.dataset.key===key)return;panel.dataset.key=key;
  panel.replaceChildren();
  panel.append(el('h3','','Decision engine'),el('p','muted',trace.source+' · '+fmtTime(trace.tick)));
  const selected=trace.selected;
  if(selected){
    panel.append(el('p','decision-choice',readable(selected.goal)+' → '+readable(selected.strategy)+' → '+selected.action),
      el('p','muted','Plan: '+selected.steps.join(' → ')));
  }else panel.append(el('p','decision-choice',activities[trace.activity]??trace.activity));
  if(!trace.candidates.length)return;
  const rows=el('div','decision-candidates'),seen=new Set();
  // Display the best route per goal/strategy, including the actual selected route.
  const ordered=selected?[selected,...trace.candidates]:trace.candidates;
  for(const c of ordered){
    const group=c.goal+':'+c.strategy;
    if(seen.has(group))continue;seen.add(group);
    const row=el('div','decision-candidate');
    const chosen=selected?.index===c.index;
    const label=el('strong','',c.action+(c.strategy==='seek-then-consume'?' · '+readable(c.goal):''));
    row.append(label,el('span','decision-scores','A '+Math.round(c.ability*100)+'% · W '+Math.round(c.willingness*100)+'% · P '+Math.round(c.priority*100)+'% · Tier '+c.motivation.tier));
    row.append(el('span','muted',(chosen?'Selected · ':!c.feasible?'Blocked · ':c.willingness===0?'Not desired · ':'Alternative · ')+c.abilityReason+'; '+c.willingnessReason+(c.executionReason?'; '+c.executionReason:'')));
    if(chosen)row.classList.add('chosen');
    rows.append(row);
  }
  panel.append(rows,el('p','muted','Priority = ability × willingness within need tiers. Scores are illustrative, not probabilities.'));
}
/** Parents and children still on record; people long gone may no longer be. */
function familyRows(h){
  const d=h.demography;if(!d)return [];
  const name=id=>whole.humans.find(p=>p.id===id)?.name??id.replace('human:','Human '),children=whole.humans.filter(c=>c.demography?.parentIds.includes(h.id));
  return [...(d.parentIds.length?[['Parents',d.parentIds.map(name).join(', ')]]:[]),...(children.length?[['Children',children.map(c=>c.name).join(', ')]]:[])];
}
const personName=id=>whole.humans.find(p=>p.id===id)?.name??id.replace('human:','Human ');
const ago=day=>{const d=state.ecology.day-day;return d<=0?'today':d===1?'yesterday':d<60?d+' days ago':d<730?Math.round(d/30.4)+' months ago':Math.round(d/365)+' years ago';};
const reasons={death:n=>n+' died','news-of-death':n=>'heard that '+n+' had died',birth:n=>n+' was born',learned:n=>'learned something new from '+n,discovered:()=>'worked out something new',company:n=>'good company with '+n,quarrel:n=>'a quarrel with '+n,hunger:()=>'going hungry',illness:()=>'being ill','made-up':n=>'made up with '+n,rebuffed:n=>n+' would not make up'};
const domainWords={needs:'food and water',safety:'health and safety',belonging:'company',autonomy:'freedom to choose',fairness:'sharing the work',achievement:'what their work brings'};
/** One person's view of another in a few words. Only what stands out is said. */
function tieWords(h,id){
  const t=tieTo(whole,h,id),d=h.demography,other=whole.humans.find(p=>p.id===id),words=[];
  if(d.parentIds.includes(id))words.push('parent');else if(other?.demography?.parentIds.includes(h.id))words.push('child');else if(other&&other.demography.parentIds.some(x=>d.parentIds.includes(x)))words.push(genderOf(other)==='female'?'sister':'brother');
  if(t.died!==null){words.push('died '+ago(t.died));return words.join(' · ');}
  words.push(t.attachment>=.7?'very close':t.attachment>=.4?'close':t.attachment>=.15?'fond of them':t.familiarity>=.3?'knows them':'barely knows them');
  if(t.attraction>=.4)words.push('attracted');if(t.trust>=.4)words.push('trusts them');if(t.resentment>=.5)words.push('bears a grudge');else if(t.resentment>=.25)words.push('irritated');if(t.fear>=.3)words.push('wary');
  if(t.row!==null&&t.row!==undefined)words.push('quarrelled '+ago(t.row));
  if(t.attachment>=.4&&other&&isAlive(other)&&(tieTo(whole,other,h.id)?.attachment??0)<.15)words.push('not returned');
  if(t.at!==(h.valley??0))words.push('last known in '+(t.at===0?'the founding valley':'v'+valleyName(t.at).slice(1)));
  return words.join(' · ');
}
// --- the player as an assistant
const topicWords={store:'Save more food',scout:'Look at the next valley',move:'Move to the next valley',stay:'Stay in this valley',learn:'Learn a craft',peace:'Make peace with someone',walk:'Walk somewhere'};
const whyWords={trust:{yes:'trusts you',no:'does not trust you enough'},authority:{yes:'tends to follow advice',no:'prefers to decide alone'},anger:{no:'is angry'},belief:{yes:'already thinks so',no:'believes otherwise'},need:{yes:'remembers going short'},life:{yes:'thinks life could be better',no:'is content with life as it is'},fear:{no:'is afraid'},land:{yes:'expects more food there',no:'expects no more food there'},caution:{yes:'is ready to take a chance',no:'is careful'},feelings:{yes:'cares about them',no:'is still too hurt'},interest:{yes:'is interested',no:'is not interested'},nagging:{no:'has already said no'},others:{yes:'people they respect agreed',no:'people they respect refused'},mood:{yes:'felt like it',no:'did not feel like it'},expecting:{cannot:'will give birth soon'},unwell:{cannot:'is not well enough'}};
const answerWords=(a,why)=>({yes:'Yes',no:'No',cannot:'Cannot'})[a]+': '+(whyWords[why]?.[a]??(a==='yes'?'felt like it':'did not feel like it'));
const topicText=x=>topicWords[x.topic]+(x.method?' ('+METHODS[x.method].label.toLowerCase()+')':x.to!==null&&x.to!==undefined?' ('+valleyName(x.to)+')':'');
let adviceKey='',adviceFor='camp',lastSaid=null;
const adult=h=>isAlive(h)&&(ageYears(h,state.tick)??30)>=18;
function say(action){
  const r=dispatch(whole,{type:'advice.suggest',valley:shown,...action});
  if(!r.ok){status(r.reason);$('advice-result').textContent=r.reason;lastSaid=null;$('advice-answers').replaceChildren();return r;}
  lastSaid=r;status(action.id?personName(action.id)+' says '+answerWords(r.answers[0].answer,r.answers[0].why).replace(/^./,c=>c.toLowerCase()):'Your suggestion was heard.');updateUI();showAnswers(action.topic);return r;
}
function showAnswers(topic){
  const list=$('advice-answers');list.replaceChildren();if(!lastSaid)return;
  $('advice-result').textContent=topicWords[topic]+': '+[[lastSaid.yes,'agreed'],[lastSaid.no,'refused'],[lastSaid.cannot,'cannot']].filter(([n])=>n).map(([n,t])=>n+' '+t).join(', ');
  for(const a of lastSaid.answers){const li=el('li');li.append(el('strong','',personName(a.id)),el('span','muted',answerWords(a.answer,a.why)));list.append(li);}
}
/** The choices follow who is being spoken to and what is possible for them. */
function updateAdvicePanel(){
  const panel=$('advice-panel');panel.hidden=!whole.regionalAdvice;if(panel.hidden)return;
  const left=voiceLeft(whole);$('advice-left').textContent=left+' of '+ADVICE_RULES.voice+' left';
  const adults=state.humans.filter(adult);const tribes=whole.regionalTribes?[...new Set(adults.map(h=>h.tribeId))]:[];if(adviceFor!=='camp'&&!tribes.includes(adviceFor)&&!adults.some(h=>h.id===adviceFor))adviceFor='camp';
  const person=adults.find(h=>h.id===adviceFor),fill=(box,rows)=>{const k=JSON.stringify(rows);if(box.dataset.key===k)return;box.dataset.key=k;const old=box.value;box.replaceChildren(...rows.map(([v,t])=>{const o=el('option','',t);o.value=v;return o;}));if(rows.some(([v])=>v===old))box.value=old;};
  fill($('advice-to'),[['camp','Everyone here'],...tribes.map(id=>[id,tribeName(id)+' here']),...adults.map(h=>[h.id,h.name])]);$('advice-to').value=adviceFor;
  fill($('advice-topic'),Object.keys(TOPICS).filter(k=>k!=='walk'&&(person||TOPICS[k].camp)).map(k=>[k,topicWords[k]]));
  const topic=$('advice-topic').value,extra=topic==='scout'||topic==='move'?[1,-1].map(s=>[String(s),valleyName(shown+s)]):topic==='learn'?methodsIn(state).filter(id=>person.learning.methods[id].learnedDay===null&&state.humans.some(h=>h!==person&&isAlive(h)&&knowsMethod(state,h,id))).map(id=>[id,METHODS[id].label]):topic==='peace'?Object.entries(person.mind.ties).filter(([id,t])=>t.row!==null&&state.humans.some(h=>h.id===id&&isAlive(h))).map(([id])=>[id,personName(id)]):null;
  $('advice-extra-row').hidden=!extra;if(extra)fill($('advice-extra'),extra.length?extra:[['',topic==='learn'?'Nothing anyone here can teach them':'No open quarrel here']]);
  $('advice-say').disabled=left<=0||!adults.length||!!extra&&!extra.length;
}
$('advice-to').onchange=e=>{adviceFor=e.target.value;updateAdvicePanel();};$('advice-topic').onchange=updateAdvicePanel;
button('advice-say',()=>{const topic=$('advice-topic').value,x=$('advice-extra').value;say({topic,...(adviceFor==='camp'?{}:adviceFor.startsWith('tribe:')?{tribeId:adviceFor}:{id:adviceFor}),...(topic==='scout'||topic==='move'?{side:Number(x)}:topic==='learn'?{method:x}:topic==='peace'?{about:x}:{})});});
/** What one person makes of the assistant. */
function adviceLines(h){
  const a=h.advice,t=a.trust,d=deference(whole.seed,h.id),plans=Object.entries(a.plans).map(([topic,p])=>topicText({topic,...p}).toLowerCase()+(p.id?' '+personName(p.id):''));
  return [(t>=.6?'Trusts you a lot':t>=.45?'Trusts you':t>=.3?'Is not sure about you':'Does not trust you')+(d>=.66?'; tends to respect authority':d<=.33?'; does not care for authority':''),
    ...(plans.length?['Following your advice: '+plans.join(', ')]:[]),
    ...(a.last?['You last suggested “'+topicWords[a.last.topic].toLowerCase()+'”, '+ago(a.last.day)+(a.last.from?', passed on by '+personName(a.last.from):'')+'. '+answerWords(a.last.answer,a.last.why)]:[]),
    ...(a.verdict?[(a.verdict.by>0?'Life went better after your advice':'Things went badly after your advice')+' ('+topicWords[a.verdict.topic].toLowerCase()+'), '+ago(a.verdict.day)]:[])];
}
function showMind(h){
  const panel=$('mind-panel');if(!panel)return;
  const m=mood(h),gap=DOMAINS.map(k=>[k,contentment(h,k)]),low=gap.filter(([,v])=>v<.42).map(([k])=>domainWords[k]),high=gap.filter(([,v])=>v>.58).map(([k])=>domainWords[k]);
  const strength=t=>Math.max(t.attachment,t.attraction*.8,t.resentment,t.fear),ties=Object.keys(h.mind.ties).map(id=>({id,t:tieTo(whole,h,id)})).sort((a,b)=>strength(b.t)-strength(a.t)||(a.id<b.id?-1:1)).slice(0,6).map(({id})=>[id,personName(id),tieWords(h,id),!!whole.humans.find(p=>p.id===id)]);
  const lines=[m.word+(m.cause?': '+reasons[m.cause.why](m.cause.id?personName(m.cause.id):'')+', '+ago(m.cause.day):''),low.length?'Life is worse than they expect in '+low.join(', '):high.length?'Life is better than they expect in '+high.join(', '):'Life is about what they expect'];
  if(h.mind.values){
    const held=VALUE_KEYS.filter(k=>Math.abs(h.mind.values[k])>=.25).sort((a,b)=>Math.abs(h.mind.values[b])-Math.abs(h.mind.values[a])).map(k=>'“'+VALUES[k][h.mind.values[k]>0?'yes':'no']+'”');
    const s=standing(state,h.id),n=(k,one,many)=>k?k+(k===1?one:many):null,says=[n(s.well,' person thinks well of them',' people think well of them'),n(s.badly,' thinks badly of them',' think badly of them'),n(s.heardOnly,' knows them only from talk',' know them only from talk')].filter(Boolean);
    lines.push(held.length?'Believes: '+held.join(', '):'Holds no strong beliefs',says.length?'In this camp '+says.join(', '):'Nobody here has formed a view of them');
  }
  if(h.advice&&adult(h))lines.push(...adviceLines(h));
  const key=JSON.stringify([lines,ties]);if(panel.dataset.key===key)return;panel.dataset.key=key;
  panel.replaceChildren(el('h3','','Feelings and relationships'),el('p','mood',lines[0]),...lines.slice(1).map(l=>el('p','muted',l)));
  if(!ties.length){panel.append(el('p','muted','Knows nobody yet'));return;}
  const list=el('ul','ties');for(const [id,name,words,there] of ties){const row=el('li'),who=el(there?'button':'strong','',name);if(there){who.type='button';who.addEventListener('click',()=>select({kind:'human',id}));}row.append(who,el('span','muted',words));list.append(row);}
  panel.append(list);
}
let epidemicCache=null;
function regionalDiseaseSummary(){
  if(!state.regionalDisease)return null;
  const day=state.ecology.day,deaths=state.population.deaths;
  if(epidemicCache?.world!==whole||epidemicCache.day!==day||epidemicCache.deaths!==deaths)
    epidemicCache={world:whole,day,deaths,report:diseaseReport(whole)};
  return epidemicCache.report;
}
let knowledgeCache=null;
function regionalKnowledgeSummary(){
  if(!state.regionalKnowledge)return null;
  const day=state.ecology.day,deaths=state.population.deaths;
  if(knowledgeCache?.world!==state||knowledgeCache.day!==day||knowledgeCache.deaths!==deaths)knowledgeCache={world:state,day,deaths,result:knowledgeReport(state)};
  return knowledgeCache.result;
}
const born=e=>whole.humans.find(h=>h.id===e.entityId);
let knowledgeKey='';
/** What the community knows. Everything shown is read from individual records. */
function updateKnowledgePanel(){
  const panel=$('knowledge-panel');panel.hidden=!state.regionalKnowledge;
  if(!state.regionalKnowledge)return;
  const rows=methodOverview(state,h=>freeToTeach(state,h)),key=JSON.stringify(rows);if(key===knowledgeKey)return;knowledgeKey=key;
  const list=$('knowledge-list');list.replaceChildren();
  for(const r of rows){
    const people=n=>n+(n===1?' person':' people'),needs=r.requires.map(id=>METHODS[id].label.toLowerCase()).join(', ');
    const row=el('li'),notes=[];row.append(el('strong','',r.label));
    if(r.holders){
      const counts=el('dl','standing');
      for(const [term,n] of [['Know it',r.holders],['Practised',r.practitioners],['Can teach',r.teachers],['Free to teach today',r.availableTeachers]]){const d=el('div');d.append(el('dt','',term),el('dd','',String(n)));counts.append(d);}
      row.append(counts);
    }else notes.push(r.known?'Lost: no one living knows it'+(r.history?.lostDay?' since day '+r.history.lostDay:''):'Not discovered'+(needs?' · builds on '+needs:''));
    if(r.learners)notes.push(people(r.learners)+' learning');
    if(r.experiment)notes.push('experiment under way');
    const last=r.trials?.last,unlucky=last&&last.verdict!=='worked'&&!r.experiment&&!r.holders;
    if(unlucky)notes.push('last test: '+({'no-benefit':'seemed to bring nothing',inconclusive:'unclear',abandoned:'given up'})[last.verdict]);
    if(notes.length)row.append(el('div','muted',notes.join(' · ')));
    list.append(row);
  }
}
let technologyKey='';
const technologyName=id=>TECHNOLOGIES[id]?.label??METHODS[id]?.label??id;
const technologyDate=day=>'Y'+(Math.floor(Math.max(0,day-1)/365)+1)+' · day '+((Math.max(0,day-1)%365)+1);
const eventWords={'discovered':'Discovered','learned':'Learned','failed':'Failed prototype','refined':'Improved specimen','repaired':'Repaired','worn-out':'Wore out','lost':'Lost locally','recovered':'Recovered locally','arrived':'Knowledge arrived','observed':'Examined design','imported':'Imported','exported':'Exported','trial-started':'Experiment began','trial-ended':'Experiment ended','field-tested':'Field tested'};
const eventGroups={discovery:['discovered','refined','trial-started','trial-ended','field-tested'],learning:['learned','observed','arrived','recovered'],loss:['failed','lost','worn-out'],trade:['imported','exported']};
const showActor=id=>whole.humans.find(h=>h.id===id)?.name??id??'';
function technologyEvent(x){
  const li=el('li');li.append(el('strong','',eventWords[x.type]+' · '+technologyName(x.method)),el('div','muted',technologyDate(x.day)+(x.actor?' · '+showActor(x.actor):'')));
  const notes=[x.reason,x.teacher?'From '+showActor(x.teacher):null,x.hours?x.hours.toFixed(1)+' h':null,x.mass?Object.entries(x.mass).filter(([,g])=>g).map(([m,g])=>g+' g '+m).join(', '):null,x.quality!=null?'Quality '+Math.round(x.quality*100)+'%':null].filter(Boolean);
  if(notes.length)li.append(el('div','muted',notes.join(' · ')));return li;
}
function updateTechnologyPanel(){
  const panel=$('technology-panel');panel.hidden=!state.regionalTechnology;if(panel.hidden)return;
  const t=state.ecology.technology,filter=$('technology-filter').value;
  const key=JSON.stringify([shown,state.ecology.day,t.sequence,t.goods.length,filter,state.humans.length]);if(key===technologyKey)return;technologyKey=key;
  const r=technologyReport(state),legacy=methodOverview(state),active=r.methods.filter(x=>x.holders).length+legacy.filter(x=>x.holders).length,ever=r.methods.filter(x=>x.firstDay!==null).length+legacy.filter(x=>x.known||x.holders||x.history?.firstDay!=null||t.milestones['arrived:'+x.id]||t.milestones['learned:'+x.id]).length;
  $('technology-camp').textContent=valleyName(shown)+' · technology belongs to people and objects here.';
  const summary=$('technology-summary');summary.replaceChildren();
  for(const [label,value] of [['Ever recorded',ever],['Retained locally',active],['Physical goods',r.goods.length],['Material, craft & lesson work',r.hours.toFixed(0)+' h']]){
    const b=el('div');b.append(el('small','muted',label),el('strong','',String(value)));summary.append(b);
  }
  $('technology-materials').textContent='Raw stock: '+Object.entries(r.stock).map(([k,g])=>(g/1000).toFixed(2)+' kg '+k).join(' · ');
  const principles=$('technology-principles');principles.hidden=!r.invention;principles.replaceChildren();
  if(r.invention){principles.append(el('strong','','Practiced capabilities'),el('p','muted',Object.entries(r.invention.principles).map(([k,n])=>k+' · '+n+' people').join(' · ')),el('p','muted','Design and preparation: '+r.invention.effortHours.toFixed(1)+' h · '+r.invention.workHours.toFixed(0)+' h of observed productive work'));if(r.invention.project){const p=r.invention.project;principles.append(el('p','muted','Preparing '+technologyName(p.id)+' · '+p.reserved.length+'/'+TECHNOLOGIES[p.id].parts.length+' parts set aside'));}}
  const list=$('technology-methods');list.replaceChildren();
  for(const m of r.methods){
    if(GENERATED_IDS.includes(m.id)&&m.firstDay===null&&!m.experiments&&!m.holders&&!m.effortHours)continue;
    const li=el('li'),items=r.goods.filter(g=>g.kind===m.id);li.append(el('strong','',m.label),el('div','muted',m.holders+' holders · '+m.teachers+' qualified teachers · '+items.length+' objects'));
    li.append(el('div','muted',m.firstDay===null?'Not yet recorded':'First recorded '+technologyDate(m.firstDay)+' · '+showActor(m.firstActor)));
    if(m.experiments||m.made||m.lessons)li.append(el('div','muted',m.experiments+' attempts · '+m.failures+' failed · '+m.made+' made · '+m.repaired+' repaired · '+m.lost+' local losses'));
    if(items.length){const life=items.reduce((n,x)=>n+x.remaining,0);li.append(el('div','muted','Quality '+Math.round(100*items.reduce((n,x)=>n+x.quality,0)/items.length)+'%'+(life?' · '+life.toFixed(1)+' service h remaining':'')));}
    if(GENERATED_IDS.includes(m.id)){const recipe=TECHNOLOGIES[m.id],d=recipe.design;li.append(el('div','muted','Composed '+d.principles.join(' + ')+' · '+d.purpose),el('div','muted',recipe.parts.map(technologyName).join(' + ')+' + '+recipe.inputs.wood+' g wood'),el('div','muted',m.fieldTestDay===null?'Not field tested':m.fieldHours.toFixed(1)+' productive field h · tested '+technologyDate(m.fieldTestDay)),el('div','muted','Design effort '+m.effortHours.toFixed(1)+' h · estimated equivalent benefit '+m.fieldBenefitHours.toFixed(1)+' h'+(costlyDesign(m)?' · low observed return':'')));}
    list.append(li);
  }
  const annual=$('technology-annual');annual.replaceChildren();
  const data=r.annual.length>18?r.annual.filter((x,i)=>i===0||i===r.annual.length-1||x.year%Math.ceil(r.annual.length/16)===0):r.annual;
  const scale=Math.max(1,ever,...r.annual.map(a=>a.discoveries));
  for(const a of data){
    const row=el('div','tech-year'),bars=el('div','tech-bars');row.append(el('span','muted','Y'+a.year));
    const historic=el('div','tech-bar historical'),retained=el('div','tech-bar retained');historic.style.width=(100*a.discoveries/scale)+'%';retained.style.width=(100*a.active/scale)+'%';bars.append(historic,retained);row.append(bars,el('span','muted',a.active+'/'+a.discoveries));annual.append(row);
  }
  if(!data.length)annual.append(el('p','muted','The first annual record will appear after one simulated year.'));
  const milestones=$('technology-milestones');milestones.replaceChildren(...r.milestones.map(technologyEvent));
  if(!r.milestones.length)milestones.append(el('li','muted','No recorded experiments yet.'));
  const events=$('technology-events'),show=r.history.filter(x=>filter==='all'||x.type==='trial-ended'?(filter==='all'||(x.reason==='worked'?filter==='discovery':filter==='loss')):eventGroups[filter].includes(x.type));
  events.replaceChildren(...show.slice(0,40).map(technologyEvent));if(!show.length)events.append(el('li','muted','No matching recorded event.'));
  $('technology-history-note').textContent=r.totalEvents+' local events recorded · newest '+Math.min(40,show.length)+' shown · first milestones retained separately.';
  const workers=$('technology-workers');workers.replaceChildren(...r.craftWorkers.slice(0,12).map(h=>el('li','',h.name+' · '+h.hours.toFixed(1)+' h making or repairing')));
  if(!r.craftWorkers.length)workers.append(el('li','muted','No craft work yet.'));
}
$('technology-filter').addEventListener('change',()=>updateTechnologyPanel());

let cultureKey='';
/** What this camp holds in common, read from the people who live here. */
function updateCulture(){
  const panel=$('culture-panel');panel.hidden=!state.regionalCulture;if(panel.hidden)return;
  const rows=customs(state).map(c=>[c.text,Math.round(100*c.share)]),c=whole.culture,note=c.madeUp+' quarrels made up, '+c.rebuffed+' refused, in all camps so far';
  const key=JSON.stringify([rows,note]);if(key===cultureKey)return;cultureKey=key;
  const list=$('culture-list');list.replaceChildren();for(const [text,share] of rows){const li=el('li');li.append(el('strong','','“'+text+'”'),el('div','muted','Shared by '+share+'% of the adults here'));list.append(li);}
  if(!rows.length)list.append(el('li','muted','No belief is widely shared here yet'));$('culture-note').textContent=note;
}
let tribeKey='',inspectedTribe='tribe:1',tribeSource=null;
const tribeName=id=>whole.tribes?.groups.find(g=>g.id===id)?.name??id;
function updateTribePanel(){
  const panel=$('tribes-panel');panel.hidden=!whole.regionalTribes;if(panel.hidden){$('exchange-panel').hidden=true;return;}
  const key=whole.ecology.day+':'+whole.tribes.nextEventId+':'+shown+':'+inspectedTribe;
  if(tribeSource===whole&&key===tribeKey)return;tribeSource=whole;tribeKey=key;
  const r=tribeReport(whole),list=$('tribe-list'),chosen=$('tribe-contact-source'),old=inspectedTribe;
  chosen.replaceChildren(...r.groups.map(g=>{const o=el('option','',g.name+(g.people?'':' · ended'));o.value=g.id;return o;}));
  if(r.groups.some(g=>g.id===old))chosen.value=old;else {inspectedTribe=r.groups[0].id;chosen.value=inspectedTribe;}
  $('tribe-note').textContent=r.active+' active communities · '+r.groups.length+' identities recorded · '+whole.population.founders+' original founders';
  list.replaceChildren();
  for(const g of r.groups){
    const li=el('li');li.append(el('strong','',g.name+' · '+g.people+' living'),el('p','muted',g.parent?'Split from '+tribeName(g.parent)+' · year '+(Math.floor(g.createdDay/365)+1):'Independent founding group'));
    li.append(el('p','muted',g.founders+' original founders · '+g.births+' births · '+g.deaths+' deaths · '+g.joined+' joined / '+g.left+' left'));
    if(g.people){li.append(el('p','muted',g.methods.length+' living methods · '+(g.influence.length?g.influence.slice(0,2).map(x=>personName(x.id)+' ('+x.support+' local supporters)').join(', '):'No clear informal influence')));const methods=el('details','');methods.append(el('summary','','Living methods'),el('p','muted',g.methods.map(id=>METHODS[id]?.label??TECHNOLOGIES[id]?.label??id.replaceAll('-',' ')).join(', ')||'None yet'));li.append(methods);const actions=el('div','actions');for(const n of g.valleys)actionButton(actions,valleyName(n),()=>showCamp(n));li.append(actions);}
    else li.append(el('p','muted',(g.successor?'Merged into '+tribeName(g.successor):'Extinct')+' · year '+(Math.floor(g.endedDay/365)+1)));
    list.append(li);
  }
  const rel=$('tribe-contacts');rel.replaceChildren();
  for(const e of r.relations.filter(x=>x.from===inspectedTribe)){
    const li=el('li');li.append(el('strong','',tribeName(e.to)),el('p','muted','First observed year '+(Math.floor(e.firstDay/365)+1)+' · '+e.encounters+' conversations · '+e.quarrels+' quarrels · '+e.lessons+' completed incoming lessons · '+e.trades+' material exchanges'));
    if(whole.regionalCooperation)li.append(el('p','muted','Food aid sent '+(e.aidSentG/1000).toFixed(2)+' kg · received '+(e.aidReceivedG/1000).toFixed(2)+' kg'));
    if(e.averages)li.append(el('p','muted','Observed averages: '+Object.entries(e.averages).map(([k,v])=>k+' '+Math.round(v*100)+'%').join(' · ')));
    rel.append(li);
  }
  if(!rel.children.length)rel.append(el('li','muted','No recorded contact yet. Other communities are unknown to this tribe.'));
  $('tribe-history').replaceChildren(...r.events.slice(-12).reverse().map(e=>el('li','', 'Year '+(Math.floor(e.day/365)+1)+' · '+tribeName(e.tribe)+' · '+e.type+(e.other?' · '+tribeName(e.other):''))));
}
$('tribe-contact-source').onchange=e=>{inspectedTribe=e.target.value;updateTribePanel();};
const POLICY_NAMES={reserve:'build reserves',preserve:'preserve surplus',immediate:'focus on today',seasonal:'seasonal preparation',share:'protect vulnerable members',outreach:'trade and diplomacy','seek-aid':'seek food assistance',relocate:'explore relocation'};
function updateGovernancePanel(){
  const panel=$('governance-panel'),g=state.ecology?.governance;
  panel.hidden=whole.governanceMode!=='player'||!g;if(panel.hidden)return;
  const tribe=playerAffiliation(whole),here=whole.humans.some(h=>isAlive(h)&&h.tribeId===tribe&&h.valley===shown);
  $('governance-title').textContent=tribeName(tribe)+' · Local council';
  $('governance-state').textContent=g.request&&(!whole.strategy||g.request.tribe===tribe)?'Waiting to be talked over: '+POLICY_NAMES[g.request.policy]+'.':g.plan&&g.plan.tribe===tribe&&state.ecology.day-g.plan.day<30?'Agreed: '+POLICY_NAMES[g.plan.policy]+' · '+g.plan.members.length+' volunteers':g.lastResult?.tribe===tribe?'Last proposal: '+POLICY_NAMES[g.lastResult.policy]+' · '+g.lastResult.yes+' yes, '+g.lastResult.no+' no'+(g.lastResult.agreed?' (expired)':' (declined)'):'No current agreement for your tribe.';
  for(const policy of ['reserve','preserve','immediate',...STRATEGIC_POLICIES,'seek-aid']){
    const b=$('policy-'+policy);b.hidden=policy==='seek-aid'?!whole.regionalCooperation:STRATEGIC_POLICIES.includes(policy)&&!whole.strategy;
    b.disabled=!here||!!g.request||g.lastDay!==null&&state.ecology.day-g.lastDay<30;
  }
  const cooperation=$('cooperation-status');cooperation.hidden=!whole.regionalCooperation||!here;
  if(!cooperation.hidden){
    const a=state.ecology.aid,known=Object.values(state.ecology.exchange.quotes).filter(q=>state.ecology.day-q.day<=90&&q.offers.some(o=>o.key.startsWith('food:'))).length;
    const active=state.humans.filter(h=>isAlive(h)&&h.tribeId===tribe&&policyFor(state,h)).length;
    const basket=state.ecology.technology.goods.filter(g=>g.kind==='carrying-basket').length;
    cooperation.textContent=(needsAid(state,state.ecology,state.humans)?'Next-day nutrition reserve incomplete. ':'Next-day nutrition reserve adequate. ')+known+' remembered food offers (not guaranteed) · '+a.requests+' paid aid-seeking visits · '+(a.crossReceivedG/1000).toFixed(2)+' kg received from other tribes · '+active+' active council volunteers · '+basket+' carrying baskets.';
  }
  const details=$('strategy-details');details.hidden=!whole.strategy;
  if(!whole.strategy)return;
  const r=strategyReport(whole),leaderId=localInfluence(state,state.humans).find(x=>x.tribeId===tribe)?.id,leader=state.humans.find(h=>h.id===leaderId),f=here?seasonalOutlook(state,state.humans.filter(isAlive),leader?[leader]:[]):null,percent=x=>Math.round(x*100)+'%';
  $('seasonal-outlook').textContent=f?'Local store: '+f.reserveDays.toFixed(1)+' days · planning target '+f.targetDays+' days · '+(f.provisional?'seasonal evidence incomplete':'estimated lean-season yield risk '+percent(f.nextRisk))+' · suggested policy: '+POLICY_NAMES[recommendStrategy(state,leader)]:'Your community does not live in this camp.';
  const institution=$('institutions-details');institution.hidden=!whole.regionalInstitutions||!here;
  if(!institution.hidden){
    const i=state.ecology.institution,mandate=i.mandate??i.lastMandate,active=Object.values(i.pacts).filter(p=>p.endedDay===null&&state.ecology.day-p.lastTradeDay<=90).length,goods=state.ecology.technology.goods.filter(g=>g.kind==='carved-water-vessel').length;
    $('mandate-report').textContent=mandate?(i.mandate?'Current':'Previous')+' mandate: '+Object.entries(mandate.actions).map(([k,v])=>k+' '+v).join(' · '):'No mandate outcomes recorded.';
    $('compact-report').textContent=active+' active exchange compacts · '+i.fulfilled+' fulfilled follow-up transactions · '+i.visits+' paid follow-up visits · '+i.cancelled+' cancelled compacts · '+goods+' usable water vessels.'+Object.entries(i.outreach).filter(([,x])=>x).map(([k,x])=>' Last '+k+' visit to '+valleyName(x.to)+': '+x.result.replaceAll('-',' ')+'.').join('');
    $('compact-list').replaceChildren(...Object.entries(i.pacts).map(([n,p])=>el('li','muted',valleyName(Number(n))+' · '+tribeName(p.partnerTribe)+' · '+(p.endedDay!==null?'declined on day '+p.endedDay:state.ecology.day-p.lastTradeDay>90?'expired':'active')+' · '+p.fulfilled+' follow-up exchanges · last exchange day '+p.lastTradeDay)));
    const g=r.milestone,x=g.current,choice=$('milestone-choice');choice.value=g.kind;choice.disabled=whole.strategy.window.days!==0;
    const activity=g.kind==='security'?'signed food actions '+x.food+'/7; annual reserve coverage ≥50%':g.kind==='diplomacy'?'cross-tribal exchanges '+x.exchanges+'/2; compact fulfilments '+x.fulfilled+'/1':'goods manufactured '+x.crafts+'/2; productive tool hours '+x.serviceHours.toFixed(1)+'/4';
    $('milestone-report').textContent=MILESTONES[g.kind]+': '+(g.completedDay!==null?'achieved on day '+g.completedDay:g.streak+'/3 qualified years')+' · '+activity+' · annual food ≥95%, protein/fat ≥85%, water ≥98%, fairness ≥50%, two adults.'+(g.last?' Previous year: '+(g.last.qualified?'qualified':'not qualified')+'.':'');
  }
  const q=r.lastYear??r.current;
  $('strategy-progress').textContent=r.ended?'Your current community has ended.':r.victoryDay!==null?'Founding community objective achieved on day '+r.victoryDay+'.':'Secure years in a row '+r.years+'/'+r.yearsNeeded+' · residents '+r.people+' ('+r.children+' children) · learned methods '+r.methods+'/2 · intertribal deals '+r.deals+'/1 · agreed plans carried out: '+(r.collectiveGoal?'enough':'not yet (storing food '+Math.min(r.enacted.food,7)+'/7, and one of: trade visits '+Math.min(r.enacted.outreach,2)+'/2, sharing in hard times '+Math.min(r.enacted.allocation,3)+'/3, a move '+Math.min(r.enacted.migration,1)+'/1)');
  $('strategy-health').textContent=(r.lastYear?'Last full year':'Current incomplete year')+': food '+percent(q.food)+' · protein & fat '+percent(q.macro)+' · water '+percent(q.water)+' · fairness '+percent(q.fairness)+' · three-day reserve '+percent(q.reserve);
  $('strategy-successors').replaceChildren(...r.options.map(id=>{const b=el('button','','Continue as '+tribeName(id));b.onclick=()=>{if(confirm('Continue with this community? Your current objective streak resets.')){const result=dispatch(whole,{type:'governance.follow',tribe:id});status(result.ok?'Community continuity selected.':result.reason);updateUI();}};return b;}));
}
$('milestone-choice').addEventListener('change',e=>{const result=dispatch(whole,{type:'governance.milestone',valley:shown,kind:e.target.value});status(result.ok?'Milestone selected.':result.reason);updateUI();});
for(const policy of ['reserve','preserve','immediate',...STRATEGIC_POLICIES,'seek-aid'])$('policy-'+policy).addEventListener('click',()=>{
  const r=dispatch(whole,{type:'governance.propose',valley:shown,policy});status(r.ok?'Proposal queued for local consideration.':r.reason);updateUI();
});
function updateUI(){
  sync();updateCamps();updateTribePanel();updateCulture();updateAdvicePanel();updateGovernancePanel();
  const seconds=when(state.tick),d=state.dimensions;$('clock').textContent=seconds;$('ticks').textContent=`${state.ecology?fmtTime(state.tick%345600)+' of the day':'Tick '+state.tick} · ${clock.paused?'Paused':'Running'}`;$('play').textContent=clock.paused?'▶ Run':'Ⅱ Pause';$('dimensions').textContent=`${state.cells.length} ${state.grid.kind==='hex'?'hex':'square'} tile${state.cells.length===1?'':'s'}`;document.querySelector('.view-label small').textContent=`${d.soilDepthM} m soil + ${d.skyHeightM} m sky · ${state.cells.length*state.grid.tileAreaM2} m² surface`;
  $('territory').textContent=state.ecology?(whole.valleys?.list.length?valleyName(shown)+' · ':'')+'1 km² regional ecology · '+state.ecology.patches.length+' accounting patches':state.territory?`${(state.territory.columns*state.territory.rows/1000000).toFixed(2)} km² test region · ${(state.territory.columns*state.territory.rows-state.cells.length).toLocaleString('en-US')} m² reserved, not yet simulated`:'Local fixture · no reserved region';
  $('step-day').disabled=!state.ecology;$('step-week').disabled=!state.ecology;
  const region=$('ecology-status');region.hidden=!state.ecology;
  if(state.ecology){
    const e=state.ecology,m=e.metrics,p=state.population;
    const epidemic=regionalDiseaseSummary(),knowledge=regionalKnowledgeSummary();
    const need=e.lastDay?.energyDemandKcal,kcal=Object.entries(e.store).reduce((n,[k,v])=>n+v*FOOD_TYPES[k].kcal,0),here=state.humans.filter(isAlive).length;
    $('ecology-brief').textContent='Year '+(Math.floor(e.day/365)+1)+', day '+(e.day%365+1)+' · '+here+(here===1?' person':' people')+' here'+(need>0?' · food for '+Math.floor(kcal/need)+(Math.floor(kcal/need)===1?' day':' days'):'');
    $('ecology-numbers').textContent=(state.regionalAdvice?'Phase I · ':state.regionalPsychology?'Phase H · ':state.regionalLearning?'Phase G2 · ':state.regionalDemography?'Phase F · ':state.regionalEcologyRefinement?'Refined ecology · ':state.regionalKnowledge?'Phase G1 · ':state.regionalAgriculture?'Phase E · ':state.regionalDisease?'Phase D · ':state.regionalAdaptation?'Phase C · ':state.regionalBiology?'Phase B · ':e.hydrology?'Watershed · ':'Legacy regional · ')+'Day '+e.day+' · Camp food '+Object.values(e.store).reduce((a,b)=>a+b,0).toFixed(2)+' kg dry · '+Math.round(Object.entries(e.store).reduce((n,[k,v])=>n+v*FOOD_TYPES[k].kcal,0)).toLocaleString('en-US')+' kcal · '+e.knownPatches.length+' explored patches · '+p.births+' births / '+p.deaths+' deaths · '+m.shortfallDays+' calorie shortfall person-days'+(e.hydrology?' · '+Math.round(e.hydrology.reaches[0].waterL).toLocaleString('en-US')+' L camp reach · '+e.hydrology.reaches.reduce((n,r)=>n+r.fish,0)+' fish':'')+(epidemic?' · '+epidemic.incubating+' incubating / '+(epidemic.symptomaticContact+epidemic.symptomaticEnvironmental)+' symptomatic · '+epidemic.contactCases+' contact cases':'')+(e.farming?' · '+e.patches[0].farmM2.toFixed(0)+' m² sown · '+e.farming.seedReserveKg.toFixed(1)+' kg planting seed · '+storageCapacity(e)+' kg storage · '+(e.farming.pits===undefined?'':e.farming.pits+' root pits · ')+e.farming.lastCare.unmet.toFixed(1)+' h unmet care':'')+(knowledge?' · '+knowledge.holders.cultivation+' cultivation / '+knowledge.holders['woven-storage']+' storage method holders'+(knowledge.trial?' · crop experiment':''):'');
  }
  document.querySelector('.count').textContent=`${whole.humans.filter(isAlive).length} alive · ${state.population?.deaths??state.humans.filter(h=>!isAlive(h)).length} deceased`;
  const c=genderCounts(state),people=[['Woman','women'],['Man','men'],['Girl','girls'],['Boy','boys']].filter(([k])=>c[k]).map(([k,many])=>c[k]+' '+(c[k]===1?k.toLowerCase():many));
  $('people-counts').hidden=!people.length;$('people-counts').textContent=people.join(' · ');
  const hk=JSON.stringify([selected,state.humans.map(h=>[h.id,h.name,h.tribeId,activity(h),genderWord(h,state.tick),wholeAge(h)])]);
  if(hk!==humanKey){humanKey=hk;const list=$('human-list');list.replaceChildren();for(const h of state.humans){const b=el('button','human');b.setAttribute('aria-pressed',String(selected.id===h.id));if(!isAlive(h))b.classList.add('deceased');const orb=el('span','orb');orb.style.setProperty('--orb',humanColor(h));const name=el('span','name',h.name);if(genderOf(h))name.append(el('small','who',genderWord(h,state.tick)+(wholeAge(h)===null?'':', '+wholeAge(h))+(h.tribeId?' · '+tribeName(h.tribeId):'')));b.append(orb,name,el('span','mode',activity(h)));b.onclick=()=>select({kind:'human',id:h.id});list.append(b);}}
  updateKnowledgePanel();
  updateTechnologyPanel();
  const item=selected.kind==='human'?state.humans.find(h=>h.id===selected.id):state.cells.find(c=>c.id===selected.id);if(!item){selected={kind:'land',id:state.cells[0].id};inspectorKey='';return updateUI();}
  const key=selected.id+':'+selected.kind+':'+state.grid.columns+':'+state.grid.rows+':'+(selected.kind==='human'?item.biology.status:'');const panel=$('inspector');
  if(key!==inspectorKey){inspectorKey=key;panel.replaceChildren();$('selection-kind').textContent=selected.kind==='human'?'Individual':'Terrain';panel.append(el('p','inspector-title',selected.kind==='human'?item.name:`Tile ${coordinate(item).q}, ${coordinate(item).r}`));if(selected.kind==='human'&&state.regionalPsychology&&isAlive(item)){const m=el('section','decision-panel');m.id='mind-panel';panel.append(m);}if(selected.kind==='human'&&state.regionalAdvice&&adult(item)){const actions=el('div','actions');actionButton(actions,'Suggest something',()=>{adviceFor=item.id;updateAdvicePanel();$('advice-panel').scrollIntoView({block:'start',behavior:'smooth'});});actionButton(actions,'Suggest a walk',()=>{mode='move';status('Tap the place you would like them to walk to.');if(narrow.matches)scene.scrollIntoView({block:'center',behavior:'smooth'});});panel.append(actions);}const metrics=el('div','metrics');metrics.id='metrics';panel.append(metrics);
    if(selected.kind==='human'&&isAlive(item)&&state.regionalAdvice){
      const decisions=el('section','decision-panel');decisions.id='decision-panel';panel.append(decisions);
    }else if(selected.kind==='human'&&isAlive(item)){
      const intentLabel=el('label','intent','Survival intent'),intent=el('select');intent.id='survival-intent';
      for(const value of (state.ecology?['auto','observe']:INTENTS)){const option=el('option','',value==='auto'?'Autonomous':value==='observe'&&state.ecology?'No gathering':value[0].toUpperCase()+value.slice(1));option.value=value;intent.append(option);}
      intent.value=item.needs.intent;intent.onchange=()=>act({type:'human.intent',id:item.id,intent:intent.value},state.ecology?'Intent set. Regional subsistence resolves daily.':'Intent set. Survival actions resolve each simulated minute.');
      intentLabel.append(intent);panel.append(intentLabel);const decisions=el('section','decision-panel');decisions.id='decision-panel';panel.append(decisions);
      const coords=el('div','coords');for(const [id,value,max] of [['X',item.position.x,d.widthM],['Z',item.position.z,d.lengthM]]){const label=el('label','',`${id} (m)`),input=el('input');input.type='number';input.step='.01';input.min=String(item.radiusM);input.max=String(max-item.radiusM);input.value=value.toFixed(2);input.id='move-'+id;label.append(input);coords.append(label);}panel.append(coords);const actions=el('div','actions');actionButton(actions,'Move to X/Z',()=>{const x=$('move-X').valueAsNumber,z=$('move-Z').valueAsNumber;requestMove(x,z);});actionButton(actions,'Move on terrain',()=>{mode='move';status('Click or tap an unoccupied point on the grassland.');});actionButton(actions,'Stop',()=>act({type:'human.stop',id:selected.id},'Movement stopped.'));panel.append(actions);
    }else if(selected.kind==='land'){const actions=el('div','actions');if(!state.regionalAdvice&&(!state.ecology||!isChannelCell(item))){actionButton(actions,'Water + 10 L',()=>act({type:'land.water',id:selected.id,litres:10},'Water added (excess drains outside the current model).'));actionButton(actions,'Trim grass',()=>act({type:'land.trim',id:selected.id,fraction:.4},'40% of grass biomass removed.'));panel.append(actions);}
      const adj=neighbors(state,item);if(adj.length){const links=el('div','actions');links.append(el('span','muted','Adjacent tiles'));for(const c of adj)actionButton(links,`${coordinate(c).q}, ${coordinate(c).r}`,()=>select({kind:'land',id:c.id}));panel.append(links);}
    }
  }
  let values;
  if(selected.kind==='human'){
    const o=observeHuman(state,item.id),n=item.needs,b=item.biology;
    values=[...(whole.regionalTribes?[['Tribe',tribeName(item.tribeId)],['Founding cultural origin',tribeName(item.originTribeId)]]:[]),...(whole.valleys?.list.length?[['Lives in',valleyName(item.valley)]]:[]),...(genderOf(item)?[['Gender',genderWord(item,state.tick)]]:[]),['Age',ageYears(item,state.tick)?.toFixed(2)??'Unknown'],['Illness',b.disease?(state.regionalDisease?b.disease.kind.replaceAll('-',' ')+' · '+b.disease.stage+(b.disease.severity?' · '+SYMPTOM_RULES[b.disease.severity].label:'')+' · ':'')+b.disease.daysRemaining+' days remaining':'None'],['Life status',isAlive(item)?'Alive':'Deceased'],['Health',b.health+' / 100'],['Hunger',Math.round(n.hunger)+' / 100'],['Thirst',Math.round(n.thirst)+' / 100'],['Energy',Math.round(n.energy)+' / 100'],['Activity',activity(item)],['Current tile',tileAtPoint(state,item.position)?.id??'—'],['Position X',item.position.x.toFixed(2)+' m'],['Position Z',item.position.z.toFixed(2)+' m'],...familyRows(item),['Nearby humans',o?.humans.map(h=>h.id.replace('human:','')).join(', ')||'None'],['Observed plots',o?o.cells.length+' within '+o.radiusM+' m':'—']];
    if(state.regionalAgriculture){const q=cultivationAccess(state,item);values.push(['Care time',item.subsistence.careHours.toFixed(2)+' h/day'],['Sowable today',q.accessibleM2.toFixed(1)+' m²']);}
    if(state.regionalDemography&&isAlive(item)){
      const age=ageYears(item,state.tick),o=childOutlook(state,item),fmt=v=>v===null?'Not known yet':v.toFixed(2)+' × need';
      values.push(['Work ability for age',Math.round(100*productiveFraction(age))+'%'],['Remembered food shortage',Math.round(100*item.outlook.shortage)+'%']);
      if(age>=18)values.push(['Expected food · hands',fmt(o.workSecurity)],...(o.leanSecurity===undefined?[]:[['Expected food · lean season',fmt(o.leanSecurity)],['Days filled with work',Math.round(100*item.outlook.load)+'%']]),['Expected food · land',fmt(o.landSecurity)],...(state.regionalYield?[['Food outlook evidence',o.yieldEvidence==='two-comparable-years'?'Two comparable harvest years':'Provisional · surveys incomplete']]:[]),['Wants margin of',o.needed.toFixed(2)+' ×'],['Preferred birth spacing',(o.spacingDays/365).toFixed(1)+' years'],['View on another child',item.demography.wantsChild?o.reason:'Does not want children']);
    }
    if(state.regionalKnowledge){
      for(const id of methodsIn(state)){const m=item.learning.methods[id],label=METHODS[id].label;
        values.push([label+' method',m.learnedDay!==null?(knowsMethod(state,item,id)?'Known':'Learned today')+' · '+m.source+' · day '+m.learnedDay:m.instructionHours?'Learning · '+(m.lessonProgress===undefined?m.instructionHours.toFixed(0)+'/16 h':Math.round(100*m.lessonProgress/16)+'% after '+m.instructionHours.toFixed(1)+' h of lessons'):state.regionalLearning&&isAlive(item)?'Unknown · '+learningView(state,item,id).reason:'Unknown']);
      }
      for(const id of methodsIn(state)){const worked=item.learning.methods[id].workedHours;values.push([METHODS[id].label+' proficiency',(100*skillProficiency(state,item,id)).toFixed(1)+'%'+(worked===undefined?'':' · '+worked.toFixed(0)+' h worked')]);}
      if(state.regionalLearning){for(const id of Object.keys(EXPERIMENTS)){const v=beliefIn(state,item,id);if(Math.abs(v)>=.05)values.push(['Opinion of '+METHODS[id].label.toLowerCase(),v<=CRAFT_RULES.doubt?'Doubts it':v>0?'Thinks it helps':'Unsure']);}values.push(['Time spent teaching',item.learning.taughtHours.toFixed(0)+' h']);}
      values.push(['Seed study days',String(item.learning.study.seedDays)]);
    }
    if(state.regionalTechnology&&item.technology){
      values.push(['Craft work',item.technology.craftHours.toFixed(1)+' h'],['Technical lessons given or taken',item.technology.lessonHours.toFixed(1)+' h']);
      if(state.regionalInvention){values.push(['Practiced principles',Object.entries(principleEvidence(item,state.ecology.day)).filter(([,v])=>v).map(([k])=>k).join(', ')||'None yet']);values.push(['Productive work evidence','Cutting '+problemHours(item,'cutting').toFixed(1)+' h · soil '+problemHours(item,'digging').toFixed(1)+' h']);}
      for(const id of technologyIds(state)){const m=item.technology.methods[id];if(!m)continue;
        values.push([TECHNOLOGIES[id].label,m.learnedDay!==null?'Known · '+m.source+' · day '+m.learnedDay:m.lessonHours?m.lessonHours.toFixed(1)+' / 4 h instruction':m.attempts?m.attempts+' prototype attempts':m.leadDay!==null?'Saw a design':'Used or observed']);
        values.push(['Craft experience · '+TECHNOLOGIES[id].label,craftExperience(state,item,id).toFixed(1)+' h · '+m.usedHours.toFixed(1)+' h using']);
      }
    }
    if(state.regionalDisease)values.push(['Contact protection',Math.round(contactProtection(item,state.ecology.day)*100)+'%']);
    if(b.nutrition){
      for(const [k,r] of Object.entries(NUTRITION_RULES))values.push([k[0].toUpperCase()+k.slice(1)+' stress (index)',b.nutrition[k].toFixed(2)+' / '+r.cap]);
      if(isAlive(item))values.push(['Nutrition capacity factor',Math.round(nutritionCapacity(item)*100)+'%']);
    }
    if(isAlive(item)){
      if(item.adaptation){
        const t=item.adaptation.thermal,hours=effectiveLandHours(state,item),p=patchForCell(state,tileAtPoint(state,item.position));
        values.push(['Cool-season adaptation',Math.round(t.cool*100)+'%'],['Warm-season adaptation',Math.round(t.warm*100)+'%']);
        for(const k of SUBSTRATES)values.push([k[0].toUpperCase()+k.slice(1)+' familiarity',Math.round(practiceFamiliarity(hours[k])*100)+'%']);
        values.push(['Relevant land familiarity',Math.round(landFamiliarity(state,item,p)*100)+'%'],['Land work efficiency',Math.round(landEfficiency(state,item,p)*100)+'% of baseline']);
      }
      values.push(['Movement capacity',Math.round(movementCapacity(item)*100)+'%'],...(state.ecology?[['Food deficit',item.subsistence.deficitDays+' days'],['Water deficit',item.subsistence.waterDeficitDays+' days'],['Nutrient deficit',item.subsistence.nutrientDeficitDays+' days']]:Object.entries(BIOLOGY_RULES).map(([k,r])=>[k+' critical exposure',b.deprivationMinutes[k]+' / '+r.graceMinutes+' min'])));
      const intent=$('survival-intent');if(intent&&intent.value!==n.intent)intent.value=n.intent;if(state.ecology){
        const p=$('decision-panel'),u=item.subsistence,demo=item.demography;
        const key=JSON.stringify([u,demo]);if(p.dataset.key!==key){p.dataset.key=key;p.replaceChildren(el('h3','','Daily subsistence'),el('p','muted','Energy '+Math.round(u.energyKcal)+' kcal · water '+u.waterL.toFixed(1)+' L'),el('p','muted','Protein '+Math.round(u.proteinKg*1000)+' g · fat '+Math.round(u.fatKg*1000)+' g'),el('p','muted','Work '+u.workHours.toFixed(1)+' h · travel '+u.travelHours.toFixed(1)+' h'),el('p','muted',demo.pregnancy?'Gestation · due day '+demo.pregnancy.dueDay:'No active pregnancy'));}
      }else showDecision($('decision-panel'),inspectDecision(state,item.id,validateMove));
    }else{values.push(['Cause of death',b.death.cause],['Time of death',when(b.death.tick)]);mode='select';}
  }else{
    values=[['Tile ID',item.id],['Surface area',state.grid.tileAreaM2+' m²'],['Biome',item.geography.biome.replaceAll('-',' ')],['Landform',item.geography.landform],['Elevation',item.geography.elevationM+' m'],['Slope',item.geography.slopeDeg+'°'],['Soil',item.geography.soilTexture],['Drainage',item.geography.drainage],['Fertility (index)',item.geography.fertilityIndex.toFixed(2)],['Climate zone',item.geography.climateZone],['Surface water',item.geography.surfaceWater],['Bedrock',item.geography.bedrock],['Resource survey',item.geography.resourceSurvey],['Adjacent tiles',neighbors(state,item).length+' / '+(state.grid.kind==='hex'?6:4)],['Soil / sky',item.soilDepthM+' / '+d.skyHeightM+' m'],['Food supplies',item.supplies.foodKg.toFixed(2)+' kg'],['Drinking water',item.supplies.drinkingWaterL.toFixed(2)+' L'],['Grass biomass',item.grassKgM2.toFixed(3)+' kg'],['Soil water',item.waterL.toFixed(1)+' L'],['Moisture',Math.round(item.waterL/item.capacityL*100)+'%'],['Temperature',state.climate.temperatureC+' °C']];if(state.ecology&&!isChannelCell(item)){
      const p=patchForCell(state,item);values.push(['Regional patch',p.id.split(':').slice(-2).join(', ')],['Patch edible seed',p.seedKg.toFixed(2)+' kg dry'],['Patch edible root',p.rootKg.toFixed(2)+' kg dry'],['Wild herbivores',String(p.herbivores)],['Crop / pasture',p.farmM2+' / '+p.pastureM2+' m²'],['Domestic herd',String(p.domestic)],['Crop food',p.cropFoodKg.toFixed(2)+' kg dry'],['Local fields','Patch projections']);
      if(state.regionalEcologyRefinement){values.push(['Routine seed bank target',(p.landM2*.0001).toFixed(2)+' kg dry']);if(p===state.ecology.patches[0])values.push(['Completed crop harvest',state.ecology.farming.completedHarvestKg.toFixed(2)+' kg dry'],['Area per past seasons',state.ecology.farming.completedAreaM2.toFixed(1)+' m² total'],['Planning yield',(expectedCropYield(state.ecology)*10000).toFixed(0)+' kg dry/ha · estimate']);}
      if(state.regionalAgriculture&&p===state.ecology.patches[0])values.push(['Sampled arable land',naturalArableArea(state,p).toFixed(0)+' m²'],['Planting seed',state.ecology.farming.seedReserveKg.toFixed(2)+' kg'],['Woven storage bins',String(state.ecology.farming.bins)],['Crop harvest total',state.agriculture.harvestedKg.toFixed(2)+' kg dry']);
      if(state.ecology.hydrology)values.push(['Patch plant-available water',Math.max(0,p.waterL-p.wiltL).toFixed(0)+' L'],['Field capacity',p.fieldCapacityL.toFixed(0)+' L']);
    }const reach=reachForCell(state,item);if(reach){values=values.filter(([label])=>!['Soil','Drainage','Fertility (index)','Soil water','Moisture','Grass biomass','Food supplies','Drinking water'].includes(label));values.push(['Stream reach',reach.id],['Water volume',reach.waterL.toFixed(0)+' L'],['Mean depth',streamDepthM(reach).toFixed(3)+' m'],['Daily discharge',reach.dischargeL.toFixed(0)+' L'],['Oxygen (model index)',reach.oxygenIndex.toFixed(2)],['Invertebrates',String(reach.invertebrates)],['Fish',String(reach.fish)],['Groundwater stock',state.ecology.hydrology.groundwaterL.toFixed(0)+' L']);if(item.river)values.push(['Camp withdrawn',item.river.consumedL.toFixed(2)+' L']);}
    else if(item.river)values.push(['River inflow',item.river.inflowLPerMinute+' L/min'],['Withdrawn',item.river.consumedL.toFixed(2)+' L'],['Downstream outflow',item.river.outflowL.toFixed(2)+' L']);
  }
  if(selected.kind==='human'&&isAlive(item))showMind(item);
  const metrics=$('metrics');const mk=JSON.stringify(values);if(metrics.dataset.key!==mk){metrics.dataset.key=mk;metrics.replaceChildren();stats(metrics,values);}
  const ek=JSON.stringify(state.events.slice(-5));if(ek!==eventKey){eventKey=ek;const list=$('event-list');list.replaceChildren();for(const e of state.events.slice(-5).reverse()){const row=el('li');row.append(el('span','',when(e.tick)),el('div','',e.type.replaceAll('.',' ').replaceAll('_',' ')+(e.activity?' · '+activities[e.activity]:'')+(e.cause?' · '+e.cause:'')+(e.entityId?` · ${e.entityId.replace('human:','Human ')}`:'')+(e.type==='human.born'&&genderOf(born(e))?' · '+(genderOf(born(e))==='female'?'girl':'boy'):'')+(e.type==='advice.given'?' · '+topicWords[e.topic].toLowerCase()+' · '+e.yes+' yes, '+e.no+' no':'')+(e.type.startsWith('camp.')?' · '+e.people+(e.people===1?' person':' people')+' from '+valleyName(e.from)+' to '+valleyName(e.valley):'')));list.append(row);}}
}
button('play',()=>{clock.paused=!clock.paused;updateUI();});button('step',()=>{clock.paused=true;step(whole);updateUI();});button('step-minute',()=>{clock.paused=true;step(whole,SURVIVAL_INTERVAL);updateUI();});/** Days per second need the regional daily step; the small minute-by-minute fixture stops at 60×. */
function setSpeed(){const box=$('speed'),daily=!!whole.ecology;for(const o of box.options)o.disabled=!daily&&Number(o.value)>60;if(box.selectedOptions[0]?.disabled)box.value='60';clock.speed=Number(box.value);}
$('speed').onchange=setSpeed;setSpeed();
button('step-hour',()=>{clock.paused=true;step(whole,SURVIVAL_INTERVAL*60);updateUI();});
for(const [id,days] of [['step-day',1],['step-week',7]])button(id,()=>{if(!state.ecology)return;clock.paused=true;advanceDays(whole,days);updateUI();});
let storageBusy=false;async function storageAction(task){if(storageBusy)return;storageBusy=true;for(const id of ['save','load','reset'])$(id).disabled=true;try{await task();}catch(e){status('Storage error: '+e.message);}finally{storageBusy=false;for(const id of ['save','load','reset'])$(id).disabled=false;}}
button('save',()=>storageAction(async()=>{await saveWorldChunked(window.indexedDB,whole);status('World snapshot saved on this browser.');}));
function replaceState(s){technologyKey='';tribeKey='';campKey='';inspectedTribe='tribe:1';whole=state=s;setSpeed();adviceFor='camp';lastSaid=null;$('advice-result').textContent='';$('advice-answers').replaceChildren();const camps=campOverview(s);shown=camps.length&&!camps[0].people?[...camps].sort((a,b)=>b.people-a.people)[0].n:0;clock.reset();selected={kind:'land',id:s.cells[0].id};mode='select';inspectorKey='';renderer?.home(s);if(s.territory)renderer?.focus(tileCenter(s.grid,s.cells[0]));updateUI();}
button('load',()=>storageAction(async()=>{const s=await loadWorldChunked(window.indexedDB,localStorage);if(!s){status('No saved world yet.');return;}replaceState(s);status('Saved world restored.');}));
button('reset',()=>{if(confirm('Start a new world? Unsaved changes will be lost. Your last saved world is retained.')){const chosen=$('scenario').value;replaceState(chosen==='local-fixture'?createEcologyTestWorld():createLivingWorld(SCENARIOS[chosen]??SCENARIOS[DEFAULT_SCENARIO]));status('New world created.');}});
button('expand',()=>{const {columns,rows}=state.grid;if((columns+1)*(rows+1)>MAX_VIEW_CELLS){status('Detailed prototype view limit reached.');return;}const r=act({type:'world.expand',columns:columns+1,rows:rows+1},'Added tiles; existing terrain and individuals retained.');if(r.ok)renderer?.home(state);});
button('focus',()=>{const item=selected.kind==='human'?state.humans.find(h=>h.id===selected.id):state.cells.find(c=>c.id===selected.id);if(item)renderer?.focus(selected.kind==='human'?item.position:tileCenter(state.grid,item));});
button('zoom-in',()=>renderer?.zoom(.83));button('zoom-out',()=>renderer?.zoom(1.2));button('home',()=>renderer?.home(state));
const scene=$('scene'),fingers=new Map();let pinch=0;
const spread=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
scene.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});scene.setPointerCapture(e.pointerId);
  if(fingers.size===2){drag=null;pinch=spread();return;}
  if(fingers.size===1)drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,id:e.pointerId};
});
scene.addEventListener('pointermove',e=>{
  if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size===2&&pinch>0){const now=spread();if(now>0){renderer?.zoom(Math.max(.5,Math.min(2,pinch/now)));pinch=now;}return;}
  if(!drag||drag.id!==e.pointerId)return;renderer?.orbit(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
});
const lift=e=>{fingers.delete(e.pointerId);if(fingers.size<2)pinch=0;};
scene.addEventListener('pointercancel',e=>{lift(e);drag=null;});
scene.addEventListener('pointerup',e=>{
  lift(e);if(!drag||drag.id!==e.pointerId)return;const slack=touch.matches?12:5,click=Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<slack;drag=null;if(!click)return;
  const hit=renderer?.pick(state,e.clientX,e.clientY);if(!hit)return;if(mode==='move'&&selected.kind==='human'&&hit.kind==='land'){requestMove(hit.point.x,hit.point.z);return;}select(hit);
});
if(touch.matches)$('view-hint').textContent='Drag to turn · Pinch to zoom · Tap to select';
scene.addEventListener('wheel',e=>{e.preventDefault();renderer?.zoom(Math.exp(e.deltaY*.001));},{passive:false});
let last=performance.now();function frame(now){const ticks=clock.update(whole,(now-last)/1000);last=now;if(ticks)updateUI();renderer?.render(state,selected.id);requestAnimationFrame(frame);}updateUI();requestAnimationFrame(frame);
