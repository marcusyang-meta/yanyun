#!/usr/bin/env python3
"""Generate disposable, entirely synthetic BGRA frames for the native CI replay transport."""
import json, pathlib, sys, zlib
out=pathlib.Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=False)
width,height=890,500
left,top,bar_width=289,23,322
frames=[]
for i,percent in enumerate([75]*4+[50]*4+[8]*4):
    bg=bytes((105,105,105,255)) if percent!=8 else bytes((45,45,95,255))
    track=bytes((53,51,51,255)) if percent!=8 else bg
    red=bytes((100,105,191,255))
    pixels=bytearray(bg*(width*height))
    for y in range(top,top+5):
        offset=(y*width+left)*4
        fill=bar_width*percent//100
        pixels[offset:offset+bar_width*4]=red*fill+track*(bar_width-fill)
    # Make each frame actually change, outside the OCR regions.
    pixels[-4:]=bytes((i*11,50,50,255))
    name=f"frame-{i:03d}.bgra"
    # Exercise the same uninterrupted native WGC session with both input
    # encodings, including transitions from raw to compressed and back.
    if i % 2:
        name += ".zlib"
        (out/name).write_bytes(zlib.compress(pixels))
    else:
        (out/name).write_bytes(pixels)
    frames.append({"offset_ms":i*850,"display_ms":850,"file":name})
(out/"manifest.json").write_text(json.dumps({"schema_version":1,"mode":"timed","width":width,"height":height,"frames":frames}),encoding="utf-8")
