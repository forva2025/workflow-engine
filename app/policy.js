import {requireValue} from '../core/access.js'
const owners={cancel:['runs','createdBy'],inspect:['runs','createdBy'],retry:['runs','createdBy'],decide:['runs','createdBy']}
export function bind(cmd,user){
 if(user.demo)return
 if(cmd.op==='read')cmd.args.user=user.name
 if(["start"].includes(cmd.op))cmd.args.createdBy=user.name
}
export function authorize(state,cmd){
 const user=cmd.principal
 if(!user||user.role==='admin')return
 const rule=owners[cmd.op]
 if(!rule)return
 const [collection,field]=rule
 const record=state[collection].find(x=>x.id===cmd.args.id)
 const owner=record?.[field]
 const shared=false
 requireValue(record&&(owner===user.name||shared),403,'Resource access denied')
}
export function projectView(service,data,user){
 if(user.role==='admin')return data
 const own=(collection,key)=>{data[collection]=data[collection].filter(x=>x[key]===user.name)}
 if(service==='orchestrator'){own('runs','createdBy');data.history=data.history.filter(x=>data.runs.some(r=>r.id===x.id))}
 if(service==='actions'){data.tasks=[];data.mockMail=[];data.receipts=[]}
 return data
}
