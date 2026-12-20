import designer from './designer.js'
import orchestrator from './orchestrator.js'
import actions from './actions.js'
export default {title:"Workflow engine",services:{designer,orchestrator,actions},tools:[
  [
    "designer",
    "branch",
    "Create conditional workflow",
    {
      "name": "Expedite",
      "contains": "urgent",
      "seconds": "2"
    }
  ],
  [
    "orchestrator",
    "inspect",
    "Inspect run history",
    {
      "id": "1"
    }
  ]
],forms:[
  [
    "designer",
    "publish",
    "Publish sequence",
    {
      "name": "Onboarding",
      "steps": "task,approval,delay,mail",
      "seconds": "3"
    }
  ],
  [
    "orchestrator",
    "start",
    "Trigger run",
    {
      "version": "1",
      "subject": "Prepare demo account",
      "trigger": "event-A"
    }
  ],
  [
    "orchestrator",
    "decide",
    "Review request",
    {
      "id": "1",
      "decision": [
        "approve",
        "reject"
      ]
    }
  ],
  [
    "orchestrator",
    "cancel",
    "Cancel run",
    {
      "id": "1"
    }
  ],
  [
    "orchestrator",
    "retry",
    "Retry failed step",
    {
      "id": "1"
    }
  ]
]}
