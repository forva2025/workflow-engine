import test from 'node:test'
import assert from 'node:assert/strict'
import {database} from './db.js'
const actor='fixture'
const principal={name:actor,workspace:'demo',role:'admin',until:Date.now()+600000}
const to='orchestrator',op='start'
const fixture=(key,args={})=>({actor,principal,to,op,args,id:actor+':'+op+':'+key})
test('PostgreSQL rollback, duplicate delivery and outbox acknowledgement',async()=>{
 const db=await database('sample',{count:0},true,to)
 try{
 const spec={actions:{[op](s,a,send){if(a.fail){s.count++;throw Error('stop')}send('other','notify');return ++s.count},fail(s){s.count++;throw Error('stop')}}}
 const cmd=fixture('1')
 assert.deepEqual(await Promise.all([db.execute(spec,cmd),db.execute(spec,cmd)]),[1,1])
 await assert.rejects(db.execute(spec,fixture('2',{fail:true})))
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
