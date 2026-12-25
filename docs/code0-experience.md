# Code0 Development Experience Log

This document records the five mandatory development activities performed using the **Code0 / CodeZero VS Code extension** (`frigga.code0` v2.3.9, model `GPT-6.3-Astra` via Codex provider, `asks first` read-only review mode) against commit `86c013f` on `main`.

> **Actual Combined Prompt Submitted in CodeZero:**
> A single structured read-only engineering review prompt covering Tasks 1–5 across `server/src/models/`, `server/src/middleware/`, `server/src/validators/`, `server/src/services/`, `client/src/components/incidents/IncidentForm.jsx`, `client/src/services/api.js`, `client/vercel.json`, `server/tests/`, and `client/tests/` (citing exact file paths and line numbers; no files modified by CodeZero until independently reviewed).

![CodeZero VS Code session](./screenshots/codezero-session.jpg)
![CodeZero Final Engineering Review summary](./screenshots/codezero-review-summary.png)
![CodeZero recommended improvements](./screenshots/codezero-review-recommendations.png)

---

## Activity 1 — MongoDB Incident Schema Review and Optimization

- **Activity name:** MongoDB Incident Schema Review and Optimization
- **Development problem:** Audit index coverage (ESR rule), `Counter` concurrency safety, schema validation gaps, and scaling bottlenecks past 100k incidents.
- **Actual Code0 prompt:** Task 1 section of the combined read-only engineering review prompt submitted to CodeZero (`frigga.code0` v2.3.9).
- **Code0 suggestion or generated change:**
  - Confirmed `Counter.getNextSequence()` safely uses atomic `findOneAndUpdate` + `$inc` with unique `incidentId`.
  - **High bug caught:** `buildIncidentFilter()` passed `assignedTo` as a string, which Mongoose does **not** auto-cast inside `Incident.aggregate()` when `sortBy=severity`, causing positive `meta.total` with an empty `data` array.
  - **High bug caught:** `updateIncidentStatus()` allowed a 500-char reopen `reason` while `ActivityLog.summary` is also capped at 500 chars; prepending text caused a `ValidationError` *after* saving the incident (partial update).
  - Recommended ESR tie-breaker indexes (`{ createdAt: -1, _id: -1 }`, `{ status: 1, createdAt: -1, _id: -1 }`, `{ assignedTo: 1, createdAt: -1, _id: -1 }`), `match`/`immutable` on `incidentId`, and flagged future scaling options (cursor pagination, Atlas Search, transactions).
- **Files affected:** `server/src/models/Incident.js`, `server/src/services/incidentService.js` (also reviewed `Counter.js`, `ActivityLog.js`).
- **Independent verification:** Confirmed both High bugs in source (`incidentService.js` lines 83–85, 117–137, 342–347). Applied fixes: cast `assignedTo` to `new mongoose.Types.ObjectId(...)`, added `_id: -1` tie-breaker to aggregation `$sort`, truncated reopen `summary` safely to `<= 500` chars, added `match`/`immutable` on `incidentId`, and added ESR compound indexes. Verified with regression tests in `server/tests/incidents.test.js`.
- **Final outcome:** Accepted and implemented high-priority correctness fixes and ESR indexes. Deferred cursor pagination, Atlas Search migration, and MongoDB transactions (appropriate future improvements noted in `docs/known-limitations.md`).
- **Supporting screenshot, if available:** [`docs/screenshots/codezero-review-summary.png`](./screenshots/codezero-review-summary.png), [`docs/screenshots/codezero-review-recommendations.png`](./screenshots/codezero-review-recommendations.png)
- **Completion status:** **Completed**

---

## Activity 2 — Express Incident Validation Middleware Implementation / Improvement

- **Activity name:** Express Incident Validation Middleware Implementation / Improvement
- **Development problem:** Verify Express 5 read-only `req.query` handling, NoSQL operator rejection, date-range edge cases, pagination abuse, and error formatting.
- **Actual Code0 prompt:** Task 2 section of the combined read-only engineering review prompt submitted to CodeZero (`frigga.code0` v2.3.9).
- **Code0 suggestion or generated change:**
  - Confirmed Express 5 `req.query` compatibility (`req.validated.query`) and flat-key NoSQL rejection (`severity[$ne]`).
  - Flagged missing `startDate > endDate` inverted-range check, unbounded `page` parameter, and `formatZodIssues()` defaulting root errors to `"body"` even for `"query"` / `"params"`.
- **Files affected:** `server/src/middleware/validate.js`, `server/src/validators/incidentValidators.js` (also reviewed `server/src/middleware/sanitize.js`).
- **Independent verification:** Verified `validate.js` hardcoded `'body'` fallback, `page` had no `.max()`, and inverted ranges returned empty `200` responses. Updated `formatZodIssues(error, source)`, added `page.max(10000)`, and added `.superRefine()` rejecting `startDate > endDate` (preserving UTC end-of-day expansion for date-only strings). Verified with new tests in `server/tests/incidents.test.js` and `server/tests/analytics.test.js`.
- **Final outcome:** Accepted and implemented all three validation refinements. Retained existing regex escaping and `preventNoSqlInjection` guard.
- **Supporting screenshot, if available:** [`docs/screenshots/codezero-review-summary.png`](./screenshots/codezero-review-summary.png), [`docs/screenshots/codezero-review-recommendations.png`](./screenshots/codezero-review-recommendations.png)
- **Completion status:** **Completed**

---

## Activity 3 — React Incident Form Development / Refactoring

- **Activity name:** React Incident Form Development / Refactoring
- **Development problem:** Improve accessibility attributes, error contrast, live character counts, and create-vs-edit usability in `IncidentForm.jsx`.
- **Actual Code0 prompt:** Task 3 section of the combined read-only engineering review prompt submitted to CodeZero (`frigga.code0` v2.3.9).
- **Code0 suggestion or generated change:**
  - Flagged missing `aria-invalid`, `aria-describedby` error association, `required`, `aria-busy`, and live character counters for `title` (160) and `description` (5000).
  - Flagged light-mode contrast on `text-red-500` error text (~3.81:1) vs `text-red-700 dark:text-red-400`.
  - Noted inactive engineers were not filtered out of the Create Incident assignee dropdown.
- **Files affected:** `client/src/components/incidents/IncidentForm.jsx` (also reviewed `client/src/validators/schemas.js`).
- **Independent verification:** Checked `IncidentForm.jsx` and verified all findings. Added `required`, `aria-busy`, `aria-invalid`, `aria-describedby`, `useWatch`-driven trimmed character counters (`title`: `/ 160`, `description`: `/ 5000`), `text-red-700 dark:text-red-400` error contrast, and inactive-user filtering in the assignee dropdown. Verified with React Testing Library tests in `client/tests/components.test.jsx` and `vite build`.
- **Final outcome:** Accepted and implemented accessibility, contrast, live counter, and inactive-assignee filtering improvements. Unsaved-change navigation guards deferred as minor enhancement.
- **Supporting screenshot, if available:** [`docs/screenshots/codezero-review-summary.png`](./screenshots/codezero-review-summary.png), [`docs/screenshots/codezero-review-recommendations.png`](./screenshots/codezero-review-recommendations.png)
- **Completion status:** **Completed**

---

## Activity 4 — Authentication and Authorization Security Review

- **Activity name:** Authentication and Authorization Security Review
- **Development problem:** Audit `HttpOnly` JWT cookies, CSRF verification, privilege escalation, RBAC, CORS, rate limiting, and the Vercel same-origin proxy + Render + Atlas deployment.
- **Actual Code0 prompt:** Task 4 section of the combined read-only engineering review prompt submitted to CodeZero (`frigga.code0` v2.3.9).
- **Code0 suggestion or generated change:**
  - Verified strong baseline: `HttpOnly`, `Secure` in prod, explicit HS256, 32-char prod secret enforcement, role forced to `'engineer'` on registration, resource-level ownership checks, explicit CORS allowlist, and same-origin Vercel proxy.
  - Flagged conditional **High** policy note: public registration immediately grants org-wide incident visibility (acceptable for isolated assessment/demo, should be invite/approval-gated for real internal ops data).
  - Flagged **Medium** items: existing JWTs survive password changes, in-memory per-instance rate limiter.
  - Flagged **Low** item: CSRF check compared JS string length before `Buffer.from()` instead of validating 48-char hex format and comparing decoded 24-byte buffers with `crypto.timingSafeEqual`.
- **Files affected:** `server/src/middleware/auth.js` (also reviewed `authService.js`, `incidentService.js`, `app.js`, `client/src/services/api.js`, `client/vercel.json`).
- **Independent verification:** Confirmed the string-length comparison flaw in `auth.js` lines 81–90 and tightened it to validate `/^[a-f0-9]{48}$/` and compare `Buffer.from(..., 'hex')` in constant time. Verified auth/CSRF tests pass. Documented public registration scope, session revocation (`tokenVersion`), and Redis rate limiting honestly as trade-offs in `docs/known-limitations.md`.
- **Final outcome:** Accepted and implemented constant-time hex-buffer CSRF fix. Kept public registration intentionally so reviewers can test the deployed assessment app directly; documented production access-policy controls needed for real enterprise use.
- **Supporting screenshot, if available:** [`docs/screenshots/codezero-review-summary.png`](./screenshots/codezero-review-summary.png), [`docs/screenshots/codezero-review-recommendations.png`](./screenshots/codezero-review-recommendations.png)
- **Completion status:** **Completed**

---

## Activity 5 — Automated API Test Generation and Debugging

- **Activity name:** Automated API Test Generation and Debugging
- **Development problem:** Identify missing edge-case coverage, weak assertions, and add targeted regression tests.
- **Actual Code0 prompt:** Task 5 section of the combined read-only engineering review prompt submitted to CodeZero (`frigga.code0` v2.3.9).
- **Code0 suggestion or generated change:**
  - Confirmed 4 coverage gaps: (1) closing a resolved incident & reopening a closed incident, (2) UTC `YYYY-MM-DD` `endDate` inclusivity, (3) wrong vs correct `currentPassword` on `PATCH /api/v1/users/me`, and (4) malformed/nonexistent/inactive `assignedTo` errors.
  - Proposed concrete Vitest + Supertest test cases for all four plus regression tests for the `assignedTo + sortBy=severity` aggregation bug and 500-char reopen reason bug.
- **Files affected:** `server/tests/auth.test.js`, `server/tests/incidents.test.js`, `server/tests/analytics.test.js`, `client/tests/components.test.jsx`.
- **Independent verification:** Added 9 new automated tests (8 backend + 1 frontend character-counter test + stronger `aria-invalid`/`aria-describedby` assertions) and ran the full test suite against `mongodb-memory-server` using local MongoDB 9.0 (`MONGOMS_SYSTEM_BINARY`) plus `client/` jsdom tests.
- **Final outcome:** Accepted and integrated all 4 requested edge-case test groups and regression tests for both High bugs caught in Task 1.
- **Supporting screenshot, if available:** [`docs/screenshots/codezero-review-summary.png`](./screenshots/codezero-review-summary.png), [`docs/screenshots/codezero-review-recommendations.png`](./screenshots/codezero-review-recommendations.png)
- **Completion status:** **Completed**
