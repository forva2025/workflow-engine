# Workflow engine

Start with the [repository README](../README.md).

Publish a comma-separated sequence and start it with a unique trigger. Approve after the task appears. A persisted deadline resumes the run and logs a simulated email. Use flaky as a step to fail the first attempt and exercise manual retry. Runs retain their original version. Cancellation stops future steps. No external email is sent.

## Service commands

- **designer** · `publish` — Publish sequence name, steps, seconds
- **orchestrator** · `start` — Trigger run version, subject, trigger
- **orchestrator** · `decide` — Review request id, decision
- **orchestrator** · `cancel` — Cancel run id
- **orchestrator** · `retry` — Retry failed step id

## Verification

Run `npm test` from this repository.


## Extended workflow

Create a conditional version and use an urgent subject for manual review. Other subjects proceed automatically. A parallel step enqueues a task and simulated mail, then joins by distinct branch key. After the timer a final notification is recorded. The parallel steps are logically independent but share one action worker. Inspect lists recorded effects and decisions. Cancelling does not recall already dispatched effects.

### Create conditional workflow

POST /v1/designer/branch

    {"name":"Expedite","contains":"urgent","seconds":"2"}

### Inspect run history

POST /v1/orchestrator/inspect

    {"id":"1"}

[Access, backup and recovery](OPERATIONS.md)

## Staging verification

Replay a duplicate branch result and confirm the join stays blocked until both keys complete. Review receipts before retrying. A cancelled run can still have effects already dispatched.

Run `npm run contract` to inspect field definitions and `npm run smoke` to verify the local service flow.

### Release gaps

Add a general graph editor, worker leases, failed-branch recovery and durable crash replay tests.
