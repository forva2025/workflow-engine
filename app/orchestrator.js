import {check,find,qty} from '../core/db.js'
function dispatch(s,r,e,t){
 const v=find(s.versions,r.version),kind=v.steps[r.index]
 r.step=kind||'end'
 if(!kind){r.status='complete';return}
 if(kind==='condition'){
  const review=r.subject.toLowerCase().includes(v.contains.toLowerCase())
  s.history.push({id:r.id,decision:review?'review':'automatic',index:r.index})
  if(!review)r.index++
  return next(s,r,e,t)
 }
 if(kind==='parallel'){
  r.attempt++;r.status='joining';r.pending=['task','mail']
  for(const branch of r.pending)e('actions','execute',{id:r.id,key:r.id+'-'+r.index+'-'+branch,kind:branch,subject:r.subject,attempt:r.attempt})
  return
 }
 if(kind==='approval'){r.status='waiting';return}
 if(kind==='delay'){r.status='sleeping';r.until=t+v.seconds*1000;return}
 r.status='running';r.attempt++
 e('actions','execute',{id:r.id,key:r.id+'-'+r.index,subject:r.subject,kind,attempt:r.attempt})
}
function next(s,r,e,t){r.index++;r.attempt=0;dispatch(s,r,e,t)}
export default {seed:{versions:[],runs:[],history:[]},actions:{
 register(s,a){s.versions.push(a)},
 start(s,a,e,t){
  check(!s.runs.some(x=>x.trigger===a.trigger),'Trigger already processed')
  const r={...a,id:String(s.runs.length+1),index:0,attempt:0};s.runs.push(r);dispatch(s,r,e,t)
 },
 decide(s,a,e,t){const r=find(s.runs,a.id);check(r.status==='waiting');s.history.push({...a,index:r.index});if(a.decision==='approve')next(s,r,e,t);else r.status='rejected'},
 cancel(s,a){const r=find(s.runs,a.id);check(!['complete','rejected','cancelled'].includes(r.status));r.status='cancelled'},
 tick(s,a,e,t){for(const r of s.runs)if(r.status==='sleeping'&&r.until<=t)next(s,r,e,t)},
 inspect(s,a){
  find(s.runs,a.id)
  return s.history.filter(h=>h.id===a.id).map(h=>h.decision||(h.key+(h.ok?' ok':' failed'))).join(' → ')||'No recorded outcomes'
 },
 result(s,a,e,t){
  const r=find(s.runs,a.id)
  if(r.status==='joining'){
   const branch=r.pending.find(k=>a.key===r.id+'-'+r.index+'-'+k)
   if(!branch||a.attempt!==r.attempt)return
   s.history.push(a)
   if(!a.ok){r.status='failed';return}
   r.pending=r.pending.filter(k=>k!==branch)
   if(!r.pending.length)next(s,r,e,t)
   return
  }
  if(r.status!=='running'||a.key!==r.id+'-'+r.index||a.attempt!==r.attempt)return
  s.history.push(a);if(a.ok)next(s,r,e,t);else r.status='failed'
 },
 retry(s,a,e,t){const r=find(s.runs,a.id);check(r.status==='failed'&&r.attempt<3);dispatch(s,r,e,t)}
}}
