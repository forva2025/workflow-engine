import {check,find,qty} from '../core/db.js'
export default {seed:{versions:[]},actions:{
 branch(s,a,e){
  check(a.contains.length<=80&&qty(a.seconds)<=3600)
  const r={...a,id:String(s.versions.length+1),steps:['condition','approval','parallel','delay','mail']}
  s.versions.push(r);e('orchestrator','register',r)
 },
 publish(s,a,e){
  const steps=a.steps.split(',').map(x=>x.trim())
  check(steps.length<=30&&steps.every(x=>['approval','delay','task','mail','flaky','parallel'].includes(x)),'Allowed steps include task, approval, delay, mail and flaky')
  const r={...a,steps,seconds:Math.min(3600,qty(a.seconds)),id:String(s.versions.length+1)}
  s.versions.push(r);e('orchestrator','register',r)
 }
}}
