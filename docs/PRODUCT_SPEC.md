# TripSplit master product specification

This file preserves sections 1–17 of the supplied master specification as the authoritative product baseline. See [the implementation plan](IMPLEMENTATION_PLAN.md) for current scope and [the test report](TEST_REPORT.md) for verified behavior.


## 1. Your role

Act as a senior full-stack engineer, software architect, product designer, database engineer and QA engineer.

We are building TripSplit for PromptWars × CodersOfIITP, a solo vibe coding hackathon organized by GDG IIT Patna.

Competition constraints:
- All source code, tests and configuration code must be AI-generated.
- No handwritten code.
- No plagiarism or copying competitor implementations.
- Submission deadline: December 8, 2026, 6:00 PM IST.
- Public working deployment and GitHub repository are compulsory.
- Evaluators may test hidden edge cases directly on the deployed website.
- Additional features earn points only if they work and are documented.

Our objective is to deliver a competition-quality product, not a superficial prototype.

Prioritize complete problem statement coverage, financial correctness, genuine collaboration, reliability, security, usability and professional design.

## 2. Product identity

Name: TripSplit

Tagline: Travel together. Settle smarter.

Product positioning: A collaborative group travel workspace that adapts to changing traveller participation, connects itineraries with expenses and intelligently optimizes debt settlements.

Four product pillars:
- Plan
- Collaborate
- Track
- Settle

Competitive inspiration:
- Wanderlog: integrated itinerary and map experience.
- Splitwise: effortless expense entry and understandable balances.
- Tricount: simple group collaboration.
- Spliit: clean expense management interface.

Use these products only as conceptual inspiration. Create an original implementation, layout and visual identity.

## 3. P0 — Mandatory product requirements

Every requirement in this section must be implemented and tested before the application is considered submission-ready.

### 3.1 Trip and group management

- Create trips with name, origin, destination, start date, end date and base currency.
- Support shareable invitation links and join codes.
- Support genuine authenticated multi-user collaboration.
- Persist all shared trip information in PostgreSQL.
- Provide Trip Admin and Member roles.
- Enforce permissions on the backend, not only in the UI.
- Allow members to join ongoing trips.
- Record actual membership joining timestamps.
- Distinguish actual joining timestamps from explicitly authorized effective participation dates.
- Allow admins to mark members as inactive or left from a specified time.
- Preserve all historical expenses and balances when members leave.
- Changes must be visible to other members, at minimum after refresh.
- Realtime synchronization is a competitive enhancement.

### 3.2 Multi-stop route planning

- Support an origin, destination and arbitrary intermediate stops.
- Add, edit, remove, insert and reorder stops.
- Allow insertion between any consecutive stops.
- Represent route stops and route legs separately.
- Each leg must connect consecutive stops.
- Support six mandatory transportation modes:
  1. Car/cab
  2. Bus
  3. Train
  4. Flight
  5. Bike/two-wheeler
  6. Walking
- Support planned arrival and departure dates and times, stay duration and notes.
- Validate chronological consistency when scheduling information is provided.
- Preserve unaffected route legs when stops are modified.
- Require appropriate transport selection for newly created legs.
- Share the itinerary with every trip member.
- Never corrupt historical expense records when destinations are deleted or reordered.
- Support accessible reorder controls in addition to drag-and-drop.

### 3.3 Expense management

Every expense must support:
- Title
- Amount
- Category
- Occurrence date and time
- Exactly one payer
- Selected participants
- Split type

Mandatory categories:
- Stay
- Food
- Transport
- Activities
- Shopping
- Other

Mandatory split types:
- Equal split
- Exact individual amounts

Additional mandatory behavior:
- Support fixed costs, advance bookings and predefined committed participants.
- Automatically exclude members who joined after the expense occurrence time.
- Automatically exclude members whose participation ended before or at the expense occurrence time.
- Allow explicit admin-only overrides with a recorded explanation.
- Use expense occurrence time, not record creation time, to determine participation eligibility.
- Support entering historical expenses.
- Allow historically valid payers even if they have since left.
- A payer need not be one of the expense participants.
- Never retroactively redistribute historical expenses merely because membership changes.
- Revalidate relevant participants when an expense date changes.
- Persist expense allocations explicitly.
- Prevent negative expenses, invalid amounts, duplicate participants and incomplete allocations.
- Validate financial records on the backend.

### 3.4 Money handling

Financial calculations must be deterministic. Never use LLM output to calculate money.

- Represent money using integer minor currency units.
- Parse currency amounts without relying on floating-point monetary arithmetic.
- Respect supported currencies' decimal precision.
- Distribute equal-split rounding remainders in a stable deterministic order.
- Ensure every expense's allocated shares sum exactly to its total.
- Reject exact splits that do not match the total.
- Prevent changing the base currency after financial records exist.
- Do not implement multi-currency conversion in the mandatory scope.

### 3.5 Live balances

Show for every member:
- Total amount paid
- Total personal expense share
- Net balance
- Amount to receive or amount owed

Net balance = total paid minus total personal share.

Financial invariants:
- Sum of all expense amounts equals total trip expenditure.
- Sum of all amounts paid equals sum of all allocated shares.
- Sum of all net balances equals zero.
- Applying the complete settlement plan must resolve every outstanding balance.

### 3.6 Analytics and settlement

Provide live financial analytics and a finalized report after the trip is closed.

Required analytics:
- Total trip expenditure
- Per-person spending
- Category-wise breakdown with charts
- Day-wise spending trends
- Amount paid versus amount consumed for each member
- Clear settlement transactions identifying payer, recipient and amount

Settlement requirements:
- Deterministic debt simplification.
- Correct handling of circular debts and zero balances.
- No payments from a person to themselves.
- Minimize the number of transactions.
- Preserve financial invariants.

An exact minimum-transaction solver for ordinary-sized groups is a P1 enhancement described later.

### 3.7 Trip closure

- Only an authorized admin can close a trip.
- Validate financial consistency before closure.
- Generate the final analytics and settlement plan.
- Preserve the report and historical records.
- Prevent unauthorized modification of closed financial records.
- Distinguish closing a trip from actually completing settlement payments.

### 3.8 User experience

- Modern, premium and responsive frontend.
- Mobile-first expense entry and route editing.
- Meaningful loading, empty, error and success states.
- Accessible forms and dialogs.
- Keyboard navigation and visible focus states.
- Clear financial labels, not color-only indicators.
- Helpful validation messages.
- No fake buttons or fabricated functionality.

### 3.9 Deployment and deliverables

- Public working application URL.
- GitHub repository with complete source code.
- README covering overview, features, technology stack, setup steps, environment variables, database setup, late-joiner logic and settlement algorithm.
- List all implemented extra features.
- Include actual application screenshots.
- Include .env.example with placeholders only.
- Declare relevant open-source libraries and AI development tools.
- Never commit secrets.
- Keep deployment available throughout the evaluation period.
- Prepare an optional two-minute demonstration video.

## 4. P1 — Competitive differentiators

Implement these after mandatory functionality is stable.

### TripFlex

- Visual member participation timeline.
- Optional stop-level participation preferences.
- Members can skip specific destinations without leaving the entire trip.
- Suggest expense participants based on both date eligibility and destination participation.
- Users must explicitly review suggested participants.
- Stop participation must not silently change historical allocations.
- Optionally link expenses to destinations or transport legs.
- Destination-wise spending analytics.

### FairSplit

- Explain why each member is included or excluded.
- Display late-joiner and early-leaver explanations.
- Explain fixed-cost commitments and admin overrides.
- Display individual allocated shares before submission.
- Provide transparent rounding behavior.

### SettleIQ

- Implement an exact minimum-transaction debt settlement algorithm for up to 16 nonzero balances.
- Prefer a verified subset dynamic programming algorithm or another provably exact method.
- Reconstruct actual settlement transactions.
- For larger groups, use a deterministic greedy fallback.
- Clearly distinguish globally optimal and heuristic settlement results.
- Verify all settlement outputs using financial invariants.
- Calculate before/after transaction reduction using a clearly defined, consistent baseline.
- Provide copyable settlement summaries.

### Collaboration and engagement

- Supabase Realtime synchronization with refresh fallback.
- Activity history for meaningful trip modifications.
- Budget tracking and overspending indicators.
- Interactive geographic itinerary map.
- Location autocomplete.
- Isolated, pre-populated evaluator demo.

The evaluator demo should support actual editing and persistence without exposing real users' information or allowing unrelated evaluators to interfere with one another.

Do not simulate multi-user collaboration by switching fictional identities in the browser.

## 5. P2 — Optional enhancements

Only implement these when P0 is complete, P1 is stable and sufficient time remains.

- Nearby attractions and restaurants.
- Add discovered places directly to the itinerary.
- Downloadable financial reports.
- Settlement payment completion tracking.
- Category-level budgets.
- Multiple member participation intervals.
- AI itinerary suggestions with explicit user review.
- Installable PWA.
- Expense draft recovery.

Do not implement actual payment processing, hotel or flight booking, group chat, social feeds, GPS tracking or a generic AI chatbot.

AI may assist travel suggestions but must never be responsible for financial calculations.

## 6. Technology stack

Approved architecture:

- React
- TypeScript
- Vite
- Tailwind CSS
- Selectively use shadcn/ui
- Lucide React
- React Router
- Supabase PostgreSQL
- Supabase Auth
- Supabase Realtime
- PostgreSQL transactional functions
- PostgreSQL Row Level Security
- TanStack Query
- Zod
- Recharts
- dnd-kit
- MapLibre GL JS
- Geoapify
- Vitest
- Playwright
- Vercel
- GitHub

Use compatible stable versions and commit the dependency lockfile.

Install dependencies incrementally when required by the current implementation phase.

Do not introduce additional backend frameworks, microservices, databases or unnecessary infrastructure without a concrete reason.

Document any necessary architectural deviations before implementing them.

## 7. Mapping specification

Preferred integrations:
- MapLibre GL JS for interactive map rendering.
- Geoapify for compatible map tiles, geocoding, location autocomplete, supported routing and optional nearby places.
- Google Maps URLs for external navigation without a Google Maps Platform API key.

Target zero API expenditure within applicable free quotas, licensing terms and account eligibility requirements.

Map experience:
- Numbered destination markers.
- Pan, zoom and fit-to-route.
- Selected stop highlighting.
- Color-coded transportation modes.
- Clear route legends.
- Responsive itinerary/map layout.
- Accessible list-based itinerary available independently of the map.

Transport handling:
- Car/cab: supported road routing.
- Walking: pedestrian routing.
- Bike/two-wheeler: compatible motorcycle routing where available.
- Bus: supported transit routing or clearly labelled estimates.
- Train: available supported transit information or schematic connections with manual durations.
- Flight: schematic connections and clearly labelled straight-line distances.

Never fabricate transportation schedules, distances or travel times.

Do not represent road routes as actual train or flight routes.

Reliability:
- Debounce location searches.
- Avoid duplicate requests.
- Cache permitted routing results according to provider terms.
- Respect attribution requirements.
- Provide graceful timeout, quota and API error handling.
- Allow manual stop names and durations.
- Preserve core functionality when API credentials are absent.
- Restrict API keys appropriately.
- Keep private server credentials out of browser bundles.
- Do not use unrestricted public Nominatim as the default geocoding service.

Do not integrate map APIs during Phase 01.

## 8. Design system

Create an original premium travel-oriented application.

Brand:
- Primary forest: #102D27
- Accent teal: #0D9488
- Amber: #F59E0B
- Canvas: #F8FAF7
- Ink: #17211D

Typography:
- Plus Jakarta Sans for headings.
- Inter for body text.
- Provide sensible font fallbacks.

Visual requirements:
- Clear visual hierarchy.
- Consistent spacing and component styling.
- Strong accessible contrast.
- Restrained shadows and rounded corners.
- Subtle transitions.
- Readable financial figures.
- Carefully selected travel imagery where appropriate.
- No excessive gradients, excessive animations, clutter or generic AI-generated dashboard appearance.
- Use reusable components and centralized design tokens.

Desktop:
- Organized sidebar-based navigation.
- Clear trip header and contextual actions.
- Itinerary and map displayed side-by-side where appropriate.

Mobile:
- Compact, accessible navigation.
- Touch-friendly controls.
- Quick expense entry.
- Responsive forms and charts.
- No horizontal overflow.

Create a coherent experience across all screens instead of treating each page as a separate design project.

## 9. Application screens

Plan these screens and their routes:

1. Landing page
2. Authentication
3. My trips
4. Create trip
5. Join trip
6. Trip overview
7. Itinerary
8. Expenses
9. Members
10. Analytics
11. Settlement
12. Trip settings

Landing page must eventually provide:
- Create trip
- Join trip
- Explore interactive demo

Trip overview must eventually display:
- Trip details and status
- Group members
- Total expenses
- Personal expense share
- Personal balance
- Budget status when enabled
- Upcoming itinerary
- Recent activity
- Quick actions

Implement only the necessary application shell and design foundation during Phase 01.

Clearly distinguish unimplemented pages from working features.

## 10. Proposed data model

Design and document the following entities:

Core:
- profiles
- trips
- trip_members
- trip_invites
- route_stops
- route_legs
- expenses
- expense_shares

Supporting entities where justified:
- activity_logs
- mutation_requests
- stop_participants
- member_participation_periods
- settlement_payments

Include appropriate primary keys, foreign keys, uniqueness constraints, monetary constraints, timestamps, indexes and cross-trip integrity protections.

The database design must account for:
- Trip timezone and currency.
- Membership join and effective participation timestamps.
- Membership exit timestamps.
- Trip closure status and timestamp.
- Stable stop identities and ordered positions.
- Explicit route-leg relationships.
- Expense occurrence versus creation time.
- Historical participant allocations.
- Fixed costs and override explanations.
- Optional historical destination associations.
- Record versions for conflicting updates.
- Idempotency identifiers.

Support future enhancements without unnecessarily implementing every optional table immediately.

Use UTC timestamps for storage and trip-local timezone for display.

Never cascade-delete historical financial records when a member leaves or a destination is removed.

## 11. Authorization and security

The database is the single source of truth.

Requirements:
- Enable RLS on exposed tables.
- Validate authenticated identity, membership and role on sensitive mutations.
- Prevent unauthorized cross-trip access.
- Prevent unauthorized role escalation.
- Validate payer and participant membership.
- Make multi-record mutations atomic.
- Use appropriate version checks for conflicting edits.
- Preserve independent concurrent changes.
- Reject stale conflicting updates with clear recovery options.
- Prevent duplicate submissions with idempotency identifiers.
- Use secure, unguessable and revocable invitation tokens.
- Ensure repeated joining cannot create duplicate memberships.
- Secure privileged database functions and execution permissions.
- Never expose administrative service-role credentials.
- Never disable RLS to work around a bug.

Admin:
- Manage membership, invitations and trip settings.
- Edit itinerary and expenses.
- Authorize participant overrides.
- Close the trip.

Active member:
- View shared trip data.
- Add expenses.
- Edit their own expenses.
- Collaborate on itinerary planning.

Inactive member:
- Retain authorized access to historical information and balances.
- Cannot perform ordinary trip mutations.

Unrelated users:
- Cannot access private trip information.

Guest demo authentication may be implemented using a real isolated authentication mechanism, with appropriate abuse protection and account-recovery limitations communicated clearly.

## 12. Official mandatory edge cases

Every following scenario is a release-blocking acceptance test:

1. Late joiner is excluded from earlier expenses unless explicitly included by an admin.
2. Early leaver is excluded from later expenses.
3. Expenses split among selected members affect only those participants and the payer.
4. Payer participating in an expense is not counted as owing money to themselves.
5. Indivisible amounts are rounded so allocated shares exactly match the total.
6. Circular debts are simplified correctly.
7. Simultaneous edits do not cause data loss or corruption.
8. Inserting a new intermediate stop correctly updates the shared route.
9. Changing a transportation mode persists and is visible to other members.

Additional acceptance tests:
- Invalid exact splits.
- Zero or negative expense rejection.
- Joining and leaving timestamp boundary cases.
- Historical expense entry.
- Fixed costs before departure.
- Unauthorized participant override.
- Duplicate expense submission.
- Duplicate membership prevention.
- Cross-trip access denial.
- Trip closure authorization.
- Closed-trip mutation rejection.
- Stop deletion and reordering.
- API failure recovery.
- Browser refresh persistence.
- Independent browser session synchronization.
- Invalid and revoked invitations.
- Empty trip analytics.
- Responsive mobile layouts.
- Public deployment nested-route navigation.
- Randomized financial invariant testing.
- Exact settlement solver verification against known cases.

Do not mark tests as passed unless they were actually executed successfully.

## 13. Official sample scenario

Rajasthan trip, Day 1 to Day 6.

Initial route:
Delhi → Jaipur → Pushkar → Udaipur.

Initial transportation modes:
- Delhi to Jaipur: train.
- Jaipur to Pushkar: cab.
- Pushkar to Udaipur: bus.

Initial participants:
- Aman
- Riya
- Karan

Scenario:
1. Aman pays ₹9,000 for a fixed hotel booking shared by the initial three members.
2. Riya pays ₹2,400 for dinner on Day 2, shared equally by the initial three.
3. Ajmer is inserted between Jaipur and Pushkar on Day 3.
4. Neha joins on Day 4.
5. Karan pays ₹1,200 for scooter rental on Day 4, shared equally by all four.
6. Neha is not charged for earlier hotel or dinner expenses.
7. Admin closes the trip on Day 6.

Expected results:

Total expenditure: ₹12,600.

Aman:
- Paid: ₹9,000
- Share: ₹4,100
- Net balance: +₹4,900

Riya:
- Paid: ₹2,400
- Share: ₹4,100
- Net balance: -₹1,700

Karan:
- Paid: ₹1,200
- Share: ₹4,100
- Net balance: -₹2,900

Neha:
- Paid: ₹0
- Share: ₹300
- Net balance: -₹300

Expected settlement:
- Riya pays Aman ₹1,700.
- Karan pays Aman ₹2,900.
- Neha pays Aman ₹300.

Use this scenario as a future integration-test fixture and evaluator demo, not as hardcoded production calculation results.

## 14. Development environment

The current workspace is running in VS Code on Windows.

Verified environment:
- Node.js v24.14.0
- npm v11.9.0
- Git v2.54.0
- Windows PowerShell
- Codex workspace and terminal access

Use commands compatible with this environment.

Do not assume WSL, Docker or additional globally installed tools are available.

Network and certain Git operations may require user approval. Request narrowly scoped approval when necessary and explain why.

Do not modify unrelated files or install unnecessary global software.

## 15. Persistent development instructions

Create a root AGENTS.md instructing every future AI development session to:

- Read docs/PRODUCT_SPEC.md before implementing features.
- Treat the specification as the authoritative product baseline.
- Read the current implementation plan and test report.
- Preserve working functionality.
- Never silently remove or downgrade mandatory requirements.
- Prioritize P0 before P1 and P2.
- Keep implementation incremental.
- Avoid unnecessary abstractions and overengineering.
- Prefer clear, maintainable code with strict TypeScript checking.
- Implement genuine functionality instead of mock-only mandatory flows.
- Perform backend validation and security checks.
- Maintain reusable UI components and design consistency.
- Run relevant tests, linting, type checking and builds.
- Report actual test evidence.
- Record unresolved issues.
- Update documentation when behavior changes.
- Never expose secrets.
- Never overwrite existing user changes without justification.
- Never copy competitor source code.
- Keep all source code generation consistent with the hackathon rules.

If a requirement is ambiguous, use the safest practical interpretation, document the assumption and avoid silently contradicting the specification.

Do not ask unnecessary questions that block reasonable implementation.

## 16. Documentation structure

Create:

- AGENTS.md
- docs/PRODUCT_SPEC.md
- docs/ARCHITECTURE.md
- docs/REQUIREMENTS.md
- docs/IMPLEMENTATION_PLAN.md
- docs/DECISIONS.md
- docs/TEST_REPORT.md
- docs/PROMPT_LOG.md

PRODUCT_SPEC.md:
Preserve the entire functional specification, priorities, design system, mapping strategy, security requirements and official sample scenario.

ARCHITECTURE.md:
Document the proposed application structure, data model, data flow, authentication, permissions, financial logic and synchronization strategy.

REQUIREMENTS.md:
Create a traceability matrix mapping each mandatory requirement to its planned implementation, acceptance test and actual completion status.

IMPLEMENTATION_PLAN.md:
Define incremental phases, dependencies, priorities and release gates.

DECISIONS.md:
Record consequential technical decisions, assumptions and deviations.

TEST_REPORT.md:
Track actual executed tests, results, unresolved failures and untested areas.

PROMPT_LOG.md:
Record major AI development prompts and implementation phases for hackathon transparency.

Avoid excessive duplicate documentation. Keep PRODUCT_SPEC.md authoritative and reference it from other files.

## 17. Implementation phases

Phase 01: Project foundation and persistent specification.

Phase 02: Database, authentication, migrations, RLS and transactional security.

Phase 03: Trip management, invitations and member participation.

Phase 04: Multi-stop itinerary and route-leg editing.

Phase 05: FairSplit expense engine and live balances.

Phase 06: Analytics, SettleIQ and trip closure.

Phase 07: Realtime collaboration, interactive maps and other P1 differentiators.

Phase 08: Evaluator demo, responsive UX and accessibility refinement.

Phase 09: Comprehensive tests, security review, deployment verification and submission materials.

Deploy the first genuinely functional core version early rather than postponing deployment until the final phase.

Do not sacrifice mandatory functionality or release testing for optional enhancements.
