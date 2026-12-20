import test from 'node:test'
import assert from 'node:assert/strict'
import {lab} from '../core/test.js'
import app from './app.js'
const config={steps:'task,approval,delay,mail',seconds:3}
test('duplicate effects, version pinning and durable timer',()=>{
 const {act,state,run,queue,drain,advance}=lab(app)
 act('designer','publish',config);run('orchestrator','start',{version:'1',trigger:'x'})
 queue.push(structuredClone(queue[0]));drain()
 assert.equal(state.actions.tasks.length,1)
 act('designer','publish',{...config,steps:'task'})
 act('orchestrator','decide',{id:'1',decision:'approve'});advance(3100)
 assert.equal(state.actions.mockMail.length,1);assert.equal(state.orchestrator.runs[0].status,'complete')
})
test('manual retry and late approval after cancellation',()=>{
 const {act,state}=lab(app);act('designer','publish',{...config,steps:'flaky,approval,mail'})
 act('orchestrator','start',{version:'1'});act('orchestrator','retry',{id:'1'})
 act('orchestrator','cancel',{id:'1'})
 assert.throws(()=>act('orchestrator','decide',{id:'1',decision:'approve'}))
 assert.equal(state.actions.mockMail.length,0)
})

test('conditional review and fork join tolerate duplicated results',()=>{
 const {act,state,run,queue,advance,drain}=lab(app)
 act('designer','branch',{contains:'urgent',seconds:'2'})
 act('orchestrator','start',{version:'1',trigger:'A',subject:'URGENT order'})
 assert.equal(state.orchestrator.runs[0].status,'waiting')
 run('orchestrator','decide',{id:'1',decision:'approve'})
 const first=queue.shift();run(first.to,first.op,first.args)
 const result=queue.pop()
 for(let i=0;i<2;i++)run(result.to,result.op,result.args)
 assert.equal(state.orchestrator.runs[0].status,'joining')
 drain();advance(2100)
 assert.equal(state.actions.mockMail.length,2)
 act('orchestrator','start',{version:'1',trigger:'B',subject:'routine'})
 assert.equal(state.orchestrator.runs[1].status,'sleeping')
})
