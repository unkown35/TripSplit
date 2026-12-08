# Decisions

| Decision | Rationale and scope |
| --- | --- |
| Honor the pasted master specification as the product baseline | The official PDF provides challenge context. Phase requests authorize individual implementation checkpoints. |
| Use Tailwind 4 with its Vite plugin and centralized CSS theme tokens | One source for brand colors and font roles, zero separate Tailwind config or PostCSS layer, and reusable primitives for future screens. Scan application source for utility classes so generated files and docs stay outside the CSS build. The deep teal text color improves contrast while keeping the specified accent token. |
| Serve both brand fonts from the application bundle | Consistent design without runtime font CDN requests. Fontsource declares Unicode ranges so browsers load applicable subsets. System fonts provide fallback coverage. |
| Register future routes with explicit read-only boundaries | Direct links have clear planned states. The live workspace preview explains the route map without promising authentication, persistence, or working trip actions. |
| Use Vitest and DOM Testing Library in Phase 01 | Exercise route navigation, labels, focus, and error recovery through rendered user-facing markup. Add real account/database and Playwright tests when supported flows exist. |
| Defer feature-specific libraries and services | Phase 02 adds the Supabase browser SDK and PGlite for SQL tests. TanStack Query, Zod, Recharts, dnd-kit, maps and Playwright remain reserved for their implementation phases. |
| Treat base currency minor units and occurrence time as financial authorities | Plan exact integer parsing, stable equal-split ordering, persisted shares, and explicit membership bounds. Backend enforcement is release work in Phases 02 and 05. |
| Preserve route/financial identity using archives and transaction boundaries | A stop, leg, or membership can leave the active plan without erasing a financial association. Preserve unaffected route legs and immutable closure snapshots. |
| Show a bounded deterministic P0 settlement and label the P1 optimization | Largest-balance matching gives consistent suggestions after netting. Exact minimum transactions up to 16 nonzero balances belong to SettleIQ. |

## Phase 02

| Decision | Rationale |
| --- | --- |
| Use ordered live stops as the sole location authority | Phase 03 creates the initial endpoints with the trip atomically. Phase 04 maintains adjacency while keeping historical stop and leg IDs. |
| Provision profiles through an authenticated RPC after sign-in | Avoid coupling Auth signup to a database trigger. The function initializes the caller's row from a sanitized display name. Trip roles come only from membership records. |
| Keep broader trip writes closed until audited RPCs are ready | RLS scopes trip reads and grants allow only the required read paths and own-profile field edits. Private helpers avoid policy recursion and invite digests stay unavailable to browser clients. |
| Keep retained members' shared trip reads | The trip is the read boundary for members with retained historical access. Future operations distinguish active members and admins from departed members when authorizing writes. |
| Bound individual integer amounts and use exact future aggregation | PostgreSQL uses bigint columns and bounds direct JSON row values to the safe JavaScript integer range. Future totals and settlement RPCs serialize decimal strings and use exact arithmetic. |
| Use PGlite for disposable PostgreSQL tests and catalog type generation | Docker and a native PostgreSQL server were unavailable. Tests apply the same migration to PostgreSQL in WASM with only the Auth role and identity surfaces stubbed. The hosted Supabase role and API checks remain a separate gate. |
| Keep invitation return paths out of confirmation emails | Login preserves allow-listed internal paths. Same-tab registration uses tab storage for a validated return path while Supabase receives a fixed callback URL. |
| Gate cloud changes on owner authentication and review | The publishable key verifies public Auth connectivity. Project linking, schema/history checks, dry-run and explicit approval precede remote changes. |

The five-page challenge brief confirms the nine mandatory edge cases and the Rajasthan scenario. The brief gives illustrative settlement placeholders. The exact fixture totals and transfers come from the supplied master specification. The brief's deployment and submission requirements remain release gates.

## Phase 03

| Decision | Rationale |
| --- | --- |
| Advance genuine guest Auth | Guests use isolated Supabase identities and the existing membership policies. The onboarding and account screens warn about loss of access. Public email delivery remains unverified. |
| Keep invitation credentials write-only after issuance | The release stores SHA-256 digests for independent random link tokens and grouped 64-bit codes. Retry returns the prior invitation ID. Administrators can revoke and replace an invitation if they lose its link or code. |
| Bound guest and invite resource use | Supabase Auth rate limits apply to signup. Guests can create five trips, permanent accounts can create 25, and joins cap accounts at 40 memberships and trips at 60 members. The app permits twenty invitations per trip per day and twelve redemption attempts per account per fifteen minutes. Managed CAPTCHA is the remaining public-signup mitigation. |
| Keep effective time separate from lifecycle status | Future departures preserve current rights until their scheduled boundary. The immutable join time and private audit entries survive adjustments. Closing financial records remains a separate future action. |

## Phase 04

| Decision | Rationale |
| --- | --- |
| Review structural changes as a single itinerary draft | Match connections by directed stop IDs and collect all replacement modes before committing. dnd-kit provides drag sensors, and labeled move buttons provide a keyboard and touch alternative. |
| Preserve physical place and journey identity for expenses | Archive removed rows and retain restrictive same-trip references. A referenced mode change starts a new leg identity. A referenced stop can still be scheduled or reordered, while its recorded place and coordinates remain protected. |
| Use whole elapsed minutes for a scheduled stay | Store instants in UTC, display them in the trip timezone and derive duration when both times are present. An incomplete schedule supports explicitly entered minutes. |

## Phase 05

| Decision | Rationale |
| --- | --- |
| Keep financial and metadata edits separate | Changes to date, amount, payer, split, selected people or commitment revalidate the roster. Title, category, notes and location changes preserve existing shares even after audited membership changes. |
| Record fixed bookings against selected membership IDs | Eligible travellers can commit before departure using their effective dates. An administrator may explicitly include an out-of-window participant and supply a reason. Payer eligibility is checked separately. |
| Void expenses with the actor, time and version | The financial contribution leaves the current ledger. The expense, location association and saved shares remain available for audit, and the original currency stays locked. |

## Phase 06

| Decision | Rationale |
| --- | --- |
| Freeze report inputs and pin the settlement version | An administrator can request closure. The server alone calculates and stores the validated snapshot. A versioned deterministic solver reconstructs the same transfers from that snapshot after refresh or a profile rename. |
| Count distinct directed expense obligations before netting | This gives the reduction comparison a reproducible baseline. Repeated debts in the same direction combine, and zero or self-shares are excluded. |

## Phase 07B

| Decision | Rationale |
| --- | --- |
| Store a versioned choice per stop and traveller | Stable stop IDs preserve choices across reordering and archival. Only active users can edit their own choices or, as trip admins, the group's. |
| Apply attendance suggestions only on request | Missing or undecided choices preserve the user's selection. Stop advice applies to eligible travellers on ordinary stop-linked expenses. Transport and fixed bookings keep their date-based and explicit selections. |
| Mark budgets approaching at 80% of plan | Compute the threshold and overspend in integer minor units from the ledger total. A zero budget has an amount but no percentage. Budget status is informational. |

## Phase 08

| Decision | Rationale |
| --- | --- |
| Use a real evaluator as the sole admin of each demo | The signed-in evaluator is Aman within their demo. Three banned, credential-free example traveller references let the normal ledger and RLS work. Invitations are disabled for demo trips. |
| Resume the latest copy by default and cap fresh copies | Limit each account to two demos and the project to 500. Request IDs serialize retries, and the ordinary trip quota still applies. New copies leave the previous trip and report intact. |

## Phase 09A

| Decision | Rationale |
| --- | --- |
| Use OpenStreetMap standard raster tiles for the key-free basemap | OpenFreeMap's public service requires an integrator aged 18 or older. The OpenStreetMap Foundation permits ordinary interactive use without a key. Load tiles on demand, keep visible attribution, respect browser caching, and send only the app origin in tile referrals. Keep Geoapify for optional tiles and place suggestions. [OpenFreeMap terms](https://openfreemap.org/tos/) · [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/) |
| Confirm map pins before applying them to a form | A pin updates only the draft coordinates. The existing form submission and transactional RPC save the name and coordinates together. |

## Phase 09B

| Decision | Rationale |
| --- | --- |
| Put the ledger summary first | Total expenditure, personal share, net and budget remainder use the current ledger, member balance and existing budget calculation. The route preview shows up to six stops before shortening longer routes. |
| Give crowded markers a named control | Selecting a nearby stop focuses its actual position and zooms enough to separate the markers. The stop list keeps co-located stops individually selectable. |

## Phase 09C

| Decision | Rationale |
| --- | --- |
| Keep the existing public repository and Vercel project | Public GitHub, tracked bytes and a fresh clone all meet the reported 10 MB limit. The official TripSplit problem statement permits Vercel. Portal validation of the field label remains an organizer question. |
| Limit chart data to values needed for display | Recharts forwarded a database member role to SVG. The chart now receives the displayed name and paid and share values. The financial report and accessible table retain authoritative data. |
| Allow named controls to select overlapping markers | Map markers keep their real coordinates. Crowded background targets pause until there is room to activate them. The named stop list stays available and opens a closer view. |
