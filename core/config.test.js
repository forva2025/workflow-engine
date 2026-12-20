import {configuration,commandBudget} from './config.js'
import assert from 'node:assert/strict'
import test from 'node:test'
test('service connection scopes reject shared databases',()=>{
 const env={LAB_WORKSPACE:'fixture',LAB_IDENTITIES:JSON.stringify([{name:'Fixture',role:'viewer',workspace:'fixture',digest:'a'.repeat(64),expiresAt:'2001-01-01T00:00:00Z'}]),LAB_PG_A:'postgresql://localhost/a',LAB_PG_B:'postgresql://localhost/b'}
 const cfg=configuration(env,'01',['a','b'])
 const scoped=cfg.child('a','test')
 assert.equal(scoped.LAB_SERVICE_DB,env.LAB_PG_A)
 assert.equal(scoped.LAB_PG_B,undefined)
 assert.throws(()=>configuration({...env,LAB_PG_B:env.LAB_PG_A},'01',['a','b']))
 assert.throws(()=>configuration({LAB_AUTH:'typo'},'01',['a']))
})
test('command limits reset and isolate principals',()=>{
 const allow=commandBudget(1)
 assert.ok(allow('a',1));assert.ok(!allow('a',2))
 assert.ok(allow('b',2));assert.ok(allow('a',60001))
})
