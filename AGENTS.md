# TripSplit development instructions

Read [the product specification](docs/PRODUCT_SPEC.md), [the implementation plan](docs/IMPLEMENTATION_PLAN.md), and [the test report](docs/TEST_REPORT.md) before implementing features. Treat the specification as the authoritative product baseline. Use [the requirements matrix](docs/REQUIREMENTS.md) to trace changes and [the decision log](docs/DECISIONS.md) to record significant assumptions or deviations.

- Preserve working functionality and existing user changes. Keep changes incremental and avoid silently removing or downgrading mandatory requirements.
- Prioritize P0, then P1, then P2. Advance only the phase authorized for the current task.
- Prefer clear, maintainable code with strict TypeScript checking, reusable UI components, and centralized design tokens. Add abstractions as they become useful.
- Implement genuine mandatory flows with database persistence and backend validation. Enforce authorization, cross-trip isolation, and financial invariants on the server.
- Calculate money deterministically in integer minor units. Keep secrets and service-role credentials out of source, test data, and browser bundles.
- Run the relevant tests, lint, type checking, and production build. Record actual evidence and unresolved issues. Update documentation as behavior changes.
- Use original AI-generated source, tests, and configuration in compliance with the hackathon rules. Do not copy competitor code, layouts, or assets.
- Resolve ambiguity with the safest practical interpretation and document the assumption. Ask when a choice materially changes scope, security, or financial correctness.
