# Companion test-only visual replay

The installed application still targets approved game windows only. This
ignored Rust test uses an exact-title, same-process Win32 fixture on a
disposable GitHub-hosted Windows runner. It exercises WGC, WinRT OCR, the
production recorder, and JSON/CSV persistence without a real game or game input.

## Prepare an authorized local clip

Run the Python helper with ffprobe/ffmpeg installed:

```sh
python scripts/prepare-picture-replay.py authorized-local.mp4 replay-fixture \
  --start-ms 0 --duration-ms 60000 --period-ms 500 --size 890x500
```

Use 1:1 source resolution by default. Explicitly scaled or resampled input is
not a native-resolution or frame-perfect test. The optional size must preserve
aspect ratio and fit the actual hosted Windows display. The converter selects
only video and writes bounded BGRA data. It does not fetch remote URLs or save
audio. Never check footage or decoded pixels into the public repo.

For a manually prepared still sample, the manifest schema is:

```json
{"schema_version":1,"mode":"still_probe","width":890,"height":500,"frames":[
  {"offset_ms":0,"display_ms":1500,"file":"frame-000000.bgra"},
  {"offset_ms":2500,"display_ms":1500,"file":"frame-000001.bgra"}
]}
```

Each filename is a simple basename, each top-down BGRA file is exactly
width×height×4 bytes. Gaps are painted blank; still probes have artificial dwell
and must not be reported as source-relative encounter timing. Timed mode uses
explicit source-relative offsets/durations and no interpolation. Input caps:
1920×1080, 15 minutes, 1,800 frames, 2 GiB decoded pixels.

## On the isolated Windows CI runner

```powershell
$env:YANYUN_PICTURE_REPLAY_MANIFEST = "C:\path\to\replay-fixture\manifest.json"
cargo test --manifest-path src-tauri/companion/Cargo.toml --locked actual_picture_replay -- --ignored --nocapture
```

The existing `actual_window_capture_and_focus` synthetic test remains independent.
The new test reports source zero in recorder elapsed time, source duration,
painted/submitted frame indices, maximum submit lateness, unexpected focus loss,
and capture sample counts. It writes a persisted session JSON, timeline.csv,
and report.json under a unique temp directory. A successful transport is **not**
a successful recognition benchmark; compare events with manually annotated pull,
bar/name, short/long cue, occlusion/gap, recovery, and exit timestamps from the
same source. Verify source and capture geometry; do not hold the previous HP
through missing frames. Use the actual game or a representative separate workload
to measure FPS, not picture replay or OCR processing time.
