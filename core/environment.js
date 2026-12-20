import {fork} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import {portDefault} from './settings.js'
export async function withDemo(run){
 const port=portDefault+11000
 const url='http://127.0.0.1:'+port
 const child=fork('core/start.js',[],{env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('LAB_')&&!k.startsWith('PG'))),NODE_ENV:'test',LAB_EPHEMERAL:'yes',PORT:port}})
 try{
  for(let i=0;i<180;i++){
   await pause(500)
   if(child.exitCode!==null)throw Error('Startup failed')
   if(await fetch(url+'/ready').then(r=>r.ok).catch(()=>false))return await run(url)
  }
  throw Error('Startup timeout')
 }finally{
  if(child.connected){child.disconnect();await once(child,'exit')}
 }
}
