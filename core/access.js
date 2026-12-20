import {bind,roles} from '../app/policy.js'
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto'
export function requireValue(ok,status,message){
 if(!ok)throw Object.assign(new Error(message),{status})
}

export function access(env){
 const workspace=env.LAB_WORKSPACE

 const protectedMode=(!!workspace&&workspace!=='demo')||env.NODE_ENV==='production'||env.LAB_AUTH==='required'||!!env.LAB_IDENTITIES
 const identities=JSON.parse(env.LAB_IDENTITIES||'[]')
 if(!Array.isArray(identities)||protectedMode&&!identities.length)throw Error('Protected mode requires LAB_IDENTITIES')
 if(protectedMode&&(!workspace||workspace==='demo'))throw Error('Set a private LAB_WORKSPACE')
 const digests=new Set(),names=new Set()
 for(const row of identities){
  if(!row||typeof row.workspace!=='string'||typeof row.expiresAt!=='string'||row.validFrom!==undefined&&!Number.isFinite(Date.parse(row.validFrom))||!row.workspace||!Number.isFinite(Date.parse(row.expiresAt))||typeof row.name!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(row.name)||!['admin','operator','viewer'].includes(row.role)||
    !/^[a-f0-9]{64}$/.test(row.digest)||digests.has(row.digest)||names.has(row.name))throw Error('Invalid identity configuration')
  digests.add(row.digest);names.add(row.name)
 }
 return header=>{
  if(!protectedMode)return {name:'demo',role:'admin',workspace:'demo',demo:true}
  requireValue(typeof header==='string'&&/^Bearer [!-~]{32,256}$/.test(header),401,'Sign in required')
  const digest=createHash('sha256').update(header.slice(7)).digest()
  const match=identities.find(r=>timingSafeEqual(Buffer.from(r.digest,'hex'),digest))
  requireValue(match&&match.workspace===workspace&&!match.revoked&&Date.parse(match.expiresAt)>Date.now()&&(!match.validFrom||Date.parse(match.validFrom)<=Date.now()),401,'Sign in required')
  return {name:match.name,role:match.role,workspace,until:Date.parse(match.expiresAt),from:match.validFrom?Date.parse(match.validFrom):0}
 }
}
export function permitted(user,op,service){
 const minimum=roles[service+'.'+op]
 return !!minimum&&(user?.role==='admin'||user?.role==='operator'&&minimum==='operator')
}
export function command(app,user,cmd,key){
 requireValue(cmd&&typeof cmd==='object'&&Object.keys(cmd).every(k=>['to','op','args'].includes(k)),400,'Invalid envelope')
 const form=[...app.forms,...app.tools||[]].find(([target,op])=>cmd?.to===target&&cmd.op===op)
 requireValue(form,404,'Unknown command')
 requireValue(permitted(user,cmd.op,cmd.to),403,'Insufficient role')
 requireValue(cmd.args&&Object.getPrototypeOf(cmd.args)===Object.prototype&&Object.keys(cmd.args).every(k=>Object.hasOwn(form[3],k)),400,'Invalid arguments')
 const args={}
 for(const [field,value] of Object.entries(form[3])){
  const input=cmd.args[field]
  requireValue(typeof input==='string'&&input.trim()&&input.length<=3000&&!input.includes('\0')&&(!Array.isArray(value)||value.includes(input)),400,'Invalid '+field)
  args[field]=input.trim()
  if(!user.demo&&['author','reviewer','agent','gate','approver'].includes(field))args[field]=user.name
 }
 if(!user.demo&&cmd.op==='book'&&args.kind==='maintenance')requireValue(user.role==='admin',403,'Admin required')
 requireValue(key===undefined||/^[A-Za-z0-9_.-]{1,100}$/.test(key),400,'Invalid idempotency key')
 const value={to:cmd.to,actor:user.name,op:cmd.op,args,id:user.name+':'+cmd.op+':'+(key||randomUUID())}
 bind(value,user)
 return value
}
