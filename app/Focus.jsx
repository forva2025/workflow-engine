import React from 'react'
export default function Focus({s,submit,forms}){
 const records=s.orchestrator.runs
 const allowed=forms.some(f=>f[0]==="orchestrator"&&f[1]==="inspect")
 return <article className="focus">
  <h2>Run inspector</h2>
  {!records.length&&<p>Publish a sequence and trigger a run to inspect it here.</p>}
  {records.slice(-6).reverse().map((r,i)=><div className="focusRow" key={i}>
   <div><strong>{r.subject}</strong><div>{r.status+" · "+r.step}</div></div>
   {allowed&&(true)&&<button onClick={()=>submit({to:'orchestrator',op:'inspect',args:{id:r.id}})}>Show history</button>}
  </div>)}
 </article>
}
