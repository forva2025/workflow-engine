import {access} from './access.js'
import {configuration} from './config.js'
import {randomBytes,createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import {records} from './records.js'
import {PGlite} from '@electric-sql/pglite'
test('token expiry, audience, revocation and private child environment',()=>{
 const raw=randomBytes(32).toString('hex')
 const id={name:'Lee',role:'operator',workspace:'test',digest:createHash('sha256').update(raw).digest('hex'),expiresAt:new Date(Date.now()+60000).toISOString()}
 const env=x=>({LAB_WORKSPACE:'test',LAB_IDENTITIES:JSON.stringify([{...id,...x}])})
 const token='Bearer '+raw
 assert.equal(access(env({}))(token).name,'Lee')
 for(const x of [{revoked:true},{expiresAt:'2000-01-01T00:00:00Z'},{workspace:'wrong'}])assert.throws(()=>access(env(x))(token),{status:401})
 assert.throws(()=>access({NODE_ENV:'production'}))
 const cfg=configuration({...env({}),UNRELATED_SECRET:'sentinel'},'01',['a'])
 assert.equal(cfg.child('a').LAB_IDENTITIES,undefined)
 assert.equal(cfg.child('a').UNRELATED_SECRET,undefined)
 assert.throws(()=>configuration({...env({}),LAB_MIGRATE_A:'test'},'01',['a']))
})
test('runtime runs no DDL and refuses a different workspace binding',async()=>{
 const db=new PGlite('memory://')
 const q=async(sql,values)=>(await db.query(sql,values)).rows
 const runtime=async(sql,values)=>{assert.doesNotMatch(sql,/CREATE|ALTER|DROP/i);return q(sql,values)}
 try{
  await records(q,{items:[]},true,'workspace_a')
  await records(runtime,{items:[]},false,'workspace_a')
  await assert.rejects(records(runtime,{items:[]},false,'workspace_b'))
  await assert.rejects(records(q,{items:[]},true,'workspace_b'))
 }finally{await db.close()}
})
