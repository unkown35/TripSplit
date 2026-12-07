# Implementation plan

**Phase 06 is verified on hosted Supabase.** Phase 06B prepared the repository, Vercel and the Turnstile frontend. Public verification is pending the GitHub target, protected hosting setup, and approved hosted Auth configuration. SMTP remains a separate email-delivery gate. See the [deployment runbook](DEPLOYMENT.md) and [test evidence](TEST_REPORT.md).

| Phase | Priority and work | Dependency and exit gate |
| --- | --- | --- |
| 01 · Foundation | Product baseline, stack, branded landing and workspace shell, route boundaries, smoke tests. | Local lint, strict type check, smoke tests and production build pass. Planned screens are identifiable as previews. |
| 02 · Persistence and security | Supabase SDK and configured local app, authentication and profile provisioning, additive migration, RLS, grants, schema types. | Local PostgreSQL roles verify access and integrity. Verify project link and migration history, preflight and obtain approval, then apply and verify the migration and perform live authenticated browser/API checks. |
| 03 · Trips and membership | Create, list and join trips, invites, membership windows and admin roles, working trip overview/settings foundations. | Validate invite lifecycle, repeat joins, membership boundaries and access for inactive members. Covers trip collaboration after refresh. |
| 04 · Routes and legs | Stateful multi-stop editor, all transport modes, stays, schedule validation, insert/remove/reorder, keyboard controls. | Verify route adjacency, untouched-leg preservation, shared mode persistence and conflict handling. |
| 05 · Expenses and balances | Equal/exact splits, fixed costs, effective-time eligibility and audited overrides, location-linked ledger and live balances. | Passed hosted Rajasthan, authorization, concurrency and shared browser checks. Local PostgreSQL and TypeScript tests cover rounding, precision and randomized reconciliation. |
| 06 · Analytics, settlement and closure | Reconciled breakdowns, exact SettleIQ and larger-group matching, administrator closure and immutable report. | Hosted Rajasthan, concurrent closure and browser checks passed. The exact solver passed the greedy counterexample and randomized oracle comparison. |
| 06B · Secure early deployment | GitHub snapshot, protected Vercel preview, Turnstile, production Auth settings and public verification. | Owner approves the publication target and Auth changes. Hosted CAPTCHA and deployed guest workflows pass before the public launch. |
| 07 · Collaboration and maps | P1 Realtime, activity, budgets, MapLibre/Geoapify, TripFlex, optional destination associations. | Verify independent-client updates, refresh recovery, credential-free manual flows and truthful route labeling. P0 checks remain green. |
| 08 · Evaluator experience | Isolated editable demo, mobile polish, keyboard and accessibility review, working landing actions. | Verify demo isolation and persistence, mobile input and accessibility without leaking real trip data. |
| 09 · Release | Full acceptance testing and security review, public hosting and GitHub, release README, real screenshots and optional video. | Every official edge case passes against the intended deployment, durable nested routing works, licensing and secret checks pass, and evaluation availability is confirmed. |

Only start P2 once the mandatory release gates and selected P1 features are stable. Use the official Rajasthan case from the specification as an integration fixture with independent accounts and persisted state.
