# TripSplit hackathon submission

## Description

Group travel plans change halfway through. When someone joins after the hotel and dinner, TripSplit keeps those costs with the travellers who shared them. TripFlex pairs a multi-stop itinerary with a live geographic map and attendance. FairSplit applies trip-local participation dates, preserves committed bookings and reconciles every paise. SettleIQ turns seven original obligations into three proposed transfers in the editable ₹12,600 Rajasthan demo. Each evaluator gets a private copy they can modify and close.

[Public application](https://tripsplit-sigma-henna.vercel.app) · [GitHub](https://github.com/unkown35/TripSplit) · [Release verification](TEST_REPORT.md)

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

The latest GDG IIT Patna email, as relayed by the project owner, confirms three links for Hack2Skill.

1. **GitHub repository** — [github.com/unkown35/TripSplit](https://github.com/unkown35/TripSplit)
2. **Deployed project** — [tripsplit-sigma-henna.vercel.app](https://tripsplit-sigma-henna.vercel.app). If the form rejects the Vercel URL, check with the organizer before using an attempt.
3. **LinkedIn profile** — your own profile URL, if eligible. If eligibility prevents providing one, ask the organizer for the accepted alternative. [LinkedIn service eligibility](https://www.linkedin.com/legal/user-agreement)

Review the three links and make one submission by **December 8, 2026 at 6 PM IST**. Keep the second attempt for emergencies. The organizer requires only these three links.

## Known limitations

- Guest access uses genuine CAPTCHA and requires no email. External confirmation and recovery delivery remain unverified without custom SMTP.
- The map draws schematic connections. Geoapify autocomplete needs optional configuration, and Google Maps links open external navigation.
- Settlement provides proposed transfers. Exact minimization applies to at most 16 nonzero balances.
- Public ordinary-trip financial acceptance and genuine two-browser Realtime delivery have partial evidence. Hosted rollback tests confirmed the financial transaction, closure permissions and broadcast emission. The demo and public guest invitation have genuine browser evidence.

## Optional walkthrough script

| Time | On screen and narration |
| --- | --- |
| 0:00–0:15 | Show the landing page and select **Explore demo** on the consolidated release. Complete guest sign-in beforehand when recording. “Who owes what when a group trip changes halfway through?” |
| 0:15–0:35 | Point to trip spend, your share and budget remaining. Open **Itinerary**, show the five-stop map and select Ajmer. Show one scheduled arrival and its outgoing travel mode. |
| 0:35–0:55 | Open **Members** and show Neha's Day 4 arrival. Show how a stop preference can inform an expense split. The example travellers are clearly labeled. |
| 0:55–1:15 | Open the hotel or dinner in **Expenses**. Show the fixed commitments or the saved split, and explain why Neha has no share of either earlier expense. |
| 1:15–1:35 | Show ₹12,600 on **Analytics** and compare paid versus consumed. Open **Settlement** and show how seven obligations simplify to three proposed transfers totaling ₹4,900. |
| 1:35–2:00 | Show a disposable trip shared by two guests. Include automatic updates only if the hosted two-browser check passes. Close the trip as admin and show the persisted final report. |

The walkthrough script is ready. Recording remains optional. [Screenshot gallery](../README.md#try-it)
