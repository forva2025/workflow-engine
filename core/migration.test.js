import {PGlite} from '@electric-sql/pglite'
import {records} from './records.js'
import {database} from './db.js'
import test from 'node:test'
import assert from 'node:assert/strict'

const actor='fixture'
const principal={name:actor,workspace:'demo',role:'admin',until:Date.now()+600000}
const to='orchestrator',op='start'
const fixture=(key,args={})=>({actor,principal,to,op,args,id:actor+':'+op+':'+key})
test('migrate legacy rows once, preserve history and enforce balance constraints',async()=>{
 const db=new PGlite('memory://')
 const q=async(sql,values)=>(await db.query(sql,values)).rows
 try{
  await q('CREATE TABLE snapshot(id integer PRIMARY KEY,body jsonb)')
  const old={balances:[{id:'SKU2',origin:11,reserved:2,destination:0,transit:0}]}
  await q('INSERT INTO snapshot VALUES (1,$1)',[JSON.stringify(old)])
  const seed={balances:[],journal:[]}
  const store=await records(q,seed)
  const original=await store.read()
  assert.deepEqual(original,{...old,journal:[]})
  const next=structuredClone(original)
  next.balances[0].origin=8
  await store.save(original,next)
  const migrated=await records(q,seed)
  assert.deepEqual(await migrated.read(),next)
  await assert.rejects(q("UPDATE domain_balances SET body=jsonb_set(body,'{reserved}','12')"),{code:'23514'})
  assert.deepEqual((await q('SELECT body FROM snapshot'))[0].body,old)
 }finally{await db.close()}
})

test('malformed event and changed rows roll back together',async()=>{
 const db=await database('sample',{orders:[]},true,to)
 try{
  await assert.rejects(db.execute({actions:{[op](s,a,send){
   s.orders.push({id:'1'},{id:'1'});send('a','changed')
  }}},fixture('duplicate')),{code:'23505'})
  assert.deepEqual(await db.read(),{orders:[]})
  assert.deepEqual(await db.stats(),{pending:0,failed:0})
 }finally{await db.close()}
})
