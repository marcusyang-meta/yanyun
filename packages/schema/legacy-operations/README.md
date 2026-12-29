# Pinned legacy operations

Operation documents shipped in previous mobile OTA releases and web
bundles (`documents*.graphql` from mobile Relay artifacts, `web-*.graphql`
from the web operation catalog). Clients that have not updated — and
stale web tabs — keep sending these exact documents.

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
  a pinned document actually reaches it — the gate traverses the
  pinned documents against the base SDL type graph, so a removed
  return type counts when a pinned document selects a field
  returning it, and a removed input field counts when a pinned
  document declares a variable of that input type — and the
  force-update gate is present. An unpinned removal fails even
  with the gate. The one escape hatch is `no-shipped-client.json`
  in this directory: a removal listed there with proof that no
  shipped client can send it needs no pin.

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
