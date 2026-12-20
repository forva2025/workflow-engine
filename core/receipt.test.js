import assert from 'node:assert/strict'
import test from 'node:test'
import {database} from './db.js'
import {command,access} from './access.js'
import {project,workspace} from './settings.js'
import {createHash,randomBytes} from 'node:crypto'
import app from '../app/app.js'
import {projectView,authorize} from '../app/policy.js'
import {relayAccess} from './boundary.js'

const actor=(name,role='operator')=>({name,role,workspace,until:Date.now()+60000})
const alice=actor('Alice'),bob=actor('Bob')
const [service,op,,fields]=app.forms[project.race]
const input={to:service,op,args:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Array.isArray(v)?v[0]:v]))}
const make=(principal,key='example')=>({...command(app,principal,input,key),principal})
test('stable key survives changed business state but not a different payload or caller',async()=>{
 const db=await database('receipt',{writes:[]},true,service)
 try{
  // Deliberately non-repeatable operation, behind this project's real command boundary.
  const spec={actions:{[op](s,a,send){
   assert.equal(s.writes.length,0)
   s.writes.push({state:'committed'})
   send('sink','example')
   return {result:'first response',sequence:1}
  }}}
  const execute=cmd=>db.execute(spec,cmd)
  const initial=make(alice)
  const result=await execute(initial)
  assert.deepEqual(result,{result:'first response',sequence:1})
  assert.deepEqual(await db.read(),{writes:[{state:'committed'}]})
  assert.deepEqual(await execute(make(alice)),result)
  const changed=make(alice)
  changed.args[Object.keys(fields)[0]]='different-input'
  await assert.rejects(execute(changed),{status:409})
  assert.notEqual(make(bob).id,initial.id)
  await assert.rejects(execute({...make(bob),id:initial.id}),{status:403})
  for(const principal of [undefined,{...alice,role:'viewer'},{...alice,workspace:'wrong'},{...alice,revoked:true}]){
   await assert.rejects(execute({...initial,principal}),{status:403})
  }
  await assert.rejects(execute({...initial,principal:{...alice,until:0}}),{status:401})
  assert.deepEqual(await db.stats(),{pending:1,failed:0})
  assert.deepEqual(await db.read(),{writes:[{state:'committed'}]})
 }finally{await db.close()}
})
test('each protected retry authenticates again including revocation',()=>{
 const raw=randomBytes(32).toString('hex')
 const entry={name:'Lee',workspace:'fixture',role:'operator',digest:createHash('sha256').update(raw).digest('hex'),expiresAt:new Date(Date.now()+60000).toISOString()}
 const retry=extra=>{
  const user=access({LAB_WORKSPACE:'fixture',LAB_IDENTITIES:JSON.stringify([{...entry,...extra}])})('Bearer '+raw)
  return command(app,user,input,'same')
 }
 assert.equal(retry({}).id,retry({}).id)
 assert.throws(()=>retry({revoked:true}),{status:401})
 assert.throws(()=>retry({role:'viewer'}),{status:403})
})
test('absent users, unknown routes, mismatched workspaces and fake relay sources fail closed',()=>{
 assert.throws(()=>authorize({},{op}),{status:403})
 assert.throws(()=>authorize({},{...make(alice),op:'unknown'}),{status:403})
 assert.throws(()=>projectView(service,{},undefined),{status:403})
 assert.throws(()=>projectView(service,{}, {...alice,workspace:'foreign'}),{status:403})
 assert.throws(()=>projectView('unknown',{},alice),{status:403})
 assert.throws(()=>relayAccess(service,service,make(alice)),{status:403})
})
