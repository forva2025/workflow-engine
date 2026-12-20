import {project,workspace,edges} from './settings.js'
import {requireValue} from './access.js'
import {authorize,roles} from '../app/policy.js'

export function identity(user){
 requireValue(user&&typeof user.name==='string'&&/^[\w-]{1,64}$/.test(user.name)&&
  ['admin','operator','viewer'].includes(user.role)&&user.workspace===workspace&&!user.revoked,403,'Invalid principal')
 if(user.demo){
  requireValue(workspace==='demo'&&user.role==='admin'&&user.name==='demo'&&!process.env.LAB_PROTECTED&&process.env.NODE_ENV!=='production',403,'Demo disabled')
 }else{
  requireValue(Number.isFinite(user.until)&&user.until>Date.now()&&(!user.from||user.from<=Date.now()),401,'Session expired')
 }
}
export function allowRead(service,user){
 identity(user)
 requireValue(project.services.includes(service),403,'Read denied')
}
export function publicAccess(service,state,cmd){
 const user=cmd.principal
 identity(user)
 const role=roles[service+'.'+cmd.op]
 requireValue(project.services.includes(service)&&role&&cmd.actor===user.name&&cmd.to===service&&
  (user.role==='admin'||user.role==='operator'&&role==='operator'),403,'Command denied')
 requireValue(typeof cmd.id==='string'&&cmd.id.startsWith(user.name+':'+cmd.op+':'),403,'Invalid receipt scope')
 authorize(state,cmd)
 return ['public',user.name,user.role,!!user.demo]
}
export function relayAccess(service,source,cmd){
 requireValue(project.services.includes(source)&&edges[source]?.includes(service+'.'+cmd.op)&&
  !cmd.principal&&cmd.actor==='service:'+source&&cmd.id.startsWith('event:'+source+':'),403,'Invalid relay source or destination')
 return ['relay',source]
}
