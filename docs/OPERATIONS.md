# Operations and release checks

## Storage boundaries

Use one deployment per workspace. Each service needs a separate database, a runtime principal and a different migration principal. Never share a development database with a protected instance. This project assumes fresh databases. Back up any data before running migrations. This checkout does not copy production data, users, tokens, or any other app's storage.

Local development automatically initializes a separate PGlite instance in each service process. The default persistent store lives under .data and is ignored by Git. For an isolated scratch run, set LAB_EPHEMERAL=yes before startup. Removing the setting restores normal persistence. Do not run two processes against the same local database files.

### External PostgreSQL procedure

1. Before provisioning, review the database names and environment keys in the README. Choose one non-demo LAB_WORKSPACE containing lowercase ASCII letters, numbers or underscores, starting with a letter, at most 31 characters. Use the identical value in migration and runtime. Choose dedicated databases with an explicit search path and tested TLS certificate validation. No script creates databases or grants roles.
2. Stop writes. Take a consistent backup of all three databases and record the release commit. Run migrations from a separate administrative environment with only the three LAB_MIGRATE_ connection settings and the workspace. Never place secrets in a tracked file or shell command. Run `npm run migrate`. Failure in one database stops the sequence. Each service migration is transactional, but the group is not. Correct the issue and rerun before allowing traffic.
3. Version 1 installs the record collections, transactional outbox, inbox and audit tables. Version 2 records an identity binding to the service, project and workspace. Startup checks both the binding and version. The migrator can import a compatible legacy snapshot on initial setup. It does not convert multiple prior deployments or automatically provision privileges.
4. Have the database owner review runtime privileges independently. The worker needs connection and schema usage, SELECT on service_identity and schema_versions, SELECT and row locking on service_lock, SELECT/INSERT/DELETE on its domain tables, SELECT/INSERT on inbox, INSERT on command_audit, SELECT/INSERT/UPDATE/DELETE on outbox and sequence use for outbox IDs. No schema CREATE, object ownership, membership in owner roles, DDL or writes to the binding and version tables. Limit search path and database connectivity at the server. Role checks at startup are safeguards, not a complete permissions audit.
5. In a fresh runtime environment remove every LAB_MIGRATE_ setting. Supply the three LAB_PG_ URLs with distinct restricted principals. Set NODE_ENV=production, LAB_ORIGIN to an exact HTTPS origin without a trailing slash, LAB_AUTH=required, LAB_WORKSPACE and LAB_IDENTITIES. Check that the sample placeholders have all been replaced through a secret manager. The worker receives only its own application database URL. The parent is a trusted process and sees all three runtime URLs.
6. Check readiness and metrics. Use a controlled fixture to confirm a successful write, failed unauthorized write and an outbox delivery. Verify persistence after a scheduled restart. Verify that an owner connection and a mismatched workspace both fail in staging. External PostgreSQL and the deployment template have not been run on a real host here.

### Token handling

LAB_IDENTITIES is a JSON array of objects with name, role, workspace, digest and expiresAt. Optional validFrom sets an activation time. revoked=true denies access. Use a unique operator name and a different, high-entropy bearer secret for each person and installation. Only the 64-character lowercase SHA-256 digest belongs in the server's identity configuration. Use explicit UTC timestamps. These are static operator tokens, not passwords, refresh tokens or an OAuth implementation. Provisioning is outside the application.

Check the role table in the README. Expiry and workspace membership are evaluated on every authenticated request. To revoke a compromised token immediately in an environment using this design, block access at the proxy, remove or revoke the entry, restart the gateway and verify denial before restoring access. For rotation replace the digest and activation times through the deployment secret store, restart and confirm the old credential fails. There is no hot reload. Browser sign-out clears in-memory access and pending retry state but cannot revoke a copied token. Do not expose the demo operator interface to anonymous visitors.

## API and recovery

- GET /live shows process liveness. GET /ready queries all three workers and includes a degraded flag for quarantined messages. GET /metrics requires admin in protected mode and reports pending and failed counts.
- GET /api returns the session identity, visible forms and projections. GET /v1/{service} reads one projection. POST /v1/{service}/{operation} takes the JSON fields documented in the contract. POST /api also supports the dashboard's command envelope.
- Use a stable Idempotency-Key for retries. A key identifies one logical command per principal, operation and service database. Accepted characters are letters, digits, underscore, dot and hyphen, up to 100 characters. Changed input on a repeated key returns 409. A new key means a new operation. A 200 confirms local commit. Downstream projections may still lag.
- 400/404/415 indicate invalid arguments, an unknown route or content type. 401/403 require a valid token, matching origin and appropriate role or ownership. 409 signals a stale edit or business conflict. 429 signals a per-process command budget of 120 per identity per minute. For uncertain outcomes, reuse the original key and body via Retry. Do not repeatedly submit with new keys.
- The service lock serializes writes per database. Each mutation reads current records inside its transaction, checks ownership and commits records, receipt, audit and outgoing events together. Relay destinations are allowlisted by sender. A receiver deduplicates event IDs. The relay retries with exponential delay capped at 60 seconds, then quarantines after eight unsuccessful attempts. A quarantined event may be overtaken.
- Inspect logs by request ID, status and duration. No log aggregator or automatic alert delivery is included. When pending counts rise check the receiver, worker exit codes and database connectivity. When failures are quarantined, reconcile current business state before replay. Retain original IDs. A reviewed database recovery may clear failed_at, reset attempts and set available_at to the current time for a single sequence after resolving its cause. Never bulk-reset the queue or discard the inbox while retries are possible.

Read-only diagnostics for each database follow.

```sql
SELECT version, installed_at FROM schema_versions ORDER BY version;
SELECT identity FROM service_identity;
SELECT count(*) AS pending FROM outbox WHERE failed_at IS NULL;
SELECT seq, attempts, failed_at FROM outbox WHERE failed_at IS NOT NULL;
SELECT operation, count(*) FROM command_audit GROUP BY operation;
```

Run diagnostics using a separately authorized account when runtime permissions exclude audit reads.

## Deployment and rollback

The unit in deploy/ assumes an existing nonprivileged Linux service account, a read-only build at the documented WorkingDirectory, Node at /usr/bin/node and an external EnvironmentFile. It is a template. Review host paths and resource limits. The gateway binds IPv4 loopback. Use a same-host TLS reverse proxy that preserves Host, Origin and Authorization, never logs credentials and limits request rates before authentication. Do not forward public traffic to an unauthenticated demo. There are no child HTTP ports. IPC protects service routing, but a host compromise or shared OS account is outside its guarantees.

To upgrade, drain the queue, stop the process group and preserve all three stores together. Use a managed PostgreSQL backup or an offline copy of the complete closed PGlite directories. Test restoring to an isolated environment. Roll back binary and databases together if the release cannot read the new schema. Reconcile late actions before reopening writes. An old snapshot is not a current backup.

Before real use set retention and deletion policies, load-test writes and large projections, validate browser accessibility, run database restore and worker-crash drills and independently review authorization. Current reads materialize whole collections, the relay is single-parent, and worker loss exits the app for supervisor restart.
