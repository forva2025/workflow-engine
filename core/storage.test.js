import test from 'node:test'
import assert from 'node:assert/strict'
import {database} from './db.js'
test('PostgreSQL rollback, duplicate delivery and outbox acknowledgement',async()=>{
 const db=await database('sample',{count:0},true)
 try{
 const spec={actions:{add(s,a,send){send('other','notify');return ++s.count},fail(s){s.count++;throw Error('stop')}}}
 const cmd={op:'add',id:'1'}
 assert.deepEqual(await Promise.all([db.execute(spec,cmd),db.execute(spec,cmd)]),[1,1])
 await assert.rejects(db.execute(spec,{op:'fail',id:'2'}))
 assert.equal((await db.read()).count,1)
 const row=await db.next()
 assert.equal(row.message.op,'notify')
 await assert.rejects(db.execute(spec,{...cmd,args:{other:true}}),/Idempotency/)
 for(let attempt=0;attempt<8;attempt++)await db.fail(row.seq)
 assert.deepEqual(await db.stats(),{pending:0,failed:1})
 assert.equal(await db.next(),undefined)
 await db.ack(row.seq)
 assert.equal(await db.next(),undefined)
 }finally{await db.close()}
})
