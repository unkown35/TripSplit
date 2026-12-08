# TripSplit hackathon submission

## Description

Group travel plans change halfway through. When someone joins after the hotel and dinner, TripSplit keeps those costs with the travellers who shared them. TripFlex pairs a multi-stop itinerary with a live geographic map and attendance. FairSplit applies trip-local participation dates, preserves committed bookings and reconciles every paise. SettleIQ turns seven original obligations into three proposed transfers in the editable ₹12,600 Rajasthan demo. Each evaluator gets a private copy they can modify and close.

[Public application](https://tripsplit-sigma-henna.vercel.app) · [GitHub](https://github.com/unkown35/TripSplit) · [Release verification](TEST_REPORT.md)

## LinkedIn draft

> I built **TripSplit** for the Hack2Skill hackathon challenge from GDG IIT Patna. Group travel plans change midway through a trip. TripSplit keeps the itinerary, who participated, and who owes what in one shared workspace.
>
> TripFlex maps multi-stop journeys and their transport legs. FairSplit uses trip-local participation dates and fixed commitments to explain each expense share. SettleIQ simplifies the balances into proposed transfers. In the private Rajasthan demo, a ₹12,600 trip goes from seven original obligations to three transfers, with Neha excluded from expenses that predate her arrival.
>
> I built it with React, TypeScript, Supabase/PostgreSQL, MapLibre and OpenStreetMap, and deployed it on Vercel. Codex assisted with implementation, tests and documentation. Explore the editable demo or inspect the source.
>
> [Live app](https://tripsplit-sigma-henna.vercel.app) · [Source](https://github.com/unkown35/TripSplit)

## Evaluation evidence

| Criterion | Evidence |
| --- | --- |
| Code Quality | Typed feature modules, shared ledger logic, explicit Supabase RPC boundaries and documented data contracts. [Architecture](ARCHITECTURE.md) |
| Security | Production CAPTCHA, scoped RLS, invite expiry and revocation, controlled demo provisioning, private broadcasts and immutable reports. [Test evidence](TEST_REPORT.md) |
| Efficiency | Route-level loading, on-demand tiles, indexed trip data and private events that invalidate the relevant queries. [Architecture](ARCHITECTURE.md) |
| Testing | Browser, unit and PostgreSQL tests distinguish simulated roles, hosted rollback and genuine public guest evidence. [Test evidence](TEST_REPORT.md) |
| Accessibility | Keyboard navigation, accessible itinerary reordering, chart data alternatives and a focused WCAG 2.2 AA audit. [Test evidence](TEST_REPORT.md) |
| Problem Statement Alignment | The official requirements and nine edge cases are mapped to implementation and tests. [Traceability](REQUIREMENTS.md) |

## First submission

1. Confirm the event form accepts the verified Vercel URL in the field labeled **Cloud Run URL**. The TripSplit problem statement permits Vercel. If the field rejects it, ask the organizer before using an attempt.
2. Review the LinkedIn draft and publish it yourself if you meet the account requirements. Use the public post permalink and check that it opens for a signed-out visitor. If LinkedIn eligibility prevents publishing, ask the organizer for an approved alternative. [LinkedIn service eligibility](https://www.linkedin.com/legal/user-agreement)
3. Paste the public GitHub root URL, the production URL and your public post permalink. The event-specific portal shows a maximum of two attempts. The applicable scoring rule for multiple attempts still needs organizer confirmation.
4. Review the links and submit only when you choose to use the first attempt. The reported deadline is December 8, 2026 at 6 PM IST.

## Known limitations

- Guest access uses genuine CAPTCHA and requires no email. External confirmation and recovery delivery remain unverified without custom SMTP.
- The map draws schematic connections. Geoapify autocomplete needs optional configuration, and Google Maps links open external navigation.
- Settlement provides proposed transfers. Exact minimization applies to at most 16 nonzero balances.
- Public ordinary-trip financial acceptance and genuine two-browser Realtime delivery have partial evidence. Hosted rollback tests confirmed the financial transaction, closure permissions and broadcast emission. The demo and public guest invitation have genuine browser evidence.

## Two-minute walkthrough script

| Time | On screen and narration |
| --- | --- |
| 0:00–0:15 | Show the landing page and select **Explore demo** on the consolidated release. Complete guest sign-in beforehand when recording. “Who owes what when a group trip changes halfway through?” |
| 0:15–0:35 | Point to trip spend, your share and budget remaining. Open **Itinerary**, show the five-stop map and select Ajmer. Show one scheduled arrival and its outgoing travel mode. |
| 0:35–0:55 | Open **Members** and show Neha's Day 4 arrival. Show how a stop preference can inform an expense split. The example travellers are clearly labeled. |
| 0:55–1:15 | Open the hotel or dinner in **Expenses**. Show the fixed commitments or the saved split, and explain why Neha has no share of either earlier expense. |
| 1:15–1:35 | Show ₹12,600 on **Analytics** and compare paid versus consumed. Open **Settlement** and show how seven obligations simplify to three proposed transfers totaling ₹4,900. |
| 1:35–2:00 | Show a disposable trip shared by two guests. Include automatic updates only if the hosted two-browser check passes. Close the trip as admin and show the persisted final report. |

The walkthrough script is ready. Recording remains optional. [Screenshot gallery](../README.md#try-it)
