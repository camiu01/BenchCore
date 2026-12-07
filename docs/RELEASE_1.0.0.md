<!-- @file RELEASE_1.0.0.md @brief Local release-candidate evidence and outstanding stable-release gates. -->

# Preparing 1.0.0

[← README](../README.md) · [Docs index](README.md)

The workspace targets **1.0.0-rc.1**, not a published stable release.
No tag, push, deployment, release or real email delivery is part of this work.
This record supersedes the older [0.9.0 checkpoint](RELEASE_0.9.0.md);
historical unrun checks there are not the current recovery status.

## Candidate scope

- One-time operator-authorized administrator setup with a permanent, transactional
  completion marker, audited creation, masked closure and private-stdin recovery.
- Administrator-only, bounded read-availability diagnostics without telemetry.
- OpenAPI inventory and wire regressions for authorization, Origin, partial PUT,
  omitted/null fields and slug/UUID behavior. The prospective stable policy
  preserves existing `/api/*` paths; see [API contract](API_CONTRACT.md).
- Enforced statements/lines coverage above 85% for API source and the critical
  frontend TypeScript scope. DOM adapters have browser checks, not unit coverage.
- Native PostgreSQL recovery tooling, shared Node/Vercel dependency wiring,
  accessible themes and production-artifact browser journeys from stabilization.

Migration `0009` adds `installation_state`. It does not create an administrator
or change credentials. Existing installations remain ineligible for setup when
any administrator exists. Keep setup disabled on upgrades.

## Local evidence

Validation uses Node 24.23.0, pnpm 10.15.0 and disposable loopback fixtures.
No configured application database or system database service is used.

| Check | Evidence |
| --- | --- |
| PostgreSQL recovery | PostgreSQL 17 native custom dump restored into empty local-storage and database-storage targets; every application/migration table snapshot and image verified. |
| Atomic setup on PostgreSQL | Independent competing claims produce one administrator; injected audit failure rolls back; collision retry and permanent closure after administrator deletion verified. |
| Unified runtime | Reviewed migrations and compiled runtime smoke pass on a dedicated PostgreSQL database, including concurrent last-admin protection and SSR password changes. |
| Unit tests | 368 API and 340 frontend tests pass. Two opt-in API integration tests skip in the normal run and have separate real-PostgreSQL results above. |
| API coverage | Statements 85.45%, lines 90.22%, functions 91.32%, branches 81.25%. All API TypeScript source is included. |
| Critical frontend coverage | Statements 86.66%, lines 87.68%, functions 86.26%, branches 80.55%. Explicit scope/exclusions are in [Testing](TESTING.md). |
| Browser matrix | 106 existing-installation checks plus three first-run checks pass per transport, Node HTTP and Vercel Fetch adapter: 218 total. Setup-only cases intentionally skip in the normal fixture and vice versa. |
| Contract | OpenAPI 3.1, 61 operations across 48 paths; regeneration, inventory and 11 contract/wire tests pass. |
| Quality | `pnpm check`, runtime/browser fixture typechecks, `pnpm lint`, `pnpm format`, `pnpm release:check` and whitespace checks pass. |
| Builds | `pnpm build:vercel`, `pnpm test:vercel-api` and the subsequent Node `pnpm build` pass with Node 24. |
| Bundle | `pnpm release:package` and `pnpm test:bundle` pass against fresh isolated PostgreSQL, including real dependency diagnostics, migrated state, account safety and SSR actions. |
| Relocated archive | SHA-256 verification and the same bundle smoke pass after extraction under a separate temporary directory, using another empty PostgreSQL target and no source dependencies. |

The native Unix pnpm launcher is supported alongside JavaScript/Windows launchers.
Packaging still reports the existing SvelteKit TypeScript peer warning (expects
TypeScript 6; the repository pins 5.9.2). Typechecks/builds pass; no unrelated
compiler upgrade is included. Deprecated transitive build-tool warnings also remain.

The local archive is
`artifacts/benchcore-1.0.0-rc.1-linux-x64.tar.gz`, with its adjacent `.sha256`
file. Check it from `artifacts/` with
`sha256sum --check benchcore-1.0.0-rc.1-linux-x64.tar.gz.sha256`.
The archive contains only the versioned allowlisted bundle, not other files
under `artifacts/`.

Opt-in tests skip in normal unit runs without explicit empty test database URLs.
The real recovery and claim tests above were run separately, not inferred from
those skips. Local Fetch-adapter tests are not hosted Vercel tests.

## Supported installation and upgrade

Node 24 with PostgreSQL 17 is the primary bundle target. Configure persistent
local, database or private R2 media. Vercel uses Node Functions, external
PostgreSQL and private R2, with no scheduler. Docker/Compose and GitHub Pages
are not supported application deployment targets.

Follow [Node deployment](BETA_DEPLOYMENT.md), [Onboarding](ONBOARDING.md),
[Operations](OPERATIONS.md) and [Backup](BACKUP.md) in that order.
The bundle includes compiled commands, migrations, production dependencies,
deployment/recovery/onboarding guides, `LICENSE` and `NOTICE`, never private data.
Source guides use checkout-relative navigation; in an extracted bundle read
`README.md`, `BACKUP.md` and `ONBOARDING.md` directly.

Before upgrading, stop all writers and make a verified backup with the previous
artifact and separately protected configuration. Test recovery into an empty
isolated target. Apply reviewed migrations explicitly, start the new artifact,
then verify readiness, sessions, private masking and media before reopening traffic.
There is no schema downgrade. Reverting code alone is not data rollback; use
the matching previous artifact and isolated restored state for recovery.
An actual host cutover and recovery rehearsal remain operator gates.

## Gates before stable 1.0.0

- [ ] Verify actual Node/Vercel staging routing, cookies, service bindings,
      persistence, R2 upload/read and SMTP using separately authorized resources.
- [ ] Measure hosted cold/warm starts and pooling under concurrent instances
      against operator-agreed limits. No local timing is a hosted latency claim.
- [ ] Enforce shared ingress quotas and explicitly approve the disabled Vercel
      scheduler policy for the selected hosting target.
- [ ] Complete manual screen-reader, zoom, OS high-contrast and interactive
      error-state review. Automated axe is not WCAG certification.
- [ ] Rehearse the host upgrade and isolated recovery with its own backup,
      configuration and separately protected encryption keys.
- [ ] Approve the complete API compatibility review and remaining target-specific
      limits, align stable metadata and rerun checks on that exact artifact.
- [ ] Separately authorize the stable tag, push and hosted release.

Until these gates close or their scope is explicitly changed by the operator,
the result remains a local release candidate.
