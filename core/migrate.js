import {Client} from 'pg'
import {records} from './records.js'
import {project,workspace} from './settings.js'
if(workspace==='demo'||Object.keys(process.env).some(k=>k.startsWith('LAB_PG_')))throw Error('Set LAB_WORKSPACE and remove runtime URLs before migration')
const keys=project.services.map(n=>'LAB_MIGRATE_'+n.toUpperCase())
if(!keys.every(k=>process.env[k]))throw Error('Supply all migration URLs separately from runtime')
for(const [index,name] of project.services.entries()){
 const client=new Client({connectionString:process.env[keys[index]],connectionTimeoutMillis:10000})
 try{
  await client.connect()
  const {default:spec}=await import('../app/'+name+'.js')
  const q=async(sql,values)=>(await client.query(sql,values)).rows
  await records(q,spec.seed,true,project.id+'_'+workspace+'_'+name)
  console.log('Migrated',name)
 }catch{console.error('Migration failed for',name);process.exitCode=1;break}
 finally{await client.end()}
}
