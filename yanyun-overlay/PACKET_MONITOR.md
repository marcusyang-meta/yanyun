# Overlay 0.6.2 — local source handover (review only)

This branch imports the user's local overlay source changes. The master baseline was verified against the original local tree. This is a source review, not a signed release or OTA.

## Changes
- Preserve session-wide decoded event summaries beyond the bounded display tail.
- Use finalized battle statistics only when the encounter clock matches; separate party/self damage from incoming enemy damage.
- Retain and present boss health, cast observations, local skill cadence, and capture health/coverage warnings.
- Add history/archive handling and UI regression tests. Local data must stay local; no raw capture, session keys, private state, player identifiers, game binaries, installed reference runtime, or portable ZIP are included.

The display-name map is generated from locally supplied yyls name tables (display labels only); the separately distributed LQ/YyslsLogs reference runtime declares GPL-3.0-or-later. Its code, binary dependencies, protocol descriptors and configuration assets are not included. Maintain the upstream notices and licenses for any independently supplied runtime. This branch does not establish permission to obtain or redistribute protected game data.

## Verification
- Independently checked: handoff patch hash matched the local handover; all 13 changed original file hashes matched current master; 18 packet-monitor unit tests passed on the local Windows checkout.
- Handover reports 78 Node, 32 Vitest and 72 Rust tests passed (3 ignored); those full suites have not been independently rerun for this branch.
- Local 0.6.2 builds exist, but handover records the running real client as 0.6.1. Live 0.6.2 validation, complete mechanism coverage, true server timestamps, reproducible release builds, and OTA are not verified.
- Keep the existing signed release unchanged until separate acceptance.

