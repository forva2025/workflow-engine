import test from 'node:test'
import assert from 'node:assert/strict'
import {command} from './access.js'
import {projects,contract} from './contracts.js'
for(const {dir,app} of await projects())test(dir+' contract maps public commands to actual handlers',()=>{
 const spec=contract(app)
 const all=[...app.forms,...app.tools]
 assert.equal(Object.keys(spec.paths).length,all.length+3)
 for(const [to,op,,fields] of all){
  assert.equal(typeof app.services[to].actions[op],'function')
  const post=spec.paths['/v1/'+to+'/'+op].post
  const args=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Array.isArray(v)?v[0]:v]))
  assert.equal(command(app,{name:'user',role:post['x-minimum-role']},{to,op,args}).op,op)
  assert.throws(()=>command(app,{name:'reader',role:'viewer'},{to,op,args}),{status:403})
 }
})
