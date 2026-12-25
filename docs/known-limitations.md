# Known Limitations

1. **No Real Cloud Infrastructure Integrations**: CloudOps simulates an incident management workflow. It does not connect to AWS, GCP, Kubernetes, Datadog, or PagerDuty webhooks.
2. **Polling / Manual Refresh (No WebSockets)**: Incident updates and activity timelines refresh on navigation and after mutations rather than via live WebSocket streams.
3. **In-Memory Rate Limiting**: `express-rate-limit` uses the default in-memory store, which resets on server restart and is not shared across multiple horizontal backend instances. Production scaling would require a Redis-backed store.
4. **No Multi-Tenant Workspaces or Email Notifications**: All authenticated users belong to a single team workspace. Email/Slack alerting on critical incidents or assignments is outside scope.
5. **Regex Search Performance**: Incident search uses escaped case-insensitive regular expressions so partial codes like `INC-00` work cleanly. At very large scale (hundreds of thousands of documents), migrating search to MongoDB Atlas Search would improve performance.
6. **Single-Token Session Model (No Refresh Token Rotation)**: Sessions use a single 24-hour signed JWT in an `HttpOnly` cookie with CSRF protection. Immediate server-side revocation before expiry (e.g., for compromised accounts) would require a token denylist or refresh-token table.
7. **Reopen Affects Current MTTR Calculation**: Reopening a resolved incident clears `resolvedAt` so an active recurring issue is not counted as currently resolved. The historical resolution event remains preserved in `activitylogs`, though cumulative per-cycle SLA reporting is not yet implemented.
8. **ESLint v9 Deprecation Warning**: The repository pins ESLint v9.39.x for broad compatibility with `eslint-plugin-react-hooks` v5.x. Upgrading to ESLint v10 can be done once all frontend plugins publish verified v10 support.
9. **Pending Manual Code0 Tasks**: The five assessment-required Code0 VS Code extension tasks are documented in `docs/CODE0_TASKS.md` and marked **Pending** until executed by the developer.
10. **External Deployment & Atlas Not Yet Provisioned**: Local configs (`render.yaml`, `client/vercel.json`, `.env.example`) are prepared, but live deployment URLs require the developer's MongoDB Atlas, Render, and Vercel accounts.
