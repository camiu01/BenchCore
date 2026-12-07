<!-- @file docs/README.md -->
<!-- @brief Documentation reading paths and release scope. -->

# Documentation

| Document | What it covers |
| :--- | :--- |
| [Admin workbench and themes](ADMIN_AND_THEMES.md) | Admin workflows, public media caveats, and presentation conventions. |
| [API reference](API.md) | REST routes, payload examples, security requirements, and error semantics. |
| [Maintain the API contract](API_CONTRACT.md) | OpenAPI ownership, regeneration and compatibility gates. |
| [Architecture](ARCHITECTURE.md) | Layer responsibilities, data flow, persistence, and design decisions. |
| [Authoring and publishing](AUTHORING.md) | Markdown/TOML authoring, import semantics, links, and publishing. |
| [Backup and recovery](BACKUP.md) | Private offline backup format, empty-target recovery and isolated PostgreSQL drill. |
| [BenchCore Node deployment](BETA_DEPLOYMENT.md) | Single-origin Node delivery, installation, account safety and recovery. |
| [Customize the interface](CSS_CUSTOMIZATION.md) | Source-level styling and component customization guide. |
| [Development](DEVELOPMENT.md) | Reproducible local setup, environment configuration, and commands. |
| [Interface language (English and Italian)](I18N.md) | BenchCore renders its interface in English or Italian. |
| [Newsletter and categories](NEWSLETTER.md) | Explicit newsletter consent, deployment and safe manual delivery. |
| [First administrator setup](ONBOARDING.md) | Private one-time bootstrap, permanent closure, CLI recovery and bounded diagnostics. |
| [Operations](OPERATIONS.md) | Deployment, migration, backup, recovery, and operational checks. |
| [Preparing 0.7.0](RELEASE_0.7.0.md) | Local 0.7.0 preparation, maintenance safety and separate publication gates. |
| [Preparing 0.8.0](RELEASE_0.8.0.md) | Local 0.8.0 preparation, second-factor recovery and explicit deployment gates. |
| [Preparing 0.9.0](RELEASE_0.9.0.md) | Verified stabilization work and remaining gates before releasing 0.9.0. |
| [Preparing 1.0.0](RELEASE_1.0.0.md) | Current local candidate evidence, upgrade/recovery limits and stable-release gates. |
| [OpenAPI JSON](openapi.json) | Generated machine-readable inventory of the current HTTP contract. |
| [Review and validation](REVIEW.md) | Resolved review findings and validation records through the prepared Node beta. |
| [Runtime parity and staging evidence](RUNTIME_PARITY.md) | Explicit deployment differences and the trusted multi-instance abuse-control boundary. |
| [Testing](TESTING.md) | Automated quality gates, regression expectations, and manual smoke tests. |
| [Threat model](THREAT_MODEL.md) | Security assets, trust boundaries, attacker capabilities, and residual risks. |
| [Troubleshooting](TROUBLESHOOTING.md) | Diagnose common local, editorial, security, and deployment failures. |
| [Vercel and private R2](VERCEL_DEPLOYMENT.md) | Full-app Vercel deployment with private R2 storage and disabled scheduled publication. |

## Reading paths

**Bench-testing, Embedded Networks, & Circuit Hacks: Centralized Open-source Research Engine**

BenchCore publishes linked engineering notes through a public reading site and
an administrator workbench. Start with the [project README](../README.md).
These guides describe implementation and operator procedures; a documented
procedure is not evidence that it passed on a deployed host.
[Testing](TESTING.md) separates checks; [TODO.md](../TODO.md) owns the roadmap.

### Choose a path

- New operator: [Node deployment](BETA_DEPLOYMENT.md) → [Onboarding](ONBOARDING.md)
  → [Operations](OPERATIONS.md) → [Backup](BACKUP.md).
- Contributor: [Development](DEVELOPMENT.md) → [Architecture](ARCHITECTURE.md)
  → [API contract](API_CONTRACT.md) → [Testing](TESTING.md).
- Vercel operator: [Vercel/R2](VERCEL_DEPLOYMENT.md) →
  [Runtime parity](RUNTIME_PARITY.md) → [Candidate gates](RELEASE_1.0.0.md).

### Version and scope

Current guides target **1.0.0-rc.1**, with optional secure onboarding,
administrator diagnostics, offline recovery and enforced coverage.
Earlier release-preparation guides retain their historical results.
The unified Node runtime and Vercel/private-R2 target retain their documented
operational differences. Version bumps do not publish packages, tags,
releases, or a hosted service automatically.

Revision tables are groundwork, not a revision product. Public moderated comments
and anonymous likes are available. Optional categories and manual double-opt-in
newsletters are implemented; actual SMTP validation and activation remain operator
checks. There is no automatic newsletter job, collaborative editing, or automatic
revision history. All three production entrypoints share newsletter, password
recovery and media dependency wiring. Hosted delivery still needs verification.
Schema presence alone is
not evidence of a working user-facing feature. [TODO.md](../TODO.md) owns the
roadmap; source and committed migrations own exact implementation details.

Examples use reserved domains and placeholder values. Never paste production
passwords, cookies, private drafts, connection strings, or backups into issues.
