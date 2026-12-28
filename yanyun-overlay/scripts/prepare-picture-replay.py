#!/usr/bin/env python3
"""Build a bounded test-only visual fixture from an authorized local video.

No network fetching, audio streams, or media publication. A timed fixture
resamples video to a fixed period; retain the sampled cadence in the report.
"""
import argparse
import json
import math
import pathlib
import subprocess

MAX_BYTES = 2 * 1024 ** 3
MAX_FRAMES = 1800
MAX_MS = 900_000

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=pathlib.Path, help="authorized local video file")
    parser.add_argument("output", type=pathlib.Path, help="new fixture directory")
    parser.add_argument("--start-ms", type=int, default=0)
    parser.add_argument("--duration-ms", type=int, required=True)
    parser.add_argument("--period-ms", type=int, default=1000)
    parser.add_argument("--size", help="optional explicit WxH, e.g. 890x500; otherwise 1:1")
    args = parser.parse_args()
    if not args.input.is_file() or args.input.is_symlink() or args.start_ms < 0:
        parser.error("input must be a local regular file; source offset must be nonnegative")
    if not 1 <= args.duration_ms <= MAX_MS or not 100 <= args.period_ms <= 2000:
        parser.error("duration must be 1..900000 ms, period 100..2000 ms")
    result = subprocess.run(
        ["ffprobe", "-v", "error", "-protocol_whitelist", "file,pipe", "-select_streams", "v:0",
         "-show_entries", "stream=width,height", "-of", "json", str(args.input.resolve())],
        capture_output=True, check=True, text=True)
    streams = json.loads(result.stdout).get("streams", [])
    if len(streams) != 1:
        parser.error("input must expose exactly one first video stream")
    sw, sh = streams[0]["width"], streams[0]["height"]
    width, height = sw, sh
    if args.size:
        try:
            width, height = map(int, args.size.lower().split("x"))
        except (ValueError, TypeError):
            parser.error("invalid --size")
    if not (480 <= width <= 1920 and 270 <= height <= 1080):
        parser.error("fixture resolution must be in 480x270..1920x1080; use an explicit size for larger source")
    if abs(width / height - sw / sh) > 0.01:
        parser.error("fixture size would distort source aspect ratio")
    frame_bytes = width * height * 4
    requested_count = math.ceil(args.duration_ms / args.period_ms)
    if requested_count > MAX_FRAMES or requested_count * frame_bytes > MAX_BYTES:
        parser.error("fixture exceeds pixel budget; shorten slice or explicitly reduce resolution/cadence")
    args.output.mkdir(parents=True, exist_ok=False)
    # Decode only the first video stream. No audio is read into the fixture.
    fps = f"fps=1000/{args.period_ms}:start_time=0"
    vf = fps + (f",scale={width}:{height}:flags=bilinear" if (width, height) != (sw, sh) else "")
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file,pipe",
           "-ss", f"{args.start_ms/1000:.3f}", "-i", str(args.input.resolve()),
           "-t", f"{args.duration_ms/1000:.3f}", "-map", "0:v:0",
           "-an", "-sn", "-dn", "-vf", vf, "-frames:v", str(requested_count),
           "-pix_fmt", "bgra", "-f", "rawvideo", "pipe:1"]
    frames = []
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try:
        for i in range(requested_count):
            data = proc.stdout.read(frame_bytes)
            if not data:
                break
            if len(data) != frame_bytes:
                raise RuntimeError("decoder returned a partial frame")
            name = f"frame-{i:06d}.bgra"
            (args.output / name).write_bytes(data)
            offset = i * args.period_ms
            frames.append({"offset_ms": offset, "display_ms": min(args.period_ms, args.duration_ms-offset), "file": name})
        proc.stdout.close()
        if proc.wait() != 0:
            raise RuntimeError("video decode failed")
    finally:
        if proc.poll() is None:
            proc.kill()
            proc.wait()
    if not frames:
        raise RuntimeError("no video frames were produced")
    # The fixture explicitly describes what was decoded; never fill a short
    # source with repeated last-frame padding. A short decode is not full replay.
    manifest = {"schema_version": 1, "mode": "timed", "width": width,
                "height": height, "frames": frames}
    (args.output / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    meta = {"source_file": args.input.name, "source_width": sw, "source_height": sh,
            "explicit_scale": bool(args.size), "source_start_ms": args.start_ms,
            "requested_duration_ms": args.duration_ms, "sample_period_ms": args.period_ms,
            "decoded_frames": len(frames), "requested_frames": requested_count,
            "source_complete_at_chosen_cadence": len(frames) == requested_count}
    (args.output / "source.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(json.dumps(meta))
    if len(frames) != requested_count:
        raise RuntimeError("source ended before the requested interval")

if __name__ == "__main__":
    main()
