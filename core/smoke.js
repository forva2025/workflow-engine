import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {withDemo} from './environment.js'
import definition from '../app/app.js'
await withDemo(async url=>{
  assert.ok((await fetch(url)).ok)
  assert.ok((await fetch(url+'/app.js')).ok)
  const read=async()=>{const r=await fetch(url+'/api');assert.ok(r.ok);return r.json()}
  assert.ok((await (await fetch(url+'/ready')).json()).ready)
  const app=await read()
  const service=Object.keys(app.services)[0]
  assert.ok((await fetch(url+'/v1/'+service)).ok)
  assert.equal((await fetch(url+'/v1/'+service+'/unknown',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,404)
  assert.equal(Object.keys(app.services).length,3)
  for(const [to,op,,fields] of app.forms.slice(0,definition.forms.length)){
    const args=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Array.isArray(v)?v[0]:v]))
    if(['revoke','resolve','rollback','retry'].includes(op)||op==='cancel'&&to!=='calendar')continue
    const result=await fetch(url+'/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({to,op,args})})
    assert.ok(result.ok,op+' '+await result.text())
    await pause(1200)
  }
  const state=(await read()).services
  assert.notDeepEqual(state,app.services)
  await pause(6000);assert.equal((await read()).services.actions.mockMail.length,1)
  const [target,action,overrides]=["designer","branch"]
  async function post(to,op,args,key){
   const result=await fetch(url+'/v1/'+to+'/'+op,{method:'POST',headers:{'content-type':'application/json','idempotency-key':key},body:JSON.stringify(args)})
   const output=await result.json()
   assert.ok(result.ok,op+' '+JSON.stringify(output))
   return output
  }
  if(10===3)for(const lesson of ['CSS','JavaScript'])
    await post('progress','complete',{id:'1',lesson},lesson)
  const fields=app.forms.find(f=>f[0]===target&&f[1]===action)[3]
  const data={...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Array.isArray(v)?v[0]:v])),...overrides}
  const first=await post(target,action,data,'repeat')
  assert.deepEqual(await post(target,action,data,'repeat'),first)
  console.log('PASS',app.title,action)
})
