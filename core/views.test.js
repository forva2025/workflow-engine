import test from 'node:test'
import assert from 'node:assert/strict'
import {transformSync} from 'esbuild'
import {renderToStaticMarkup} from 'react-dom/server'
import React from 'react'
import {readFileSync,readdirSync} from 'node:fs'
import {lab} from './test.js'
const dir='workflow-engine';test('React dashboard '+dir,async()=>{
 const base='../app/'
 const app=(await import(base+'app.js')).default
 const source=readFileSync('app/View.jsx','utf8')
 const js=transformSync(source,{loader:'jsx',format:'cjs'}).code
 const mod={exports:{}}
 new Function('module','require',js)(mod,()=>React)
 const focus={exports:{}}
 new Function('module','require',transformSync(readFileSync('app/Focus.jsx','utf8'),{loader:'jsx',format:'cjs'}).code)(focus,()=>React)
 const {state,act}=lab(app)
 function render(){
  const s=Object.fromEntries(Object.entries(app.services).map(([n,spec])=>[n,spec.view?spec.view(state[n]):state[n]]))
  assert.ok(renderToStaticMarkup(React.createElement(focus.exports.default,{s,forms:[...app.forms,...app.tools]})).length>20)
  assert.ok(renderToStaticMarkup(React.createElement(mod.exports.default,{s})).length>20)
 }
 render()
 for(const [to,op,,fields] of app.forms){
  if(['confirm','revoke','resolve','cancel','rollback','retry'].includes(op))continue
  act(to,op,Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Array.isArray(v)?v[0]:v])))
  render()
 }
})
