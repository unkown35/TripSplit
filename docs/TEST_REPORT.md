# Test report

## 2026-12-08 · Refactored release production smoke

The owner manually resumed an existing Rajasthan demo in a signed-in session on the canonical production deployment `dpl_9nZ2Dm1YR7MEiJuoTRE5KWiast4t`, running source `031758c` with public application snapshot `cd974c0`. [Production](https://tripsplit-sigma-henna.vercel.app)

- **Owner-confirmed.** The existing demo resumed, and Itinerary, Members, and Trip settings loaded correctly.
- **Owner-confirmed.** An equal-split preview allocated ₹1,000 across four participants at ₹250 each, with zero unallocated amount. The owner cancelled without saving.
- **Owner-confirmed.** SettleIQ showed three optimized transfers totaling ₹4,900, matching the original Rajasthan scenario.

This read-only demo smoke covers routing, rendering, and allocation preview. The separate public ordinary-trip expense-through-closure and two-browser Realtime delivery checks remain unverified.

## 2026-12-08 · Phase 09D submission freeze

The focused review reused Phase 09C evidence for code quality, security, efficiency, testing, accessibility and problem statement alignment. Native print was the only implementation gap addressed. The existing finance screens, settlement solver and frozen PostgreSQL snapshot supply the printed values.

- **Targeted regression passed.** 20 tests across financial pages and PostgreSQL expenses, including the official Rajasthan fixture and final report behavior. Lint, strict TypeScript and the hosting build passed. The earlier full run remains recorded below.
- **Print passed.** Chrome rendered the closed Rajasthan report from a locally migrated PostgreSQL fixture, verified the named print action and generated a two-page PDF. Text readback confirmed the trip, currency, ₹12,600 total, people, spending breakdowns and three proposed transfers. App navigation, account controls, copy controls and browser headers and footers were absent. The unit test also verified two spending dates outside the same chart window and that live analytics has no print button.
- **Existing public acceptance limits.** The earlier public ordinary-trip expense-through-closure and two-browser Realtime delivery checks remain unverified.
- **Production passed.** The approved canonical release served byte-identical analytics JavaScript and print CSS from the reviewed build. Clean Chrome checked public landing at 390 and 1440 px, genuine Turnstile asset loading and the signed-out nested refresh. Vercel kept the Preview and generated URLs protected. [Production](https://tripsplit-sigma-henna.vercel.app)

## 2026-12-08 · Phase 09C first-submission audit

| Criterion | Finding and verification |
| --- | --- |
| Repository eligibility | GitHub reported the public Phase 09B snapshot at 602 KB, with one remote branch, `main`, also the default. Its 134 tracked files total 2,385,246 bytes. A fresh one-branch clone totaled 4,261,245 bytes, including 1,858,439 bytes under Git metadata and six public commits. The largest tracked assets were the 353,726-byte hero and 186,809-byte lockfile. This clears the reported 10 MB requirement by each measurement. |
| Code Quality | Auth views load together on demand. Charts pass only their presentation values into Recharts, and the map keeps the existing route coordinates and named stop controls. No changes to the financial engine or transactional RPCs. |
| Security | Read-only production catalog checks found RLS on 10 of 10 application tables, 17 application security-definer functions with fixed search paths, zero direct anonymous rights on inspected tables, one private Realtime receive policy and zero client insert policies. The only anonymous-executable catalog entry was Supabase’s installed `event_trigger`. The audited npm dependency tree returned zero known advisories. |
| Efficiency | The same compression measurement reduced the initial landing JavaScript from 299,579 to 279,390 bytes and from 94,156 to 88,484 bytes gzipped, a 6.0% reduction in the compressed entry. Initial CSS stayed about 7.4 KB gzipped. MapLibre remains a lazy chunk at about 303 KB gzipped. Hosted catalog checks found 28 valid indexes across the ten inspected tables. No latency or Lighthouse score was measured. |
| Accessibility | axe-core 4.14.1 evaluated 20 screen/viewport combinations at 390 and 1366 px using the local migrated demo. The baseline flagged 14 invalid chart role instances, 10 pin-name mismatches and two overlapped targets. The focused fix pass recorded zero violations. The remaining axe review items require human judgment. Chrome keyboard checks verified the skip link, finance dialog cancel focus and Escape return, and map-pin cancel focus. These checks cover a representative sample of WCAG 2.2 AA. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| Testing and alignment | All 135 tests in 20 suites passed after the Auth views were grouped and the browser closed before the final run. The earlier parallel run timed out on three Auth-related waits. The final run retained the official five-stop Rajasthan fixture, ₹12,600 ledger, all four balances and three transfers totaling ₹4,900. The traceability table covers all mandatory sections and nine edge cases. |
| Public acceptance | The stable release has genuine guest and invitation evidence. Hosted rollback covered ₹400.01, exact shares, admin closure, immutable report and broadcast emission. Public expense-through-closure and genuine delivery between two hosted browser sessions remain unverified. |
| Protected candidate | Source `6c313d4` built successfully on Vercel. Signed-out landing, Auth and demo requests redirected to Vercel sign-in. The canonical domain kept serving the stable release during verification. [Phase 09C Preview](https://tripsplit-g4s6dza0l-trip-split3.vercel.app) |
| Production verification | Owner-approved deployment `dpl_HVdkZ2EW1LtYzGStwuDHjWNFLAot` serves source `6c313d4`. Clean Chrome at 390 and 1440 px verified the public landing and deferred Auth and map chunks. Demo navigation opened guest onboarding and loaded the real Turnstile script and challenge document. Signed-out nested routing and refresh passed. Both protected URLs still required Vercel sign-in. Supabase rejected missing and invalid CAPTCHA tokens. The private credential pattern scan passed for the built assets. [Production](https://tripsplit-sigma-henna.vercel.app) |

## 2026-12-08 · Phase 09B product audit

| Check | Evidence |
| --- | --- |
| Public ordinary trip | **Partially passed.** Two real production guests and profiles, an ordinary trip, a redeemed invitation, two memberships and a private `member_joined` broadcast were recorded. The owner's manual run was partial. The stored route still contained Delhi and Udaipur. No named expense, allocation or report row was present. Browser route synchronization, the public expense-through-closure and two-browser Realtime delivery remain unverified. |
| Hosted ordinary-trip server acceptance | **Passed in a rollback-only test.** Three fresh synthetic database identities exercised pre-join denial, one-use invitation redemption, route insertion, ₹400.01 saved by the member and correctly ordered minor-unit shares of 20,001 and 20,000. Separate member and admin reads reconciled to one transfer. Member closure and writes after admin closure returned the expected authorization failures. The unchanged final snapshot and four private broadcast rows were verified. The rollback left zero synthetic users or trips. |
| Baseline and candidate layouts | Chrome rendered 13 screens across 320, 390, 768 and 1366 px before and after the refinement. The check used the actual frontend with isolated PostgreSQL demo data from the checked-in migrations. No page-level horizontal overflow was observed. At 390 px the overview financial heading moved from 937 px to 376 px. The candidate displays all five stops and four primary financial values, and uses a horizontally scrollable trip navigation. |
| Map selection | Chrome received 18 real OpenStreetMap PNG tile responses on the itinerary map with visible attribution. In a separate isolated interaction check, the Ajmer–Pushkar marker separation increased from 6.7 px to 55.9 px on selection. Both named buttons selected the marker and timeline row. Fit restored the full route. Recorded stop coordinates were unchanged. |
| FairSplit, participation and SettleIQ | The candidate displays the payer’s own share, the recorded Day 4 participation start, and a clearer payer-to-recipient transfer list with a copy action. At 320 px the actual expense form previewed ₹200.00 and ₹200.01 on a ₹400.01 draft. Mobile navigation showed the active deep route and maintained 44 px targets. The official regression retains ₹12,600, the four expected nets, and three transfers totaling ₹4,900. |
| Automated regression | 135 tests in 20 files passed. A new overview regression asserts authoritative values and all five route stops. Lint, strict types and hosting build passed. Vite reported the entry chunk at 94.93 kB gzipped and the on-demand MapLibre canvas at 302.73 kB gzipped. |
| Audit follow-through | The biggest first-screen problem was redundant workspace navigation and a route card ahead of financial information. The release addresses both. Full expense form, chart and timeline redesigns were deferred. |
| Approved promotion | Source `61486dc` was staged and promoted to the canonical URL as deployment `dpl_AQ9qH7yEkGmCKDHfk7R3WyMcqf8b`. Preview and the generated URL still required Vercel sign-in. Clean Chrome verified public landing, image and demo entry, nested refresh and guest signup gating. Turnstile returned 200 for its script and challenge document. Supabase rejected missing and invalid tokens with HTTP 400 / `captcha_failed`. [Production](https://tripsplit-sigma-henna.vercel.app) |
| Cleanup | The two public QA guests and their one disposable ordinary trip were removed after scoped readback. The cleanup verified zero remaining accounts, profiles, trip rows or trip children. The earlier evaluator copies were outside the cleanup scope. |

## 2026-12-08 · Phase 09A geographic maps

| Check | Evidence and status |
| --- | --- |
| Real imagery and tile policy | **Passed.** Clean Chrome rendered the five Rajasthan coordinates with WebGL at 1366 and 390 px. Initial views received 24 real PNG responses. The owner confirmed towns and smaller streets by zooming in the protected Preview. Attribution was visible, and the browser sent only the app origin as referrer. Source and MapLibre review confirmed on-demand viewport tiles, default browser caching, expiry handling and no bulk or offline requests. [Real tiles and local route fixture](screenshots/rajasthan-map-local.webp) · [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/) |
| Failure and missing location | **Passed.** A separate mobile browser check blocked the tile origin and removed Pushkar's coordinates from the local fixture. The warning appeared and all five timeline entries and Google Maps place links remained available. |
| Pin and route updates | **Passed in focused tests and local mobile Chrome.** A marker highlighted its timeline row. Placing a pin left the saved field intact until confirmation. The confirmed coordinates survived reopening the stop draft, and canceling the route draft restored the saved coordinates. The route model retained ordered positions after a reorder and preserved gaps at unmapped stops. Protected browser save and refresh remain pending. |
| Demo chronology and finance | **Passed in disposable PostgreSQL and browser fixture.** Neha's actual and effective join dates are both Day 4 in Asia/Kolkata. Chrome displayed `Starts on Day 4`. The expected five coordinate pairs, earlier share exclusions, ₹12,600 total, all four balances and three transfers passed. The applied demo migration is unchanged. |
| Regression | **Passed.** The focused run passed 28 tests, and the full run passed 134 tests in 20 files with two workers. Lint, strict typing and production build passed. Vite retained its advisory for the lazy MapLibre chunk. |
| Consolidated Preview | Vercel built `f23cfc2` using the hosting build and reported Ready. The candidate's landing, Auth and demo URLs returned HTTP 302 to Vercel sign-in in a signed-out check. The canonical production site continued returning HTTP 200. [Protected Preview](https://tripsplit-2ffkjzu7w-trip-split3.vercel.app) |
| Hosted demo onboarding and isolation | **Passed.** The owner completed genuine Turnstile, opened and resumed the demo, confirmed three transfers totaling ₹4,900, and started a fresh copy. Hosted readback found both copies, each with zero invitations, five correct city coordinates, Day 4 for Neha, no earlier shares for her and the same ₹12,600 ledger. Each copy reconciled to +₹4,900, −₹1,700, −₹2,900 and −₹300 for Aman, Riya, Karan and Neha. Read-only PostgreSQL authorization checks allowed the owner role to read both, denied an unrelated role visibility of either, and confirmed six distinct credential-free example travellers. |
| Production promotion | **Passed.** Owner-approved deployment `dpl_8Fxw6U26UVGS8mGrWPkk6fRi8Cru` serves source `f23cfc2` at the canonical domain. Clean Chrome rendered the new demo action at 1440 and 390 px. A signed-out nested route reached TripSplit Auth and survived an Auth-page refresh. Preview and generated URLs stayed protected. Production CSP permits the exact tile host and keeps the page-wide no-referrer policy. Supabase returned HTTP 400 / `captcha_failed` for missing and invalid tokens, with no session or user returned. [Desktop](screenshots/production-landing.webp) · [Mobile](screenshots/production-mobile.webp) |
| Remaining hosted browser acceptance | The owner checklist for the public ordinary ₹400.01 expense through closure and genuine two-browser Realtime is in progress. |

## 2026-12-08 · Phase 09 release acceptance

| Check | Evidence and status |
| --- | --- |
| Final regression | **Passed.** 132 tests in 20 files with `--maxWorkers=2`. ESLint, strict TypeScript and the Vercel Production environment build passed. The lazy MapLibre chunk triggered Vite's size advisory. |
| Test-count audit | Phase 08 replaced six Phase 07C placeholder-route assertions with the consolidated demo routing flow. Three checks were added across Auth, trip pages and database expenses. The net change was 135 to 132. The remaining route tests cover signed-out protection, legacy redirects and demo entry. PostgreSQL retains workspace, itinerary and financial requirements coverage. |
| Earlier UI timeouts | Phase 06B's parallel run timed out waiting for the lazy sign-in heading and the itinerary insertion and cancellation test. Both passed in the two-worker rerun. Phase 07C's interrupted first run also recorded two timeouts and its two-worker rerun passed. All 132 current tests passed with two workers. The cause of the earlier timing failures remains unconfirmed. |
| Hosting and Auth | **Passed for configuration readback and server rejection.** The canonical public site served source `ba7ef43` and HTTP 200. The consolidated candidate `97f76cc` was Ready and redirected unauthenticated Preview requests to Vercel sign-in. Preview and Production had matching Supabase URL, publishable key and site key. Supabase retained the canonical Site URL, existing callbacks, guest sign-in, email confirmation and Turnstile. Missing and invalid CAPTCHA tokens both returned HTTP 400 / `captcha_failed`, with no session or user returned. |
| Hosted security and migration history | **Passed.** All nine local migration versions matched hosted history. Catalog readback verified RLS on the seven inspected trip tables and Realtime messages, one authenticated private receive policy and zero client insert policies on Realtime messages. The authenticated demo RPC was available, and the unauthenticated API role had no demo or activity execute grant. The client had no direct broadcast trigger execution or final report update grant. The CAPTCHA probes created zero accounts. The hosted build asset scan found no matching private credential patterns. |
| Public landing and routing | **Passed.** Clean Chrome loaded the canonical site without Vercel credentials at 1440 × 960 and 390 × 844, with no horizontal overflow. A signed-out nested settlement route went to the app's Auth page and still loaded after refresh. The captures show the currently public core release. [Desktop](screenshots/landing.webp) · [Mobile](screenshots/landing-mobile.webp) |
| Consolidated browser acceptance | **Pending.** Real Turnstile onboarding, demo screenshots and production promotion depend on the consolidated Preview callback, widget hostname and owner browser test. Prior hosted SQL covered demo privacy, the ₹12,600 baseline, the ₹4,900 settlement and ₹400.01 demo edit-through-closure. |
| Public ordinary-trip finance and Realtime | **Unexecuted on the consolidated frontend.** The required two-browser run must use the final canonical deployment. Existing local SQL covers persisted shares of 20,000 and 20,001 minor units. Existing hosted and local tests cover auth isolation, and the earlier live outsider WebSocket attempt was denied. Successful synchronization between real authorized hosted sessions is still unverified. |
| Optional integrations | Live Geoapify remains unconfigured. Previous candidate tests verified key-free route editing and Google Maps links. Custom SMTP is unavailable. Guest sign-in is the established email-free path, and confirmation remains required for email registrations. |

## 2026-12-08 · Phase 08 evaluator experience

| Check | Executed evidence |
| --- | --- |
| Entry and guest onboarding | Route tests checked the landing demo action, legacy link redirect, Auth guard, and protected return after a guest token submission. The CAPTCHA widget and Auth backend were mocked for this Phase 08 check. Provisioning runs only after an explicit action. |
| Rajasthan fixture | Disposable PostgreSQL verified five saved stops, six travel days, the ₹12,600 ledger, Neha's absence from earlier shares, fixed commitments, and the exact three transfers totaling ₹4,900. Concurrent resume requests returned one copy. Separate evaluators could not read or close each other's trip. Fresh-copy retry and the two-copy limit passed. |
| Hosted demo migration | Dry run selected only `20261208140000_phase08_demo.sql`. The approved apply left no pending migrations. Hosted rollback SQL under the authenticated role verified the saved route, all four balances, isolation, invitation denial, credential-free example rows, a ₹400.01 edit, and stable closure. Readback found zero fixture users and trips. No hosted browser session was used for that check. |
| Responsive layout | Chrome rendered the actual landing, demo entry, trip creation, overview guide, members, itinerary, expenses, analytics, settlement and settings at 390 and 1366 px with local fixture data. All ten screens fit both viewports without horizontal overflow. The no-key map fallback kept all five Google Maps destination links. |
| Regression | 132 tests passed with two workers. The count includes new demo checks and removes six obsolete placeholder-route assertions. Lint, strict type checking and the production build passed. The Phase 06B timeout audit remains below. |
| Consolidated Preview | Vercel built source `97f76cc` and reported READY. Unauthenticated requests to the landing page, Auth, demo and a nested settlement route all redirected to Vercel sign-in. The earlier canonical production deployment continued returning HTTP 200. [Protected Preview](https://tripsplit-hjyfabru0-trip-split3.vercel.app) |

The hosted SQL demo edit does not resolve the outstanding public browser expense check. The [Phase 09 checklist](DEPLOYMENT.md) also covers real Turnstile guest onboarding, browser Realtime, public reconciliation, and authorized promotion. Geoapify configuration and custom SMTP are still pending.

## 2026-12-08 · Phase 07C maps

| Check | Executed evidence |
| --- | --- |
| Autocomplete and fallback | Mocked responses verified debounce, cancellation, keyboard selection, invalid-result filtering and manual entry after HTTP 429. Key-free trip creation and stop editing passed. |
| Map and navigation | Chrome rendered MapLibre at 1366 and 390 px with intercepted tile responses. The Rajasthan timeline retained all five stops with Pushkar unresolved. Four markers stayed in saved order, selecting Ajmer highlighted its timeline entry, and attribution and mapped transport modes rendered. The key-free browser run showed all five Google Maps destination links and made zero tile requests. Both layouts fit the viewport. |
| Saved coordinates | Disposable PostgreSQL verified selected endpoints, idempotent creation, rollback for incomplete or out-of-range pairs, and an inserted stop's coordinates. Hosted dry run selected only `20261208130000_phase07c_coordinates.sql`. The approved apply left no migrations pending. Hosted rollback-only tests verified both mapped and manual trips, invalid-range rejection, preserved grants and stop RLS, and zero leftover accounts and trips. |
| Regressions | All 135 tests passed on the rerun following two timeouts in an interrupted run. Lint, strict type checking and build passed. Vite flagged the size of the MapLibre chunk, which loads only on demand. The Rajasthan financial regression still totals ₹12,600. |

Local and Vercel Preview key checks found no configured Geoapify browser key. Live tile and autocomplete acceptance is pending an eligible owner and a restricted key. Public production continues to serve Phase 06B, and the GitHub snapshot is unchanged. Phase 09 still requires genuine hosted browser Realtime and the public ₹400.01 expense-through-closure check. [Deployment runbook](DEPLOYMENT.md)

## 2026-12-08 · Phase 07B TripFlex

| Check | Executed evidence |
| --- | --- |
| Timeline and layout | Tests used the Asia/Kolkata date boundary and covered a late start, early departure, scheduled departure and a participation period beyond the trip dates. Chrome rendered the real Members, Itinerary and Overview components at 1366 and 390 px without horizontal overflow using local fixture data. |
| Advice and historical allocation | Component tests covered recommended attendees, explicit skips, unknown attendance, manual selection, transport and fixed-cost behavior. Disposable PostgreSQL preserved the official Rajasthan total of ₹12,600 and nets of +₹4,900, −₹1,700, −₹2,900 and −₹300 after attendance changes. The historical hotel and dinner shares were identical. |
| Budget | Tests checked 80%, reached, over-budget, zero and unset states in exact minor units. Independent ledger writes, edits and voids changed budget progress. The Rajasthan ledger used 84% of the test budget. |
| Attendance and realtime | Disposable PostgreSQL checked same-trip stop and member references, member and admin writes, outsider and inactive denials, stale versions, closed-trip enforcement, reorder, archive and private notices. Simulated browser notifications refetched attendance only for the affected trip. |
| Hosted migration | The dry run selected only `20261208120000_phase07b_tripflex.sql`. The approved migration applied and the follow-up dry run found none pending. Catalog and rollback-only SQL verified the admin and member writes, stale and outsider denials, RLS, two composite foreign keys, no direct writes and no anonymous RPC access. The rollback left zero disposable accounts and trips. |
| Local regressions | All 130 tests passed. The final targeted rerun passed 22 tests. Lint, strict type checking and the production build passed. |

The production frontend and public snapshot still serve the Phase 06B release. The Phase 09 checks include authenticated browser Realtime on the consolidated build and saving the public ₹400.01 expense through closure. Hosted browser attendance, budget refresh and SMTP delivery remain unverified.

## 2026-12-08 · Phase 07A financial investigation and collaboration

| Check | Executed evidence |
| --- | --- |
| Production expense discrepancy | Verified exactly one matching disposable trip, two eligible travellers in Asia/Kolkata, and the persisted Jaipur route. Hosted SQL found zero expenses including voids and zero committed expense mutation requests. The reported browser result remains unexplained. There is no evidence of a committed expense missing from a ledger read. |
| Confirmed form defect | The expense editor used the workspace's 15-second UI clock, which could place a new expense before a recent join. It now captures the current instant when opened. The form test checks a just-joined traveller, exact ₹400.01 input, and the resulting mutation payload. |
| Financial and authorization regression | Disposable PGlite PostgreSQL committed a member's 40,001 minor-unit expense, checked shares of 20,000 and 20,001, and reconciled balances and a one-transfer settlement. It verified edit, stale version denial, void, and final report creation. SQL also checked private notices, both members' read access, outsider denial, malformed topic rejection, and direct client insert denial. PGlite records simulated broadcasts and does not run a hosted Realtime server. |
| Client collaboration regression | Two independent TanStack Query clients receiving simulated private broadcasts refetched only affected data. The tests verified burst deduplication, no updates for another trip, reconnect catch-up, disconnect state, subscription cleanup, and a settings draft surviving a remote version change. |
| Approved hosted migration | A dry run selected only `20261208110000_phase07a_realtime.sql`. After approval, Supabase CLI applied that version and a second dry run showed no pending migrations. Catalog checks confirmed one authenticated receive policy, zero client insert policies, an enabled trigger and RLS on the inspected app tables. A real hosted WebSocket refused the signed-out public role's subscription to the disposable trip. The hosted activity RPC also denied that role. |
| Regression and cleanup | 125 tests passed using `npm.cmd test -- --maxWorkers=2`. Lint, strict type checking and production build passed. Hosted cleanup removed the exact two disposable public guests, their profiles and the one disposable trip with all associated rows. |
| Protected Preview | Vercel built application commit `5ca1121` and reported READY. Unauthenticated requests to the landing page, Auth and a nested settlement route redirected to Vercel sign-in. The canonical public URL continued to return HTTP 200 from the earlier production deployment. [Phase 07A Preview](https://tripsplit-aiafgx3tj-trip-split3.vercel.app) |

Phase 09 check: use two new guest browser sessions with genuine Turnstile on the same approved frontend build and an unrelated authenticated guest for the isolation check. Confirm the member can save and reload a ₹400.01 expense, and use a second session to check itinerary and transport changes, membership, expense edits and voids, balances, Analytics, Settlement and the final report without reload. Verify missed updates after reconnecting and persistent financial closure after a nested-route refresh. Clean up the new fixtures after the run. Custom SMTP remains unavailable and email confirmation remains required.

## 2026-12-08 · Phase 06B production release

| Check | Executed evidence |
| --- | --- |
| Production Auth configuration | Supabase CLI confirmed the canonical HTTPS Site URL, all four exact Auth redirects, and Cloudflare Turnstile enforcement. The Auth settings endpoint confirmed email confirmation is required. Each of the three Vercel Production public variables matched Preview. |
| Protected production guest | The owner completed genuine Turnstile on the production hostname, reached My Trips, refreshed and stayed signed in. Read-only SQL confirmed one signed-in disposable guest with a profile and zero trip dependencies. Unauthenticated HTTP requests still redirected to Vercel sign-in after the test. Cleanup confirmed zero accounts and profiles for the fixture ID. |
| Public release | After explicit owner approval, Vercel moved from All Deployments to Standard Protection. Requests without Vercel cookies returned HTTP 200 for the canonical landing page, `/auth` and a direct nested settlement route. Preview and the generated deployment URL still returned HTTP 302 to Vercel sign-in. |
| Clean public browser | A fresh Chrome profile rendered the public landing page without Vercel cookies. A direct private settlement URL sent the signed-out visitor to TripSplit Auth. Reloading Auth rendered the sign-in page. The Auth layout fit a 390 px viewport without horizontal overflow. |
| Public guests, invitation and cross-trip authorization | The owner completed Turnstile in two isolated browser sessions. The member guest saw Trip unavailable on the direct trip URL before redeeming the invitation. Hosted readback confirmed two guest profiles, one invitation redemption, and Admin and Member roles on the disposable trip. |
| Shared itinerary and nested refresh | The member inserted Jaipur, and the owner confirmed that the stop remained visible after refreshing the admin's Itinerary route. Hosted readback confirmed Delhi → Jaipur → Udaipur, two Car or cab legs, route version 2, and an audit record for the member edit. |
| Public finance acceptance pending | The owner reported seeing the expense, Analytics total, and settlement in the browser. Read-only checks of the named hosted fixture still show zero expense or final report rows. The two disposable public guests and their trip are available to finish the check and will require cleanup afterward. |
| Supabase security after release | Both a missing token and an invalid token returned HTTP 400 with `captcha_failed`. Neither issued a session, and SQL found zero accounts under the test marker. The catalog confirmed RLS on all ten inspected trip, financial and internal tables. |
| Regression audit | The initial 121-test run had two UI failures while running in parallel. The landing CTA test in `AppRoutes.test.tsx` timed out waiting for the sign-in heading. The stop insertion and cancellation test in `ItineraryPage.test.tsx` hit its 5-second timeout. All 121 tests passed on the full rerun with `--maxWorkers=2`. Lint and type checking passed. Vercel had already built the same application source successfully. |

Custom SMTP is unavailable. Confirmation remains required and external confirmation and password recovery delivery remain unverified. Supabase's default transport sends only to authorized team addresses. Guest access requires no email. [Production app](https://tripsplit-sigma-henna.vercel.app) · [Supabase SMTP limitations](https://supabase.com/docs/guides/auth/auth-smtp)

## 2026-12-08 · Phase 06B hosted Auth and protected production

| Check | Executed evidence |
| --- | --- |
| Real Turnstile on Preview | After the owner enabled hosted enforcement, a guest completed the challenge, reached My Trips and stayed signed in after a browser refresh. Read-only SQL confirmed hosted guest sign-ins and provisioned profiles. |
| Hosted CAPTCHA rejection | Separate anonymous signup requests through the Supabase SDK with a missing token and an invalid token both returned HTTP 400 and `captcha_failed`. Neither issued a session or returned a user. Read-only SQL found no account for the unique test marker. |
| Auth configuration | Read-only Supabase configuration confirmed Turnstile enforcement and the exact Preview, Production and two loopback callbacks. The hosted settings endpoint confirmed email confirmation is required. The Site URL was still `http://localhost:3000`. |
| Fixture cleanup | The owner identified two disposable guest accounts with the same test label. SQL confirmed zero owned trips, memberships and mutation requests. The Auth Admin API deleted only those two accounts. A readback by their IDs found zero accounts and zero profiles. |
| Protected production | Production environment readback matched each of the three public Preview values. Vercel built source `ba7ef43` and assigned deployment `dpl_MUbmERt1opQSgWvC6dEJ4Mnc2tUh` to the production hostname. API readback showed All Deployments protection and zero automation credentials. Unauthenticated requests to `/`, `/auth`, and a nested settlement path returned HTTP 302 to Vercel sign-in. |
| Local regressions | Lint and type checking passed. Two UI tests timed out in the initial parallel run. The full rerun with `npm.cmd test -- --maxWorkers=2` passed all 121 tests without source changes. |

Production Site URL verification, a real browser guest session on the production hostname, and public acceptance remain pending. Route authorization tests here verify Vercel's gate. The authenticated application route refresh is a separate pending browser check. [Protected production](https://tripsplit-sigma-henna.vercel.app/auth)

## 2026-12-08 · Phase 06B protected preview

Vercel verified all three Preview variables, and the local hosting-mode build passed with those values. The first Preview was refused because the project had no deployments. With owner approval, a protected static placeholder initialized the project without a production alias. The subsequent CLI Preview from `ba7ef43` reached READY.

Unauthenticated requests to the landing page, `/auth` and a nested settlement route redirected to Vercel sign-in. The production hostname returned HTTP 404. The authorized Vercel CLI served Auth HTML and JavaScript with the site key and required CSP. The CLI-created testing credential was revoked afterward, and the API confirmed All Deployments protection with zero automation credentials.

The owner completed the live Turnstile challenge and confirmed that Start guest session became enabled. The form was left unsubmitted. Supabase acceptance of a real token, rejection of missing or invalid tokens, Auth callbacks and public launch remain pending. [Protected preview](https://tripsplit-3db6vq9me-trip-split3.vercel.app/auth)

## 2026-12-07 · Phase 06B

The verified Supabase project still has all five reviewed migrations applied. No hosted settings or migrations were changed. Read-only comparison confirmed the localhost Site URL, existing localhost callbacks, guest sign-in, email confirmation, and no custom SMTP host or user.

| Check | Executed evidence |
| --- | --- |
| Build and dependencies | `npm ci` reproduced the lockfile. Lint, strict type checking, the production build and npm audit passed. Vite emitted the bundled dependency notices, including both font licenses. The hosting build rejected an absent or dummy site key, a foreign backend and a privileged key. |
| Local deployment behavior | An HTTP harness using the Vercel rewrite and headers served all eleven tested paths, including invitations and private nested routes. JavaScript and the logo kept their proper content types. |
| CAPTCHA frontend | Mocked Auth tests verified single-use tokens for guest, login and registration, expiry, failure recovery, invitation return and a missing-hosted-key block. Chrome loaded Cloudflare's official dummy widget on loopback at 390 px with the planned CSP. The real SDK sent its test token to a local mock Auth service and refreshed the challenge after simulated rejection. |
| Hosted Auth regression | Two Chrome sessions against the real project from loopback verified guest sign-in, invite return, trip creation and join, shared itinerary, nested reload and logout. The harness verified cleanup of its own trip and guests. This run used the existing hosted Auth configuration. |
| Repository and regressions | 121 automated tests passed (45 frontend suite, 28 utility suite, 48 PostgreSQL). Credential scans found no matches in 169 historical text blobs, the staged tree or the production bundle. The original product baseline, prior migrations and accepted landing match Phase 06. The historic Git author email is excluded from the planned publication by using a clean snapshot. |

The owner approved the public repository and no-reply identity. The publication scan checked 94 tracked files for credentials, unnecessary personal information, workstation artifacts and photo metadata. Unauthenticated GitHub verification confirmed visibility, the root snapshot `cb95ab2`, and an exact tree match to local checkpoint `ec1e2a3`. The full development history remains local. [Public GitHub repository](https://github.com/unkown35/TripSplit)

Vercel account verification confirmed the `trip-split3` Hobby scope. The `tripsplit` project reads back **All Deployments** protection and Node.js 24. Vercel assigned `tripsplit-sigma-henna.vercel.app` and rejected the preferred alias as already in use. The Supabase public URL and publishable key were set for Preview. The Production environment had no variables and no assigned deployment. The CLI Git connection was rejected and requires dashboard follow-up.

The protected preview build, production Auth callbacks, real hosted CAPTCHA acceptance and rejection, SMTP delivery and public browser checks are pending. See the [deployment runbook](DEPLOYMENT.md).

## 2026-12-07 · Phase 06

After owner approval, Supabase CLI applied only `20261207183000_phase06_settleiq.sql` on production project `yimhxgpxxtfrzjicujiq`. Preflight found no conflicting objects, active expenses or closed trips. Post-apply history matched all five migrations and the follow-up dry-run found no pending migrations. The catalog confirmed report RLS and authenticated-only execution of the analytics and closure RPCs. Existing trip and ledger rows were outside the migration.

| Phase 06 acceptance scenarios | Executed evidence |
| --- | --- |
| 1–9 · Analytics and reconciliation | Hosted Rajasthan expenditure, paid and consumed balances, categories, dates and location buckets reconciled. Local PostgreSQL verified timezone day boundaries, pre-trip and post-trip dates, archived labels, void exclusion, empty results and departed-member debts. |
| 10–18 · SettleIQ | The greedy counterexample required four exact transfers. An independent exhaustive recipient search agreed for 220 randomized cases. Tests checked total transfer amounts, determinism, invalid inputs, circular and zero balances, exact mode at 16, heuristic mode above 16 and values at the signed 64-bit ledger limit. |
| 19–25 · Closure and security | Hosted tests denied visitor and member closure, outsider reads, direct report updates and closed ledger and settings writes. Duplicate closure returned one receipt. A simultaneous expense and closure left one reconciled snapshot. A later profile rename left the report identical. Local PostgreSQL rejected an expense-level mismatch even when aggregate shares reconciled. |
| 26–27 · Official Rajasthan | Four independent hosted guests exercised the FairSplit fixture. ₹12,600 in expenditure comprised ₹9,000 Stay, ₹2,400 Food and ₹1,200 Transport. Neha had no earlier shares. The plan reduced seven directed obligations to three transfers totaling ₹4,900. Riya pays Aman ₹1,700, Karan pays Aman ₹2,900, and Neha pays Aman ₹300. Authorized sessions received identical finalized snapshots. |
| 28 · Desktop and mobile | Two Chrome guest sessions at 1366 × 900 and 390 × 844 used the local production build with hosted Supabase. Actual expenses drew all three charts. Checks covered mobile layout, settlement copy, dialog cancel and admin confirmation, member report reload, and read-only expenses after closure. |
| 29 · Regression | 114 tests passed, including 40 frontend suite tests, 26 utility suite tests and 48 PostgreSQL tests. Lint, strict type checking, production build, npm audit, and source and bundle credential scans passed. |

The hosted API and browser harnesses verified cleanup of their own disposable trips and accounts. Public hosting and production Auth configuration, SMTP delivery, and CAPTCHA remain release gates.

## 2026-12-07 · Phase 05

The owner approved the single reviewed migration `20261207170000_phase05_fairsplit.sql` on `yimhxgpxxtfrzjicujiq`. Preflight found zero expenses and shares, no name collisions and RLS enabled. The migration adds three nullable expense columns and two public RPCs. Hosted migration history now matches all four local versions. The follow-up dry-run found no pending work. Catalog checks verified authenticated-only execution and the invoker read and definer write boundaries.

| Phase 05 acceptance scenarios | Executed evidence |
| --- | --- |
| 1–12, 38–39 · Amounts, splitting and reconciliation | TypeScript verified zero-, two- and three-decimal currencies, unsupported precision, validation, and 300 randomized equal splits. PostgreSQL verified ₹1,000 remainder ordering, persisted zero shares, partial splits, payer exclusion, invalid exact splits, foreign or duplicate members and malformed amounts. It reconciled 24 randomized ledger operations and exact totals above JavaScript's safe integer range, then denied a write beyond the trip cap. |
| 13–25 · Participation, commitments and history | PostgreSQL verified inclusive join and exclusive departure, scheduled departure, historical payer, and revalidation on date changes. Hosted tests verified admin-only fixed-cost overrides, later joins and departure retaining existing allocations, and metadata edits keeping the saved shares. |
| 26–30 · Edits, voids and locations | Hosted writes and Chrome checks verified updated paid, share, and net values after an edit and restoration after a void. Local tests rejected foreign and archived new associations and read an existing archived link. Both stop and leg links were exercised. The local currency guard still applied after the only expense was voided. |
| 31–37 · Authorization and concurrency | Hosted visitor, outsider, inactive member, peer-write, direct-write and closed-trip checks passed. Independent creates both persisted, duplicate requests returned one ID, conflicting reuse failed and only one concurrent edit won. Expense submission and participation edits serialized, and stale selections were rejected. A forced local share insert failure left neither an expense nor an idempotency record. |
| 40–41 · Official Rajasthan fixture | Four hosted guests reproduced ₹12,600 in expenses. Paid, personal share, and net were ₹9,000 / ₹4,100 / +₹4,900 for Aman, ₹2,400 / ₹4,100 / −₹1,700 for Riya, ₹1,200 / ₹4,100 / −₹2,900 for Karan, and ₹0 / ₹300 / −₹300 for Neha. Earlier hotel and dinner shares excluded Neha and all nets summed to zero. Independent sessions read the same ledger. The fixture is kept in `tests/database/expenses.test.ts`. |
| 42 · Desktop and mobile-width browser | Two independent Chrome guest sessions at 1366 × 900 and 390 × 844 exercised mobile equal creation and exact editing, a location link and notes, desktop details and search, Members balances, reload, and deletion. No horizontal overflow was detected. The browser served the local production build against hosted Supabase. |
| Regression | All 101 tests passed (56 frontend and money utility tests, 45 disposable PostgreSQL tests). ESLint, strict TypeScript, Vite build, npm audit, and the staged-source and bundle credential checks passed. |

The hosted API and browser checks verified cleanup of the disposable accounts and trips. Public frontend deployment, SMTP delivery and CAPTCHA remain pending.

## 2026-12-07 · Phase 04

Supabase CLI dry-run selected only `20261207161000_phase04_itinerary.sql` for TripSplit production `yimhxgpxxtfrzjicujiq`. The owner approved that migration and isolated hosted testing. The apply returned that single version, migration history matched all three local versions, and the follow-up dry-run found no pending migrations. The catalog confirmed an invoker route reader and a definer route saver with execution granted only to the authenticated API role. Auth settings were outside the migration.

| Phase 04 acceptance scenarios | Executed evidence |
| --- | --- |
| 1–11 · Edit stops, schedules, order and modes | Chrome created the four-stop Rajasthan route, added Ajmer and displayed the saved 90-minute stay and notes. PostgreSQL tests exercised manual stays, endpoint edits, all six modes, reconnection, mode changes and invalid chronology. |
| 11–16 · Directed adjacency and cancellation | In hosted Supabase, Delhi to Jaipur remained Train and Pushkar to Udaipur remained Bus with the same leg IDs. The replaced leg left the active route. Chrome blocked a save until new modes were chosen and verified a canceled draft after reload. Local PostgreSQL rejected missing, duplicate, reversed and foreign links and fewer than two stops. |
| 17 · Historical integrity | Hosted tests attached two disposable expenses to an Ajmer stop and an incoming leg. Removal archived both rows, preserved the original leg mode, and retained both expenses and their allocations. Local PostgreSQL also verified preservation when an expense-linked leg changes mode. |
| 18–23 · Authorization and concurrency | Hosted visitor and outsider requests were denied. A departed member could read and could not write, and a closed trip rejected editing. Direct writes were denied. Two simultaneous route saves produced one success and one `40001` conflict. Replay returned the same revision, a rejected route left the snapshot intact, and simultaneous route, settings and participation edits all persisted. |
| 24–27 · Shared browser persistence and layout | Two independent Chrome guest sessions at 1366 × 900 and 390 × 844 used the hosted backend. The member saved the insertion and the admin saw it on reload. The admin used the keyboard move button, saved the reorder, and the member saw it on reload. Pointer drag also reordered the draft. The mobile timeline and editor fit without horizontal scrolling, and the overview and My Trips showed the saved route information. |
| Regression and credential checks | `npm.cmd test` passed all 84 tests (49 frontend, 35 disposable PostgreSQL). Lint, strict type checking, production build and npm audit passed. The staged-source and production bundle credential scans passed. The product spec, accepted landing and both earlier migrations matched the prior checkpoint. |

The official route changed from **Delhi → Jaipur → Pushkar → Udaipur** to **Delhi → Jaipur → Ajmer → Pushkar → Udaipur**. The new legs used Walking and Bike or two-wheeler. The hosted API and browser harnesses confirmed cleanup of their disposable trips and guest accounts. The frontend checks used a locally served production build against hosted Supabase. Public deployment, SMTP delivery and CAPTCHA challenge verification remain pending.

## 2026-12-07 · Phase 03

The owner approved the reviewed Phase 03 migration and the scoped guest Auth change on `yimhxgpxxtfrzjicujiq`. Migration history shows `20261207110000` and `20261207152000` applied. The hosted catalog confirmed seven authenticated-only workspace RPCs, RLS on the private attempt counter, and denial of direct trip and roster writes. Hosted email registration remains enabled with confirmation required.

| Phase 03 acceptance scenarios | Executed evidence |
| --- | --- |
| 1–6 · Trip creation and persistence | Hosted guest RPC created one trip, administrator, two endpoints and train leg. Concurrent retries produced the same ID. Chrome reloaded the saved trip. The local suite forced failure at final leg insertion and verified rollback of the trip, membership, stops and request journal. |
| 7–13 · Invitations and isolation | Hosted link/code redemption, one-use accounting, invalid/expired/revoked rejection, scoped admin listing, member revocation denial, digest protection and unrelated denial passed. A local test confirmed persisted invalid attempts and the rate limit. |
| 14–20 · Participation and historical access | Hosted tests preserved actual joining time, audited both adjustments, kept scheduled departures active, rejected last-admin scheduling, denied writes after departure and prevented reactivation by old invitation. The departed guest retained trip access. |
| 21–22 · Concurrency | Hosted overlapping settings and membership writes retained both changes. Stale settings and membership versions were denied. Concurrent join/redeem and join/revoke produced one consistent membership outcome. |
| 23–26 · Genuine guest collaboration | Four independent hosted guest identities provisioned their own names and followed normal RLS. Two isolated Chrome sessions signed up as guests against Supabase, preserved the incoming invitation through onboarding, and saw the same trip and scheduled membership after refresh. |
| 27 · Responsive workspace | Chrome verified desktop membership and mobile create/member layouts, including saving a scheduled departure at 390 px without horizontal overflow. |
| 28 · Regression and credentials | `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd test` and Supabase config validation passed. All 73 tests passed, including 29 disposable PostgreSQL tests and 44 frontend tests. Staged-source, bundle and artifact checks passed. The accepted landing, mandatory spec, prior migration and lockfile were preserved. |

Both hosted harnesses verified cleanup of their own accounts and trips. Privileged access was used for fixture expiry setup, audit readback and cleanup. Authorization assertions used ordinary guest JWTs or the unauthenticated API role. Public SMTP delivery and CAPTCHA challenge integration remain unverified. Route editing, expenses, settlement and the seeded evaluator demo remain in their scheduled phases.

## 2026-12-07 · Phase 02 hosted verification

The owner approved the reviewed migration and isolated verification. Supabase production project `yimhxgpxxtfrzjicujiq` passed the checks below. Hosted Auth verification used disposable accounts and genuine JWT sessions.

| Check | Observed result |
| --- | --- |
| Approved migration and history | Rechecked the file hash and dry-run, then applied only `20261207110000_phase02_foundation.sql` with no seeds, roles or Vault changes. History matched version `20261207110000` and a follow-up dry-run found nothing pending. |
| Hosted schema, RLS and permissions | PostgreSQL 17.12 had the expected ten tables with RLS enabled, eight application policies and fourteen named constraints. Anonymous roles had no app table or column access. Authenticated table-level writes were denied. Profile updates were limited to `display_name` and `avatar_url`, scoped by RLS. The private schema had no client access. Only `authenticated` could execute the application profile RPC among the browser roles. Its definer search path was empty. |
| Hosted PostgreSQL integrity | Two disposable trips exercised thirteen invalid changes, including duplicate memberships and shares, cross-trip payer/participant/route references, invalid amounts and membership dates, currency edits and deletion of retained references. The test confirmed history after departure, stop archival and closure, then rolled its checks back. |
| Genuine hosted Auth | Supabase generated and redeemed a signup confirmation token. Four independent email/password sessions verified their identity and idempotent profile provisioning. An SDK session survived client recreation and token refresh. Logout cleared all four SDK sessions and persisted storage. |
| Genuine hosted API roles | Admin, active member and inactive member could read authorized records. An unrelated account only saw its own trip. Anonymous reads and profile provisioning, direct trip writes, membership insertion and promotion, invitation digest reads, and protected profile writes were denied. Own display-name updates succeeded and peer edits affected zero rows. |
| Browser with real hosted Auth | Chrome loaded the protected account flow in the production build at a mobile viewport. It signed in against Supabase, loaded the real profile, retained the session after reload, and redirected to sign-in after logout. |
| Auth callbacks and configuration | Added and read back only the exact `http://localhost:5173/auth` and `http://127.0.0.1:5173/auth` allowlist entries. Hosted email signup stayed enabled and confirmation remained required. SMTP confirmation email delivery remains untested. |
| Cleanup and schema types | Confirmed zero generated Auth users and trip records remained. The CLI-generated hosted types matched the checked-in row, insert and update types for all eight public tables, all seven enums, and the profile RPC return shape. |
| Regression and credential checks | `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test` and `npm.cmd run build` passed. All 60 tests passed, including 39 frontend and 21 disposable PostgreSQL tests. The npm audit reported zero vulnerabilities. The lockfile matched the manifest. The credential scan passed, and the finalized spec, design, and application source matched the implementation checkpoint. |

## 2026-12-07 · Phase 02 hosted preflight before approval

The owner confirmed password rotation. Supabase CLI 3.5.0 authenticated, listed TripSplit, and linked this workspace to `yimhxgpxxtfrzjicujiq`. The linked reference was verified and the link state is ignored by Git.

| Check | Observed result |
| --- | --- |
| Remote migration history | No migrations applied. Local version `20261207110000` is pending. |
| Read-only hosted schema inspection | PostgreSQL 17.12. No conflicting public tables, types or application functions. The `tripsplit_private` schema is unused. Supabase Auth dependencies and API roles are present. The platform's `ensure_rls` event trigger is enabled. PostgreSQL retains some default privileges, which the migration explicitly revokes for the new tables. |
| Migration review and `db push --skip-vault --dry-run` | Passed for production project `yimhxgpxxtfrzjicujiq`. The CLI selected only `20261207110000_phase02_foundation.sql`, with no seeds or roles. The migration adds ten tables, RLS, grants and profile provisioning without deleting data. |
| Read-only Auth configuration diff | The redirect allowlist lacks the exact `http://localhost:5173/auth` and `http://127.0.0.1:5173/auth` callbacks. |

The owner approved the reviewed migration and isolated verification after this preflight.

## 2026-12-07 · Phase 02 local checkpoint before remote apply

At the local checkpoint, hosted Supabase connectivity was checked through public endpoints. Hosted migration and authenticated tests were still pending.

| Check | Observed result |
| --- | --- |
| Independent Phase 01 audit at `048830a` | Clean starting tree. Original manifest and lockfile matched. Lint, strict types, 14 tests and build passed. Confirmed that the accepted landing source, photo, logo and authoritative product spec match the baseline. The official PDF still matches the release case coverage and Rajasthan fixture. |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Passed. Vite emitted a separate Auth chunk, plus the landing photo and local fonts. |
| `npm.cmd test` | 60 passed in four files. This includes 39 frontend tests and 21 PostgreSQL tests. |
| Frontend and SDK with mock HTTP | Missing configuration, startup and retry states, email and password validation, email confirmation feedback, duplicate submission, invalid credentials, guarded routes, safe redirects, profile retry, persisted sessions and logout passed. |
| Disposable PostgreSQL | Applied the real migration through PGlite with simulated Supabase roles and identity claims. Verified 10 RLS-enabled tables, composite references, monetary bounds, membership uniqueness and timestamps, immutable join and currency constraints, rollback, and history after departure, archival and closure. |
| Ordinary SQL roles | Admin, active member and inactive member could read their own trip data. A separate authenticated actor was isolated to a different trip. Anonymous reads, direct writes, role escalation, invitation digests and private metadata were denied. Own-profile provisioning and field edits passed. |
| `npm.cmd run db:types` and Supabase CLI 3.5.0 `config validate` | Catalog generation reproduced the checked-in TypeScript types. CLI configuration passed with zero warnings. The additive migration review found no destructive data or schema statements. |
| Local Chrome | Production preview rendered the original fonts and hero, a direct nested preview survived refresh, and the configured auth page loaded. The 390-pixel dev view passed local validation, password visibility, mocked registration and invalid login, safe invitation return, profile load, reload persistence and logout. The browser harness blocked hosted writes. |
| Hosted Auth and Data API | The TripSplit Auth settings endpoint returned HTTP 200. Email registration was enabled and automatic confirmation was off. The Data API root returned HTTP 401 in the unauthenticated probe. |
| Git ignores and credential scan | `.env.local`, caches, dependencies, build output and CLI link state are ignored. The inspected project files had no matching credential markers. The production build contained the intended publishable key in the lazy Auth chunk and no matching private credential markers. |
| Hosted project management and migration | The official CLI reported that it required account login. Linked schema, remote migration history, dry-run, migration application, API role tests and real confirmation email delivery were not verified. Dashboard redirect, SMTP, automatic-grants and automatic-RLS settings still require owner inspection. |

Local dependencies are `@supabase/supabase-js@2.120.0` and development-only `@electric-sql/pglite@0.6.2`. Supabase CLI ran through a pinned npm invocation. See the [README](../README.md) for the gated migration workflow and Auth configuration.

## 2026-12-07 · Phase 01

Environment used for these checks was Windows PowerShell 5.1, Node 24.14.0, npm 11.9.0 and Git 2.54.0.windows.1.

| Command | Observed result |
| --- | --- |
| `node --version`, `npm.cmd --version`, `git --no-optional-locks status --short --branch` | Verified the expected toolchain and the initial empty Git repository on `main`. |
| `npm.cmd install --save-exact` and `npm.cmd install --save-dev --save-exact` | Installed and pinned runtime and development dependencies in approved registry sessions. The final npm install audit found zero reported vulnerabilities. |
| `npm.cmd install --package-lock-only --offline --cache .npm-cache --ignore-scripts --no-audit --no-fund` | Lockfile updated to reflect the compatible Node.js engine range. Node verified that the root engines, runtime dependencies and dev dependencies matched the manifest. |
| `npm.cmd ci --offline --cache .npm-cache --no-audit --no-fund` | Clean install from the generated lockfile and populated cache succeeded. npm installed 262 packages on this Windows machine. |
| `npm.cmd ls --depth=0` | All pinned direct dependencies resolved. |
| `npm.cmd run lint` | Passed with ESLint 10 and zero warnings. |
| `npm.cmd run typecheck` | Passed with strict TypeScript. |
| `npm.cmd test` | 14 passed in one file. Coverage includes the landing page, skip link, workspace navigation and focus, all 11 planned direct routes, and not-found recovery. |
| `npm.cmd run build` | Passed, including type checking. Vite emitted the site, bundled fonts and WebP artwork into `dist/`. |
| Local Chrome against Vite's `preview` and development modes | Rendered successfully. At 1440 × 1000, 390 × 844 and 320 × 720 the landing page had no horizontal overflow and loaded the hero and both local fonts. Keyboard Tab reached the skip link. The workflow anchor, workspace focus, mobile layout and a direct nested route refresh passed. No browser exceptions or failed HTTP resources were observed. |
| `git check-ignore` and credential-pattern scan with `rg` | Confirmed local environment files and generated dependency/build directories are ignored, `.env.example` is eligible for tracking, and no searched private-key, service-key or JWT patterns were found. |

The PDF and pasted request were reviewed independently. The preserved product specification matches sections 1–17 of the supplied master specification. The initial npm warning for unsupported ESLint 9 was resolved by upgrading to ESLint 10. The browser check was corrected to account for Windows scrollbar width and passed on the final build. No unresolved Phase 01 test failure remains.

Release verification is pending for authentication, database policies and concurrency, shared persistence, financial calculations, map integrations, touch interaction, and public deployment. The Chrome checks cover viewport sizes and keyboard navigation in the foundation.
