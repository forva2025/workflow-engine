export const portDefault=4200
export const project={
  "id": "workflow_engine",
  "race": 1,
  "collection": "runs",
  "base": 0,
  "denial": [
    "orchestrator",
    "cancel",
    {
      "id": "1"
    }
  ],
  "services": [
    "designer",
    "orchestrator",
    "actions"
  ],
  "delay": 500
}
export const edges={
  "actions": [
    "orchestrator.result"
  ],
  "designer": [
    "orchestrator.register"
  ],
  "orchestrator": [
    "actions.execute"
  ]
}
export const workspace=process.env.LAB_WORKSPACE||'demo'
if(!/^[a-z][a-z0-9_]{0,30}$/.test(workspace))throw Error('Invalid workspace')
