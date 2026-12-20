import {fork} from 'node:child_process'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {command,permitted,requireValue} from './access.js'
import {configuration,commandBudget} from './config.js'
import app from '../app/app.js'
import {portDefault,edges,workspace} from './settings.js'
const names=Object.keys(app.services)
const cfg=configuration({...process.env,PORT:process.env.PORT||portDefault},'01',names)
const allow=commandBudget()
const children=new Map()
const pending=new Map()
let stopping=false
function call(name,method,data){
 const child=children.get(name)
 requireValue(child?.connected,503,'Service unavailable')
 const id=randomUUID()
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{pending.delete(id);reject(Object.assign(Error('Service timeout'),{status:504}))},12000)
  pending.set(id,{child,resolve,reject,timer})
  child.send({id,method,data})
 })
}
function shutdown(code){
 if(stopping)return
 stopping=true
 server.close()
 for(const child of children.values())if(child.connected)child.disconnect()
 process.exitCode=code
 setTimeout(()=>process.exit(code),12000).unref()
}
for(const signal of ['SIGINT','SIGTERM','disconnect'])process.on(signal,()=>shutdown(0))
const assets=new Map([['/',['core/index.html','text/html']],['/app.js',['dist/app.js','text/javascript']],['/style.css',['core/style.css','text/css']]])
const server=createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
 const trace=randomUUID(),start=Date.now()
 res.setHeader('X-Request-ID',trace)
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 res.on('finish',()=>{if(req.method==='POST'||res.statusCode>=400)console.log(JSON.stringify({trace,status:res.statusCode,ms:Date.now()-start}))})
 function json(data,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 try{
  const origin=process.env.LAB_ORIGIN||'http://127.0.0.1:'+cfg.port
  requireValue(req.headers.host===new URL(origin).host||req.headers.host==='127.0.0.1:'+cfg.port,403,'Unknown host')
  requireValue(!req.headers.origin||req.headers.origin===origin,403,'Origin denied')
  requireValue(['GET','POST'].includes(req.method),405,'Invalid method')
  if(req.method==='GET'&&assets.has(req.url)){
   const [path,type]=assets.get(req.url)
   res.setHeader('Content-Type',type+'; charset=utf-8')
   return res.end(readFileSync(path))
  }
  if(['/favicon.ico','/ready','/live','/metrics'].includes(req.url))requireValue(req.method==='GET',405,'Use GET')
  if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
  if(req.url==='/live')return json({live:true})
  if(req.url==='/ready'){
   const rows=await Promise.all(names.map(n=>call(n,'stats')))
   return json({ready:true,degraded:rows.some(x=>x.failed)})
  }
  const user=cfg.login(req.headers.authorization)
  if(req.url==='/metrics'){
   requireValue(user.role==='admin',403,'Admin required')
   return json(Object.fromEntries(await Promise.all(names.map(async n=>[n,await call(n,'stats')]))))
  }
  const [,version,name,op,extra]=req.url.split('/')
  const legacy=req.url==='/api'
  requireValue(legacy||version==='v1'&&names.includes(name)&&extra===undefined,404,'Unknown service')
  if(req.method==='GET'){
   if(!legacy){requireValue(!op,405,'Use POST');return json(await call(name,'read',user))}
   const services=Object.fromEntries(await Promise.all(names.map(async n=>[n,await call(n,'read',user)])))
   return json({user,title:app.title,forms:[...app.forms,...app.tools].filter(f=>permitted(user,f[1],f[0])),services})
  }
  requireValue(allow(user.name),429,'Command limit reached')
  requireValue(req.headers['content-type']?.split(';')[0]==='application/json',415,'Use JSON')
  req.setEncoding('utf8')
  let raw=''
  for await(const chunk of req){raw+=chunk;requireValue(Buffer.byteLength(raw)<=64000,413,'Payload too large')}
  let body
  try{body=JSON.parse(raw)}catch{requireValue(false,400,'Malformed JSON')}
  const input=legacy?body:{to:name,op,args:body}
  const validated=command(app,user,input,req.headers['idempotency-key'])
  return json(await call(input.to,'command',{...validated,principal:user}))
 }catch(e){json({error:e.status&&e.status<500?e.message:'Service unavailable',trace},e.status||500)}
})
const starts=names.map(name=>new Promise(resolve=>{
 const child=fork(new URL('./worker.js',import.meta.url),[name],{env:cfg.child(name)})
 children.set(name,child)
 child.on('exit',()=>{if(!stopping)shutdown(1)})
 child.on('message',packet=>{
  if(packet.ready)return resolve()
  const slot=pending.get(packet.id)
  if(!slot||slot.child!==child)return
  clearTimeout(slot.timer);pending.delete(packet.id)
  if(packet.error)slot.reject(Object.assign(Error(packet.error),{status:packet.status}))
  else slot.resolve(packet.value)
 })
}))
await Promise.all(starts)
for(const source of names){
 let busy=false
 const timer=setInterval(async()=>{
  if(stopping){clearInterval(timer);return}
  if(busy)return
  busy=true
  try{
   const row=await call(source,'next')
   if(!row)return
   const {to,op,id,args}=row.message
   try{
    requireValue(edges[source].includes(to+'.'+op),403,'Invalid message route')
    await call(to,'event',{source,id:'event:'+source+':'+id,op,args,actor:'service:'+source})
    await call(source,'ack',row.seq)
   }catch{await call(source,'fail',row.seq);console.warn(JSON.stringify({source,seq:row.seq,attempt:row.attempts+1}))}
  }catch{if(!stopping)console.warn(JSON.stringify({source,event:'relay_unavailable'}))}
  finally{busy=false}
 },150)
}
server.listen(cfg.port,'127.0.0.1',()=>console.log('Ready http://127.0.0.1:'+cfg.port))
