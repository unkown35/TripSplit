# TripSplit

TripSplit brings shared itineraries, participation-aware expenses, and debt settlement into one workspace. Travellers can join late, leave early, or skip a stop while each expense keeps the shares recorded when it was saved.

[Open TripSplit](https://tripsplit-sigma-henna.vercel.app) · [Public source](https://github.com/unkown35/TripSplit) · [Test evidence](docs/TEST_REPORT.md)

## Try it

On the public site, select **Explore demo**, continue as a guest and complete Turnstile. Keep the same browser profile to resume your guest session. To try collaboration, create an ordinary trip and redeem its invitation from a second browser profile.

The editable Rajasthan demo is private. You play Aman alongside three example travellers. The five stops and ₹12,600 ledger show how Neha's Day 4 arrival affects her shares. Open **Settlement** to see seven obligations reduced to three proposed transfers totaling ₹4,900. [Evaluator walkthrough](docs/SUBMISSION.md)

![TripSplit public landing page with the Explore demo action and a Rajasthan-inspired road photograph](docs/screenshots/phase09b/public-landing.webp)

The gallery shows the released frontend rendered locally with the official Rajasthan database demo. The map uses real OpenStreetMap tiles. [Public mobile landing](docs/screenshots/phase09b/public-mobile-landing.webp) · [Overview](docs/screenshots/phase09b/overview.webp) · [Mobile overview](docs/screenshots/phase09b/mobile-overview.webp) · [Itinerary](docs/screenshots/phase09b/itinerary.webp) · [Map](docs/screenshots/phase09b/map.webp) · [Participation](docs/screenshots/phase09b/participation.webp) · [FairSplit](docs/screenshots/phase09b/fair-split.webp) · [Analytics](docs/screenshots/phase09b/analytics.webp) · [SettleIQ](docs/screenshots/phase09b/settlement.webp)

## How it works

- **TripFlex** manages ordered stops, travel modes, schedules, notes, attendance and budgets. MapLibre loads OpenStreetMap on demand. Travellers can place a pin or enter a location manually. The map connects stops with schematic lines, and Google Maps links open navigation. Geoapify tiles and suggestions are optional.
- **Collaboration** starts with a trip invitation. Supabase Realtime sends private change notices to authorized trip members. Each browser refetches the affected itinerary, ledger or report through TanStack Query under the same access rules. The workspace also includes an activity feed.
- **FairSplit** suggests participants based on who was eligible when the expense occurred. PostgreSQL saves the expense, its shares and the audit entry in one transaction. Fixed bookings keep their committed participants, and existing shares survive later membership changes. Admin overrides require an audited reason.
- **SettleIQ** shows what each traveller paid, their share and their net balance, alongside daily and category spending. Its exact solver minimizes the number of proposed transfers for up to 16 nonzero balances. Larger groups use a deterministic heuristic. Travellers arrange the payments themselves.
- **Financial closure** lets an admin lock the ledger and save a reconciled, immutable report. The database rejects later financial writes. Open **Analytics → Print / Save as PDF** to export the closed report. Turn off the browser’s headers and footers in print settings to omit the page URL.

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

TripSplit uses React, TypeScript, Vite and Tailwind with Supabase Auth and PostgreSQL. Recharts renders spending charts, and dnd-kit supports keyboard and pointer route ordering. [Architecture](docs/ARCHITECTURE.md) · [Requirements](docs/REQUIREMENTS.md)

- **Financial integrity.** Each trip has one currency and timezone. The database stores integer minor units, allocates equal-split remainders in stable membership-ID order, and rejects exact splits that fail to reconcile. A hosted rollback test saved ₹400.01, verified shares of ₹200.00 and ₹200.01, and checked admin closure and rejection of later writes.
- **Security.** Turnstile protects guest sign-in. PostgreSQL row-level security and transactional write functions enforce trip boundaries, role permissions and version checks. Private Realtime messages carry change notices, while financial data is fetched through authorized reads.
- **Accessibility.** The focused axe rescan found zero automated violations across 20 screen and viewport combinations. Chrome keyboard checks covered the skip link and focus behavior in finance and map dialogs.
- **Testing.** Phase 09C passed 135 tests. Phase 09D passed 20 targeted tests, lint, strict type checking and the hosting build. Chrome generated a two-page PDF from the closed Rajasthan demo. [Test evidence and limitations](docs/TEST_REPORT.md)

## Attribution

Codex assisted development of the original code, tests and configuration. OpenAI image generation created the landing photograph. Inter and Plus Jakarta Sans use the SIL Open Font License 1.1. The build generates frontend dependency notices in `dist/licenses/frontend.md`. [Development and asset provenance](docs/PROMPT_LOG.md) · [Attributions](docs/DEPLOYMENT.md#assets-and-dependencies)
