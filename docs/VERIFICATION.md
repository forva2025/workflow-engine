# Local verification · Workflow engine

## Latest local verification

The application code at `ef95fb97f408` passed 17 tests with synthetic data and PGlite. The following commands ran from this checkout using installed dependencies. No remote CI or staging system was used.

| Command | Exit | Finished UTC |
|---|---:|---|
| `npm.cmd run build` | 0 | 2026-12-20T09:23:50.330Z |
| `npm.cmd test` | 0 | 2026-12-20T09:24:18.844Z |
| `npm.cmd run smoke` | 0 | 2026-12-20T09:24:52.871Z |

## Earlier run and screenshot provenance

The following results are retained from the previous local run. The browser workflow was not repeated for this documentation update.

Windows with Node.js v26.15.1, existing dependencies, installed Chrome and synthetic fixtures. The tests use embedded PGlite. These runs do not verify standalone PostgreSQL or deployment. Times are UTC completion times. Selected result lines follow each command.

## npm.cmd run build

Exit 0 · 2026-12-20T09:14:27.081Z

    Done in 318ms

## npm.cmd test

Exit 0 · 2026-12-20T09:14:58.348Z

    ✔ duplicate effects, version pinning and durable timer (5.1671ms)
    ✔ manual retry and late approval after cancellation (1.2001ms)
    ✔ conditional review and fork join tolerate duplicated results (1.3402ms)
    ✔ workers require IPC and relay routes are private (278.4228ms)
    ✔ external database settings cannot start a demo (1.2488ms)
    ✔ service connection scopes reject shared databases (2.8992ms)
    ✔ command limits reset and isolate principals (0.4976ms)
    ✔ workflow-engine contract maps public commands to actual handlers (5.9768ms)
    ✔ migrate legacy rows once, preserve history and enforce balance constraints (4487.2732ms)
    ✔ malformed event and changed rows roll back together (3474.7634ms)
    ✔ stable key survives changed business state but not a different payload or caller (3911.2035ms)
    ✔ each protected retry authenticates again including revocation (4.4235ms)
    ✔ absent users, unknown routes, mismatched workspaces and fake relay sources fail closed (0.9735ms)
    ✔ token expiry, audience, revocation and private child environment (6.7533ms)
    ✔ runtime runs no DDL and refuses a different workspace binding (5349.9909ms)
    ✔ PostgreSQL rollback, duplicate delivery and outbox acknowledgement (7670.0848ms)
    ✔ React dashboard workflow-engine (215.7626ms)
    ℹ tests 17
    ℹ suites 0
    ℹ pass 17
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ todo 0
    ℹ duration_ms 29424.6819

## npm.cmd run smoke

Exit 0 · 2026-12-20T09:15:15.938Z

    PASS Workflow engine branch

## npm.cmd run test:browser

Exit 0 · 2026-12-20T09:15:39.764Z

    UI publish Saved
    UI start Saved
    UI decide Saved
    PASS browser Workflow engine desktop + mobile

## Captured screenshots

- dashboard.png · 66896 bytes · SHA-256 4d7e76fb5bf795828389af93b795941b2ea24d77b783d61afd2110d3d26ff9a4
- mobile.png · 43213 bytes · SHA-256 1c06f68c8e3771c68dda2198c77ea8b467865102e592829f41b32df86dfffa1a

The browser workflow checked saved state after reloading and horizontal overflow at 1440 × 1120 and 412 × 915. It covers selected actions in desktop Chrome with two viewport sizes.
