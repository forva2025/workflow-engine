import {fork} from 'node:child_process'
import {once} from 'node:events'
import {createHash,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {portDefault,project} from './settings.js'
import app from '../app/app.js'
const accounts=['viewer','admin','operator','second'].map(name=>({name,role:name==='second'?'operator':name,raw:randomBytes(32).toString('hex')}))
const identities=accounts.map(({raw,...entry})=>({...entry,workspace:'test',expiresAt:new Date(Date.now()+300000).toISOString(),digest:createHash('sha256').update(raw).digest('hex')}))
const port=portDefault+12000
const child=fork('core/start.js',[],{env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('LAB_')&&!k.startsWith('PG'))),NODE_ENV:'test',LAB_WORKSPACE:'test',LAB_EPHEMERAL:'yes',LAB_IDENTITIES:JSON.stringify(identities),PORT:port}})
const call=(path,user,body,headers={})=>fetch('http://127.0.0.1:'+port+path,{
 method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
 headers:{...user&&{Authorization:'Bearer '+user.raw},'content-type':'application/json',...headers}
})
try{
 let ready=false
 for(let i=0;i<160&&!ready;i++){
  if(child.exitCode!==null)throw Error('Gateway exited')
  await pause(500)
  ready=await call('/ready').then(r=>r.ok).catch(()=>false)
 }
 assert.ok(ready)
 const [viewer,admin,operator,other]=accounts
 assert.equal((await call('/api')).status,401)
 assert.equal((await call('/metrics',viewer)).status,403)
 assert.equal((await call('/metrics',admin)).status,200)
 const projection=await (await call('/api',viewer)).json()
 assert.deepEqual(projection.forms,[])
 for(const service of project.services){
  assert.equal((await call('/v1/'+service)).status,401)
  assert.deepEqual(await (await call('/v1/'+service,viewer)).json(),projection.services[service])
 }
 for(const [to,op,,options] of [...app.forms,...app.tools]){
  const args=Object.fromEntries(Object.entries(options).map(([k,v])=>[k,Array.isArray(v)?v[0]:v]))
  assert.equal((await call('/api',viewer,{to,op,args})).status,403)
  assert.equal((await call('/v1/'+to+'/'+op,viewer,args)).status,403)
 }
 assert.equal((await call('/api',viewer,{principal:{role:'admin'},to:'x',op:'y',args:{}})).status,400)
 assert.equal((await call('/metrics',admin,{})).status,405)
 const [s,o,,fixture]=app.forms[0]
 assert.equal((await call('/v1/'+s+'/'+o,admin,fixture)).status,200)
 await pause(1200)
  const [target,op,,fields]=app.forms[project.race]
 const path='/v1/'+target+'/'+op
 const data=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Array.isArray(v)?v[0]:v]))
 assert.equal((await call(path,viewer,data)).status,403)
 assert.equal((await call(path,admin,data,{Origin:'https://example.invalid'})).status,403)
 assert.equal((await call(path,admin,{...data,forged:true})).status,400)
 const headers={'Idempotency-Key':'same-request'}
 const replies=await Promise.all(Array.from({length:8},()=>call(path,operator,data,headers)))
 for(const res of replies)assert.equal(res.status,200,await res.text())
 assert.equal((await call('/api',operator,{to:target,op,args:data},headers)).status,200)
 const changed={...data}
 const field=Object.keys(fields).find(k=>typeof fields[k]==='string'&&!['member','author','student','buyer','agent','reviewer','org','user'].includes(k))
 if(field)changed[field]+='9';else changed.restaurant='Deli'
 assert.equal((await call(path,operator,changed,headers)).status,409)
 const state=await (await call('/v1/'+target,admin)).json()
 assert.equal(state[project.collection].length,project.base+1)
 const foreign=await (await call('/v1/'+target,other)).json()
 assert.equal(foreign.runs.length,0)
 const [to,action,args]=project.denial
 if(project.delay)await pause(project.delay)
 assert.equal((await call('/v1/'+to+'/'+action,other,args)).status,403,'Resource must be guarded')
 assert.equal((await call('/api',other,{to,op:action,args})).status,403)
 assert.equal((await call('/v1/'+target+'/tick',admin,{})).status,404)
 console.log('PASS',project.id,'8 concurrent requests, scope, role, conflict, ownership and private operation')
}finally{
 if(child.connected){child.disconnect();await once(child,'exit')}
}
