# TripSplit

**Travel together. Settle smarter.**

**Chosen hackathon challenge** · TripSplit. Group trips change along the way. TripSplit keeps the route, who took part, and who owes what in one workspace, even when people join late, leave early, or skip a stop.

[Open TripSplit](https://tripsplit-sigma-henna.vercel.app) · [Public source](https://github.com/unkown35/TripSplit) · [Test evidence](docs/TEST_REPORT.md)

## Try it

On the public site, select **Explore demo**, continue as a guest and complete Turnstile. Keep the same browser profile to resume your guest session. To try collaboration, create an ordinary trip and redeem its invitation from a second browser profile.

The editable Rajasthan demo is private. You play Aman alongside three example travellers. The five stops and ₹12,600 ledger illustrate how Neha's Day 4 arrival affects her expenses. Open **Settlement** to see three proposed transfers totaling ₹4,900. [Evaluator walkthrough](docs/SUBMISSION.md)

![TripSplit public landing page with the Explore demo action and a Rajasthan-inspired road photograph](docs/screenshots/phase09b/public-landing.webp)

The gallery shows the released frontend rendered locally with the official Rajasthan database demo. The map uses real OpenStreetMap tiles. [Public mobile landing](docs/screenshots/phase09b/public-mobile-landing.webp) · [Overview](docs/screenshots/phase09b/overview.webp) · [Mobile overview](docs/screenshots/phase09b/mobile-overview.webp) · [Itinerary](docs/screenshots/phase09b/itinerary.webp) · [Map](docs/screenshots/phase09b/map.webp) · [Participation](docs/screenshots/phase09b/participation.webp) · [FairSplit](docs/screenshots/phase09b/fair-split.webp) · [Analytics](docs/screenshots/phase09b/analytics.webp) · [SettleIQ](docs/screenshots/phase09b/settlement.webp)

## Features

- **TripFlex** manages ordered stops, travel modes, schedules, notes, participation, attendance and budgets. The on-demand OpenStreetMap basemap needs no key. Place a pin while editing to confirm coordinates, or enter the place name manually. Color-coded lines are schematic and Google Maps links provide external navigation. Geoapify tiles and suggestions are optional.
- **FairSplit** uses participation at the expense timestamp to suggest shares. Fixed bookings preserve their committed participants. Admins can override eligibility with an audited reason. Equal splits distribute leftover minor units in stable member-ID order. Exact splits must add up to the total. Stored historical shares survive later membership changes.
- **SettleIQ** reconciles balances, spending charts and settlements in integer minor units. It finds a minimum-transfer plan for up to 16 nonzero balances and uses a deterministic heuristic for larger groups. Proposed transfers are payment instructions only. Closing a trip preserves its final report and prevents financial edits. Open **Analytics → Print / Save as PDF** to export a closed report. Turn off the browser’s headers and footers in print settings to omit the page URL.
- **Collaboration** uses Supabase Auth, PostgreSQL row-level security and transactional RPCs for membership, invitations and shared data. Private Supabase Realtime notices refresh trip data and support the activity feed. Public two-browser synchronization remains an acceptance check.

## Run locally

Use Node.js 22.13 or later within 22.x, or 24 or later, with npm 10 or later.

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd run dev -- --port 5173 --strictPort
```

Open `http://localhost:5173`. Use your development project's browser-safe Supabase URL and publishable key. Set its Turnstile site key if that backend enforces CAPTCHA. `VITE_GEOAPIFY_API_KEY` is optional. Keep service keys and Turnstile secrets in the backend's secure settings. [Environment example](.env.example) · [Deployment and migration runbook](docs/DEPLOYMENT.md)

```powershell
npm.cmd run lint
npm.cmd test -- --maxWorkers=2
npm.cmd run test:db
npm.cmd run build
```

The build includes strict type checking. Database tests run the migrations in disposable PostgreSQL with PGlite and stand-ins for Supabase's Auth roles. The hosted project has all reviewed migrations through `20261208140000`. Follow the runbook for a migration dry run, approval and hosted verification.

## Architecture and verification

React, TypeScript, Vite and Tailwind render the app. TanStack Query manages trip reads and refreshes. PostgreSQL enforces trip boundaries, write permissions, checked versions and financial invariants. Recharts renders spending charts, dnd-kit supports route ordering, and MapLibre loads on demand. [Architecture](docs/ARCHITECTURE.md) · [Requirements](docs/REQUIREMENTS.md)

### Calculation and access rules

- Each trip uses one base currency and a selected timezone. A traveller is eligible from their effective start through the instant before their effective departure. The database keeps the actual join timestamp and records admin overrides separately. Stop preferences guide the user’s selection, and historical shares and fixed commitments stay attached to the recorded expense.
- PostgreSQL stores amounts in integer minor units. Equal splits allocate the remainder by ascending membership UUID. Exact splits must sum to the amount. Each person’s net is what they paid minus their saved shares. SettleIQ’s subset solver takes O(n × 2ⁿ) time and O(2ⁿ) space for up to 16 nonzero balances. Larger groups use a deterministic matching heuristic.
- Trip reads and writes require authenticated membership under row-level security and transactional RPC checks. Private Realtime broadcasts contain an action and actor membership ID, and the frontend refetches the affected data under the same authorization rules. Manual refresh remains available. An admin can freeze a reconciled report at closure. [Financial and security architecture](docs/ARCHITECTURE.md)

The current release passed **135 tests**, lint, strict type checking and the hosting build. The focused accessibility rescan flagged zero automated violations across 20 screen and viewport checks. Genuine protected guest onboarding and street-level OpenStreetMap imagery passed in the earlier release verification. Hosted PostgreSQL verified two independent demo copies at ₹12,600 and an ordinary ₹400.01 split through closure in a rollback-only test. The public invitation passed. Public expense-through-closure and live delivery across two browsers remain open. Custom SMTP is unavailable. Guest access works without email. [Test report](docs/TEST_REPORT.md)

Codex assisted development of the original code, tests and configuration. OpenAI image generation created the landing photograph. Inter and Plus Jakarta Sans use the SIL Open Font License 1.1. The build generates frontend dependency notices in `dist/licenses/frontend.md`. [Development and asset provenance](docs/PROMPT_LOG.md) · [Attributions](docs/DEPLOYMENT.md#assets-and-dependencies)
