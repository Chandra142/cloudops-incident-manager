# CloudOps — Technical Interview Preparation Guide

This guide explains every part of **CloudOps — Cloud Incident Management System** in clear, student-friendly language so you can confidently walk through and defend any file during a technical interview.

---

## 1. Plain-English Walkthrough of How CloudOps Works

1. A user opens the React app (served by Vite locally or Vercel in production).
2. `AuthContext` calls `GET /api/v1/auth/me` using an `HttpOnly` cookie to check if the user is already signed in.
3. On login or registration, Express verifies credentials with `bcrypt`, signs a JWT containing `{ sub: userId, role, csrf }`, sets the JWT inside an `HttpOnly` cookie, and returns `{ user, csrfToken }` in JSON.
4. React stores `csrfToken` only in memory (never in `localStorage`) and sends it in the `X-CSRF-Token` header on every `POST`, `PATCH`, `PUT`, or `DELETE` request.
5. Requests flow cleanly through: **Middleware → Controller → Service → Model → MongoDB**.
6. Every mutation (creating, updating, changing severity/status, assigning, resolving, reopening, commenting) automatically writes an immutable record to `activitylogs`.
7. Dashboard KPIs and analytics charts query real MongoDB aggregation pipelines — zero mock numbers.

---

## 2. Why the MERN Stack Was Selected

- **Single language (JavaScript)** across frontend and backend makes development fast and consistent.
- **MongoDB + Mongoose** fits semi-structured operational records (like `activitylogs` with `previousValue`/`updatedValue`) and provides strong aggregation pipelines for MTTR, distributions, and workload analytics.
- **Express.js** gives explicit, transparent control over middleware ordering (security headers, CORS, rate limiting, CSRF, validation, error handling).
- **React + Vite** offers fast local builds, modular components, and clean form/chart libraries (`react-hook-form`, `recharts`, `lucide-react`).

---

## 3. Core Concepts Explained Simply

- **React Component Architecture**: Small reusable primitives (`Badges`, `Modal`, `Avatar`, `StatCard`, `EmptyState`) sit under `components/common/` and `components/dashboard/`, composed by page components inside `pages/`. Layouts (`AppLayout`, `AuthLayout`) wrap routes cleanly.
- **JWT Authentication**: A JSON Web Token is a signed proof of identity. The server signs it with `JWT_SECRET` using HS256. On later requests, the server verifies the signature and expiration without needing a session table in memory.
- **Password Hashing (`bcrypt`)**: Passwords are never stored in plain text. `bcrypt` hashes them with a random per-user salt and configurable cost (`BCRYPT_SALT_ROUNDS=12`). Even if the database leaks, original passwords cannot be reversed.
- **Express Middleware**: Functions that run in sequence before a controller. In CloudOps: `helmet` → `cors` → `express.json(limit)` → `cookieParser` → `preventNoSqlInjection` → `rateLimit` → `authenticate` → `authorizeRoles` → `validate(zod)` → controller → centralized `errorHandler`.
- **Atomic ID Generation (`Counter`)**: Using `countDocuments() + 1` causes duplicate IDs if two requests arrive at the same millisecond. CloudOps uses MongoDB's atomic `findOneAndUpdate({ _id: 'incident' }, { $inc: { seq: 1 } }, { upsert: true, new: true })`, guaranteeing every concurrent request gets a unique `INC-XXXX`.
- **RBAC + Resource-Level Authorization**: Role-based checks (`authorizeRoles('admin')`) guard admin-only endpoints (`/assign`, `DELETE /incidents/:id`), while resource-level checks (`canUserModifyIncident`) ensure engineers can only edit or transition incidents they reported or are assigned to.
- **Database Indexes**: Indexes act like a book's index so MongoDB doesn't scan every document. Compound indexes like `{ status: 1, severity: 1, createdAt: -1 }` speed up filtered, sorted incident tables.
- **Error Handling**: Services throw structured `AppError` instances (`400`, `401`, `403`, `404`, `409`). One global `errorHandler` formats Mongoose `CastError`, `ValidationError`, duplicate keys (`11000`), and JSON parse errors into consistent JSON while hiding stack traces in production.

---

## 4. 28 Project-Specific Interview Questions & Answers

1. **How does CloudOps prevent someone from registering as an admin?**
   The Zod registration schema only allows `{ name, email, password, title, department }`, and `authService.registerUser` explicitly sets `role: ROLES.ENGINEER`. Even if an attacker sends `"role": "admin"`, the saved document is always an engineer.

2. **Why did you store JWT in an HttpOnly cookie instead of `localStorage`?**
   JavaScript cannot read `HttpOnly` cookies, which protects the session token from theft via XSS attacks.

3. **If cookies are sent automatically by browsers, how did you stop CSRF attacks?**
   Each JWT contains a random 24-byte `csrf` claim. Login/register/`/auth/me` return it in JSON; Axios keeps it in memory and sends it in `X-CSRF-Token`. On mutating cookie-authenticated requests, the backend compares the header against the JWT's `csrf` claim using `crypto.timingSafeEqual`.

4. **Why do you use `crypto.timingSafeEqual` for CSRF comparison?**
   Standard `===` can leak byte-by-byte matching information via tiny timing differences. `timingSafeEqual` compares equal-length buffers in constant time.

5. **How does CloudOps handle both Vercel↔Render cross-origin cookies and local dev?**
   Locally, Vite proxies `/api` to `http://localhost:5000`, so cookies are same-origin (`SameSite=Lax`). In production, setting `COOKIE_SAME_SITE=none` with `NODE_ENV=production` enables `SameSite=None; Secure` over HTTPS, paired with an explicit `CLIENT_URL` CORS allow-list and `credentials: true`.

6. **How do you guarantee `INC-0001`, `INC-0002` never collide under concurrent requests?**
   A separate `counters` collection uses MongoDB's atomic `findOneAndUpdate` with `$inc: { seq: 1 }`. MongoDB serializes updates to that single document, so parallel requests always get distinct numbers.

7. **Why did you support looking up incidents by both `INC-0001` and MongoDB `ObjectId`?**
   Human-readable URLs like `/incidents/INC-0001` are clearer for engineers and demos, while internal integrations or tests can still pass MongoDB `_id` values.

8. **What happens if someone passes `/api/v1/incidents/invalid-id` vs `/api/v1/incidents/INC-9999`?**
   Malformed identifiers fail Zod/format validation and return `400 Bad Request`; validly formatted identifiers that don't exist in MongoDB return `404 Not Found`.

9. **How is the incident lifecycle enforced?**
   `ALLOWED_STATUS_TRANSITIONS` defines permitted next states for every status. `updateIncidentStatus` rejects same-status updates and disallowed jumps (like `open -> closed`) with `400 INVALID_STATUS_TRANSITION`.

10. **What happens when an incident is resolved vs reopened?**
    Resolving requires `resolutionNotes` (min 10 chars), sets `resolvedAt`, clears `closedAt`, and logs `incident_resolved`. Reopening from `resolved` or `closed` increments `reopenCount`, records `lastReopenedAt`, clears `resolvedAt`/`closedAt`, and logs `incident_reopened`.

11. **Can an engineer edit or close another engineer's incident?**
    No. `canUserModifyIncident` returns `true` only for admins, the reporter, or the currently assigned engineer. Otherwise the API returns `403 Forbidden`.

12. **How are password hashes prevented from leaking?**
    `passwordHash` is defined with `select: false` in Mongoose, stripped in both `toJSON` and `toObject` transforms, and excluded explicitly in `.select('-passwordHash')` queries.

13. **How do you prevent NoSQL operator injection (e.g., `?severity[$ne]=low`)?**
    `preventNoSqlInjection` recursively strips keys starting with `$` or containing `.` from `req.body` and rejects requests containing `$` or `.` keys in `req.query` or `req.params` with `400`. Zod schemas then enforce strict allow-listed types and enums.

14. **Why didn't you use `express-mongo-sanitize`?**
    Express 5 makes `req.query` a read-only getter, which breaks older sanitizer packages that try to reassign `req.query`. Writing a small custom helper + Zod `req.validated` works cleanly in Express 5.

15. **How is regex ReDoS prevented in incident search?**
    Search text is passed through `escapeRegex()` before constructing `new RegExp(..., 'i')`, neutralizing special regex characters like `(a+)+`.

16. **How is MTTR calculated, and what if zero incidents are resolved?**
    A MongoDB aggregation pipeline filters `{ resolvedAt: { $ne: null } }`, subtracts `createdAt` from `resolvedAt`, averages positive durations, and converts to hours/minutes. With zero resolved timestamps, it returns `null`, and the UI renders `N/A` cleanly instead of `0h` or `NaN`.

17. **Why does sorting by severity use a MongoDB aggregation pipeline?**
    Alphabetical sorting puts `critical, high, low, medium` in the wrong priority order. Adding a computed `severityRank` (4, 3, 2, 1) sorts accurately by operational priority.

18. **How do you keep activity logs trustworthy?**
    Every schema field in `ActivityLog` has `immutable: true`, there are no `PATCH`/`PUT`/`DELETE` routes for activity logs, and entries are created solely inside backend service functions after validated mutations succeed.

19. **What happens to comments and activity logs when an admin deletes an incident?**
    `deleteIncident` runs `Promise.all` to delete associated `ActivityLog` documents, `Comment` documents, and the `Incident` document so no orphaned records remain.

20. **How did you prevent excessive database queries on the list endpoint?**
    Zod validates `limit` between `1` and `50` (default `10`), rejecting requests like `?limit=500` with `400`.

21. **How are daily incident trend charts zero-filled?**
    MongoDB only returns dates that actually had incidents. `generateDayBuckets` walks every UTC day in the selected range and fills missing days with `0` so Recharts plots continuous time axes.

22. **Why validate on both React (`react-hook-form` + Zod) and Express (Zod)?**
    Frontend validation gives instant user feedback; backend validation guarantees data integrity and security because anyone can bypass the UI using curl or Postman.

23. **How do automated backend tests avoid touching your development or production database?**
    Tests spin up an isolated in-memory MongoDB instance via `mongodb-memory-server` and wipe collections in `beforeEach`.

24. **Why does `vitest` run server test files sequentially (`fileParallelism: false`)?**
    Each test file manages a MongoDB Memory Server instance cleanly without port/download contention or excessive memory spikes on developer laptops and CI runners.

25. **What does `/api/v1/health` check?**
    It checks `mongoose.connection.readyState === 1`, returning `200 ok` when connected and `503 degraded` if the database disconnects — useful for Render health checks and monitoring.

26. **What is the biggest security trade-off in the current session design?**
    A stateless JWT cannot be individually revoked before expiration without server-side state (like a denylist or refresh tokens). Keeping TTL at 24h limits exposure; adding refresh-token rotation is a clear future improvement.

27. **How does the GitHub Actions CI pipeline protect code quality?**
    On every push and PR, CI runs ESLint and Vitest on the backend, then ESLint, React Testing Library tests, and `vite build` on the frontend using Node 22.

28. **How did you structure AI-assisted development vs mandatory Code0 tasks?**
    Core boilerplate, wiring, and tests were built iteratively and verified by executing real lint, test, and build commands. The five assessment-required Code0 activities (`docs/CODE0_TASKS.md`) are kept explicitly Pending until performed personally in VS Code using the Code0 extension, avoiding any fabricated evidence.
