# Overlay 0.6.2 — data-packet monitor source review

This branch imports the Overlay-side data-packet monitor changes. It is a source review, not a signed release or OTA. Live 0.6.2 validation and complete dungeon coverage remain pending.

## Changes
- Preserve session-wide decoded event summaries beyond the bounded display tail.
- Use finalized battle statistics only when the encounter clock matches; separate party/self damage from incoming enemy damage.
- Retain and present boss health, cast observations, local skill cadence, and capture health/coverage warnings.
- Add history/archive handling and UI regression tests.

## Runtime and privacy boundary
- This repository contains only the Overlay UI and the read-only local bridge. It does not include a capture runtime, protocol implementation, protocol descriptors, key material, binaries, installers, raw captures, session files, private state, or player identifiers.
- The optional capture runtime is supplied separately by the user and runs locally. The bridge reads only decoded local snapshots and ledger files published by that runtime; it does not read game memory, raw capture files, or network traffic itself.
- Runtime installation notes, runtime patching helpers, and validation artifacts are kept outside this repository. Display-name tables are generated from locally supplied public name data (display labels only); no packet-decoding implementation is included.
- Use this software only with data and accounts you are authorized to access, and comply with applicable licenses and game terms. The repository grants no permission to obtain or redistribute protected game data.

## Verification
- The local validation summary reports 78 Node, 32 Vitest/jsdom, and 72 Rust tests passed (3 desktop-only tests ignored); 18 packet-monitor unit tests passed independently.
- Local 0.6.2 builds exist, but the running real client was still on 0.6.1 when these notes were written. Live 0.6.2 validation, complete mechanism coverage, true server timestamps, reproducible release builds, and OTA are not verified here.
- Keep the existing signed release unchanged until separate acceptance.
