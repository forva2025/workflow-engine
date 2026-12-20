import {apply} from './db.js'
import {randomUUID} from 'node:crypto'
export function lab(app){
 const state=Object.fromEntries(Object.entries(app.services).map(([n,s])=>[n,structuredClone(s.seed)]))
 const queue=[]
 let now=Date.now()
 function run(to,op,args={}){
  const spec=app.services[to]
  const change=apply(spec,structuredClone(state[to]),{op,args,id:randomUUID()},now)
  state[to]=change.state
  queue.push(...change.out)
  return change.result
 }
 function drain(){
  let limit=100
  while(queue.length){if(!--limit)throw Error('Cycle');const e=queue.shift();run(e.to,e.op,e.args)}
 }
 function act(...args){const result=run(...args);drain();return result}
 function advance(ms){now+=ms;for(const [n,s] of Object.entries(app.services))if(s.actions.tick)act(n,'tick')}
 return {state,act,advance,run,drain,queue}
}
