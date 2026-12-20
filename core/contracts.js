import {readdirSync} from 'node:fs'
import {permitted} from './access.js'
export function contract(app){
 const paths={}
 const status=Object.fromEntries(Object.entries({400:'Invalid fields',401:'Authentication required',403:'Forbidden',409:'Domain conflict or key mismatch',429:'Command limit',500:'Internal service error'}).map(([k,description])=>[k,{description}]))
 for(const service of Object.keys(app.services)){
  paths['/v1/'+service]={get:{summary:'Read '+service+' projection',responses:{200:{description:'Projected service state'},...status}}}
 }
 for(const [service,op,label,fields] of [...app.forms,...app.tools]){
  const properties={}
  for(const [name,value] of Object.entries(fields)){
   properties[name]={type:'string',minLength:1,maxLength:3000,...Array.isArray(value)?{enum:value}:{example:value}}
  }
  paths['/v1/'+service+'/'+op]={post:{
    operationId:service+'_'+op,summary:label,tags:[service],
    'x-minimum-role':permitted({role:'operator'},op,service)?'operator':'admin',
    parameters:[{in:'header',name:'Idempotency-Key',schema:{type:'string',pattern:'^[A-Za-z0-9_.-]{1,100}$'}}],
    requestBody:{required:true,content:{'application/json':{schema:{type:'object',additionalProperties:false,properties,required:Object.keys(fields)}}}},
    responses:{200:{description:'Command committed locally. Related service projections may still be pending.'},...status}
  }}
 }
 return {openapi:'3.1.0',info:{title:app.title,version:'1.0.0'},paths,
  components:{securitySchemes:{operator:{type:'http',scheme:'bearer'}}},security:[{operator:[]}]}
}
import app from '../app/app.js'
export async function projects(){return [{dir:'workflow-engine',app}]}
if(import.meta.main)console.log(JSON.stringify(contract(app),null,2))
