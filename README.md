# TripSplit

**Travel together. Settle smarter.** TripSplit is a group travel workspace for planning multi-stop itineraries, tracking shared costs as participation changes, and settling balances.

**Phase 06 is verified on hosted Supabase.** Create a trip, invite travellers, and use **Itinerary** and **Expenses** to keep a shared plan and ledger. **Analytics** shows where the money went, and **Settlement** gives copyable payment instructions. An active admin can finalize the financial report from **Trip settings**.

**Early deployment is pending.** The [deployment runbook](docs/DEPLOYMENT.md) covers the public repository snapshot, protected Vercel preview, production Auth and release checks. The app and repository URLs will be recorded after verification.

## Run on Windows

Use Node.js 22.13 or later in the 22.x range, or Node.js 24 or later. Use npm 10 or later. This phase was verified with Node.js 24.14.0 and npm 11.9.0.

```powershell
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Open `http://localhost:5173`. For sign-in, put your project URL and browser-safe publishable key into the ignored `.env.local`, using [`.env.example`](.env.example) as a template. Set `VITE_TURNSTILE_SITE_KEY` when the backend requires CAPTCHA. Restart Vite after changing these settings. Public pages can load without Auth configuration.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:db
npm.cmd run db:types
npm.cmd run build
npm.cmd run preview
```

The database tests apply the real migration to disposable PostgreSQL in PGlite with a local stand-in for Supabase's roles and `auth.uid()`. `db:types` regenerates checked-in types from that local catalog. These commands require neither Docker nor a connection to the hosted database.

## Supabase Auth setup

The TripSplit project's Auth URL configuration includes the exact callbacks `http://localhost:5173/auth` and `http://127.0.0.1:5173/auth`. Use one of those origins for local development. Set the Site URL to the canonical deployment once one exists and allow its exact HTTPS `/auth` callback. The hosted Auth settings endpoint confirmed that email registration is enabled and confirmation is required. [Supabase redirect setup](https://supabase.com/docs/guides/auth/redirect-urls)

Hosted tests generated and redeemed a real signup confirmation token and exercised live login, profile setup, session persistence, and logout. SMTP delivery remains unverified. Use an authorized test inbox before inviting external evaluators. Supabase's default mail transport may restrict recipients to project team addresses. [Supabase email delivery limits](https://supabase.com/docs/guides/auth/auth-smtp)

Guest sign-in is enabled on the TripSplit project. Keep the same browser profile to retain access. The sign-in, registration, and guest forms send a fresh Turnstile token when configured. Enable hosted verification only after the widget is ready on the protected preview. The secret belongs in the Supabase dashboard. [Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) · [CAPTCHA setup](https://supabase.com/docs/guides/auth/auth-captcha)

## Remote migration workflow

Versions `20261207110000`, `20261207152000`, `20261207161000`, `20261207170000` and `20261207183000` are applied to the hosted TripSplit project. Use this workflow for future approved migrations. Complete CLI login in your own terminal and use secure official prompts for any required database authentication. Keep privileged credentials out of command arguments, files, logs and browser variables.

```powershell
npm.cmd exec --yes --package=supabase@3.5.0 -- supabase login
npm.cmd exec --yes --package=supabase@3.5.0 -- supabase projects list
npm.cmd exec --yes --package=supabase@3.5.0 -- supabase link --project-ref yimhxgpxxtfrzjicujiq
npm.cmd exec --yes --package=supabase@3.5.0 -- supabase migration list --remote=yimhxgpxxtfrzjicujiq
```

Confirm the project reference is `yimhxgpxxtfrzjicujiq` and that the migration history matches this checkout. Inspect the objects affected by the next migration for conflicts. Review the SQL and verify that RLS and grants protect each new object. The Phase 03 migration is preserved as [the trip workspace migration](supabase/migrations/20261207152000_phase03_trip_workspace.sql).

```powershell
npm.cmd exec --yes --package=supabase@3.5.0 -- supabase db push --remote=yimhxgpxxtfrzjicujiq --skip-vault --dry-run
```

After the owner approves the reviewed dry-run, run the same command without `--dry-run` and use the CLI confirmation. Then rerun `migration list`, inspect the tables, constraints, RLS, grants and function permissions in PostgreSQL, and verify authorization with separate ordinary authenticated accounts. Refresh TypeScript types with `supabase gen types typescript --remote=yimhxgpxxtfrzjicujiq --schema public` using the same CLI invocation. [Supabase CLI migration reference](https://supabase.com/docs/reference/cli/supabase-db-push)

With dashboard-only access, the owner can review the same schema objects and migration history in SQL Editor. Rehearse the additive script in a transaction ending with `rollback`, then apply the original script only after approval. Check `pg_class.relrowsecurity`, `pg_constraint`, `pg_policies`, table and column grants, and `has_function_privilege` for `anon` and `authenticated`. SQL Editor does not record the CLI migration version. Reconcile migration history through the official CLI after verifying that the exact migration was applied, before any later CLI push.

## Stack and project docs

React, strict TypeScript, Vite, Tailwind CSS, React Router, Supabase JS/Auth, PostgreSQL, dnd-kit, Recharts, Lucide, Inter and Plus Jakarta Sans via Fontsource, ESLint, Vitest, Testing Library, and PGlite. See the manifest and lockfile for package versions. Codex generated the source, SQL, configuration and tests. The landing photo was created with OpenAI image generation.

- [Product specification](docs/PRODUCT_SPEC.md)
- [Architecture and planned late-joiner and settlement rules](docs/ARCHITECTURE.md)
- [Requirements and completion status](docs/REQUIREMENTS.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Architecture decisions](docs/DECISIONS.md)
- [Test evidence](docs/TEST_REPORT.md)
- [Prompt and asset provenance](docs/PROMPT_LOG.md)
