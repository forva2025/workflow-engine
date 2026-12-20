import {rm} from 'node:fs/promises'
// Browser integration test. Use only a fresh throwaway Chrome profile and a synthetic local server.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {withDemo} from './environment.js'
import {steps,verify} from '../app/journey.js'
import app from '../app/app.js'
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'
assert.ok(existsSync(chrome),'Set CHROME_PATH to an existing Chromium executable')
async function until(fn,label,timeout=20000){
 const end=Date.now()+timeout
 while(Date.now()<end){
  if(await fn())return
  await pause(150)
 }
 throw Error('Timed out waiting for '+label)
}
await withDemo(async url=>{
 const profile=mkdtempSync(join(tmpdir(),'journey-'))
 const browser=spawn(chrome,['--headless=new','--user-data-dir='+profile,'--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--window-size=1440,1100','about:blank'],{stdio:'ignore',windowsHide:true})
 let socket,serial=0,call
 const pending=new Map()
 try{
  const file=join(profile,'DevToolsActivePort')
  await until(()=>existsSync(file),'isolated test browser',30000)
  const port=Number(readFileSync(file,'utf8').split('\n')[0])
  const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
  const page=pages.find(x=>x.type==='page'&&x.url==='about:blank')
  assert.ok(page)
  socket=new WebSocket(page.webSocketDebuggerUrl)
  await once(socket,'open')
  socket.onmessage=({data})=>{
   const msg=JSON.parse(data),slot=pending.get(msg.id)
   if(!slot)return
   pending.delete(msg.id);clearTimeout(slot.timer)
   if(msg.error)slot.reject(Error(msg.error.message));else slot.resolve(msg.result)
  }
  call=(method,params={})=>new Promise((resolve,reject)=>{
   const id=++serial
   const timer=setTimeout(()=>reject(Error('No response '+method)),20000)
   pending.set(id,{timer,resolve,reject})
   socket.send(JSON.stringify({id,method,params}))
  })
  const evaluate=async expression=>{
   const value=await call('Runtime.evaluate',{expression,returnByValue:true})
   if(value.exceptionDetails)throw Error(value.exceptionDetails.text)
   return value.result.value
  }
  const setSize=(width,height)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
  await setSize(1440,1120)
  await call('Page.navigate',{url})
  await until(()=>evaluate("!!document.querySelector('form[data-op]')"),'React dashboard')
  const text=()=>evaluate("document.querySelector('output')?.innerText")
  const state=async()=>(await (await fetch(url+'/api')).json()).services
  for(const [op,wait=700] of steps){
   const selector='form[data-op="'+op+'"] button'
   const btn=JSON.stringify(selector)
   await until(()=>evaluate("document.querySelector("+btn+")?.matches(':enabled')"),op)
   const coords=await evaluate("(()=>{const el=document.querySelector("+btn+");el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()")
   for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,...coords,button:'left',clickCount:1})
   await pause(wait)
   await until(()=>evaluate("document.querySelector("+btn+")?.matches(':enabled')"),op+' saved')
   console.log('UI',op,await text())
  }
  await until(async()=>verify(await state()),'persisted workflow')
  await pause(1900)
  await call('Page.reload',{ignoreCache:true})
  await until(()=>evaluate("!!document.querySelector('form[data-op]')"),'saved dashboard on reload')
  assert.ok(verify(await state()))
  assert.equal(await evaluate('document.querySelector("h1").textContent'),app.title)
  mkdirSync('docs/screenshots',{recursive:true})
  for(const [name,width,height] of [['dashboard',1440,1120],['mobile',412,915]]){
   await setSize(width,height)
   await evaluate('window.scrollTo(0,0)')
   await pause(350)
   const overflow=await evaluate('document.documentElement.scrollWidth-innerWidth')
   assert.ok(overflow<=2,'horizontal overflow: '+overflow)
   const {data}=await call('Page.captureScreenshot',{format:'png',fromSurface:true})
   const bytes=Buffer.from(data,'base64')
   assert.ok(bytes.length>10000)
   writeFileSync(resolve('docs/screenshots/'+name+'.png'),bytes)
  }
  console.log('PASS browser',app.title,'desktop + mobile')
 }finally{
  if(socket?.readyState===1){socket.send(JSON.stringify({id:++serial,method:'Browser.close'}));await pause(500)}
  socket?.close()
  if(browser.exitCode===null)await Promise.race([once(browser,'exit'),pause(10000,undefined,{ref:false})])
  if(browser.exitCode===null)browser.kill()
  assert.equal(resolve(profile),profile)
  assert.ok(profile.startsWith(join(tmpdir(),'journey-')))
  await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:250})
 }
})
