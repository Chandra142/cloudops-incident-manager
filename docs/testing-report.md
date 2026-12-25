# CloudOps Testing Report

All results below were obtained by **actually executing** the automated test suites, linters, and build commands inside this repository.

## 1. Environment

- **OS:** Windows
- **Node.js:** v25.5.0
- **npm:** 11.8.0
- **Backend test runner:** Vitest v3.2.7 + Supertest + `mongodb-memory-server` (run with `MONGOMS_SYSTEM_BINARY` pointing to local MongoDB 9.0.4 binary to avoid the 600 MB first-time binary download on slow networks)
- **Frontend test runner:** Vitest v3.2.7 + React Testing Library + jsdom

## 2. Summary of Executed Verification

| Check | Command | Result |
|---|---|---|
| Backend ESLint | `npm --prefix server run lint` | **Passed** (0 errors, 0 warnings) |
| Frontend ESLint | `npm --prefix client run lint` | **Passed** (0 errors, 0 warnings) |
| Backend Tests | `npm --prefix server run test` | **Passed** (3 files, **39/39 tests passed**) |
| Frontend Tests | `npm --prefix client run test` | **Passed** (2 files, **9/9 tests passed**) |
| Frontend Production Build | `npm --prefix client run build` | **Passed** (`vite build` succeeded) |
| Seed Repeatability | `npm --prefix server run seed` (run twice) | **Passed** (14 incidents, 4 demo accounts; second run skipped duplicates cleanly) |

## 3. Backend Test Scenarios (`server/tests/`)

### `tests/auth.test.js` (13 tests — All Passed)

| Scenario | Expected Behavior | Actual Result |
|---|---|---|
| Successful registration | `201`, role forced to `engineer`, `passwordHash` omitted, cookie + `csrfToken` returned | Passed |
| Privilege escalation prevention (`role: 'admin'`) | `201`, persisted role remains `engineer` | Passed |
| Duplicate email registration (case-insensitive) | `409 EMAIL_ALREADY_EXISTS` | Passed |
| Invalid registration payload | `400 VALIDATION_ERROR` with field-level details | Passed |
| Login & `/auth/me` verification | `200`, valid JWT returns current user without `passwordHash` | Passed |
| Invalid credentials | `401 INVALID_CREDENTIALS` | Passed |
| Unauthenticated protected endpoint access | `401 AUTH_TOKEN_MISSING` | Passed |
| Cookie CSRF protection | `403 CSRF_TOKEN_INVALID` without header; `201` with matching `X-CSRF-Token` | Passed |
| RBAC on assign/delete | `403` when an `engineer` attempts assign or delete | Passed |
| NoSQL operator injection (`?severity[$ne]=low`) | `400 INVALID_INPUT` | Passed |
| Profile update & role-tampering prevention | `200`, updates `name` while keeping `role: 'engineer'` | Passed |
| Password change with wrong `currentPassword` | `400 INVALID_CURRENT_PASSWORD`, original password still works | Passed |
| Password change with correct `currentPassword` | `200`, omits `passwordHash`, old fails `401`, new succeeds `200` | Passed |

### `tests/incidents.test.js` (18 tests — All Passed)

| Scenario | Expected Behavior | Actual Result |
|---|---|---|
| Create incident & initial activity | `201`, assigns `INC-0001`, status `open`, logs `incident_created` | Passed |
| Concurrent unique ID generation (8 parallel requests) | All 8 succeed with 8 distinct `INC-XXXX` codes | Passed |
| Retrieve by `INC-XXXX` and MongoDB `ObjectId` | Both return `200` with matching incident | Passed |
| Malformed vs missing incident identifier | `400` for invalid ID format, `404` for `INC-9999` | Passed |
| Update incident details & severity | `200`, logs `severity_changed` and `incident_updated` | Passed |
| Unauthorized modification by another engineer | `403` on both `PATCH /:id` and `PATCH /:id/status` | Passed |
| Admin assign -> assigned engineer investigates | `200` assign, then `200` status transition to `investigating` | Passed |
| Invalid lifecycle transitions (`open -> closed`, `open -> open`) | `400 INVALID_STATUS_TRANSITION` | Passed |
| Resolve requires notes & reopen clears `resolvedAt` | `400` without notes; `200` resolve sets `resolvedAt`; reopen sets `reopenCount: 1` and logs both events | Passed |
| Comments & comment activity | `201` post, `200` list populated with author, `comment_added` logged | Passed |
| Admin delete with cascade cleanup | `200`, subsequent GET returns `404` | Passed |
| Excessive pagination limit (`limit=500`) & invalid create | `400 VALIDATION_ERROR` | Passed |
| Non-admin assigning to another user on creation | `403 FORBIDDEN` | Passed |
| Close resolved incident & reopen closed incident | `200`, sets `closedAt`, reopen increments `reopenCount`, clears timestamps, logs all 3 events | Passed |
| 500-char reopen reason (CodeZero Bug #2 regression) | `200`, `ActivityLog.summary` stays `<= 500` chars with no partial update | Passed |
| Malformed / nonexistent / inactive assignee | `400 VALIDATION_ERROR` or `INVALID_ASSIGNEE` | Passed |
| `assignedTo` + `sortBy=severity` (CodeZero Bug #1 regression) | `200`, `meta.total: 2`, returns both docs sorted `critical` → `low` | Passed |
| Inverted date range & excessive `page` (`50000`) | `400` with `endDate` detail and `VALIDATION_ERROR` | Passed |

### `tests/analytics.test.js` (8 tests — All Passed)

| Scenario | Expected Behavior | Actual Result |
|---|---|---|
| Empty dataset dashboard summary | Zero counts, `mttrHours: null`, `resolutionRate: 0` | Passed |
| Search, unassigned filter, semantic severity sort & pagination | `Payment` matches 1; `unassigned` matches 2; `critical` sorts ahead of `high` | Passed |
| Real MTTR & analytics aggregations | `mttrHours` = `2.0` from actual timestamps; distributions & workload match DB | Passed |
| Team directory sanitization | Never exposes `passwordHash`; returns per-user stats | Passed |
| Health endpoint (connected) | `200`, `status: 'ok'`, `database: 'connected'` | Passed |
| Database query failure handling | `500 INTERNAL_ERROR` structured JSON response | Passed |
| Health endpoint (disconnected) | `503`, `status: 'degraded'` | Passed |
| UTC `YYYY-MM-DD` `endDate` inclusivity | Includes `23:59:59.999Z` and excludes next day `00:00:00.000Z` across `/incidents` and `/analytics/severity` | Passed |

## 4. Frontend Test Scenarios (`client/tests/`)

### `tests/components.test.jsx` (6 tests — All Passed)
- Renders `SeverityBadge`, `StatusBadge`, and `RoleBadge` labels consistently.
- Validates `IncidentForm` required lengths, `aria-invalid`, and `aria-describedby` links while blocking empty submission.
- Updates live character counts in `IncidentForm` as users type.
- Submits valid `IncidentForm` payloads cleanly.
- Renders `EmptyState` title and description.
- `ProtectedRoute` redirects unauthenticated users to `/login`.

### `tests/authAndUtils.test.jsx` (3 tests — All Passed)
- Validates `LoginPage` email/password before invoking `login`.
- Displays password mismatch error on `RegisterPage`.
- Formats durations (`null -> N/A`, `0.5 -> 30m`, `2.4 -> 2.4h`, `27 -> 1d 3h`) and user initials cleanly.

## 5. Bugs Caught & Fixed During Testing

1. **Missing `isActive` in assignee `.select()` projection (`server/src/services/incidentService.js`)**: Assigning incidents failed with `400 INVALID_ASSIGNEE` because `isActive` was excluded by the projection and evaluated to `undefined`. Fixed by selecting `` `${USER_PUBLIC_FIELDS} isActive` ``.
2. **Express 5 simple query parser operator key (`server/src/utils/sanitize.js`)**: `?severity[$ne]=low` parsed as a flat key `'severity[$ne]'` rather than a nested object, bypassing `key.startsWith('$')`. Fixed `hasMongoOperator` to also match `/\[.*\$/`.
3. **Disconnected health test cleanup (`server/tests/analytics.test.js`)**: Overwriting `mongoose.connection.readyState` with a data property broke `mongoose.disconnect()`. Switched to `vi.spyOn(mongoose.connection, 'readyState', 'get')`.
4. **Client ESLint JSX rule (`client/eslint.config.js`)**: Configured `varsIgnorePattern: '^[A-Z_]'` and `argsIgnorePattern: '^(_|[A-Z])'` so JSX component identifiers are recognized without unused-var false positives.
5. **Infinite `<Navigate>` loop in `ProtectedRoute` unit test (`client/tests/components.test.jsx`)**: Wrapped `<ProtectedRoute>` inside `<Routes>` alongside a `/login` route.
6. **`assignedTo` aggregation casting bug (`server/src/services/incidentService.js`, caught by CodeZero)**: Cast `assignedTo` to `ObjectId` so `assignedTo + sortBy=severity` returns matching records instead of `[]`.
7. **Reopen `ActivityLog.summary` overflow (`server/src/services/incidentService.js`, caught by CodeZero)**: Bounded reopen activity summary to `<= 500` chars so 500-char reopen reasons never trigger a post-save `ValidationError`.
8. **Validation, CSRF hex buffer & form accessibility refinements (caught by CodeZero)**: Fixed `formatZodIssues` source fallback, added `page.max(10000)` and `startDate <= endDate` check, validated 48-char hex buffers before `crypto.timingSafeEqual`, and upgraded `IncidentForm` with `aria-invalid`/`aria-describedby`/live counters/error contrast.

## 6. Known Testing Limitations & Dependency Audit Notes

- Running `npm audit --omit=dev` (December 2026 advisory database) reported:
  - `server/`: `mongoose@8.x` depends on `mongodb` driver versions flagged under advisories fixed in `mongoose@9.13.6`, and `zod@3.25.x` is flagged under an advisory fixed in `zod@4.6.7`. Both require major-version upgrades (`--force` breaking changes). Upgrading to `mongoose@9` + `zod@4` is tracked as a follow-up hardening item in `known-limitations.md`.
  - `client/`: `zod@3.25.x` flagged under the same major-version advisory.
- No automated E2E Playwright/Cypress suite is included; interactive browser verification via `chrome_devtools` could not run because the remote debugging MCP connection timed out awaiting user approval (`context deadline exceeded`).
- **Live HTTP E2E Smoke Verification (via Vite proxy `http://localhost:5173` → Express `:5000` → live local MongoDB):** **Passed** — verified `GET /api/v1/health` (`200 ok`, `database: connected`), `GET /` (`200`, 1643 bytes), cookie-based registration (`role: engineer`), `X-CSRF-Token`-protected `POST /incidents` (`INC-0015`), status transition (`investigating`), comment posting, resolution (`resolvedAt` populated), live `GET /dashboard/summary` (`total=15, active=6, resolved=9, mttrHours=2.2`), immutable activity log (`4` events recorded), and `POST /auth/logout`. Temporary smoke records (`INC-0015` and `smoke.qa@cloudops.local`) were cleaned up afterward.
- **Live Production E2E Smoke Verification (via Vercel same-origin proxy `https://cloudops-incident-manager.vercel.app/api/v1` → Render → MongoDB Atlas):** **Passed** — verified `GET /api/v1/health` (`200 ok`, `database: connected`), cookie-based registration (`role: engineer`, 48-char CSRF token), `GET /api/v1/auth/me` session persistence with first-party cookie, `X-CSRF-Token`-protected `POST /api/v1/incidents` (`INC-0003`), status transition (`investigating`), `GET /api/v1/dashboard/summary`, immutable activity log (`2` events), and `POST /api/v1/auth/logout`. Temporary QA records were deleted afterward.
- **GitHub Actions CI (`main`):** **Passed** — verified Run #2 (`cfbeebe`) and Run #3 (`6c65baa`) passed both **Backend Lint & Test** and **Frontend Lint, Test & Build** on Ubuntu / Node 22.
