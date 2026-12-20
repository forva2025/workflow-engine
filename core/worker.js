import {database} from './db.js'
import {project,workspace} from './settings.js'
import {projectView} from '../app/policy.js'
const name=process.argv[2]
if(!process.send||!project.services.includes(name))throw Error('A worker requires its parent IPC channel')
const spec=(await import('../app/'+name+'.js')).default
let db
try{db=await database(project.id+'_'+workspace+'_'+name,spec.seed,false,name)}
catch(e){console.error(JSON.stringify({service:name,event:'database_startup_failed',code:e.code||'configuration'}));process.exit(1)}
const handlers={
 read:async user=>{
  const s=await db.read()
  return projectView(name,spec.view?spec.view(s):s,user)
 },
 command:cmd=>db.execute(spec,cmd),
 event:cmd=>db.deliver(spec,cmd.source,cmd),
 next:db.next,ack:db.ack,fail:db.fail,stats:db.stats
}
process.on('message',async({id,method,data})=>{
 try{
  if(!Object.hasOwn(handlers,method))throw Error('Unknown IPC method')
  const value=await handlers[method](data)
  if(process.connected)process.send({id,value:value??null})
 }catch(e){
  if(process.connected)process.send({id,error:e.status?e.message:'Service unavailable',status:e.status||500})
 }
})
const timer=spec.actions.tick?setInterval(()=>db.tick(spec).catch(()=>console.error(JSON.stringify({service:name,event:'tick_failed'}))),2000):null
process.on('disconnect',async()=>{clearInterval(timer);await db.close();process.exit()})
process.send({ready:true})
