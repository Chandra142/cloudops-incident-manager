# Mandatory Code0 Development Tasks

This technical assessment requires genuine usage of the **Code0 VS Code extension**:
https://marketplace.visualstudio.com/items?itemName=frigga.code0

> **Integrity Notice:** The AI assistant did **not** impersonate Code0 or fabricate Code0 usage. All five tasks below are reserved for the developer to run personally inside VS Code with the Code0 extension. After completing each task, record the real prompt, actual output, verification steps, and optional screenshot inside [`docs/code0-experience.md`](./code0-experience.md).

---

## Task 1 — MongoDB Incident Schema Review & Optimization

- **Relevant files:**
  - `server/src/models/Incident.js`
  - `server/src/models/Counter.js`
  - `server/src/models/ActivityLog.js`
- **Focused Code0 prompt to submit:**
  > "Review `server/src/models/Incident.js`, `Counter.js`, and `ActivityLog.js` for a MERN incident management app. Identify any redundant or suboptimal indexes, potential race conditions in `incidentId` generation, schema validation gaps, or aggregation bottlenecks as the collection grows beyond 100k documents. Suggest concrete, minimal improvements without overengineering."
- **What to independently verify:**
  - Check whether any suggested index changes duplicate single-field vs compound index prefixes (use MongoDB index ESR rule: Equality, Sort, Range).
  - Verify `Counter.getNextSequence` stays atomic under concurrent inserts.
  - Ensure `Incident` `toJSON` and `ActivityLog` immutability still pass tests.
- **Verification commands:**
  ```bash
  cd server
  npm run lint
  npm test -- tests/incidents.test.js
  ```

---

## Task 2 — Express Incident Validation Middleware Review & Improvement

- **Relevant files:**
  - `server/src/middleware/validate.js`
  - `server/src/validators/incidentValidators.js`
  - `server/src/middleware/sanitize.js`
- **Focused Code0 prompt to submit:**
  > "Review `server/src/middleware/validate.js` and `server/src/validators/incidentValidators.js` (Express 5 + Zod v3). Check for edge cases such as inverted date ranges (`startDate > endDate`), whitespace-only inputs, Express 5 read-only `req.query` handling, and clear field-level error messages. Propose and implement minimal refinements."
- **What to independently verify:**
  - Confirm `startDate` after `endDate` is handled consistently if you add a `.refine()`.
  - Ensure valid `GET /api/v1/incidents` query filters still work and `limit > 50` returns `400`.
  - Confirm NoSQL injection query test (`?severity[$ne]=low`) still returns `400`.
- **Verification commands:**
  ```bash
  cd server
  npm run lint
  npm test
  ```

---

## Task 3 — React Incident Form Refactoring & Accessibility Review

- **Relevant files:**
  - `client/src/components/incidents/IncidentForm.jsx`
  - `client/src/validators/schemas.js`
  - `client/src/pages/CreateIncidentPage.jsx`
  - `client/src/pages/EditIncidentPage.jsx`
- **Focused Code0 prompt to submit:**
  > "Review `client/src/components/incidents/IncidentForm.jsx` (React 19, React Hook Form, Zod, Tailwind v4). Improve accessibility attributes (`aria-invalid`, `aria-describedby` linked to field errors), add live character count feedback for title/description, and check for any usability issues when creating vs editing an incident."
- **What to independently verify:**
  - Test keyboard navigation (`Tab`, `Enter`, `Escape`) in the browser.
  - Check light and dark mode contrast on error messages and helper hints.
  - Confirm React Testing Library form tests still pass after any label/DOM edits.
- **Verification commands:**
  ```bash
  cd client
  npm run lint
  npm test
  npm run build
  ```

---

## Task 4 — Authentication & Authorization Security Review

- **Relevant files:**
  - `server/src/middleware/auth.js`
  - `server/src/services/authService.js`
  - `server/src/services/incidentService.js`
  - `server/src/app.js`
  - `client/src/services/api.js`
- **Focused Code0 prompt to submit:**
  > "Perform a security review of the authentication, CSRF protection, cookie settings, CORS policy, rate limiting, and RBAC checks across `server/src/middleware/auth.js`, `server/src/services/authService.js`, `server/src/services/incidentService.js`, and `server/src/app.js`. Flag any privilege-escalation paths, token-leakage risks, timing-attack risks, or production deployment misconfigurations (Vercel + Render)."
- **What to independently verify:**
  - Confirm public registration cannot produce an `admin` account.
  - Confirm cookie-authenticated `POST/PATCH/DELETE` fails with `403` when `X-CSRF-Token` is missing or wrong.
  - Verify `passwordHash` is absent from all API responses.
  - Review any cookie `SameSite` / `Secure` recommendations specifically for HTTPS cross-origin deployments.
- **Verification commands:**
  ```bash
  cd server
  npm test -- tests/auth.test.js
  ```

---

## Task 5 — Automated API Test Generation & Debugging

- **Relevant files:**
  - `server/tests/auth.test.js`
  - `server/tests/incidents.test.js`
  - `server/tests/analytics.test.js`
  - `server/tests/helpers.js`
- **Focused Code0 prompt to submit:**
  > "Analyze `server/tests/incidents.test.js` and `server/tests/analytics.test.js` and write additional edge-case Supertest + Vitest tests covering: (1) closing a resolved incident and reopening a closed incident, (2) date-range filtering with YYYY-MM-DD endDate inclusivity, (3) password change with wrong vs correct currentPassword via `PATCH /api/v1/users/me`, and (4) `assignedTo` validation errors."
- **What to independently verify:**
  - Confirm every new test fails if the corresponding rule is broken (no hollow assertions).
  - Run the entire test suite against `mongodb-memory-server` (never production).
  - Update `docs/testing-report.md` with the new real test counts if you add tests.
- **Verification commands:**
  ```bash
  cd server
  npm test
  ```
