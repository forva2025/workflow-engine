# Local verification · Workflow engine

Windows, Node.js 26.15.1, npm 11.21.3, React 19.3.1, PGlite 0.6.3 and installed Google Chrome. Commands ran from this repository with synthetic local data. No managed or standalone PostgreSQL server was used. These are captured summaries of successful runs, with trace IDs and incidental output omitted.

Chrome held its temporary profile after the initial interaction. The final browser test repeated the journey and exited cleanly.

## npm.cmd run build

Exit 0 · 2026-12-20T08:48:36.611Z

    Done in 3237ms

## npm.cmd test

Exit 0 · 2026-12-20T08:49:41.407Z

    ✔ duplicate effects, version pinning and durable timer (5.0783ms)
    ✔ manual retry and late approval after cancellation (40.5369ms)
    ✔ conditional review and fork join tolerate duplicated results (3.0747ms)
    ✔ workers require IPC and relay routes are private (514.2081ms)
    ✔ external database settings cannot start a demo (1.6653ms)
    ✔ service connection scopes reject shared databases (8.8085ms)
    ✔ command limits reset and isolate principals (0.5504ms)
    ✔ workflow-engine contract maps public commands to actual handlers (11.1213ms)
    ✔ migrate legacy rows once, preserve history and enforce balance constraints (14941.4714ms)
    ✔ malformed event and changed rows roll back together (5089.658ms)
    ✔ token expiry, audience, revocation and private child environment (8.9267ms)
    ✔ runtime runs no DDL and refuses a different workspace binding (5894.69ms)
    ✔ PostgreSQL rollback, duplicate delivery and outbox acknowledgement (9009.9689ms)
    ✔ React dashboard workflow-engine (526.7934ms)
    ℹ tests 14
    ℹ suites 0
    ℹ pass 14
    ℹ fail 0
    ℹ cancelled 0
    ℹ skipped 0
    ℹ todo 0
    ℹ duration_ms 44304.088

## npm.cmd run test:protected

Exit 0 · 2026-12-20T08:49:57.964Z

    PASS workflow_engine 8 concurrent requests, scope, role, conflict, ownership and private operation

## npm.cmd run smoke

Exit 0 · 2026-12-20T08:52:03.223Z

    PASS Workflow engine branch

## npm.cmd run test:browser

Exit 0 · 2026-12-20T08:49:21.790Z

    UI publish Saved
    UI start Saved
    UI decide Saved
    PASS browser Workflow engine desktop + mobile

## Captured screenshots

- dashboard.png · 66896 bytes · SHA-256 4d7e76fb5bf795828389af93b795941b2ea24d77b783d61afd2110d3d26ff9a4
- mobile.png · 43213 bytes · SHA-256 1c06f68c8e3771c68dda2198c77ea8b467865102e592829f41b32df86dfffa1a

The browser test used a fresh profile at two viewport sizes, submitted sample commands, checked API state and reloaded the page before capture. It does not cover all paths, assistive devices or physical mobile browsers. External database permissions, backups, TLS, crash recovery and public hosting remain unverified.
