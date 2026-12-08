# TripSplit

**Travel together. Settle smarter.**

Group trips change along the way. TripSplit keeps the route, who took part, and who owes what in one workspace, even when people join late, leave early, or skip a stop.

[Open TripSplit](https://tripsplit-sigma-henna.vercel.app) · [Public source](https://github.com/unkown35/TripSplit) · [Test evidence](docs/TEST_REPORT.md)

## Try it

On the public site, select **Explore demo**, continue as a guest and complete Turnstile. Keep the same browser profile to resume your guest session. To try collaboration, create an ordinary trip and redeem its invitation from a second browser profile.

The editable Rajasthan demo is private. You play Aman alongside three example travellers. The five stops and ₹12,600 ledger illustrate how Neha's Day 4 arrival affects her expenses. Open **Settlement** to see three proposed transfers totaling ₹4,900. [Evaluator walkthrough](docs/SUBMISSION.md)

![TripSplit public landing page with the Explore demo action and a Rajasthan-inspired road photograph](docs/screenshots/production-landing.webp)

The map screenshot uses the saved Rajasthan coordinates with real tiles in a local fixture. [Public mobile landing page](docs/screenshots/production-mobile.webp) · [Rajasthan map](docs/screenshots/rajasthan-map-local.webp)

## Features

- **TripFlex** manages ordered stops, travel modes, schedules, notes, participation, attendance and budgets. The on-demand OpenStreetMap basemap needs no key. Place a pin while editing to confirm coordinates, or enter the place name manually. Color-coded lines are schematic and Google Maps links provide external navigation. Geoapify tiles and suggestions are optional.
- **FairSplit** uses participation at the expense timestamp to suggest shares. Fixed bookings preserve their committed participants. Admins can override eligibility with an audited reason. Equal splits distribute leftover minor units in stable member-ID order. Exact splits must add up to the total. Stored historical shares survive later membership changes.
- **SettleIQ** reconciles balances, spending charts and settlements in integer minor units. It finds a minimum-transfer plan for up to 16 nonzero balances and uses a deterministic heuristic for larger groups. Proposed transfers are payment instructions only. Closing a trip preserves its final report and prevents financial edits.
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

The latest local regression run passed **134 tests**. Lint, strict type checking and the build passed. The protected browser checklist verified genuine guest demo onboarding and street-level OpenStreetMap imagery. Hosted PostgreSQL verified both independent demo copies and the same reconciled ₹12,600 ledger in each. Production routing and CAPTCHA rejection passed. External email confirmation and recovery delivery remain unverified without custom SMTP. Guest access works without email. [Test report](docs/TEST_REPORT.md)

Codex assisted development of the original code, tests and configuration. OpenAI image generation created the landing photograph. Inter and Plus Jakarta Sans use the SIL Open Font License 1.1. The build generates frontend dependency notices in `dist/licenses/frontend.md`. [Development and asset provenance](docs/PROMPT_LOG.md) · [Attributions](docs/DEPLOYMENT.md#assets-and-dependencies)
