import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,dispatch,step,serialize,deserialize,validateMove} from '../src/core/world.mjs';
import {inspectDecision,SURVIVAL_INTERVAL} from '../src/core/survival.mjs';
import {createActionRegistry,survivalActions,productionAction,ACTION_CATEGORIES} from '../src/core/decision/registry.mjs';
import {chooseAction,evaluatePlans} from '../src/core/decision/engine.mjs';
const minute=SURVIVAL_INTERVAL;
const inspect=(s,h)=>inspectDecision(s,h.id,validateMove);

test('action registry has five implemented primitives, rejects duplicate or malformed definitions',()=>{
  assert.deepEqual(survivalActions.list().map(a=>a.id),['eat','drink','rest','observe','move']);
  assert.ok(ACTION_CATEGORIES.includes('production')&&ACTION_CATEGORIES.includes('conflict'));
  assert.ok(!ACTION_CATEGORIES.includes('crime'));
  assert.throws(()=>createActionRegistry([survivalActions.get('eat'),survivalActions.get('eat')]));
  assert.throws(()=>createActionRegistry([{id:'magic',category:'crime'}]));
});
test('ability and willingness are independent; hard constraints outrank willingness',()=>{
  const s=createWorld(),h=s.humans[0];
  const initial=inspect(s,h);
  const drink=initial.candidates.find(c=>c.action==='drink');
  assert.equal(drink.ability,1);assert.equal(drink.willingness,0);
  s.cells[0].supplies.foodKg=0;
  const next=inspect(s,h),eat=next.candidates.find(c=>c.action==='eat');
  assert.equal(eat.ability,0);assert.ok(eat.willingness>0);assert.equal(next.activity,'waiting-food');
  assert.equal(eat.priority,0);assert.equal(eat.feasible,false);
});
test('preview is read-only and three individuals have distinct goals and decisions',()=>{
  const s=createWorld(),before=serialize(s);
  assert.deepEqual(s.humans.map(h=>inspect(s,h).selected.goal),['nourish','hydrate','recover']);
  assert.equal(serialize(s),before);
  step(s,minute);
  assert.deepEqual(s.humans.map(h=>inspect(s,h).activity),['eat','drink','rest']);
  const trace=inspect(s,s.humans[0]);assert.equal(trace.source,'last decision');assert.equal(trace.tick,minute);
  trace.selected.goal='corruption';assert.equal(inspect(s,s.humans[0]).selected.goal,'nourish');
  const clone=deserialize(serialize(s));assert.equal(inspect(clone,clone.humans[0]).source,'preview (not executed)');
  step(s,minute);step(clone,minute);assert.equal(serialize(s),serialize(clone));
});
test('seeking is a two-step strategy using the same move validator, replans after arrival',()=>{
  const s=createWorld({width:2}),[h,b,c]=s.humans;
  h.position={x:.62,z:.25};b.position={x:.2,z:.25};
  for(const other of [b,c])dispatch(s,{type:'human.intent',id:other.id,intent:'observe'});
  dispatch(s,{type:'human.intent',id:h.id,intent:'eat'});
  s.cells[0].supplies.foodKg=0;s.cells[1].supplies.foodKg=.3;
  const preview=inspect(s,h);assert.deepEqual(preview.selected.steps,['move','eat']);
  assert.equal(preview.selected.category,'movement');assert.equal(validateMove(s,h.id,preview.selected.target).ok,true);
  step(s,minute);assert.equal(inspect(s,h).selected.action,'move');
  assert.equal(s.cells[1].supplies.foodKg,.3);
  step(s,minute);assert.equal(inspect(s,h).selected.action,'eat');
  assert.ok(Math.abs(s.cells[1].supplies.foodKg-.2)<1e-8);
});
test('generic evaluator supports independent domain rules and rejected execution fallback',()=>{
  const registry=createActionRegistry(['x','y','z'].map((id,i)=>({
    id,category:'knowledge',ability:()=>({score:1,feasible:i!==0,reason:'test gate'}),
    willingness:()=>({score:1-i*.1,reason:'test desire'}),command:()=>({type:id})
  })));
  const plans=['x','y','z'].map(action=>({action,goal:'test',motivation:{tier:1},outcome:action}));
  const attempts=[];const result=chooseAction({}, {plans,registry,execute:cmd=>{attempts.push(cmd.type);return {ok:cmd.type==='z',reason:'stale'};}});
  assert.deepEqual(attempts,['y','z']);assert.equal(result.selected.action,'z');
  assert.equal(result.candidates.find(c=>c.action==='x').priority,0);
  assert.equal(result.candidates.find(c=>c.action==='y').executionReason,'stale');
});
test('production methods use common proposal shape but cannot create resources in Phase A',()=>{
  const make=methodId=>productionAction({methodId,ability:()=>({score:1,feasible:true,reason:'fixture'}),willingness:()=>({score:1,reason:'fixture'})});
  const registry=createActionRegistry([make('gather'),make('farm')]);
  const p={action:'produce:gather',goal:'nourish',motivation:{tier:1},targetId:'hex:0:0',parameters:{quantity:1}};
  assert.equal(evaluatePlans({},[p],registry)[0].category,'production');
  const command=registry.get(p.action).command(p);
  assert.deepEqual(command,{type:'produce',methodId:'gather',siteId:'hex:0:0',parameters:{quantity:1}});
  const s=createWorld(),before=serialize(s);assert.equal(dispatch(s,command).ok,false);assert.equal(serialize(s),before);
});
test('manual intent cannot override missing resources; absent local knowledge prevents seeking',()=>{
  const s=createWorld({width:4}),h=s.humans[0];s.cells[0].supplies.foodKg=0;s.cells[3].supplies.foodKg=1;
  dispatch(s,{type:'human.intent',id:h.id,intent:'eat'});
  const trace=inspect(s,h);assert.equal(trace.activity,'waiting-food');assert.ok(!trace.candidates.some(c=>c.targetId===s.cells[3].id));
  step(s,minute);assert.equal(h.needs.lastDecision,'waiting-food');assert.equal(s.cells[3].supplies.foodKg,1);
});
test('a future belief rule can change willingness and selection without altering ability',()=>{
  const make=id=>({id,category:'knowledge',ability:()=>({score:.8,feasible:true,reason:'same capability'}),
    willingness:ctx=>({score:ctx.accept[id],reason:'illustrative belief acceptance'}),command:()=>({type:id})});
  const registry=createActionRegistry([make('a'),make('b')]);
  const plans=['a','b'].map(action=>({action,goal:'learn',motivation:{tier:1},outcome:action}));
  const first=chooseAction({accept:{a:1,b:0}},{plans,registry});
  const second=chooseAction({accept:{a:0,b:1}},{plans,registry});
  assert.equal(first.selected.action,'a');assert.equal(second.selected.action,'b');
  assert.equal(first.selected.ability,second.selected.ability);
  assert.throws(()=>chooseAction({accept:{a:NaN,b:1}},{plans,registry}));
});
