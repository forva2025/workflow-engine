import {access} from './access.js'
export function configuration(env,number,names){
 const login=access(env)
 if(env.LAB_AUTH&&!['demo','required'].includes(env.LAB_AUTH))throw Error('Invalid LAB_AUTH')
 const port=Number(env.PORT||4100+Number(number)*10)
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port')
 const urls=names.map(n=>env['LAB_PG_'+n.toUpperCase()])
 if(Object.keys(env).some(k=>k.startsWith('LAB_MIGRATE_')))throw Error('Remove migration credentials from runtime')
 if(urls.some(Boolean)&&(!env.LAB_IDENTITIES||!env.LAB_WORKSPACE))throw Error('External storage requires workspace authentication')
 if(env.NODE_ENV==='production'||urls.some(Boolean)){
  if(!urls.every(x=>x&&/^postgres(ql)?:\/\//.test(x)))throw Error('Provide one PostgreSQL connection URL per service')
  const databases=urls.map(raw=>{
   let url
   try{url=new URL(raw)}catch{throw Error('Invalid PostgreSQL connection URL')}
   if(url.pathname.length<2||!url.hostname)throw Error('Missing database name or host')
   return url.hostname+':'+(url.port||'5432')+decodeURIComponent(url.pathname)
  })
  if(new Set(databases).size!==names.length)throw Error('Services require distinct databases')
  if(env.LAB_EPHEMERAL==='yes')throw Error('Conflicting persistence settings')
 }
 if(env.NODE_ENV==='production'&&(!env.LAB_ORIGIN||!/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(env.LAB_ORIGIN)))
  throw Error('Set LAB_ORIGIN to the HTTPS operator origin')
 function child(name){
  const scoped={}
  for(const k of ['SystemRoot','SYSTEMROOT','TEMP','TMP','PATH','Path','HOME','USERPROFILE','NODE_ENV','LAB_EPHEMERAL','LAB_WORKSPACE','NODE_EXTRA_CA_CERTS'])
    if(env[k])scoped[k]=env[k]
  const url=urls[names.indexOf(name)]
  if(url)scoped.LAB_SERVICE_DB=url
  if(env.LAB_IDENTITIES)scoped.LAB_PROTECTED='yes'
  return scoped
 }
 return {login,child,port}
}
export function commandBudget(limit=120){
 const windows=new Map()
 return (name,now=Date.now())=>{
  let row=windows.get(name)
  if(!row||now>=row.reset){row={reset:now+60000,used:0};windows.set(name,row)}
  return ++row.used<=limit
 }
}
