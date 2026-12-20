import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {configuration} from './config.js'
import {project,edges} from './settings.js'
import app from '../app/app.js'
test('workers require IPC and relay routes are private',()=>{
 const child=spawnSync(process.execPath,['core/worker.js',project.services[0]],{encoding:'utf8',timeout:8000})
 assert.notEqual(child.status,0)
 assert.match(child.stderr,/IPC channel/)
 for(const [source,routes] of Object.entries(edges)){
  assert.ok(project.services.includes(source))
  for(const pair of routes){
   const [to,op]=pair.split('.')
   assert.equal(typeof app.services[to].actions[op],'function')
   assert.equal([...app.forms,...app.tools].some(f=>f[0]===to&&f[1]===op),false)
  }
 }
})
test('external database settings cannot start a demo',()=>{
 assert.throws(()=>configuration(Object.fromEntries(project.services.map(n=>['LAB_PG_'+n.toUpperCase(),'postgresql://localhost/'+n])),'01',project.services),/authentication/)
})
