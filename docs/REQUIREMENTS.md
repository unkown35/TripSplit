# Requirements traceability

The section numbers refer to the [master product specification](PRODUCT_SPEC.md). Statuses are **Planned**, **Implemented but unverified**, **Locally verified**, **Remotely verified**, and **Blocked**. A foundation check covers only the stated part of a requirement. Release claims require executed evidence in the [test report](TEST_REPORT.md).

## Phase 02 foundation

| Requirement | Evidence | Status |
| --- | --- | --- |
| Hosted Auth endpoint, signup confirmation and local callbacks | Hosted Auth enabled email signup and required confirmation. An isolated signup token was generated and redeemed. Both exact localhost callbacks were configured and read back. | Remotely verified |
| Registration form, validation, and safe return paths | Frontend and mock-HTTP browser tests covered registration, confirmation feedback, duplicate submissions, and safe redirects. | Locally verified |
| Signup confirmation email delivery | The signup token was tested directly. A successful delivery to an authorized inbox remains untested. | Implemented but unverified |
| Login, logout, session persistence and protected account route | Four hosted accounts authenticated. A real SDK session survived recreation and refresh. Chrome verified the protected account route, login, reload and logout against the hosted backend. | Remotely verified |
| Profile provisioning and scoped profile fields | Hosted RPC created the caller's own profile idempotently. Ordinary API roles could update their own display name, and peer/protected-field writes were denied. | Remotely verified |
| Core PostgreSQL schema, integrity, audit and request journal foundation | Verified ten hosted tables and their constraints. Isolated tests rejected thirteen invalid changes and verified retained history with rollback. | Remotely verified |
| RLS, tenant isolation, blocked direct writes and invitation secrecy | Hosted anonymous and ordinary authenticated sessions verified scoped reads, unrelated denial, role-escalation denial and protected invitation and internal data. | Remotely verified |
| Hosted project link, migration history and cleanup | Only approved version `20261207110000` was applied to TripSplit. The follow-up dry-run was current and verification confirmed no generated accounts or trips remained. | Remotely verified |

## Mandatory product requirements

| ID | Requirement | Planned implementation | Acceptance check | Status |
| --- | --- | --- | --- | --- |
| 3.1a | Create a trip with name, origin, destination, dates and base currency | 03 · Transactional creation and form | Hosted creation persisted admin, endpoints and leg. Failed creation and simultaneous retries were tested. | Remotely verified |
| 3.1b | Share invitations and codes, including ongoing joins | 03 · Revocable invites and repeat-safe authenticated join | Hosted link/code joins, duplicates, invalid, expired and revoked invites passed. | Remotely verified |
| 3.1c | Genuine multi-user PostgreSQL persistence and synchronization | 02–04 · Supabase Auth, scoped reads and refresh | Separate guest browsers saw the persisted itinerary after refresh. | Remotely verified (refresh) |
| 3.1d | Trip Admin and Member with backend enforcement | 02–03 · RLS and authorized transactions | Hosted ordinary member could read and join but could not promote themselves or revoke an invite. | Remotely verified |
| 3.1e | Track actual joins, authorized effective participation and exits | 03 · Audited timestamps and historical membership | Hosted edits preserved actual join time, audited effective dates, and retained historical access. Expense allocation tests remain Phase 05. | Remotely verified (participation) |
| 3.2a | Origin, destination and arbitrary ordered stops with insert/edit/remove/reorder | 04 · Ordered stable stops and atomic itinerary mutation | Hosted Rajasthan insertion and concurrent edit checks, local reconnect and endpoint edit checks. | Remotely verified (insertion and shared edits). Locally verified (endpoint edits and reconnection). |
| 3.2b | Separate consecutive route legs and six travel modes | 04 · Adjacency validation and transport selection | All six modes passed PostgreSQL writes, and the hosted API rejected invalid adjacency. | Remotely verified (adjacency and shared modes). Locally verified (all modes). |
| 3.2c | Arrival, departure, stay duration, notes and chronology | 04 · Trip-local input and backend schedule validation | Hosted Ajmer schedule derived 90 minutes. Local PostgreSQL rejected inconsistent dates, chronology and stay duration. | Remotely verified (valid schedule). Locally verified (invalid schedules). |
| 3.2d | Preserve unaffected route legs and require modes for new legs | 04 · Recompute only changed adjacencies | Delhi to Jaipur and Pushkar to Udaipur retained both leg IDs and modes. The editor blocked a save without both new modes. | Remotely verified |
| 3.2e | Preserve historical expense data when stops change | 04–05 · Durable references to archived stops and legs | Hosted and local PostgreSQL retained linked stops, original leg mode and both allocations after removal. Local PostgreSQL also verified the archive on a referenced mode change. | Remotely verified (route archival) |
| 3.2f | Shared itinerary and accessible reorder controls | 04 · Scoped data, drag and keyboard controls | Chrome checked keyboard and pointer controls. Independent hosted sessions checked shared itinerary refresh. | Remotely verified |
| 3.3a | Expense fields, one payer, selected people, six categories, and split types | 05 · Validated ledger editor and write function | Chrome saved an equal expense, converted it to exact, verified notes and location, and voided it. | Remotely verified (editor and ledger) |
| 3.3b | Fixed costs, advance bookings and precommitted participants | 05 · Explicit commitment records and booked occurrence | The Rajasthan hotel kept all three original commitments after Neha joined. | Remotely verified |
| 3.3c | Eligibility at occurrence, admin-only override with reason | 05 · Effective interval rules and audited per-share overrides | Hosted admin override was recorded and the member attempt denied. PostgreSQL tests cover join and leave boundaries. | Remotely verified (overrides). Locally verified (boundaries). |
| 3.3d | Historical entry and eligible payers who have since left | 05 · Separate payer and share validation | PostgreSQL accepted a past expense for a payer with a recorded departure. | Locally verified |
| 3.3e | Preserve allocations through membership changes and revalidate when occurrence changes | 05 · Explicit stored shares and edit validation | Hosted late join and departure kept prior shares. A stale selection was rejected. Local date edits revalidated participants. | Remotely verified (history and stale selections). Locally verified (date change). |
| 3.3f | Positive amounts, unique selected members, complete shares and backend validation | 05 · Transactional ledger constraints | PostgreSQL denied invalid amounts, empty or duplicate selections, foreign IDs and mismatched exact shares. An insertion failure rolled back the expense and request. | Locally verified |
| 3.4a | Exact currency parsing and integer minor units | 05 · Precision-aware parser and PostgreSQL integers | Tests covered zero, two and three decimals, excess precision and aggregation above JavaScript’s safe range. | Locally verified |
| 3.4b | Stable equal rounding and exact manual totals | 05 · Deterministic remainder and exact validation | ₹1,000 split into ₹333.34, ₹333.33 and ₹333.33 in UUID order. Exact mismatch and zero-share cases passed locally. | Remotely verified (equal and exact saves). Locally verified (rounding and validation). |
| 3.4c | Single base currency and lock after first financial record | 05 · Trip currency validation | PostgreSQL prevented changing the currency after the only expense was voided. | Locally verified |
| 3.5a | Paid, share, net, owed and receivable per member | 05 · Totals derived from ledger | Two hosted sessions reconciled all four Rajasthan balances. Chrome verified the Members screen after an edit. | Remotely verified |
| 3.5b | Reconcile expense totals, paid/share totals, net and settlement | 05–06 · Integer aggregation and settlement verification | Hosted Rajasthan expenses, shares, categories, days and locations reconciled. Applying the exact plan resolved every balance. | Remotely verified |
| 3.6a | Live and final expenditure, person, category, day and paid/consumed analytics | 06 · Views, charts and immutable closure snapshot | Hosted Rajasthan totals and three responsive charts passed. Local tests cover empty, trip-local boundaries and archived associations. | Remotely verified (analytics and report) |
| 3.6b | Deterministic minimized settlement with clear payer, recipient and amount | 06 · Exact subset DP and deterministic matching fallback | Rajasthan took three transfers. Local tests cover greedy counterexample, 220 exhaustive comparisons, zero and circular balances, and integer precision. | Remotely verified (Rajasthan). Locally verified (optimality suite). |
| 3.7a | Only admins close trips after validating finances | 06 · Transactional closure and validation | Hosted member and visitor requests were denied. Simultaneous expense and closure yielded a consistent snapshot. Local PostgreSQL denied an inconsistent ledger. | Remotely verified (roles and race) |
| 3.7b | Preserve final report and historical records, prevent edits after closure | 06 · Immutable snapshot and closed-state guards | Hosted final report survived refresh and a profile rename. Direct report writes and closed expense/settings mutations were denied. | Remotely verified |
| 3.8a | Responsive, consistent modern UI with keyboard focus and readable labels | 01–08 · Shared design system and responsive flow implementations | Verify foundation navigation, auth form layout and focus. Exercise all release flows later. | Locally verified (foundation and auth) |
| 3.8b | Loading, empty, error and success states, accessible forms/dialogs and clear validation | 01–08 · Not-found boundary and feature-specific feedback | Verify unknown-route recovery and auth states. Exercise trip data states later. | Locally verified (foundation and auth) |
| 3.8c | Fast mobile expense entry and route editing with working controls | 04–05, 08 · Responsive editors | Chrome saved a route, created an expense and edited its exact shares at 390 px without horizontal overflow. | Remotely verified (mobile-width itinerary and expenses) |
| 3.9a | Working public deployment, GitHub repository and availability | 06B, 09A · Consolidated Vercel and GitHub release | Public consolidated routing, demo entry and signed-out nested refresh passed. Phase 06B separately verified public guest sign-in, invitations and shared itinerary editing. The consolidated two-browser financial acceptance remains in progress. [Production app](https://tripsplit-sigma-henna.vercel.app) · [Public GitHub](https://github.com/unkown35/TripSplit) · [Test evidence](TEST_REPORT.md) | Remotely verified for public availability. |
| 3.9b | README, environment sample, screenshots, extra features, dependencies and AI disclosure | 01–02, 09 · Initial setup docs and final deliverables | Verify local setup. Run release documentation checklist and capture real screenshots. | Locally verified (setup docs) |
| 3.9c | Secrets excluded | 01, 02, 06B, 09 · Ignore rules, placeholder sample, credential separation and release scan | Git history and bundle scans passed. A clean Git snapshot preserves commit-author privacy at publication. | Locally verified |
| 3.9d | Optional two-minute walkthrough | 09 · Prepare if time allows | Demonstrate actual multi-stop, late join and final settlement on the live app | Planned (optional) |
| 11a | RLS, authenticated writes, cross-trip validation and secure function grants | 02–06 · Scoped reads and transactional actions with grant tests | Hosted outsider, visitor and direct ledger writes were denied. PostgreSQL rejected cross-trip payer, share and stop references. | Remotely verified (workspace, itinerary and ledger authorization) |
| 11b | Atomicity, per-aggregate versions, concurrent edits, and idempotency | 02–06 · Lock order, checked versions and request journal | Hosted expense races verified independent inserts, single-winner edits, replay, and participation serialization. | Remotely verified (workspace, itinerary and ledger) |
| 11c | Historical read access and inactive-member write restrictions | 03–06 · Scoped policies, preserved membership and shares | A departed guest retained hosted ledger and itinerary reads. Mutations were denied. | Remotely verified (workspace, itinerary and ledger) |
| 11d | Unguessable and revocable invitations with access scoped to redemption | 03 · Token digests, expiry, rate limit and atomic redemption | Hosted expiry/revocation and private digest access checks passed. A disposable PostgreSQL test confirmed the per-identity attempt cap. | Remotely verified (API). Locally verified (attempt cap) |

## Competitive enhancements and end-to-end gates

Genuine guest identities, invitation return paths and refresh persistence were verified in Chrome and hosted Supabase. Turnstile accepted real guest challenges on Preview and Production, and Supabase rejected missing or invalid tokens. Protected demo onboarding, resume and fresh-copy checks passed. External email delivery remains unverified without custom SMTP. [Auth and demo test evidence](TEST_REPORT.md)

| Item | Acceptance check | Status |
| --- | --- | --- |
| Official Rajasthan scenario | Four authenticated hosted guests verified the original ₹12,600 ledger. An evaluator opened, resumed and forked the private copy on protected Preview. | Both modes verified in hosted checks. |
| TripFlex and FairSplit | Explain eligibility, override and rounding. Skip a stop without rewriting historical shares. | Hosted override, rounding and history checks passed. Phase 07B attendance advice is locally verified with preserved ledger allocations. |
| SettleIQ | Four exact transfers on the greedy counterexample, 220 exhaustive comparisons, exact at 16, heuristic above 16, and hosted Rajasthan reduction from seven obligations to three transfers. | Remotely verified (Rajasthan). Locally verified (algorithm and fallback). |
| Realtime and recent activity | Private membership policy, commit notifications, precise refetches, stale draft protection, and reconnect recovery. | Hosted authorization and broadcast emission verified. Genuine two-browser delivery is still unverified. |
| TripFlex participation and budget | Trip-local Members timeline, versioned stop attendance, explicit FairSplit suggestions, and budget progress derived from the persisted ledger. | Locally verified. Hosted migration and attendance authorization verified. Browser acceptance with hosted data remains Phase 09 work. |
| Geographic itinerary and location suggestions | Saved coordinates, schematic MapLibre legs, on-demand OpenStreetMap tiles, confirmed pins, optional Geoapify suggestions and Google Maps links. | Protected browser street-level map passed. Real tiles, origin-only referrer, attribution and responsive layout passed in Chrome with fixture data. Optional live Geoapify remains unconfigured. |
| Evaluator demo | Signed-in private copies, idempotence, quotas, correct Rajasthan route and ledger, editable expenses and final reports | Protected browser onboarding, resume and fresh-copy checks passed. Hosted readback verified both private copies and the official ledger. Earlier hosted rollback testing verified a demo edit and closure. |
| API recovery, browser reload, deployment and final security | Separate-browser refresh, protected hosting, release RLS and public nested routes | Current production and protected candidate routing verified. Public ordinary financial acceptance remains open. |

## Phase 09 official problem statement audit

The implemented requirements in §§4.1–4.7 map to the evidence below. Earlier hosted and local checks cover the mandatory behavior. The consolidated deployment is public. The ordinary-trip two-browser financial and Realtime check remains in progress. [Detailed test evidence](TEST_REPORT.md)

| Section | Evidence |
| --- | --- |
| 4.1 Trip and group | Phase 03 hosted creation, invitation, late join, departure, roles and shared reads. Phase 06B public browsers verified invitations, isolation and two-session refresh. |
| 4.2 Route | Phase 04 hosted insertion, shared reorder, persistence and chronology on a real trip. Local PostgreSQL covered all six modes, schedule, duration and notes. |
| 4.3 Expenses | Phase 05 hosted equal and exact splits, participation and audited overrides, fixed booking and historical shares. Local PostgreSQL covered rounding and invalid data. |
| 4.4 Live balances | Phase 05 hosted all four official Rajasthan running balances. Two-session automatic refresh is an additional release check. |
| 4.5 Analysis and settlement | Phase 06 hosted totals, day and category breakdowns, paid versus consumed, three minimized transfers, admin closure and immutable report. |
| 4.6 Experience | Shared design system, responsive route and expense browser checks, validation and Auth states. Phase 08 candidate layouts also passed at 390 and 1366 px. |
| 4.7 Deployment | The consolidated release serves the canonical URL and passed signed-out deep-route refresh. The public repository is maintained through fast-forward publication. |

| Section 5 edge case | Verified evidence |
| --- | --- |
| Mid-trip join | Phase 05 hosted Rajasthan excluded Neha from earlier hotel and dinner shares. Admin overrides were audited. |
| Early departure | Phase 05 hosted historical shares survived departure. Local PostgreSQL rejected new shares at and after departure. |
| Selected travellers only | Hosted Rajasthan groups paid different expenses. Local PostgreSQL verified partial and exact allocations. |
| Payer included in split | The hosted ledger subtracted the payer's own share from paid amounts to derive net balances. Settlement produced only debtor-to-creditor transfers. |
| Amount divides unevenly | Phase 05 PostgreSQL verified ordered minor-unit remainders. The final suite also tested 20,000 and 20,001 minor units for ₹400.01. |
| Circular debt | Phase 06 settlement tests reconciled circular and zero balances. |
| Concurrent edits | Phase 04 hosted route conflicts and Phase 05 hosted expense races retained consistent writes. |
| Insert a stop between stops | Phase 04 hosted Ajmer insertion preserved unaffected legs and appeared in the second browser. |
| Change a travel mode | Phase 04 checked mode changes and all six modes in PostgreSQL. Browser checks verified modes in the saved shared route. |

Phase 09B preserves the above evidence and the applied database migrations. The candidate improves §4.6 with earlier financial metrics, shorter navigation, a complete short-trip route preview and independent selection of crowded map stops. Chrome verified the main flows at 320, 390, 768 and 1366 px using the local PostgreSQL demo. The public run directly verified guest sign-in and invitation redemption. Exact amount, splits, closure and private broadcast emission passed in hosted rollback testing. Public expense persistence and authenticated browser delivery remain unverified. [Phase 09B evidence](TEST_REPORT.md#2026-12-08--phase-09b-product-audit)

Phase 09D implements the optional report export through the browser’s Print / Save as PDF action on the immutable final report. Other P2 additions remain deferred, including nearby discovery, payment completion tracking, category budgets, multiple participation intervals, AI itinerary suggestions, PWA installation and draft recovery. Geoapify autocomplete is implemented and requires configuration and live verification. [Product specification](PRODUCT_SPEC.md#5-p2--optional-enhancements)

## Phase 09C first-submission audit

The official problem statement permits Vercel and requires shared changes to be visible at least on refresh. The matrix above covers §§4.1–4.7 and all nine edge cases. The Phase 09B public guest and invitation flow and the earlier independent hosted refresh tests support the mandatory collaboration requirement. Genuine public ₹400.01 expense-through-closure and two-browser Realtime delivery remain open verification items. [Test evidence](TEST_REPORT.md)

The candidate preserves the ledger, itinerary, membership and settlement transactions. The accessibility pass addresses map target overlap, visible labels, pin and dialog focus, and the chart’s accessibility tree. Optional providers still use their existing configuration. [Submission checklist](SUBMISSION.md)
