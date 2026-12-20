# Workflow engine staging rehearsal

This is a preparation guide. No server, address, database or TLS certificate has been provisioned.

1. Obtain approval for a Linux staging host, a dedicated hostname, DNS and TLS management, service account, backups and three PostgreSQL databases. Reserve loopback port 4200. Keep the host private until acceptance checks pass.
2. Prepare a reviewed build with Node 26 and npm 11 on the target platform. Restore the lockfile in an approved build environment, run `npm run build`, `npm test` and `npm run smoke`. Include the Linux runtime dependencies, app, core, package metadata and dist/app.js in the artifact. Run from `/opt/workflow-engine`. Do not transfer workstation node_modules, .data, logs or local settings.
3. Use the [database procedure](../docs/OPERATIONS.md) with a separate migration job. Record backup identifiers and run `npm run migrate` once for the intended workspace before starting workers. Keep migration URLs out of the gateway.
4. Review [runtime settings](runtime.example) with the owner. Supply actual settings outside Git through the host secret store at `/etc/workflow-engine/runtime.env`. Set LAB_ORIGIN to the exact approved HTTPS origin. Confirm the Node executable path and dedicated user in the [service template](workflow-engine.service). The gateway must fork its three workers on the same host.
5. Review [the reverse proxy fragment](proxy.conf.example) inside the HTTPS virtual host for that origin. Configure certificates, host filtering, log redaction, request limits and network controls separately. Forward the original host and origin. Never expose a local unauthenticated demo to the internet.
6. Before enabling traffic, verify GET /live, GET /ready with degraded false, sign-in, and the [project scenario](../README.md#reproduce-the-screenshots) with synthetic data and appropriate test roles. Protected identities can override sample actor fields. Confirm saved state and event delivery after a restart. Monitor memory, latency, error rates, pending messages and failed deliveries.
7. For rollback, stop new requests and drain work. Preserve the current state for diagnosis. Revert to a compatible artifact or restore all three stores from a coordinated backup before restarting. Repeat readiness and workflow checks. Do not mix incompatible receipt formats or assume a reverse migration exists.

## Sharing a test session

The service template targets an authenticated staging installation. A public test site would also need a session broker, time-limited isolated visitor data, quotas, automatic reset, abuse controls and a tested cleanup process. These components are not included. Do not publish a shared admin token or enable anonymous access on this host.
