# Deployment runbook

## Current status

**2026-12-08.** Production deployment `dpl_9nZ2Dm1YR7MEiJuoTRE5KWiast4t` serves refactored source `031758c`. Vercel **Standard Protection** allows public access to the canonical domain. Signed-out probes confirmed HTTP 302 to Vercel sign-in on Preview and the generated production URL. The immediate rollback target is Phase 09D deployment `dpl_4PVKUNpFG5s4iN39SRRWkCzJbiLj`. [Production](https://tripsplit-sigma-henna.vercel.app) · [Protected Preview](https://tripsplit-p4a4pevax-trip-split3.vercel.app)

Supabase project `yimhxgpxxtfrzjicujiq` uses `https://tripsplit-sigma-henna.vercel.app` as Site URL. Readback confirmed the exact canonical, Phase 09A Preview and both localhost callbacks. Production and Preview have identical public Supabase and Turnstile variables. After promotion, Supabase again rejected missing and invalid CAPTCHA tokens. Email confirmation remains required. [Test report](TEST_REPORT.md)

The owner confirmed a signed-in smoke test on the current production release using an existing Rajasthan demo. The smoke covered demo resume, itinerary, allocation preview, members, settings and settlement. Public ordinary-trip expense-through-closure and two-browser delivery remain unverified. [Test report](TEST_REPORT.md#2026-12-08--refactored-release-production-smoke)

Vercel project `trip-split3/tripsplit` uses Hobby and Node.js 24. The assigned production hostname is `tripsplit-sigma-henna.vercel.app`. For automatic deployments, authorize the Vercel GitHub app in **Settings → Git → Connect Git Repository** with access limited to `unkown35/TripSplit`. CLI deployments work independently. [Public source repository](https://github.com/unkown35/TripSplit) · [Vercel for GitHub](https://vercel.com/docs/git/vercel-for-github)

## Prepare the GitHub submission

The public repository begins with snapshot `cb95ab2`, which records the publication date. It contains the reviewed tree at local checkpoint `ec1e2a3`. The original development chronology remains in the local repository, including Phase 06B preparation checkpoint `3eac60c`. The [prompt log](PROMPT_LOG.md) and [test report](TEST_REPORT.md) preserve the project evidence in the snapshot. [Commit email privacy](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address)

For subsequent phases, commit and test in the original workspace. In the separate publication checkout, fetch and fast-forward from the approved `origin/main`. Import the reviewed source commit's tree, review the staged diff and scan the full tracked tree for credentials and personal data. Commit using the GitHub no-reply identity, record the original checkpoint in the message, and push `main` normally. This workflow preserves the public snapshot's ancestry and the private development history. Review and integrate any remote changes before publishing a new snapshot.

In the clean publication checkout, `git fetch --no-tags <local-source-repository> <full-checkpoint-sha>` imports the reviewed commit for comparison. Inspect `git diff --stat HEAD FETCH_HEAD`, then use `git read-tree -m -u HEAD FETCH_HEAD` to stage its tree without merging its history. Review `git diff --cached` and verify `git write-tree` matches `git rev-parse "FETCH_HEAD^{tree}"`. Publish the new commit with `git push origin refs/heads/main:refs/heads/main`. Keep the publication checkout's `user.email` set to the approved GitHub no-reply address. Push only the publication branch.

## Prepare protected Vercel staging

1. Use an eligible account on the free Hobby plan for non-commercial use. Vercel requires account users to be at least 16. An authorized teammate who meets the service terms can manage the project if needed. An eligible Netlify Free account with private staging is the fallback. [Vercel terms](https://vercel.com/legal/terms) · [Netlify project visibility](https://docs.netlify.com/deploy/protect-deploys/)
2. In the project dashboard, keep **Security → Deployment Protection → Vercel Authentication → All Deployments**. Vercel now offers this protection on Hobby. Keep Production environment variables unset during initial staging. [Vercel CLI setup](https://vercel.com/docs/projects/deploy-from-cli) · [All Deployments protection on Hobby](https://vercel.com/changelog/protect-production-deployments-for-free-on-every-plan)
3. Use the repository root, Vite preset, Node.js 24.x, `npm ci`, `npm run build:hosting` and `dist`. The repo's `vercel.json` configures SPA rewrites and browser security headers. Confirm the stable production hostname and the exact protected preview hostname in the dashboard. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
4. In Cloudflare **Turnstile → Add widget**, choose **Managed** mode and add `tripsplit-sigma-henna.vercel.app` under Hostname Management. Leave pre-clearance off. Add the public site key to Vercel, then add the exact protected preview hostname in Cloudflare after Vercel assigns it. Keep the secret in Cloudflare until the widget renders in the protected preview and the owner approves enabling Supabase verification. [Cloudflare widget setup](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/)
5. In Vercel **Settings → Environment Variables**, set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_TURNSTILE_SITE_KEY` in Preview. After a successful hosted Preview test, set the same three public variables in Production and verify the protected build. The hosting build checks the backend URL and site key shape. Private credentials belong outside the frontend build.
6. The CLI could link the publication checkout to the Vercel project, but GitHub repository connection was rejected. In Vercel **Settings → Git → Connect Git Repository**, authorize the Vercel GitHub app for `unkown35/TripSplit` and retry. A protected CLI Preview can be deployed from the verified GitHub snapshot while the Git integration is pending. Verify without a Vercel account that the preview requires Vercel authentication before exercising signup. [Git deployments](https://vercel.com/docs/git)

## Enable hosted Auth after owner approval

1. In Supabase **Authentication → URL Configuration**, add `https://tripsplit-3db6vq9me-trip-split3.vercel.app/auth` and `https://tripsplit-sigma-henna.vercel.app/auth`. Keep `http://localhost:5173/auth` and `http://127.0.0.1:5173/auth`. Once the protected app responds on the production hostname, set **Site URL** to `https://tripsplit-sigma-henna.vercel.app` so fallback links point to a working host. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
2. After the protected preview renders the widget on its allowed host, use **Authentication → Bot and Abuse Protection → Enable CAPTCHA protection**. Select **Cloudflare Turnstile** and paste the secret into the Supabase dashboard. Keep email confirmation enabled. CAPTCHA applies project-wide, including applications running from localhost that still connect to this project. [Supabase CAPTCHA setup](https://supabase.com/docs/guides/auth/auth-captcha)
3. Keep local development on loopback with a dedicated development Supabase project or local Supabase instance. The app accepts Cloudflare dummy site keys on loopback for widget tests. Pair dummy keys only with an isolated test backend configured for dummy secrets. Production hostname protection stays enabled. If staging fails, keep it protected, check the exact host, widget pair and dashboard settings, redeploy the preview, and retest before assigning production traffic. When retiring the preview, remove its callback and widget hostname.
4. Public confirmation email is a separate check. Supabase’s default transport only delivers to authorized team addresses. If a suitable SMTP account and verified sender domain are available, enter the verified sender address, host, port, username and password in **Authentication → Emails → SMTP Settings**. Keep SMTP credentials in Supabase and verify delivery to a consenting external inbox. The guest evaluator flow needs no email. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Verify and publish

On the protected preview, solve a real challenge, then use a clean browser session and the supported Supabase client to confirm hosted Auth rejects absent and invalid tokens. Check auth callbacks, sign-in, logout, invite return and session restore. Use separate authenticated sessions for create and join, itinerary insertion and modes, equal and exact splits, eligibility and balances, analytics, settlement, closure and report access. Verify direct route refreshes, asset loading and desktop and mobile views.

After hosted CAPTCHA verification succeeds on Preview, keep **All Deployments** protection while deploying to Production. Attach the verified production hostname under that protection. In Supabase, save the production origin as **Site URL** and verify all four callbacks. On the production hostname, use a fresh disposable guest identity and solve Turnstile. Verify guest sign-in and refresh persistence before requesting owner approval to expose the production domain. After approval, switch Vercel Authentication to **Standard Protection** and verify access without a Vercel login on the canonical domain. Confirm that Preview and generated deployment URLs still require Vercel sign-in. Test the public app with disposable accounts and trips, remove only their fixtures, and record the verified public app URL in the README. [Vercel protection scope](https://vercel.com/docs/deployment-protection)

## Phase 07A collaboration

The approved Realtime database migration is applied. Candidate source `5ca1121` built successfully in protected Vercel Preview. It uses private `trip:<uuid>` channels and an exact Supabase WebSocket origin in the browser CSP. The canonical production domain still serves the earlier release. [Phase 07A Preview](https://tripsplit-aiafgx3tj-trip-split3.vercel.app)

Use the consolidated Preview below for acceptance. The Phase 07A Preview is retained as build evidence. [Test report](TEST_REPORT.md)

## Maps

The map loads on demand. Without a Geoapify key, MapLibre uses OpenStreetMap's standard raster tiles with visible attribution. The tile request carries only the site origin as its referrer. Other requests keep the existing no-referrer policy. TripSplit relies on normal browser caching and requests tiles for interactive viewing. [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/)

Geoapify is optional. A configured key selects its raster tiles and enables place suggestions. The map pin picker leaves place names editable and applies coordinates only after confirmation. The normal create or itinerary save action persists them. The timeline and Google Maps links remain usable during a tile outage. [Geoapify terms](https://www.geoapify.com/terms-and-conditions/)

Restrict the public browser key using **Allowed origins**. Use `http://localhost:5173` and `http://127.0.0.1:5173` for local testing. Add the actual consolidated Preview origin and `https://tripsplit-sigma-henna.vercel.app` when enabling those environments. Use origin restrictions with TripSplit's no-referrer policy. CORS settings alone do not restrict key use. Save the key as `VITE_GEOAPIFY_API_KEY` in the ignored `.env.local` and the appropriate Vercel environments. Restart Vite locally and rebuild the intended deployment after changing its variables. Keep the key out of Git. [Key settings](https://myprojects.geoapify.com/help/api-keys/)

Open the map and run one autocomplete search in the intended browser origin to verify both endpoints with the restricted key. The app uses OSM Carto raster tiles with Geoapify and OpenStreetMap attribution, and a same-origin MapLibre worker. Phase 09A requires no migration. [Geoapify tiles](https://apidocs.geoapify.com/docs/maps/) · [MapLibre CSP](https://maplibre.org/maplibre-gl-js/docs/#csp-directives)

## Phase 09 release checklist

1. Use the protected Phase 09A candidate at source `f23cfc2`, deployment `dpl_HBoLRTq5FaUWNLh6QkaWARc4VtgD`. Add `tripsplit-2ffkjzu7w-trip-split3.vercel.app` to the existing Turnstile widget and the exact `https://tripsplit-2ffkjzu7w-trip-split3.vercel.app/auth` to Supabase. Preserve the canonical Site URL and existing redirects. Verify a real guest can open, resume and start a fresh private demo. Check the route map at street level, the Day 4 participation timeline, official ledger and three transfers. [Protected Preview](https://tripsplit-2ffkjzu7w-trip-split3.vercel.app)
2. Obtain explicit approval for production promotion. Use the reviewed source, Production variables and linked `trip-split3/tripsplit` project. Vercel supports staging with `vercel deploy --prod --skip-domain` and assigning the canonical domain with `vercel promote <deployment-id>`. Confirm Ready status and the source before assigning the domain. Keep Standard Protection and verify that generated URLs still require Vercel sign-in. [Vercel staged deployment](https://vercel.com/docs/cli/deploying-from-cli)
3. On canonical production, verify public access, a real guest session and nested refresh. Use two disposable guests and one ordinary trip to check invitation isolation, Realtime, and a ₹400.01 expense through save, reload, settlement and closure. Verify exact ledger and final-report values. Remove only the disposable test-owned fixtures after capturing evidence.
4. If a critical failure appears on the canonical deployment, restore the previous production deployment with `vercel rollback dpl_MUbmERt1opQSgWvC6dEJ4Mnc2tUh --scope trip-split3` while it is the immediate predecessor. Verify the canonical URL and known-good build after rollback. The additive database migrations are shared by both builds. [Vercel rollback](https://vercel.com/docs/cli/rollback)
5. Publish by fast-forward, verify the public GitHub head and confirm its application source matches the deployed build. Capture screenshots without personal data or invite links. Record the confirmed release status and optional integration limitations. [Submission materials](SUBMISSION.md)

## Phase 09B candidate

Vercel Preview `dpl_6XwqEXyoHNM9QwWoshCiv3ZjdCU3` verified the build at source `61486dc`. Signed-out requests to its landing, Auth and demo routes redirected to Vercel sign-in. The reviewed source was staged with Production variables before the canonical domain was assigned. If signed-in verification is needed on this Preview, add `tripsplit-7xb3fwf96-trip-split3.vercel.app` to the existing Turnstile widget and allow the exact `https://tripsplit-7xb3fwf96-trip-split3.vercel.app/auth` callback. [Protected Preview](https://tripsplit-7xb3fwf96-trip-split3.vercel.app)

The ordinary public test verified real guest onboarding and invitation redemption. Hosted rollback coverage verifies the remaining database conditions. Public expense-through-closure and two-browser WebSocket delivery remain open. The immediate production rollback target is `dpl_8Fxw6U26UVGS8mGrWPkk6fRi8Cru`. [Test evidence](TEST_REPORT.md#2026-12-08--phase-09b-product-audit)

## Phase 09C first-submission candidate

Source `6c313d4` passed its protected Preview build at deployment `dpl_94ro5ko9ebHAwahZrJ7QhpWaDNwG`. After owner approval, the CLI staged the same source with Production variables and promoted it. The immediate rollback target is Phase 09B deployment `dpl_AQ9qH7yEkGmCKDHfk7R3WyMcqf8b`. [Protected Preview](https://tripsplit-g4s6dza0l-trip-split3.vercel.app)

Publish the reviewed application tree by fast-forward and verify the remote heads, repository metadata and a fresh clone. The owner submits the public repository URL, deployed project URL and LinkedIn profile URL through Hack2Skill. [Submission checklist](SUBMISSION.md)

## Database changes

Remote history matches all nine checked-in migrations. For future reviewed changes, sign in to the official CLI, verify the linked project and inspect migration history before running the dry run.

```powershell
npm.cmd exec --yes --package=supabase@3.5.0 -- supabase migration list --remote=yimhxgpxxtfrzjicujiq
npm.cmd exec --yes --package=supabase@3.5.0 -- supabase db push --remote=yimhxgpxxtfrzjicujiq --skip-vault --dry-run
```

Apply only the approved migration after reviewing the dry-run versions. Use the CLI's official secure prompts for credentials. Recheck history, RLS, grants and relevant constraints after applying, and verify the affected API with separate ordinary authenticated identities. [Supabase CLI reference](https://supabase.com/docs/reference/cli/supabase-db-push)

## Assets and dependencies

The TripSplit logo, source code, tests and configuration were created for this submission with AI assistance. The original Rajasthan-inspired hero was generated with OpenAI image generation. Inter and Plus Jakarta Sans are distributed by Fontsource under the SIL Open Font License 1.1. The package manifest and lockfile list the third-party software. The production build generates `dist/licenses/frontend.md` with notices for bundled dependencies. [Inter](https://fontsource.org/fonts/inter) · [Plus Jakarta Sans](https://fontsource.org/fonts/plus-jakarta-sans)
