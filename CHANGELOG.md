# Changelog

All notable changes to Ouriva are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [1.43.2] — 2026-12-13

### Security
- Next.js 16.5.1 fixes the remaining Next.js advisories (none affected
  Ouriva's features, but Next.js refused to build on 16.4.3)
- The Docker image moves to Node 26.15.0, which fixes 25 Node.js
  findings (24 high, 1 critical); fflate is updated for a high-severity
  finding in Excel import
- npm audit is clean: cross-spawn, effect (used by the Prisma CLI) and
  minimatch are forced to patched versions
- Exchange-rate requests are built safely from currency codes and
  dates, and rate lookup errors can no longer inject lines into the
  server log

### Fixed
- Exchange rates come from Frankfurter's current API
  (`api.frankfurter.dev`, v2) instead of its deprecated v1 paths, still
  using European Central Bank rates
- When the rate service can't be reached, adding, editing or importing
  a foreign-currency transaction no longer fails: it is saved without a
  rate, flagged for review, and given a note explaining how to add the
  rate. One failed lookup no longer aborts a whole import
- Rate lookups give up after 5 seconds, so an unresponsive rate service
  can't hang the dashboard or a save
- The dashboard's exchange rate refreshes hourly instead of staying
  fixed until the server restarts
- An import row with an unreadable date is rejected with a validation
  error instead of a server error

### Changed
- Currency codes must be three letters
- Dependency updates: next-intl, radix-ui, recharts, react-hook-form,
  lucide-react and other minor and patch versions

---

## [1.43.1] — 2026-11-02

### Security
- Next.js 16.4.3 fixes three critical remote code execution advisories
  and the other open Next.js advisories; zod, sharp and transitive
  dependencies updated for the remaining npm advisories
- The Docker image is re-pinned to Node 26.13.0 on Alpine 3.24.3, which
  fixes the Node (Brotli, TLS) and zlib findings

### Fixed
- Data loads that were started without being awaited now handle their
  failures; if loading the Budget Split visibility setting fails, the
  default settings stay in place
- The disabled "copy previous year" button keeps its tooltip reachable
  by mouse and keyboard, and screen readers announce it as dimmed

### Changed
- The Geist fonts ship with the app instead of being downloaded from
  Google Fonts at build time; they look the same, and builds no longer
  need to reach Google
- Dependency updates: lucide-react, read-excel-file, @hookform/resolvers
  6, dotenv 18 and other minor and patch versions
- Development database (`docker-compose.dev.yml`, `.devcontainer/`) moves to PostgreSQL 18. The dev volume is now `ouriva_dev_data_18`: run `npx prisma migrate dev` and `npx prisma db seed` once after `docker compose -f docker-compose.dev.yml up -d`. The self-hosting `docker-compose.yml` stays on PostgreSQL 17.

### CI
- Lint, build and SonarCloud run on Node 26, like the Docker image

---

## [1.43.0] — 2026-10-28

### Added
- `GET /api/health` answers 200 only when the app can reach its
  database (it runs `SELECT 1`, with a 5-second limit) and 503
  otherwise. The Docker image's new `HEALTHCHECK` and the compose files
  probe it, so a database outage now marks the container unhealthy
  instead of passing as healthy

---

## [1.42.0] — 2026-10-17

### Added
- Cmd+click (Ctrl+click on Windows/Linux), middle-click or right-click →
  "Open in new tab" on a transaction opens its edit form in a new tab.
  Transaction cards are now real links instead of buttons
- In an edit or new transaction form opened in a new tab from Ouriva,
  Save, Cancel and Delete close the tab and return you to the list. If
  the browser refuses to close it, the tab shows the transactions list
  instead
- Each release now publishes ready-made Docker images for amd64 and
  arm64: `ghcr.io/ouriva/ouriva` (the app) and
  `ghcr.io/ouriva/ouriva-migrate` (applies database migrations), with
  signed build provenance. Self-hosters can pull instead of building
- "Open in GitHub Codespaces" instant demo: a ready-to-use dev
  environment with sample data, from the README

### Fixed
- After deleting a transaction, you return to the page you came from
  (e.g. your filtered list) and pressing Back no longer reopens the
  deleted transaction's page (404)
- After a successful request, the Save and Delete buttons no longer
  re-enable themselves while the page is leaving, which could send a
  duplicate request; Cancel is disabled while a save is in flight
- Import review: each row's +/- and color now follow the transaction
  type you selected, matching the "After import" balance, instead of
  the raw sign in the file
- `npx prisma db seed` works again on a fresh database (it still set a
  setting that a migration had removed)

### Changed
- Self-hosting: `docker-compose.yml` now runs the app and Postgres
  together. The previous file, for an existing external Postgres, is
  now `docker-compose.external-db.yml`: if you used it, pass
  `-f docker-compose.external-db.yml`
- Self-hosters can leave feedback in GitHub Discussions (README)
- Bumped minor and patch dependencies, including next 16.2.12 → 16.3.3

### Security
- next 16.3.3 fixes two critical vulnerabilities in 16.3.2 (insecure
  automated optimizations, directory traversal)
- Patched transitive vulnerabilities in dev tooling (nanoid, hono,
  js-yaml, undici and others) through npm overrides; none affect the
  running app

---

## [1.23.2] — 2026-07-01

### Security
- Resolved 7 open Dependabot security advisories via `npm audit fix`: hono
  4.12.22 → 4.12.27 (CORS wildcard origin reflection, path traversal,
  AWS Lambda body limit bypass, Set-Cookie merging, Lambda@Edge header
  dropping), @babel/core 7.29.0 → 7.29.7 (arbitrary file read via
  sourceMappingURL), esbuild 0.28.0 → 0.28.1 (arbitrary file read in
  dev server)
- Removed 4 redundant npm overrides (`brace-expansion`, `qs`,
  `ip-address`, `fast-uri`) — parent semver ranges already resolve to
  the patched versions naturally

### Changed
- Bumped 19 minor and patch dependencies: next 16.2.6 → 16.2.10,
  react + react-dom 19.2.6 → 19.2.7, radix-ui ^1.4.3 → ^1.6.1,
  shadcn ^4.8.0 → ^4.12.0, react-hook-form ^7.76.0 → ^7.80.0,
  lucide-react ^1.16.0 → ^1.23.0, recharts ^3.8.1 → ^3.9.1,
  read-excel-file ^9.0.9 → ^9.2.0, and other minor/patch bumps

### CI
- Upgraded `actions/checkout` from v6 to v7

---

## [1.23.1] — 2026-06-07

### Fixed
- Budget vs actual: split transactions were not counted toward category actuals. Split parents have `categoryId: null`, and the transfer-category exclusion filter (`categoryId != transferId`) silently dropped them due to SQL NULL semantics. The fix fetches split children via the `splits` relation and flatMaps them into the result so each child's amount is attributed to its own category.

---

## [1.21.1] — 2026-04-23

### Fixed
- `React.FormEvent` deprecated in React 19 — replaced with `React.SyntheticEvent<HTMLFormElement>` in settings form handlers
- File dropzone replaced `div[role=button]` with a native `<button>` element for accessibility correctness
- Resolved all SonarCloud Low-severity issues (negated conditions, replaceAll, Readonly props, unnecessary type assertions, nullish coalescing, globalThis, duplicate imports)
- Replaced deprecated Zod v4 APIs (`z.string().uuid()` → `z.uuid()`, `error.flatten()` → `z.flattenError()`, `error.format()` → `z.treeifyError()`)
- Eliminated code duplication in summary API routes and category select dropdowns — SonarCloud duplication at 0%

### Security
- Bumped `@xmldom/xmldom` to 0.8.13 (via `read-excel-file`) to resolve 4 high-severity CVEs: GHSA-2v35-w6hq-6mfw, GHSA-f6ww-3ggp-fr8h, GHSA-x6wf-f3px-wcqx, GHSA-j759-j44w-7fr8

---

## [1.21.0] — 2026-04-17

### Changed
- Docker base image upgraded from Node 20 to **Node 22 LTS** (Alpine), supported until April 2027
- Production container no longer ships npm or npx — reduced runtime attack surface
- Updated Next.js from 16.2.3 to 16.2.4
- Updated lucide-react to 1.x
- Updated shadcn to 4.3.0

### Security
- Added CodeQL static analysis to CI (runs on every push and pull request to `main`)
- Added SonarCloud code quality and security scanning to CI
- Added Snyk container vulnerability scanning to CI with results published to the GitHub Security tab
- Resolved transitive CVEs in `brace-expansion` and `@hono/node-server` via package overrides
- Docker base image pinned by digest to guard against supply chain attacks on mutable tags

---

## [1.20.1] — 2026-04-01

### Fixed
- TypeScript errors surfaced by the production build type-check
- CI lint errors that prevented clean builds

---

## [1.19.0] — 2026-03-28

### Added
- i18n: English and Portuguese (European) support via next-intl
- Locale-aware number and date formatting throughout the app
- Language selector in Settings → General

## [1.18.0] — 2026-03-01

### Added
- Annual summary: expand category rows to reveal subcategory monthly breakdown
- Subcategory rows are selectable for the chart view

## [1.17.0] — 2026-02-15

### Added
- Duplicate transaction: copy icon on transaction detail pre-fills the new transaction form

## [1.16.0] — 2026-02-01

### Fixed
- Budget: income transactions in expense categories are netted off as reimbursements, preventing over-budget false positives

## [1.15.0] — 2026-01-20

### Added
- CSV export: export all transactions matching active filters from the Transactions page
- UTF-8 BOM for Excel compatibility; split transactions expanded to one row per child

## [1.14.0] — 2026-01-10

### Added
- Month-over-month delta indicators on monthly summary stat cards

## [1.13.0] — 2025-12-20

### Added
- Auto-categorization rules engine for CSV import (CONTAINS / STARTS_WITH / EXACT / REGEX)
- "Auto" badge on matched rows during import; disappears on manual override

## [1.12.0] — 2025-12-01

### Added
- Category icons and colors (Lucide icons, 12 predefined color palette)
- Edit sheet pattern for category settings

## [1.11.0] — 2025-11-15

### Added
- 50/30/20 budget rule: Needs / Wants / Savings bucket assignment per category
- BudgetSplit component in monthly and annual summary

## [1.10.0] — 2025-11-01

### Added
- Income category breakdown in monthly and annual summaries

## [1.9.0] — 2025-10-15

### Added
- Transaction review flag (`needsReview`) with filter toggle and import support

## [Older versions]

Earlier versions were pre-release internal builds and are not documented here.
