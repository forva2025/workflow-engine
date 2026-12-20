import React from 'react'
import {metrics,description,accent} from './brand.js'
export default function Summary({s}){
 return <div className="summary">{metrics.map(({name,path},i)=>{
 const [service,table]=path.split('.')
 return <section key={name} style={{borderTopColor:accent}}>
  <span>{name}</span><strong>{s[service][table].length}</strong>
 </section>
 })}</div>
}
