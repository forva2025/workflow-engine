import {check,find,qty} from '../core/db.js'
export default {seed:{receipts:[],tasks:[],mockMail:[]},actions:{
 execute(s,a,e){
  const ok=a.kind!=='flaky'||a.attempt>1
  if(ok&&!s.receipts.some(r=>r.key===a.key)){
   s.receipts.push({key:a.key});(a.kind==='mail'?s.mockMail:s.tasks).push(a)
  }
  e('orchestrator','result',{...a,ok})
 }
}}
