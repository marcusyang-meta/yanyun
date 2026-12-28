# Pinned legacy operations

Operation documents shipped in previous mobile OTA releases. Clients
that have not updated keep sending these exact documents.

Policy (marcus, 2026-12-28): no compatibility shims for retired
schema surface — 改成最新的. A pinned document that no longer
validates against the current schema is not shimmed back to life;
the server force-updates those clients instead, answering a single
`UPDATE_REQUIRED` error with update copy in the negotiated locale
(`yanyun-signup/src/domains/platform/force-update.ts`, wired in the
worker around `yoga.fetch`). Clients that declare an
`x-blocks-version` header below the supported floor are refused the
same way before execution.

The operation-compat CI gate
(`yanyun-signup/scripts/ci/check-operation-compat.mjs`, run in the
pr-backend gate) validates the current mobile and web operation
sets against the canonical SDL (`packages/schema/schema.graphql`) —
those must always pass — and checks this pinned set plus the SDL
removal diff against the PR base:

- A pinned document that fails validation is reported as
  force-updated, and the gate stays green, only while the
  force-update gate is intact (the gate script asserts its
  `UPDATE_REQUIRED` code, version-floor constant, rewrite entry
  point, worker wiring, and catalog copy). Remove the gate and
  every legacy failure turns CI red.
- Removing a type, field, input field, or enum value fails unless
  the removed name is pinned here — evidence of exactly which
  shipped documents break and get force-updated — and the
  force-update gate is present. An unpinned removal fails even
  with the gate.

Rules:

- Append-only. Never edit a pinned document to make it pass; a
  document that stops validating is a force-updated client cohort,
  recorded here on purpose.
- When a PR removes schema surface that a shipped client selects,
  pin the affected shipped operation documents here in the same PR.
  The removal then ships as a clean cut plus force-update, never
  as a shim.
- Delete a pinned document only with proof no shipped client can
  still send it (for example a forced-upgrade floor above the
  release that carried it), and say so in the PR.
