//! Test-only local visual replay input. No player/process targeting, audio or network access.
use serde::Deserialize;
use std::{
    fs,
    path::{Path, PathBuf},
};

const MAX_MANIFEST_BYTES: u64 = 1_000_000;
// Frames are read and decoded one at a time; this bounds disk input, not
// the sum of all decoded frames. A 15-minute 4 fps run needs 3600 frames.
const MAX_STORED_BYTES: u64 = 12 * 1024 * 1024 * 1024;
const MAX_ZLIB_OVERHEAD: u64 = 64 * 1024;
const MAX_REPLAY_MS: u64 = 900_000;
const MAX_FRAMES: usize = 3600;

#[derive(Debug, Clone, Copy, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ReplayMode {
    /// Explicit source-relative durations, including gaps; no artificial interpolation.
    Timed,
    /// Sampled stills given synthetic dwell. Never valid as encounter timing evidence.
    StillProbe,
}
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct Entry {
    offset_ms: u64,
    display_ms: u64,
    file: String,
}
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct Manifest {
    schema_version: u32,
    mode: ReplayMode,
    width: u32,
    height: u32,
    frames: Vec<Entry>,
}
#[derive(Debug)]
pub struct Replay {
    manifest: Manifest,
    base: PathBuf,
    frame_bytes: usize,
    duration_ms: u64,
}

fn simple_frame_name(s: &str) -> bool {
    let stem = s.strip_suffix(".bgra.zlib").or_else(|| s.strip_suffix(".bgra"));
    s.len() <= 85 && stem.is_some_and(|name| !name.is_empty() && name
        .bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-'))
}

fn valid_stored_size(file: &str, bytes: u64, decoded: usize) -> bool {
    if file.ends_with(".bgra.zlib") {
        bytes > 0 && bytes <= decoded as u64 + MAX_ZLIB_OVERHEAD
    } else {
        bytes == decoded as u64
    }
}

impl Replay {
    pub fn open(path: &Path) -> Result<Self, String> {
        let meta = fs::symlink_metadata(path).map_err(|e| e.to_string())?;
        if !meta.is_file() || meta.len() > MAX_MANIFEST_BYTES {
            return Err("Replay manifest must be a bounded regular file".into());
        }
        let manifest: Manifest =
            serde_json::from_slice(&fs::read(path).map_err(|e| e.to_string())?)
                .map_err(|e| e.to_string())?;
        if manifest.schema_version != 1
            || manifest.width < 480
            || manifest.height < 270
            || manifest.width > 1920
            || manifest.height > 1080
            || manifest.frames.is_empty()
            || manifest.frames.len() > MAX_FRAMES
        {
            return Err("Unsupported replay geometry, schema or frame count".into());
        }
        let frame_bytes = (manifest.width as usize)
            .checked_mul(manifest.height as usize)
            .and_then(|n| n.checked_mul(4))
            .ok_or("Frame byte count overflow")?;
        let base = path.parent().unwrap_or(Path::new(".")).to_path_buf();
        let mut previous_end = 0;
        let mut stored_bytes = 0u64;
        let mut seen = std::collections::BTreeSet::new();
        for f in &manifest.frames {
            let end = f
                .offset_ms
                .checked_add(f.display_ms)
                .ok_or("Replay time overflow")?;
            if !simple_frame_name(&f.file)
                || !seen.insert(&f.file)
                || f.display_ms == 0
                || f.offset_ms < previous_end
                || end > MAX_REPLAY_MS
            {
                return Err("Invalid or overlapping replay frame".into());
            }
            let p = base.join(&f.file);
            let meta = fs::symlink_metadata(p).map_err(|e| e.to_string())?;
            if !meta.is_file() || !valid_stored_size(&f.file, meta.len(), frame_bytes) {
                return Err("Replay frame has wrong size or is not a regular file".into());
            }
            stored_bytes = stored_bytes.checked_add(meta.len())
                .filter(|&total| total <= MAX_STORED_BYTES)
                .ok_or("Replay exceeds stored pixel budget")?;
            previous_end = end;
        }
        Ok(Self {
            manifest,
            base,
            frame_bytes,
            duration_ms: previous_end,
        })
    }
    pub fn size(&self) -> (u32, u32) {
        (self.manifest.width, self.manifest.height)
    }
    pub fn mode(&self) -> ReplayMode {
        self.manifest.mode
    }
    pub fn frame_count(&self) -> usize {
        self.manifest.frames.len()
    }
    pub fn duration_ms(&self) -> u64 {
        self.duration_ms
    }
    pub fn frame_at(&self, at_ms: u64) -> Option<usize> {
        let index = self
            .manifest
            .frames
            .partition_point(|f| f.offset_ms <= at_ms)
            .checked_sub(1)?;
        let f = &self.manifest.frames[index];
        (at_ms < f.offset_ms + f.display_ms).then_some(index)
    }
    pub fn offset_ms(&self, index: usize) -> u64 {
        self.manifest.frames[index].offset_ms
    }
    pub fn read_frame(&self, index: usize) -> Result<Vec<u8>, String> {
        let entry = self
            .manifest
            .frames
            .get(index)
            .ok_or("Invalid frame index")?;
        // Recheck at use time, and read no more than the known frame size plus one byte.
        let p = self.base.join(&entry.file);
        let meta = fs::symlink_metadata(&p).map_err(|e| e.to_string())?;
        if !meta.is_file() || !valid_stored_size(&entry.file, meta.len(), self.frame_bytes) {
            return Err("Replay frame changed".into());
        }
        use std::io::Read;
        let file = fs::File::open(p).map_err(|e| e.to_string())?;
        let limit = meta.len();
        let mut stored = Vec::with_capacity(limit as usize);
        file.take(limit + 1).read_to_end(&mut stored).map_err(|e| e.to_string())?;
        if stored.len() as u64 != limit {
            return Err("Replay frame changed".into());
        }
        if !entry.file.ends_with(".bgra.zlib") {
            return Ok(stored);
        }
        // A bounded lossless zlib stream; never allocate a full clip or trust
        // the input's claimed uncompressed size. Reject trailing data and
        // corrupted/overlong streams too.
        let mut decoder = flate2::bufread::ZlibDecoder::new(stored.as_slice());
        let mut bytes = Vec::with_capacity(self.frame_bytes);
        (&mut decoder).take(self.frame_bytes as u64 + 1)
            .read_to_end(&mut bytes).map_err(|e| e.to_string())?;
        if bytes.len() != self.frame_bytes || decoder.total_in() != limit {
            return Err("Replay compressed frame has wrong length or trailing bytes".into());
        }
        Ok(bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::sync::atomic::{AtomicU64, Ordering};
    static ID: AtomicU64 = AtomicU64::new(0);
    struct Scratch(PathBuf);
    impl Scratch {
        fn new() -> Self {
            let path = std::env::temp_dir().join(format!(
                "YanyunReplayManifestTest-{}-{}",
                std::process::id(),
                ID.fetch_add(1, Ordering::Relaxed)
            ));
            fs::create_dir(&path).unwrap();
            Self(path)
        }
    }
    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    fn make() -> (Scratch, PathBuf, serde_json::Value) {
        let dir = Scratch::new();
        let manifest = dir.0.join("manifest.json");
        for name in ["a.bgra", "b.bgra"] {
            fs::write(dir.0.join(name), vec![0; 480 * 270 * 4]).unwrap();
        }
        let data = json!({"schema_version":1,"mode":"timed","width":480,"height":270,"frames":[{"offset_ms":100,"display_ms":250,"file":"a.bgra"},{"offset_ms":900,"display_ms":400,"file":"b.bgra"}]});
        fs::write(&manifest, serde_json::to_vec(&data).unwrap()).unwrap();
        (dir, manifest, data)
    }
    #[test]
    fn replay_preserves_source_gaps_and_half_open_frame_intervals() {
        let (_dir, path, _) = make();
        let r = Replay::open(&path).unwrap();
        assert_eq!(r.mode(), ReplayMode::Timed);
        assert_eq!(r.size(), (480, 270));
        assert_eq!(r.frame_count(), 2);
        assert_eq!(r.duration_ms(), 1300);
        assert_eq!(r.frame_at(99), None);
        assert_eq!(r.frame_at(100), Some(0));
        assert_eq!(r.frame_at(349), Some(0));
        assert_eq!(r.frame_at(350), None);
        assert_eq!(r.frame_at(899), None);
        assert_eq!(r.frame_at(900), Some(1));
        assert_eq!(r.frame_at(1300), None);
        assert_eq!(r.offset_ms(1), 900);
        assert_eq!(r.read_frame(0).unwrap().len(), 480 * 270 * 4);
    }
    #[test]
    fn manifest_rejects_traversal_overlap_and_changed_frames() {
        let (dir, path, original) = make();
        for (key, value) in [
            ("file", json!("../a.bgra")),
            ("offset_ms", json!(120)),
            ("display_ms", json!(900_001)),
        ] {
            let mut data = original.clone();
            data["frames"][1][key] = value;
            fs::write(&path, serde_json::to_vec(&data).unwrap()).unwrap();
            assert!(Replay::open(&path).is_err(), "{key}");
        }
        fs::write(&path, serde_json::to_vec(&original).unwrap()).unwrap();
        let r = Replay::open(&path).unwrap();
        fs::write(dir.0.join("a.bgra"), [0]).unwrap();
        assert!(r.read_frame(0).is_err());
        assert!(Replay::open(&path).is_err());
    }
    #[test]
    fn compressed_frames_are_lossless_and_bounded() {
        use std::io::Write;
        let (dir, path, mut data) = make();
        let original = (0..480*270*4).map(|i| (i % 251) as u8).collect::<Vec<_>>();
        let encode = |pixels: &[u8]| {
            let mut encoder = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
            encoder.write_all(pixels).unwrap();
            encoder.finish().unwrap()
        };
        let compressed = encode(&original);
        data["frames"][0]["file"] = json!("a.bgra.zlib");
        fs::write(&path, serde_json::to_vec(&data).unwrap()).unwrap();
        let file = dir.0.join("a.bgra.zlib");
        fs::write(&file, &compressed).unwrap();
        let replay = Replay::open(&path).unwrap();
        assert_eq!(replay.read_frame(0).unwrap(), original);
        let mut trailing = compressed.clone();trailing.push(0);
        fs::write(&file, trailing).unwrap();
        assert!(replay.read_frame(0).is_err());
        fs::write(&file, &compressed[..compressed.len()-2]).unwrap();
        assert!(replay.read_frame(0).is_err());
        let mut overlong = original.clone();overlong.push(1);
        fs::write(&file, encode(&overlong)).unwrap();
        assert!(replay.read_frame(0).is_err());
    }

    #[test]
    fn ten_minute_compressed_replay_has_one_continuous_clock() {
        use std::io::Write;
        let dir = Scratch::new();
        let path = dir.0.join("manifest.json");
        let frame = vec![0; 1280*720*4];
        let mut encoder = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
        encoder.write_all(&frame).unwrap();
        let compressed = encoder.finish().unwrap();
        let entries = (0..2400).map(|i| {
            let file = format!("frame-{i}.bgra.zlib");
            fs::write(dir.0.join(&file), &compressed).unwrap();
            json!({"offset_ms":i*250,"display_ms":250,"file":file})
        }).collect::<Vec<_>>();
        let data = json!({"schema_version":1,"mode":"timed","width":1280,"height":720,"frames":entries});
        fs::write(&path, serde_json::to_vec(&data).unwrap()).unwrap();
        let replay = Replay::open(&path).unwrap();
        assert_eq!(replay.frame_count(), 2400);
        assert_eq!(replay.duration_ms(), 600_000);
        assert_eq!(replay.frame_at(299_999), Some(1199));
        assert_eq!(replay.frame_at(300_000), Some(1200));
        assert_eq!(replay.frame_at(599_999), Some(2399));
        assert_eq!(replay.frame_at(600_000), None);
        assert_eq!(replay.read_frame(2399).unwrap(), frame);
    }

}
