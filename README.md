# Workflow engine

[![Local tests · 17 passed](docs/tests.svg)](docs/VERIFICATION.md) [![Demo · synthetic](docs/mode.svg)](docs/workflow.md) [![Release · prototype](docs/stage.svg)](#release-limitations)

Run approvals, delays and parallel tasks with a durable decision trail. Publish a versioned sequence or a conditional approval path. A run pins its version. Parallel steps join by branch key, delays persist a deadline, and duplicate action delivery reuses receipts. Mail is simulated locally.

## Features

- Publish a workflow version and start a run with a trigger identifier.
- Review an approval, inspect branches and follow delayed steps.
- Inspect run history and mock effects without sending real mail.

**[Open the local application](http://127.0.0.1:4200/)** after starting the gateway. A public demo has not been deployed. The local link works only on a machine running this checkout.

## Synthetic demo

A completed onboarding sequence, its decision history and execution path.

[![Workflow engine desktop · A completed onboarding sequence, its decision history and execution path.](docs/screenshots/dashboard.png)](docs/screenshots/dashboard.png)

<details>
<summary>Mobile layout at 412 × 915</summary>

![Workflow engine in a narrow Chrome viewport](docs/screenshots/mobile.png)

</details>

[Mobile preview](docs/screenshots/mobile.png) · [Workflow details](docs/workflow.md) · [OpenAPI 3.1](docs/openapi.json) · [Operations](docs/OPERATIONS.md) · [Verification evidence](docs/VERIFICATION.md)

The badges summarize a local run and are updated manually. There is no CI result implied. These screenshots are captures from the running React app with synthetic data. The desktop viewport is 1440 × 1120 and the mobile viewport is 412 × 915. Both were captured after a browser reload.

## Run locally

This repository is self-contained. Use Node.js 26 and npm 11. The workspace was tested on Windows with Node 26.15.1. The default backend runs embedded PostgreSQL using PGlite. No PostgreSQL daemon, Docker, API key or external service is needed for the local example.

For a fresh clone, first restore the lockfile using `npm ci --registry=https://registry.npmjs.org`. Skip restoration when the locked dependencies are already present. From the repository root run

```sh
npm run build
npm start
```

Wait for **Ready** and visit [127.0.0.1:4200](http://127.0.0.1:4200/). Stop with Ctrl+C. Use npm.cmd instead of npm if PowerShell blocks script wrappers. Rebuild after changing JSX. Set PORT to choose another loopback port and use that port in your URL. For an empty scratch session on Windows, set `$env:LAB_EPHEMERAL='yes'` before starting. Unset the variable to resume persistent storage. Keep demo mode local and use synthetic data only.

## Reproduce the screenshots

Start with empty scratch storage and the default sample values. The All tab shows the workflow dashboard. The named tabs reduce the visible actions to a service. Scroll to the action cards, submit the steps below in order and wait for each related record to appear.

1. **Publish sequence** in `designer` with `{"name":"Onboarding","steps":"task,approval,delay,mail","seconds":"3"}`
2. **Trigger run** in `orchestrator` with `{"version":"1","subject":"Prepare demo account","trigger":"event-A"}`
3. **Review request** in `orchestrator` with `{"id":"1","decision":"approve"}`

**Expected outcome** — A completed onboarding run with a task, approval, delay and recorded mock mail delivery. With existing records, use the IDs and current versions displayed in the tables. The [workflow guide](docs/workflow.md) describes alternate outcomes and edge cases.

## Architecture

This edition packages the original `10-workflows` project under [app](app). The designer, orchestrator and actions handlers retain their original business logic. The shared project selector has been replaced by a direct React import. The worker runtime, test utilities and storage code live in [core](core). No sibling checkout or parent workspace is required.

```text
React UI → Node HTTP gateway → private child IPC → three Node workers
designer → workflow_engine_<workspace>_designer
orchestrator → workflow_engine_<workspace>_orchestrator
actions → workflow_engine_<workspace>_actions
```

The gateway serves the React bundle, validates requests and projects the role-specific action catalog. Each worker imports its own domain code and opens one database. No worker listens on a TCP port. Commands run under a service lock in a transaction. Changes, audit records, deduplication receipts and outgoing events commit together. The parent forwards messages through allowlisted channels. The React client polls for updates and can retry an uncertain write with the same idempotency key.

| Worker | Owned collections | Outgoing operations |
|---|---|---|
| `designer` | versions | orchestrator.register |
| `orchestrator` | versions, runs, history | actions.execute |
| `actions` | receipts, tasks, mockMail | orchestrator.result |

- [Dashboard](app/View.jsx) and [task panel](app/Focus.jsx) contain project-specific controls. [React shell](core/ui.jsx) handles sign-in, validation feedback, service selection, retries and record filtering.
- [Application definition](app/app.js) declares the commands. [Policy](app/policy.js) implements ownership and response filtering. [Gateway](core/start.js) and [worker](core/worker.js) form the runtime.
- [SQL migration](core/migrations/001.sql), [domain tables](core/records.js) and [persistence adapter](core/db.js) implement durable records and message handling. Domain rows retain JSONB payloads and selected typed columns and constraints.

### Storage and delivery

Each worker has a separate store. The default PGlite data directory is `.data/` under the repository root. Ephemeral mode uses memory and loses changes at shutdown. Run a single gateway per data directory. The migration creates the inbox, outbox, service lock, audit and version tables. The record adapter builds a `domain_<collection>` table for each collection above, with ordered JSONB rows and selected generated columns. Version 2 binds a database to its project, workspace and service. Do not run the SQL file alone.

A worker processes writes sequentially. The gateway checks each sender for one queued message every 150 ms. A later projection may lag the command response. The three workers share the gateway lifecycle and cannot be deployed as separate network replicas. See [staging instructions](deploy/STAGING.md).

## API reference

Use GET /api for the combined dashboard, GET /v1/{service} for one projection or POST the documented command fields as JSON. The following request is for the local synthetic instance. It persists a write. For an uncertain write, repeat the same command and key with the same identity, workspace, role and input while access still applies. A changed payload can return HTTP 409. A role change can also invalidate a prior receipt. Check the stored state before issuing a new key.

```powershell
$body = '{"name":"Onboarding","steps":"task,approval,delay,mail","seconds":"3"}'
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:4200/v1/designer/publish' -ContentType 'application/json' -Headers @{'Idempotency-Key'='sample-001'} -Body $body
```

| Action | POST route | Minimum role | Input fields |
|---|---|---|---|
| Publish sequence | `/v1/designer/publish` | admin | name, steps, seconds |
| Trigger run | `/v1/orchestrator/start` | operator | version, subject, trigger |
| Review request | `/v1/orchestrator/decide` | operator | id, decision |
| Cancel run | `/v1/orchestrator/cancel` | operator | id |
| Retry failed step | `/v1/orchestrator/retry` | operator | id |
| Create conditional workflow | `/v1/designer/branch` | admin | name, contains, seconds |
| Inspect run history | `/v1/orchestrator/inspect` | operator | id |

Use string values for all fields. Select one value from each enum. The [contract](docs/openapi.json) gives accepted options. Additional ownership and state checks apply. A successful write can precede related records in other services. Inspect [operations](docs/OPERATIONS.md) for status codes and recovery.

## Access and configuration

An unconfigured local run gives a demo administrator access to fixtures. Protected mode requires a private LAB_WORKSPACE plus LAB_IDENTITIES. Use LAB_AUTH=required and the [configuration example](deploy/runtime.example) as a starting point. Never put live credentials in this repository.

- **Viewer** can read permitted projections and cannot issue commands.
- **Operator** can execute the business actions listed above subject to ownership.
- **Admin** can inspect the workspace, access metrics and perform privileged actions. Domain checks such as separate reviewers still apply.

Operators can inspect, decide, cancel and retry their own runs. Admins publish definitions and have workspace-wide oversight. Detailed mock effects are hidden from nonadmins.

Protected requests use Authorization with a bearer token. The server checks a configured digest, workspace, activation, expiry and revocation. Replace or revoke the entry and restart for rotation. The local tab keeps access only in memory. Each deployment serves a single workspace. Separate organizations need separate databases and deployment boundaries.

### External PostgreSQL

Use separate runtime and migrator identities. Only the local PGlite path was exercised here. The following keys are required in their respective processes. Do not set both groups together.

| Database suffix | Migration connection | Restricted runtime connection |
|---|---|---|
| designer | `LAB_MIGRATE_DESIGNER` | `LAB_PG_DESIGNER` |
| orchestrator | `LAB_MIGRATE_ORCHESTRATOR` | `LAB_PG_ORCHESTRATOR` |
| actions | `LAB_MIGRATE_ACTIONS` | `LAB_PG_ACTIONS` |

Follow the [migration and rollback procedure](docs/OPERATIONS.md). With only migration settings and LAB_WORKSPACE run `npm run migrate`. Then start the app with only restricted runtime credentials, matching workspace, LAB_ORIGIN, bearer identities and NODE_ENV=production. Verify ownership and grants before staging. The [Linux service template](deploy/workflow-engine.service) has not been deployed. Use an HTTPS reverse proxy on the same host. Do not publicly expose demo mode.

## Tests and operation

Run from the root with local demo defaults and unused test ports. The [local record](docs/VERIFICATION.md) distinguishes the latest build, unit and smoke checks from earlier browser evidence. The protected and browser commands below are optional additional checks.

```sh
npm run build
npm test
npm run test:protected
npm run smoke
npm run test:browser
node core/contracts.js
```

- The test suite exercises domain invariants, React rendering, private routes, token rules, migration behavior and transaction rollback.
- Protected HTTP testing uses temporary principals and races eight identical writes against `orchestrator/start`. It checks the expected count in `runs`, rejects a changed retry and exercises a different actor.
- Smoke testing starts all workers, calls the HTTP API and checks a project-specific final state. Browser testing clicks real forms, checks stored state and regenerates the previews. It needs an existing Chrome installation. Set CHROME_PATH when Chrome is outside the default Windows location. These two tests share port 15200, so run them sequentially. The protected scenario uses 16200.
- Monitor /live, /ready and admin-only /metrics. When a message is quarantined, investigate the receiver before replay. Back up the three databases together. Never use database files from a running embedded instance as a backup.

## Release limitations

The action worker handles a fixed catalog. No arbitrary code or external mail runs. Worker leasing, graph editing, independent approval policy and crash recovery during parallel execution require additional validation.

The current implementation reads complete collections and serializes service writes. Production PostgreSQL, privilege separation on a real server, TLS, disaster recovery, accessibility, multi-user workloads and crash recovery still require staging evidence. No remote service or public demo is configured.
