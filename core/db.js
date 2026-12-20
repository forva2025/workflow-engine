import {publicAccess,relayAccess} from './boundary.js'
import {workspace} from './settings.js'
import {records} from './records.js'
import {createHash} from 'node:crypto'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
export function check(ok,message='Conflict'){if(!ok)throw Object.assign(new Error(message),{status:409})}
export function find(rows,id){const row=rows.find(r=>r.id===id);check(row,'Unknown ID '+id);return row}
export function qty(x){check(Number.isSafeInteger(+x)&&+x>0,'Enter a positive integer');return +x}
export function apply(spec,state,command,now=Date.now()){
  const {op,args={},id=randomUUID()}=command
  const out=[]
  const send=(to,op,args={})=>out.push({to,op,args:structuredClone(args),id:randomUUID()})
  const handler=spec.actions[op]
  check(Object.hasOwn(spec.actions,op),'Unknown operation')
  const result=handler(state,args,send,now,id)
  return {state,out,result:result??'Saved'}
}
export async function database(name,seed,temporary=false,service){
  let db
  if(process.env.LAB_SERVICE_DB&&!temporary&&process.env.LAB_EPHEMERAL!=='yes'){
    const {Client}=await import('pg')
    db=new Client({connectionString:process.env.LAB_SERVICE_DB,connectionTimeoutMillis:8000,statement_timeout:15000})
    await db.connect()
  }else{
    const {PGlite}=await import('@electric-sql/pglite')
    mkdirSync('.data',{recursive:true})
    db=new PGlite(temporary||process.env.LAB_EPHEMERAL==='yes'?'memory://':'.data/'+name)
  }
  const q=async(sql,values)=>(await db.query(sql,values)).rows
  const external=!!process.env.LAB_SERVICE_DB&&!temporary&&process.env.LAB_EPHEMERAL!=='yes'
  if(external){
   const [rights]=await q("SELECT has_schema_privilege(current_user,current_schema(),'CREATE') OR EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid WHERE n.nspname=current_schema() AND c.relkind IN ('r','S') AND pg_has_role(current_user,c.relowner,'MEMBER')) OR has_table_privilege(current_user,'service_identity','UPDATE,INSERT,DELETE,TRUNCATE') OR has_table_privilege(current_user,'schema_versions','UPDATE,INSERT,DELETE,TRUNCATE') AS privileged FROM pg_class WHERE oid='service_identity'::regclass")
   if(!rights||rights.privileged)throw Error('Use a restricted runtime role')
  }
  const {read,save}=await records(q,seed,!external,name)
  let tail=Promise.resolve()
  const serial=f=>{const run=tail.then(f);tail=run.catch(()=>{});return run}
  const transact=(spec,cmd,channel,source)=>serial(async()=>{
      await q('BEGIN')
      try{
        const state=await read('FOR UPDATE')
        let binding
        if(channel==='command')binding=publicAccess(service,state,cmd)
        else if(channel==='event')binding=relayAccess(service,source,cmd)
        else {
          check(channel==='tick'&&cmd.op==='tick'&&spec.actions.tick)
          binding=['timer']
        }
        const fingerprint=createHash('sha256').update(JSON.stringify([2,workspace,service,binding,cmd.op,cmd.args||{}],(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v)).digest('hex')
        const prior=channel==='tick'?[]:await q('SELECT fingerprint,answer FROM inbox WHERE id=$1',[cmd.id])
        if(prior.length){check(prior[0].fingerprint===fingerprint,'Idempotency key reused with different data');await q('COMMIT');return prior[0].answer}
        const before=structuredClone(state)
        const {out,result}=apply(spec,state,cmd)
        await save(before,state)
        if(cmd.op!=='tick'){
          await q('INSERT INTO inbox(id,answer,fingerprint) VALUES($1,$2,$3)',[cmd.id,JSON.stringify(result),fingerprint])
          await q('INSERT INTO command_audit(id,operation,principal) VALUES($1,$2,$3)',[cmd.id,cmd.op,cmd.actor||'relay'])
        }
        for(const event of out)await q('INSERT INTO outbox(message) VALUES($1)',[JSON.stringify(event)])
        await q('COMMIT')
        return result
      }catch(e){await q('ROLLBACK');throw e}
    })
  return {
    read:()=>serial(()=>read()),
    next:()=>serial(async()=>(await q("SELECT * FROM outbox WHERE failed_at IS NULL AND available_at<=now() AND NOT EXISTS (SELECT 1 FROM outbox earlier WHERE earlier.seq<outbox.seq AND earlier.failed_at IS NULL AND earlier.message->>'to'=outbox.message->>'to') ORDER BY seq LIMIT 1"))[0]),
    fail:seq=>serial(()=>q("UPDATE outbox SET attempts=attempts+1, available_at=now()+least(60,power(2,attempts))*interval '1 second', failed_at=CASE WHEN attempts>=7 THEN now() END WHERE seq=$1",[seq])),
    stats:()=>serial(async()=>(await q('SELECT count(*) FILTER(WHERE failed_at IS NULL)::int AS pending,count(failed_at)::int AS failed FROM outbox'))[0]),
    ack:seq=>serial(()=>q('DELETE FROM outbox WHERE seq=$1',[seq])),
    close:()=>serial(()=>db.close?db.close():db.end()),
    execute:(spec,cmd)=>transact(spec,cmd,'command'),
    deliver:(spec,source,cmd)=>transact(spec,cmd,'event',source),
    tick:spec=>transact(spec,{op:'tick',id:'internal-tick'},'tick')
  }
}
