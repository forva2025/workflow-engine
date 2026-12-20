import {readFileSync} from 'node:fs'

// Fixed service-owned schema. Identifiers come from service definitions only.
const ddl=readFileSync(new URL('./migrations/001.sql',import.meta.url),'utf8')
const unique={
 rooms:'id', slots:'id', tickets:'id', clocks:'id', courses:'id', keys:'id',
 attempts:'id', enrollments:'id', certificates:'id', balances:'id', orders:'id',
 receipts:'id', holds:'id', passes:'id', cards:'id', drivers:'id', trips:'id',
 contracts:'id', periods:'id', invoices:'id', releases:'id', versions:'id', runs:'id'
}
const types={
 units:'bigint',origin:'bigint',reserved:'bigint',transit:'bigint',destination:'bigint',
 totalMinor:'bigint',version:'text',state:'text',status:'text',room:'text',sku:'text',org:'text',
 revision:'text',flag:'text',driver:'text',student:'text',source:'text'
}
export async function records(q,seed,migrate=true,identity="fixture"){
 const fields=Object.keys(seed)
 const tables=fields.map(k=>{
   if(!/^[a-zA-Z][a-zA-Z0-9]*$/.test(k))throw Error('Invalid table')
   return '"domain_'+k+'"'
 })
 if(!migrate){
  const binding=await q('SELECT identity FROM service_identity WHERE singleton')
  if(binding[0]?.identity!==identity)throw Error('Database binding mismatch')
  if(!(await q('SELECT 1 FROM schema_versions WHERE version=2')).length)throw Error('Migration required')
 }
 if(migrate){
 await q('BEGIN')
 try{
  for(const stmt of ddl.split(';'))if(stmt.trim())await q(stmt)
  await q('SELECT revision FROM service_lock FOR UPDATE')
  await q('CREATE TABLE IF NOT EXISTS service_identity(singleton boolean PRIMARY KEY CHECK(singleton), identity text NOT NULL)')
  await q('INSERT INTO service_identity VALUES(true,$1) ON CONFLICT DO NOTHING',[identity])
  if((await q('SELECT identity FROM service_identity WHERE singleton'))[0]?.identity!==identity)throw Error('Database binding mismatch')
  const initial=!(await q('SELECT 1 FROM schema_versions WHERE version=1')).length
  let source=seed
  if(initial&&(await q("SELECT to_regclass('snapshot') AS legacy"))[0].legacy){
   const legacy=await q('SELECT body FROM snapshot WHERE id=1 FOR UPDATE')
   if(legacy.length)source={...seed,...legacy[0].body}
  }
  for(const [i,key] of fields.entries()){
   const table=tables[i]
   const columns=['ordinal integer PRIMARY KEY CHECK(ordinal>=0)','body jsonb NOT NULL']
   if(unique[key])columns.push("entity_id text GENERATED ALWAYS AS (body->>'id') STORED UNIQUE")
   const attrs=({
    slots:['room','status'],tickets:['status','version'],clocks:['status'],attempts:['version','revision'],
    enrollments:['student','revision'],balances:['origin','reserved','transit','destination'],
    orders:['state','status','totalMinor','sku'],holds:['state','totalMinor'],cards:['version'],
    trips:['driver','status'],periods:['org','units'],events:['org','source'],invoices:['org','totalMinor'],
    releases:['flag','revision'],runs:['status','version']
   })[key]||[]
   for(const field of attrs)columns.push('"'+field+'" '+types[field]+" GENERATED ALWAYS AS ((body->>'"+field+"')::"+types[field]+') STORED')
   if(key==='balances')columns.push('CHECK(origin>=reserved AND reserved>=0 AND transit>=0 AND destination>=0)')
   if(key==='events')columns.push('UNIQUE(org,source)')
   if(key==='runs')columns.push("trigger_key text GENERATED ALWAYS AS (body->>'trigger') STORED UNIQUE")
   await q('CREATE TABLE IF NOT EXISTS '+table+' ('+columns.join(',')+')')
   if(attrs.length)await q('CREATE INDEX IF NOT EXISTS "lookup_'+key+'" ON '+table+' ("'+attrs[0]+'")')
   if(initial){
    const rows=Array.isArray(seed[key])?source[key]:[source[key]]
    for(const [index,row] of rows.entries())await q('INSERT INTO '+table+'(ordinal,body) VALUES($1,$2)',[index,JSON.stringify(row)])
   }
  }
  await q('INSERT INTO schema_versions(version) VALUES(1),(2) ON CONFLICT DO NOTHING')
  await q('COMMIT')
 }catch(error){await q('ROLLBACK');throw error}
 }
 // One statement gives a consistent read across collections.
 const query=fields.map((key,i)=>'(SELECT jsonb_agg(body ORDER BY ordinal) FROM '+tables[i]+') AS "'+key+'"').join(',')
 async function read(lock){
  if(lock)await q('SELECT revision FROM service_lock FOR UPDATE')
  const row=(await q('SELECT '+query))[0]
  return Object.fromEntries(fields.map(k=>[k,Array.isArray(seed[k])?row[k]||[]:row[k]?.[0]]))
 }
 async function save(before,after){
  for(const [i,k] of fields.entries()){
   const rows=x=>Array.isArray(seed[k])?x[k]:[x[k]]
   const old=rows(before),next=rows(after)
   // Delete changed positions first so reordering cannot violate unique indexes.
   const changed=[]
   for(let j=0;j<Math.max(old.length,next.length);j++)
    if(JSON.stringify(old[j])!==JSON.stringify(next[j]))changed.push(j)
   if(!changed.length)continue
   await q('DELETE FROM '+tables[i]+' WHERE ordinal = ANY($1::integer[])',[changed])
   for(const j of changed)if(j<next.length)
    await q('INSERT INTO '+tables[i]+'(ordinal,body) VALUES($1,$2)',[j,JSON.stringify(next[j])])
  }
 }
 return {read,save}
}
