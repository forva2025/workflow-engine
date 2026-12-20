import Focus from '../app/Focus.jsx'
import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import View from '../app/View.jsx'
import Summary from './detail.jsx'
import {accent,description} from './brand.js'
document.documentElement.style.setProperty('--brand',accent)
function Panel({form,submit}){
 const [to,op,label,fields]=form
 return <form data-op={op} onSubmit={e=>{e.preventDefault();submit({to,op,args:Object.fromEntries(new FormData(e.target))})}}>
 <small>{to}</small><h3>{label}</h3>
 {Object.entries(fields).map(([name,value])=><label key={name}>{name.replace(/[A-Z]/g,x=>' '+x.toLowerCase())}
 {Array.isArray(value)?<select name={name}>{value.map(v=><option key={v}>{v}</option>)}</select>:<input name={name} required defaultValue={value}/>}</label>)}
 <button>{label} →</button></form>
}
function Table({data}){
 const rows=Array.isArray(data)?data:[data]
 if(!rows.length)return <p>No entries yet</p>
 const cols=[...new Set(rows.flatMap(r=>Object.keys(r)))]
 return <div className="scroll"><table><thead><tr>{cols.map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{cols.map(k=><td key={k}>{typeof r[k]==='object'?JSON.stringify(r[k]):String(r[k]??'')}</td>)}</tr>)}</tbody></table></div>
}
let bearer=''
const headers=()=>bearer?{Authorization:'Bearer '+bearer}:{}
function App(){
 const [locked,lock]=useState(false)
 const [pending,busy]=useState(false)
 const [query,search]=useState('')
 const [app,set]=useState(),[msg,say]=useState(''),[tab,select]=useState('All')
 const [retry,remember]=useState(null)
 const generation=React.useRef(0)
 const refreshId=React.useRef(0)
 function signOut(){
  generation.current++
  bearer=''
  set(null);lock(true);busy(false);remember(null);select('All');search('');say('')
 }
 async function refresh(){
  const current=generation.current
  const serial=++refreshId.current
  try{
   const r=await fetch('/api',{headers:headers(),signal:AbortSignal.timeout(10000)})
   const data=await r.json()
   if(current!==generation.current||serial!==refreshId.current)return
   if(r.status===401){signOut();return}
   if(!r.ok)throw Error()
   set(data);lock(false)
   document.title=data.title+' · Project Lab'
   say(old=>old.startsWith('Service unavailable')?'':old)
  }catch{if(current===generation.current)say('Service unavailable. Retrying…')}
 }
 useEffect(()=>{
  let stopped=false,timer
  async function poll(){
   if(stopped)return
   if(!locked&&!document.hidden)await refresh()
   if(!stopped)timer=setTimeout(poll,1500)
  }
  poll()
  return ()=>{stopped=true;clearTimeout(timer)}
 },[locked])
 async function submit(cmd,key=crypto.randomUUID()){
  if(pending)return
  const current=generation.current
  busy(true)
  try{
   const r=await fetch('/api',{method:'POST',headers:{...headers(),'idempotency-key':key,'content-type':'application/json'},body:JSON.stringify(cmd),signal:AbortSignal.timeout(12000)})
   const result=await r.json()
   if(current!==generation.current)return
   if(r.status===401){signOut();return}
   if(r.status>=500)throw Error()
   remember(null)
   say(r.ok?String(result):result.error)
   await refresh()
   return r.ok
  }catch{
   if(current===generation.current){remember({cmd,key});say('Outcome unknown. Retry the original request with the same key.')}
   return false
  }finally{if(current===generation.current)busy(false)}
 }
 if(locked)return <form onSubmit={e=>{e.preventDefault();generation.current++;bearer=e.target.elements.token.value;e.target.reset();refresh()}}><h1>Operator sign-in</h1><label>Access token<input required type="password" name="token" autoComplete="off"/></label><button>Sign in</button><p>Use an assigned workspace token. Invalid tokens return to this screen.</p></form>
 if(!app)return <p>{msg||'Loading workspace…'}</p>
 const show=n=>tab==='All'||tab===n

 return <><header><small>{app.user.name} · {app.user.role} · {app.user.demo?'Local simulation':'Restricted access'}</small><h1>{app.title}</h1><p>{description}</p>
 <nav>{['All',...Object.keys(app.services)].map(n=><button key={n} aria-pressed={tab===n} onClick={()=>select(n)}>{n}</button>)}{!app.user.demo&&<button onClick={signOut}>Sign out</button>}</nav></header><Summary s={app.services}/>
 <output aria-live="polite">{msg||'Synthetic data · Live updates every 1.5 seconds'}{retry&&<button disabled={pending} onClick={()=>submit(retry.cmd,retry.key)}>Retry {retry.cmd.op}</button>}</output>
 {tab==='All'&&<fieldset disabled={pending||app.user.role==='viewer'}><Focus s={app.services} submit={submit} forms={app.forms}/><View s={app.services} submit={submit}/></fieldset>}
 <fieldset disabled={pending} className="grid">{app.forms.filter(f=>show(f[0])).map(f=><Panel key={f[0]+f[1]} form={f} submit={submit}/>)}</fieldset>
 <input type="search" placeholder="Filter records…" aria-label="Filter records" value={query} onChange={e=>search(e.target.value.toLowerCase())}/>
 {Object.entries(app.services).filter(([n])=>show(n)).map(([n,tables])=><section key={n}><h2>{n}</h2>{Object.entries(tables).map(([name,data])=><article key={name}><h3>{name}</h3><Table data={Array.isArray(data)&&query?data.filter(r=>JSON.stringify(r).toLowerCase().includes(query)):data}/></article>)}</section>)}</>
}
createRoot(document.querySelector('main')).render(<App/>)
