# Architecture

## Application and authentication

The React and TypeScript single-page app starts in `src/main.tsx`. `src/app` owns routing and the not-found boundary. `src/features` contains the landing, Auth and trip workspace features. Shared layout and UI primitives live in `src/components`. `src/styles/index.css` defines Tailwind theme tokens and shared components. Vite processes Tailwind via its first-party Vite plugin. Fontsource serves the specified variable fonts from the build. [Tailwind Vite setup](https://tailwindcss.com/docs/installation/using-vite)

| Route | Current behavior | Feature phase |
| --- | --- | --- |
| `/` | Landing, static sample route, and workflow | 01 foundation, actions in 03 and 08 |
| `/workspace` | Routes to the signed-in trip list | 03 |
| `/auth`, `/account` | Email/password, guest onboarding, session restore, profile and logout | 02–03 |
| `/trips`, `/trips/new`, `/join`, `/join/:inviteToken` | Protected database-backed trip list, creation and redemption | 03 |
| `/trips/:tripId`, `/trips/:tripId/members`, `/trips/:tripId/settings` | Dashboard, participation, invitations and settings | 03 |
| `/trips/:tripId/itinerary` | Shared journey timeline with stop, schedule and mode editing for active members | 04 |
| `/trips/:tripId/expenses` | Participation-aware expense ledger and balances | 05 |
| `/trips/:tripId/analytics`, `/trips/:tripId/settlement` | Live analytics, payment instructions and the finalized financial report | 06 |
| Unknown path | Not-found page with a home link | 01 |

The reserved `/trips/preview` hierarchy retains the original static route previews. Private trip IDs require authentication and membership. The Vercel config serves the SPA for nested paths and applies a CSP that permits Turnstile and the linked Supabase endpoint. [Deployment runbook](DEPLOYMENT.md)

One typed Supabase client loads on demand. It uses the publishable configuration, email/password and anonymous Auth, PKCE, persisted sessions, and automatic token refresh. Guest onboarding saves a display name through the same profile provisioning path as email accounts. A guest session has an authenticated user ID and follows the same membership policies. The public API key provides no private trip access on its own. Login and guest onboarding accept only internal return paths. Email confirmation uses the same-origin `/auth` callback and keeps invitation return paths in tab storage.

Turnstile tokens are held in form memory and consumed once. New submissions on public hosts require a configured live site key. Supabase verifies tokens when hosted enforcement is enabled. Loopback testing can use a separate development backend. Session restore and safe return paths use the existing Supabase flow.

## PostgreSQL foundation

Use UUID primary keys for durable entities, an IANA timezone and ISO currency for each trip, UTC `timestamptz` for instants, and trip-local date boundaries for schedule and analytics display. Mutable aggregates carry a version and audit timestamps. Use foreign keys and unique constraints for structural rules and transactions for cross-row rules.

| Entity | Relationships and integrity |
| --- | --- |
| `profiles` | Auth user ID as PK and FK, display information with scoped reads, creation and update times. |
| `trips` | Creator, name, date range, supported currency, validated timezone, optional budget, demo flag, open/closed state, closure actor and instant, version and route revision. Origin and destination are the first and last live stops. A trigger guards currency after the first expense. |
| `trip_members` | Unique trip/user pair, immutable `joined_at`, audited effective dates, optional end, role, status and version. Departed membership identities are retained. |
| `trip_invites` | Trip, creator, token and code digests, expiry, revocation and use limits. The admin RPC lists safe metadata and returns the credentials once at creation. Redemption locks the trip and enforces membership, expiry and capacity. |
| `route_stops` | Stable trip-scoped IDs, unique live positions, named place, optional coordinates, optional arrival/departure, stay duration and notes. Archive by clearing the active position and retaining the row for historical references. |
| `route_legs` | Composite FKs for both endpoints within the same trip. Distinct endpoints, at most one live leg in each direction per stop, one of six modes and optional distance, duration and estimate source. Phase 04 validates adjacency and cross-stop chronology in the route transaction. |
| `expenses` | Composite same-trip FK to payer membership. Author, title, category, occurrence instant, currency-unit amount, split type, fixed-cost marker, version, notes and timestamps. Voids retain the row with an actor and time. An optional same-trip stop or leg association can reference archived rows. |
| `expense_shares` | Unique expense/member pair, same-trip composite FKs, nonnegative allocated minor units, committed participant marker, optional override reason and author. A transaction validates the combined total and duplicate-free inputs. |
| `tripsplit_private.activity_logs` | Internal audit table with scoped actor, action, time and details. Records trip, settings, participation and route changes. The user-facing activity view is scheduled for 07. |
| `tripsplit_private.mutation_requests` | Internal journal keyed by actor, operation and request ID. Trip creation, invitation creation and itinerary saves check the request fingerprint and retain the result. |
| `tripsplit_private.join_attempts` | Private RLS-enabled counter allowing at most twelve redemption attempts per authenticated identity per fifteen-minute bucket. Failed attempts persist. |
| `trip_reports` | One immutable snapshot per closed trip with metadata, reconciled balances, analytics and settlement algorithm version. RLS preserves historical member access. |

Composite foreign keys protect same-trip references. Ordered live stops use a deferrable uniqueness constraint, and historical stop and leg associations remain valid through archiving. Restrictive references preserve the payer, membership and itinerary links used by existing financial records. Profile rows follow their Auth identity. Auth accounts attached to retained trip data need a future account-retirement or anonymization workflow. Stop preferences, route geometry, multiple participation intervals, settlement payments and P1/P2 features remain extensions.

## Grants, policies and future transactions

1. The migration explicitly enables RLS on all eight public tables and both internal tables. It clears default grants and allows authenticated members to read their trips, roster, itinerary and ledger. Retained memberships continue granting shared reads after departure or closure. The two private definer helpers avoid recursive roster policies and derive their actor from `auth.uid()`.
2. Trip-related table writes are unavailable to browser roles, including admins. Invitation digests and internal tables have no client read grants. Profiles contain display data only. Members of a common trip may see each other's display profiles. A user can update only their own display name or avatar. The Auth email and Auth metadata stay in the Auth schema.
3. `ensure_profile()` and the seven workspace RPCs derive the actor from the session, fix an empty search path and grant execution to `authenticated`. Profile provisioning runs after sign-in. Trip roles are independent of editable Auth metadata.
4. Trip mutations lock the trip before changing child records. Creation and redemption also serialize by actor where they enforce quotas and idempotency. Settings, itinerary and each membership have independent versions. Closed trips deny mutations. Itinerary saves require a currently eligible admin or member. Settings and roster changes require a currently eligible administrator.
5. A scheduled departure keeps current access until its effective instant. The server uses an inclusive start and exclusive end, and requires a currently eligible administrator with an open-ended window before scheduling removal of the last one. Adjustments record the actor, original join time and a reason. Retained membership grants shared reads. Redemption cannot reactivate it.
6. The client refetches on save and explicit refresh. Phase 07 Realtime events will invalidate scoped queries, with refresh and reconnect as fallbacks.

## Itinerary transaction and history

`read_trip_route` returns the trip revision and ordered live stops and legs in one RLS-filtered snapshot. The editor starts from that revision. It retains modes by directed stop pair and requires an explicit choice for each new connection. Saving sends one ordered plan with a request ID. `save_trip_route` locks the trip, checks eligibility, version and timezone, and commits stops, legs, revision and audit together. It validates exactly one leg per adjacent pair, chronological times and trip date bounds. The same request can be replayed safely. A stale editor offers an explicit reload.

Removed stops and obsolete legs retain their rows and leave the active timeline. Matching directed legs keep their identity and mode unless edited. If a mode change affects an expense-linked leg, the original mode stays on the archived leg and the active leg receives a new ID. Places or coordinates on expense-linked stops are protected from repurposing. Phase 05 can follow the retained same-trip foreign keys to render history, while new route selections can use the live snapshot. The ordered route and its optional coordinates will feed Phase 07 mapping.

## Financial and scheduling rules

- Amounts travel as decimal strings of integer minor units in the ledger RPCs. The browser parses and previews with `bigint`. PostgreSQL caps each expense at 9,007,199,254,740,991 minor units and active trip expenditure at 9,223,372,036,854,775,807. SQL sums use exact numeric arithmetic. The base currency stays locked after the first expense, including after a void.
- Eligibility at occurrence is `effective_from <= occurred_at < effective_until` with an open-ended upper range when there is no exit. The actual join time is immutable. Financial edits revalidate the payer and all selected shares against the current roster. A fixed booking records its committed participants. A commitment outside the effective dates requires an admin override with a stored reason and actor.
- `write_trip_expense` locks the trip before checking the current actor, financial state, version and idempotency journal. The same lock orders membership, itinerary and expense writes and is also the contract for Phase 06 closure. The server allocates equal-split remainder units by ascending membership UUID. Exact splits must reconcile. Metadata edits keep the allocation rows, and financial edits preserve the prior allocation in the audit log. Voids keep the expense and its shares for history.
- `read_trip_ledger` returns an RLS-filtered snapshot with trip total, a page of active expenses and all membership balances. The balance contract is `member_id`, `paid_minor`, `share_minor` and `net_minor` as decimal strings for the amounts. Filtering only changes the expense page. Aggregations exclude voids and include inactive members. Any Phase 06 caller can use the same balance fields and take the trip lock when closing.
- `read_trip_financials` reuses the FairSplit trip total and balance contract within one statement. It adds per-expense reconciliation, category totals, trip-local dates and one location bucket per expense. Analytics charts use display-only numbers and show exact currency strings in tooltips and textual data. Days render in windows of up to 31 with navigation to the next spending day. [Recharts chart sizing](https://recharts.github.io/en-US/guide/sizes/)
- Validate arrival and departure order within and between stops where times exist. Route history stays separate from the financial ledger. Phase 07 maps use MapLibre and Geoapify with applicable attribution and quotas. When routing is unsupported, show a labeled schematic connection or manual duration per the specification.

### SettleIQ and closure

SettleIQ v1 sorts nonzero membership IDs deterministically. Its subset DP removes the last member of a prefix and adds a boundary whenever the current subset sums to zero. The stored predecessor reconstructs an order with the maximum number of zero-sum boundaries. This uses O(n × 2ⁿ) time and O(2ⁿ) space up to 16 nonzero balances. At larger sizes it matches debtors and creditors by outstanding amount with stable ID ties and labels the result heuristic.

Each connected component of a valid transfer graph sums to zero and needs at least one fewer transfer than its number of members. Maximizing the number of disjoint zero-sum groups therefore gives a lower bound of n minus that group count. Matching within each reconstructed group meets that bound. Both paths check every proposed transfer against the original balances. The comparison baseline counts distinct ordered participant-to-payer pairs with positive shares, excluding self-obligations. It describes transfer counts.

Closure locks the same trip row as FairSplit, settings, route and membership writes. It rechecks the admin, deduplicates the request and validates each expense, the aggregate and its breakdowns. The transaction records the closure and an immutable report snapshot with names, trip dates and currency, plus the exact settlement inputs and version. The UI reconstructs the final plan with that pinned version. Future algorithm versions must keep v1 available for prior reports. Payment completion is outside the closure transaction.
