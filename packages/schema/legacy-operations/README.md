# Pinned legacy operations

Operation documents shipped in previous mobile OTA releases. Clients
that have not updated keep sending these exact documents, so the
server schema must keep validating them even after the current client
stops selecting the fields involved.

The operation-compat CI gate
(`yanyun-signup/scripts/ci/check-operation-compat.mjs`, run in the
pr-backend gate) validates every document here, plus the current
mobile and web operation sets, against the canonical SDL
(`packages/schema/schema.graphql`). It also diffs the SDL against the
PR base: removing a type, field, input field, or enum value fails the
gate unless the removed name is pinned here and still validates —
which in practice means the removal must land with a server
compatibility shim (inert field/type/mutation) instead of a clean cut.

Rules:

- Append-only. Never edit a pinned document to make it pass; fix the
  schema (shim) instead.
- When a PR removes schema surface that a shipped client selects, pin
  the affected shipped operation documents here in the same PR, before
  or with the shim.
- Delete a pinned document only with proof no shipped client can
  still send it (for example a forced-upgrade floor above the release
  that carried it), and say so in the PR.
