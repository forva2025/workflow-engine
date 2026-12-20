import React,{useState} from 'react'
function Dashboard({s,submit}){
return <><h2>Execution paths</h2>{s.orchestrator.runs.map(r=><article key={r.id}><small>Run {r.id} · {r.status}</small><h3>{r.subject}</h3>
{s.orchestrator.versions.find(v=>v.id===r.version).steps.map((step,i)=><span key={i} style={{background:i===r.index?'#ffe09c':'#e5f4eb',padding:6,display:'inline-block'}}>{i<r.index?'✓ ':''}{step} → </span>)}
{r.status==='waiting'&&<p><button onClick={()=>submit({to:'orchestrator',op:'decide',args:{id:r.id,decision:'approve'}})}>Approve step</button></p>}</article>)}</>
}

export default function View({s,submit}){return <><article><h2>Decision trail</h2><p>Matching subjects require review. Both task and mail must finish before the timer starts.</p>{s.orchestrator.history.slice(-12).map((h,i)=><p key={i}>Run {h.id} · {h.decision||h.key} {h.ok===false?'failed':''}</p>)}</article><Dashboard s={s} submit={submit}/></>}
