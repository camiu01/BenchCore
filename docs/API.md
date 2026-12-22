<!-- @file docs/API.md -->
<!-- @brief REST routes, payload examples, security requirements, and error semantics. -->

# API reference

[← README](../README.md) · [Docs index](README.md)

This reference describes current handlers in `api/src/server.ts` and
`api/src/http/`, not a versioned or stability-guaranteed public contract.
Service and HTTP tests live in `api/tests/`; hosted verification is separate.

The machine-readable [OpenAPI 3.1 contract](openapi.json) covers every registered
API operation, including administrator routes. Generate it with `pnpm api:spec`
and validate it with `pnpm api:spec:check`. [Contract maintenance](API_CONTRACT.md)
explains ownership, checks and the remaining API v1 freeze gates. The artifact
describes the current 1.2.0 implementation; it does not add `/api/v1` or a hosted
Swagger UI.

## Base URLs and conventions

The unified runtime exposes `/api/*` on the same origin as
the site (default `http://localhost:5180`). Its SSR backend is private and
the production `SITE_URL` is the single trusted mutation origin.

Development API: `http://localhost:5181`. The frontend calls it from the
server using `PUBLIC_API_URL`; the `PUBLIC_` prefix does not authorize exposing
database secrets. Use HTTPS for a public deployment.

JSON request bodies use `Content-Type: application/json`. Timestamps are ISO
strings with a timezone or `null` where accepted. Public reads need no session;
admin reads and writes require an administrator's opaque session cookie.

“Administrator session” means an active user with role `admin`, not any
authenticated reader. Reader-only published responses are redacted for guests
rather than returning the unpublished-post 404.

A `writer` session reaches a subset of the admin routes: create, edit, preview
and publish posts, upload media, and manage personal tokens. Writers see and
change only posts they authored; anyone else's post returns the same 404.
They cannot delete posts, delete media, or use the user, tag, category,
comment, import, newsletter, audit or diagnostics routes (403).

Password recovery and newsletter dependencies share wiring across standalone API,
unified `pnpm start` and Vercel entrypoints. Newsletter
mutations return 503 when their required dependencies are unavailable.

**Path distinction:** public detail is addressed by **slug**; update/delete
and admin detail are addressed by database **UUID**. `/api/posts/:id` does
not accept a slug for mutation even though the public route shares the prefix.

## Route inventory

| Method | Path | Authentication | Result |
|---|---|---|---|
| GET | `/health` | Public | Service status (`{ status, service, license }`) |
| GET | `/api/setup` | Enabled eligible installation | Availability only; otherwise masked 404 |
| POST | `/api/setup` | Private operator token + trusted Origin | Atomic first administrator, permanent closure, no session |
| POST | `/api/auth/login` | Credentials + trusted Origin | User and session cookie |
| POST | `/api/auth/register` | Trusted Origin, no session | Create a reader; no automatic login |
| POST | `/api/auth/password` | Session + current password + trusted Origin | Rotate own password, revoke all sessions |
| POST | `/api/auth/password/forgot` | Trusted Origin | Send a password recovery link |
| POST | `/api/auth/password/reset` | Trusted Origin + reset token | Reset password and revoke all sessions |
| POST | `/api/auth/logout` | Trusted Origin | Revoke session and clear cookie |
| POST | `/api/auth/logout/all` | Session + trusted Origin | Revoke all device sessions and clear cookie |
| GET | `/api/auth/totp` | Administrator session | Nonsecret factor state and enrollment availability |
| POST | `/api/auth/totp/enroll` | Administrator + current password + trusted Origin | Ten-minute manual key and encrypted setup ticket |
| POST | `/api/auth/totp/enable` | Administrator + password + setup ticket + TOTP + trusted Origin | Activate factor and revoke all sessions |
| POST | `/api/auth/totp/disable` | Administrator + password + fresh TOTP + trusted Origin | Remove factor and revoke all sessions |
| GET | `/api/auth/me` | Session | Current user |
| GET | `/api/posts` | Public | Published-only page |
| GET | `/api/posts/:slug` | Public | Published detail and backlinks |
| GET | `/api/posts/:slug/preview` | Viewer session when required | Published preview metadata, no body |
| GET | `/api/posts/:slug/comments` | Public | Approved comments |
| POST | `/api/posts/:slug/comments` | Trusted Origin | Submit a pending comment |
| GET | `/api/posts/:slug/likes` | Public | Like count and current browser state |
| POST | `/api/posts/:slug/likes` | Trusted Origin | Toggle an anonymous like |
| GET | `/api/tags` | Public | Tags, colors and public-post counts |
| GET | `/api/graph` | Public | Published posts connected by wikilinks or shared tags |
| GET | `/api/admin/posts` | Administrator session | Bounded, searchable page including unpublished posts |
| GET | `/api/admin/posts/suggestions` | Administrator session | Up to 200 recently updated identifiers, titles, slugs and tags |
| POST | `/api/admin/posts/delete` | Administrator + trusted Origin | Confirmed selected deletion with atomic audit |
| GET | `/api/admin/audit` | Administrator session | Identifier-only security history, 50 per page |
| GET | `/api/admin/diagnostics` | Administrator session | Bounded read-availability statuses, latency and memory; no-store |
| GET | `/api/admin/posts/:id` | Administrator session | Editable post, including Markdown |
| GET | `/api/admin/tags` | Administrator session | Full tag registry, including draft-only names |
| PATCH | `/api/admin/tags/:id` | Administrator + trusted Origin | Change a tag HEX color |
| DELETE | `/api/admin/tags/:id` | Administrator + trusted Origin | Delete tag and post associations |
| GET | `/api/admin/comments` | Administrator session | Moderation queue, optionally filtered by status |
| PATCH | `/api/admin/comments/:id` | Administrator + trusted Origin | Change moderation status |
| DELETE | `/api/admin/comments/:id` | Administrator + trusted Origin | Delete a comment |
| GET | `/api/admin/users` | Administrator session | Account page, `limit` 1–100 and bounded `offset` |
| POST | `/api/admin/users` | Administrator + trusted Origin | Create an explicit reader, writer or admin account |
| PATCH | `/api/admin/users/:id` | Administrator + trusted Origin | Change role or activation, revoke sessions |
| GET | `/api/admin/tokens` | Administrator session | Personal token metadata, never digests |
| POST | `/api/admin/tokens` | Administrator + trusted Origin | Issue a `bc_` token, shown once |
| DELETE | `/api/admin/tokens/:id` | Administrator + trusted Origin | Revoke a token |
| POST | `/api/mcp` | Personal token (Bearer), no cookie | One MCP JSON-RPC message |
| POST | `/api/posts` | Administrator + trusted Origin | Create post |
| PUT | `/api/posts/:id` | Administrator + trusted Origin | Partial-field update |
| DELETE | `/api/posts/:id` | Administrator + trusted Origin | Delete post |
| POST | `/api/render` | Administrator + trusted Origin | Sanitized Markdown preview |
| POST | `/api/media` | Administrator + trusted Origin | Upload image |
| GET | `/api/media/:key` | Reader/admin for exclusively reader-audience saved uses; otherwise public | Image bytes or R2 signed redirect |
| DELETE | `/api/media/:key` | Administrator + trusted Origin | Delete unused image; 409 when saved references exist |
| GET | `/api/admin/media/:key` | Administrator session | Saved uses and deletion confirmation fingerprint |
| GET | `/api/admin/media/:key?details=1` | Administrator session | One image's metadata, without bytes or private storage keys |
| DELETE | `/api/admin/media/:key` | Administrator + trusted Origin | Confirmed removal of stored image and saved references |
| GET | `/api/categories` | Public | Published category counts |
| GET | `/api/admin/categories` | Administrator session | Counts including unpublished assignments |
| POST | `/api/admin/categories` | Administrator + trusted Origin | Rename or clear category assignments |
| POST | `/api/admin/imports/obsidian` | Administrator + trusted Origin | Create-only import with per-file results |
| GET | `/api/newsletter` | Public | `{ "enabled": boolean }` |
| POST | `/api/newsletter/subscribe` | Trusted Origin | 202 generic consent-request acceptance when configured |
| POST | `/api/newsletter/confirm` | Trusted Origin + single-use token | Confirm explicit opt-in |
| POST | `/api/newsletter/unsubscribe` | Trusted Origin + signed token | Remove subscription without an account |
| GET | `/api/admin/newsletter` | Administrator session | Campaign previews and private counts |
| POST | `/api/admin/newsletter` | Administrator + trusted Origin | 201 saved draft, no email send |
| POST | `/api/admin/newsletter/send` | Administrator + trusted Origin | One explicitly approved delivery batch |

There is no promised revision API or media-list HTTP route. A provider's
internal `list()` method is not an endpoint.

See [Onboarding and diagnostics](ONBOARDING.md) for private credential handling,
permanent closure and the limits of dependency probes. Diagnostics are not a
write-readiness, integrity or backup verdict.

## Published archive filters and previews

`GET /api/posts` accepts `limit` (1–200, default 10), `offset` (0–1000000)
and trimmed `search` (up to 200 characters). Repeat `tag` or `tags` to combine
up to 20 names; duplicate names count once after validation. The legacy single
`tag` remains supported. `tagMode=and` (default) requires all selected tags;
`tagMode=or` accepts any. Search combines with the tag predicate.

`sort=published` (default), `updated` or `popular` orders descending. Popularity
uses the existing like count, not views. Ties use publication time and UUID.
Counts use the same filters before pagination. List items add `updatedAt` and
`likesCount`; guests receive zero for reader-only engagement, and restricted
likes do not influence their popularity ranking. Draft, archived, future and
pending-schedule visibility rules are unchanged.

An optional trimmed `category` (1–80 characters) filters by exact category
alongside search and tags. List items also include nullable `category`,
`audience` (`public`/`readers`), and `locked`. For guests, locked items retain
their title but have an empty description and zero likes.

`GET /api/posts/:slug/preview` returns only `slug`, `title`, `description`,
`tags`, `publishedAt`, `coverImage` and `locked`. Unpublished/missing targets
return the same 404. Reader-only targets return empty description and null cover
unless the session may read them. Responses are private/no-store and vary by
Cookie. The standalone frontend's `/api/previews/:slug` proxy forwards cookies
only to the configured API and projects that same allowlist.

## Administrator post pagination

`GET /api/admin/posts` accepts `limit` (1–100, default 25), `offset`
(0–1000000, default 0), optional `search` (up to 200 trimmed characters)
and optional `status` (`draft`, `published`, `archived`). Invalid input
returns HTTP 400. Search matches literal title or slug substrings without
case sensitivity; `%` and `_` are not SQL wildcards.

Responses contain `items`, the filtered `total`, and `counts` with `all`,
`draft`, `published` and `archived`. Counts cover every search match before
the status filter, independent of pagination. Rows are ordered by descending
update time and UUID. Concurrent edits may shift offset-based pages.

Protected image metadata is `{ key, filename, mime, sizeBytes }`.
The `details` option accepts only `1`; missing files return 404. No image
bytes, signed URLs or R2 object keys appear in this response.

## Graph, tags and engagement

`GET /api/graph` returns only currently published posts. Nodes contain safe
metadata and colored tags. Edges include valid `[[wikilink]]` references and
connections between posts with at least one shared tag. Shared-tag connections
appear once per pair, even when several tags match, and do not duplicate an
existing wikilink in either direction. Both endpoints must be published.
Tags shared by more than 24 posts use a connected hub instead of a complete
mesh, keeping the number of generated links linear in the group size.
Markdown, drafts, archived posts and broken targets are never included.

Tag colors are uppercase `#RRGGBB` values. Deleting a tag removes its
associations from every post through cascading foreign keys; it never deletes
posts.

New comments start as `pending` and are absent from public reads until an
administrator approves them. Public comment reads return at most 100 comments,
oldest first; moderation queues return at most 100, newest first.
Both GET endpoints accept optional `offset` (default `0`), a decimal integer
from `0` through `2147483647`; invalid values return HTTP 400 with
`{ "error": "validation" }`. Responses are `{ "items": [...], "hasMore": boolean }`.
When `hasMore` is true, request the next batch with `offset` increased by 100,
preserving the admin `status` filter (`pending`, `approved`, or `rejected`).
Equal creation timestamps are ordered by comment UUID (ascending publicly,
descending for moderation). Public items contain `id`, `authorName`, `content`
and `createdAt`; admin items additionally contain `postId`, `status` and
`post` (nullable `{ "slug": "...", "title": "..." }`). Offset pagination reflects
current moderation state, so concurrent additions or moderation may shift pages.
Comment input is plain text, 2–80 characters for
the author name and 2–2000 for content. Anonymous likes use a random HttpOnly
browser token; only its SHA-256 digest is stored.

## Origin and sessions

The 0.5.0 mutation boundary checks the request's **exact Origin** against
the comma-separated `API_ALLOWED_ORIGINS`, falling back to `SITE_URL` then
`PUBLIC_SITE_URL` when the allowlist is unset. Missing configuration fails
startup in production; development defaults allow the three localhost ports.
Scheme, hostname, and port matter. `http://localhost:5173` is distinct from
`http://127.0.0.1:5173` and `http://localhost:5180`. Configure origins, not
wildcards or request-derived hostnames.

Direct non-browser clients should send a trusted `Origin` on POST/PUT/DELETE
requests. SvelteKit server actions forward the configured trusted site Origin;
their API transport URL can remain internal. Origin checking is a CSRF
control, not authentication: an unauthenticated client cannot write merely
because it supplies an allowed value.

Successful login sets an HttpOnly, SameSite=Lax session cookie, Secure in
production. The plaintext random token is held by the client; only its hash
is stored. Sessions expire after 30 days. Never log or publish cookie values.

Accounts may have an optional unique username. Login accepts either
`{ "email": "...", "password": "..." }` or
`{ "username": "...", "password": "..." }`, never both identifiers.
Both shapes accept an optional six-digit string `code`, required when a factor
is enabled. Factor login consumes the code once, even under concurrent requests;
missing encryption configuration never bypasses the factor.
Usernames are case-insensitive, 3–32 characters, start with a letter, and contain
letters, digits, underscores or dashes. Legacy email-only accounts keep working.

Registration accepts `username`, `email`, `name`, and an 8–200 character
`password`; unknown fields (including a supplied role) are rejected. Emails
and usernames are case-folded. Public registration always creates a reader.
Registered email addresses are not verified.

Password changes accept `currentPassword` and `newPassword` only, and require
a different 8–200 character new password. The password hash and session version
change atomically; every previous cookie stops authenticating.
Password recovery requires `ZOHO_SMTP_USER`, `ZOHO_SMTP_PASSWORD`, and
`SITE_URL`; `PASSWORD_RESET_FROM` optionally controls the sender label. The
Zoho EU transport uses authenticated TLS on `smtp.zoho.eu:465`. The request
endpoint always returns the same 202 response for a
valid email shape, whether or not an active account exists. Recovery links
expire after one hour and can be used once. Only SHA-256 token hashes are
stored; a successful reset revokes all existing sessions.
Role/activation PATCH accepts only `role: "reader" | "writer" | "admin"` and/or
`isActive: boolean`. Removing the final active administrator returns 409.
User DTOs never expose hashes, plaintext passwords or session versions.

## PowerShell walkthrough

Run against disposable local data. These commands work in PowerShell 5.1
without relying on its `curl` alias:

```powershell
$api = 'http://localhost:5181'
$headers = @{ Origin = 'http://localhost:5173' }
$credentials = Get-Credential -UserName 'admin@example.com' -Message 'Local admin'
$login = @{
	email = $credentials.UserName
	password = $credentials.GetNetworkCredential().Password
} | ConvertTo-Json
Invoke-RestMethod -Uri "$api/api/auth/login" -Method Post `
	-Headers $headers -ContentType 'application/json' -Body $login `
	-SessionVariable session
Invoke-RestMethod -Uri "$api/api/auth/me" -WebSession $session
```

Create a draft:

```powershell
$draft = @{
	title = 'First API note'
	slug = 'first-api-note'
	description = 'Created against a disposable development database.'
	status = 'draft'
	tags = @('engineering')
	contentMarkdown = '## Observation'
	publishAt = $null
} | ConvertTo-Json
$post = Invoke-RestMethod -Uri "$api/api/posts" -Method Post `
	-Headers $headers -WebSession $session `
	-ContentType 'application/json' -Body $draft
```

Schedule it by UUID:

```powershell
$schedule = @{ publishAt = '2027-01-15T09:00:00Z' } | ConvertTo-Json
Invoke-RestMethod -Uri "$api/api/posts/$($post.id)" -Method Put `
	-Headers $headers -WebSession $session `
	-ContentType 'application/json' -Body $schedule
```

Log out:

```powershell
Invoke-RestMethod -Uri "$api/api/auth/logout" -Method Post `
	-Headers $headers -WebSession $session
```

Keep passwords out of checked-in scripts and shell history. Avoid printing
`$login`, `$session`, or full authenticated request headers.

## Public posts and search

```text
GET /api/posts?limit=10&offset=0
GET /api/posts?tag=engineering&limit=10&offset=0
GET /api/posts?search=postgresql&limit=10&offset=0
GET /api/posts?tag=engineering&search=publishing
GET /api/posts?tag=engineering&tag=security&tagMode=and&sort=updated
GET /api/posts?tag=engineering&tag=security&tagMode=or&sort=popular
```

The page shape is `{ "items": [...], "total": 42 }`; total refers to eligible
matching posts, not every post in the database. Default pagination is 10 items
and offset 0; the list is capped at 200 items.

Example list item:

```json
{
	"id": "9cc4a5c8-9208-486b-83ce-2497da17fadc",
	"slug": "first-note",
	"title": "First engineering note",
	"description": "A short summary.",
	"tags": ["engineering"],
	"authorName": "Local Admin",
	"publishedAt": "2026-10-01T18:00:00.000Z",
	"updatedAt": "2026-10-01T18:00:00.000Z",
	"category": null,
	"audience": "public",
	"locked": false,
	"likesCount": 0
}
```

Detail adds `contentHtml`, `coverImage`, `readingMinutes`, and `backlinks`
(`slug`/`title` pairs). Public DTOs are not an admin Markdown export.

Search uses PostgreSQL full-text semantics, not arbitrary substring matching,
regular expressions, or fuzzy typo correction. The generated vector uses
`simple` (no language-specific stemming) and a GIN index. Do not assume
language-aware ranking or spelling suggestions. URL-encode user search values.
Drafts and archived/future posts remain excluded from results and counts.

## Create/update payload

```json
{
	"title": "A publishing note",
	"slug": "publishing-note",
	"description": "A concise summary.",
	"status": "draft",
	"audience": "public",
	"category": "Engineering",
	"tags": ["engineering", "publishing"],
	"contentMarkdown": "## Notes\n\nSee [[first-note]].",
	"coverImage": "/api/media/0123456789abcdef0123456789abcdef.png",
	"publishedAt": null,
	"publishAt": "2027-01-15T09:00:00Z"
}
```

Title, slug, and nonempty Markdown are required on creation. Markdown is capped
at 200,000 characters; title at 200, description at 500, and tags at 20 names
of up to 60 characters each. Defaults apply to optional metadata.

`PUT` accepts a partial set of these fields despite using PUT rather than
PATCH. Omission means retain/default according to the service rules; do not
assume `null` is supported for every field. `publishAt` explicitly accepts
ISO string or `null`. `publishedAt` is publication metadata, not the separate
schedule. Duplicate slugs produce conflict errors.

`audience` defaults to `public` on creation; `readers` restricts content to
signed-in readers/admins, not administrators alone. `category` accepts a
trimmed 1–80-character string or `null`. Omission on update preserves these fields.

Create normally returns 201; update returns 200; successful delete returns 204
with no JSON body. Use the returned UUID for further mutations.

## Preview

```json
{
	"markdown": "## Preview\n\n**Sanitized** content and [[first-note]]."
}
```

`POST /api/render` returns `{ "html": "..." }`. It uses the same safe rendering
pipeline, not a general-purpose HTML passthrough. Preview does not save a post.

## Media

The Node-compatible upload is JSON/base64 at the API, even though the admin browser form uses
multipart data toward SvelteKit:

```json
{
	"filename": "diagram.png",
	"mime": "image/png",
	"contentBase64": "<base64-encoded-image-bytes>"
}
```

Accepted formats: PNG, JPEG, WebP, GIF. Maximum decoded size: **5 MiB**.
The upload JSON body has an **8 MiB** cap; base64 adds transport overhead.
Regular JSON routes have a **256 KiB** body cap, so a character limit is not
an assurance that every possible Unicode payload fits the byte limit.

Upload returns 201 with stored `key`, `filename`, `mime`, `sizeBytes`, and
`url`. Use the returned URL. Keys are generated identifiers, not filenames;
path separators and traversal strings are rejected.

Images used exclusively by reader-only posts require a valid reader/admin session.
Other managed image reads remain public by key. Public local/database bytes use
`private, no-cache, must-revalidate` and content ETags; the current audience is
checked before returning 304. Reader-only bytes, R2 redirects and signed object
reads use `private, no-store`. Shared CDN caching is explicitly disabled.
Removing a key cannot revoke downloaded bytes or already issued short-lived URLs.
Deleting a post does not imply automatic cleanup of its referenced images.

Adapter-node must use `BODY_SIZE_LIMIT=8M` to allow these multipart uploads
through the frontend. The unified Node runtime sets this explicitly;
the adapter's upstream default of 512 KiB is too small.

### Browser-direct R2 uploads

With `MEDIA_STORAGE=r2`, authenticated administrators use these exact-Origin
endpoints instead of sending image bodies through Vercel:

- `POST /api/media/upload`: `{ filename, mime, sizeBytes }` returns
  `{ uploadUrl, ticket }`. PUT raw file bytes to the signed R2 URL with the
  declared `Content-Type`, no session cookies, and no redirects.
- `POST /api/media/complete`: `{ ticket }` verifies the administrator, expiry,
  staged object's length/type/ETag and immutable publication; returns 201 with
  the normal media record and same-origin `url`.
- `GET /api/media/:key`: only completed objects receive a no-store 307 redirect
  to a short-lived signed GET. Function responses do not contain image bytes.

Both upload metadata and completion bodies have a 16 KiB cap. The same 5 MiB
file cap and allowed formats apply. See [Vercel deployment](VERCEL_DEPLOYMENT.md)
for private bucket credentials, CORS and lifecycle configuration.

## Errors and limits

Errors are JSON objects with an `error` identifier and, when applicable,
`message` or validation `issues`. Clients should branch on status/identifier,
not exact English message text.

| Status | Meaning |
|---|---|
| 400 | Invalid JSON/fields or rejected domain input |
| 401 | Invalid credentials or missing/expired session |
| 403 | Mutation Origin not allowed, or session owner is not an administrator |
| 404 | Missing resource, including masked unpublished slug |
| 405 | Unsupported route method |
| 409 | Slug conflict |
| 413 | Oversized upload/body where a response can be delivered |
| 429 | Rate limit exceeded |
| 500 | Generic internal failure, without stack trace disclosure |
| 503 | Required service/dependencies unavailable |

Rate limits are bounded in-memory controls, not durable quotas. They reset on
restart and are not shared across replicas. Use infrastructure limits for
distributed abuse protection. Inspect `Retry-After` when returned and back off;
do not hammer login or preview endpoints.

Defaults are 120 requests and 10 credential-path requests per peer per minute,
with at most 10,000 tracked peers. Credential paths include registration,
password recovery, factor mutations, and newsletter consent, not just login.
Standalone API/Vercel do not trust arbitrary forwarded-IP headers.
Unified Node additionally supports exact immediate proxy IPs and preserves the
visitor quota identity through its private SSR bridge. Requests on other
transports can share a peer quota; infrastructure abuse controls remain necessary.

## Categories, imports, and newsletters

Category rename/clear accepts `{ "name": "Old", "replacement": "New" }`, or
`replacement: null` to clear assignments. It returns 200 with
`{ "changed": number }` and never deletes posts.

Obsidian import accepts JSON, not a raw ZIP at the API boundary:

```json
{
	"visibility": "private",
	"files": [{ "path": "notes/first.md", "source": "# First note\n\nObservation." }]
}
```

`visibility` is `private` (default), `readers`, or `public`. Files use safe
vault-relative paths. There are at most 500 notes, 200000 source characters per
note, and 2000000 aggregate UTF-8 bytes. The request-body cap is 4000000 bytes.
The frontend unpacks bounded ZIPs before calling this endpoint. Import returns
200 with per-file created/error/warning results; inspect them rather than treating
HTTP success as proof every note was imported. Existing slugs are never overwritten.
See [Authoring](AUTHORING.md#obsidian-vaults).

Newsletter consent and campaign schemas, limits, and illustrative request
payloads are documented in [Newsletter and categories](NEWSLETTER.md#api).
Subscribe returns 202 `{ "accepted": true }` for valid configured requests
without exposing subscriber existence or SMTP failure. Confirm/unsubscribe
return 200 `{ "accepted": true }` or 400 `{ "accepted": false }` for rejected
tokens. Invalid shapes return 400; unavailable delivery returns 503.
Saving a campaign does not send it; sends require explicit `confirmation: "SEND"`.

## Personal tokens and MCP

Administrators issue personal tokens at `/admin/tokens` (or
`POST /api/admin/tokens` with `{ "name": "Claude Desktop", "scope": "read" }`).
The plain `bc_…` value is returned once; only its SHA-256 digest is stored.
`DELETE /api/admin/tokens/:id` revokes it at the next request. Writers can
issue tokens too; they list and revoke only their own, and their MCP tools reach
only their own posts. Issuance and
revocation are audited. Tokens of deactivated or demoted owners stop working.

`POST /api/mcp` is a stateless Model Context Protocol endpoint (Streamable
HTTP, one JSON-RPC message per request, no sessions or server-sent events).
It accepts only `Authorization: Bearer bc_…`; requests carrying a session
cookie are refused, and a browser `Origin`, when present, must be trusted.

| Tool | Scope | Effect |
| --- | --- | --- |
| `search_posts` | read | List posts of any status with optional search and status filter |
| `get_post` | read | Read one post by id or slug, drafts included |
| `list_tags_and_categories` | read | Tag names and categories with counts |
| `create_draft` | admin | Create a draft; status is always `draft` |
| `update_post` | admin | Patch fields, the English translation and `publishedAt` (past dates only); status unchanged |
| `upload_image` | admin | Store a base64 PNG/JPEG/WebP/GIF (5 MiB; about 3 MiB on Vercel) and return its `/api/media` URL |
| `publish_post` | admin | Publish now |
| `unpublish_post` | admin | Move back to draft |

Example client configuration (Claude Code):

```bash
claude mcp add --transport http benchcore https://example.com/api/mcp \
  --header "Authorization: Bearer bc_..."
```
