# Read-only telemetry research (not an OTA candidate)

Scope: investigate a separate data source for boss identity, health, phase, and mechanic events; preserve the Companion UI, voice and backend. This research branch does not ship any game-process reader.

Public evidence as of 2026-12-29:
- [oh-my-yysls-logs](https://github.com/Liquidzk/oh-my-yysls-logs) documents live packet capture with read-only communication-state analysis. It is not a demonstrated pure-memory boss reader, and its publicly available repository contains docs, not the current collector implementation. Its separate CLv2 file-log analysis supports local log following and offline replay but does not promise full network-event coverage or international compatibility.
- [Windows ReadProcessMemory API](https://learn.microsoft.com/en-us/windows/win32/api/memoryapi/nf-memoryapi-readprocessmemory) needs read access and a known valid address. It does not locate boss state, declare a stable game schema, or grant permission to inspect a protected process. The isolated fixture uses only a child created by the test itself and the child's deliberately published record address.
- [Global terms update](https://www.wherewindsmeetgame.com/news/official/ToSUpdate.html) applies from January 7, 2027 and restricts unauthorized third-party tools. Research should use an authorized game development/test interface or explicitly permitted telemetry for real data; no client modification, injection, anti-cheat circumvention, credentials or cryptographic session extraction.

## Test and limits

`cargo test --manifest-path yanyun-overlay/src-tauri/companion/Cargo.toml --locked --test own_memory_telemetry -- --nocapture`

A Windows fixture spawns only its own test executable, publishes a fixed synthetic record address, and checks six changing records (two boss IDs, phase, health and cue transitions), bounded reads, schema/sequence validation and disconnected child rejection. The generic schema test also runs on Linux. No arbitrary process selector, scanner, runtime integration, network traffic, administrator elevation or release configuration is included. Results measure the Windows primitive and our independent data contract only; **they cannot verify the real game's addresses, offsets, timing, packet protocol, or anti-cheat compatibility.**

To move from experiment to useful live data, first obtain an explicitly permitted source and a real, reproducible Global build sample. Verify boss identity and HP against a visible source and phase/mechanic timestamps against independent annotations. An absent or stale source must yield unknown, never an inferred success. Only then map the provider to the existing Companion assistant/timeline; do not conflate observed and predicted cues. This research is independent from PR #234's real-video gate and does not authorize OTA.
