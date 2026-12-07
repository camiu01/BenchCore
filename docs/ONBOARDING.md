<!-- @file ONBOARDING.md @brief Private one-time first-administrator setup and CLI recovery. -->

# First administrator setup

[← README](../README.md) · [Docs index](README.md)

Setup is optional and disabled by default. It creates one administrator, not a
database, storage bucket or deployment. Configure PostgreSQL, trusted origins,
HTTPS and `MEDIA_STORAGE` privately first. Apply every reviewed migration,
including `0009_handy_oracle.sql`, before starting the candidate.

## Enable a new installation

1. On a private operator terminal, generate a random token and its digest:

   ```sh
   node --input-type=module -e 'import { randomBytes, createHash } from "node:crypto"; const token = randomBytes(32).toString("hex"); console.log("Private token:", token); console.log("BOOTSTRAP_TOKEN_HASH=" + createHash("sha256").update(token).digest("hex"));'
   ```

2. Save the **digest only** as `BOOTSTRAP_TOKEN_HASH` in the protected API
   environment. Restart the API. For unified Node this is the same environment
   as the application. Never put the plaintext token in a URL, source, CI log
   or chat. Do not record the terminal; use a private channel for the operator.
3. Open `/setup` over HTTPS. Supply the original 64-character lowercase hex
   token, administrator identity, password and matching confirmation. The form
   cannot change storage credentials.
4. A successful claim redirects to login without automatically signing in.
   Sign in and verify the workbench, then remove `BOOTSTRAP_TOKEN_HASH` and
   restart. Protect the password through your normal password manager.

The digest must be SHA-256 of the UTF-8 token string, not of its decoded bytes.
An unset variable disables setup; an empty or malformed assignment fails
configuration rather than enabling a default credential.

## Permanent closure and failures

`GET /api/setup` returns `{ "available": true }` only while enabled and eligible.
An existing administrator, even an inactive one, hides setup. A successful
transaction creates a permanent installation marker and its audit event.
Removing or disabling administrators never reopens a completed installation.
Setup and its API use masked 404 responses when closed.

The PostgreSQL claim serializes competing requests and commits the administrator,
marker and audit together. A failed transaction leaves no partial claim. Invalid
credentials and collisions do not consume the credential; retries remain
subject to rate limits. Keep the token private until successful closure.
Setup responses are non-cacheable; the page is noindex and sends no cross-origin referrer.
Submitted secrets are not returned in HTML or error messages.

If setup is unavailable, inspect configuration and migrations privately. Never
delete installation state or existing accounts to reopen it. Use private-stdin
`user:create`, `user:password` or `user:totp:reset` for operator recovery.
See [Operations](OPERATIONS.md#bootstrap-and-configuration) and the bundled
deployment guide. In an extracted bundle, use `npm run user:create`;
in a source checkout, use `pnpm user:create`.

## Operator diagnostics

An administrator session can request `GET /api/admin/diagnostics`. Its allowlisted
response contains database/storage status and latency plus process RSS and heap
bytes. There are no credentials, paths, provider exceptions or external telemetry.
No new dashboard is required; use an authenticated same-origin client.

Snapshots are requested on demand, coalesced and cached for two seconds.
Each probe has a two-second response deadline and at most one outstanding
operation per dependency. A stuck provider cannot create an unbounded queue.
Local storage checks its directory; database storage checks metadata readability;
R2 lists at most one managed object. These probes establish **read availability
only**, not write permission, integrity, backup readiness or provider performance.
An uncreated local directory can report unavailable until storage is provisioned.
HTTP 200 contains the dependency statuses; it is not itself a readiness verdict.
Unconfigured diagnostics return 503. Public health probes disclose no diagnostics.
