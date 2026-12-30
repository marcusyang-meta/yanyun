//! Local, read-only packet-monitor bridge.
//!
//! Protocol decoding lives in a separately supplied local capture runtime.
//! This module only starts/stops that local runtime with a pinned game-process
//! binding and reads the sanitized snapshots and bounded event tails it
//! publishes. It never reads game memory or raw capture files directly and
//! never reports unaligned/undecoded traffic as monitoring data.

use flate2::read::ZlibDecoder;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::HashMap,
    fs::{self, File},
    io::{Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{Arc, Mutex, OnceLock},
    time::{Duration, Instant, SystemTime},
};
#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;
const MAX_JSON_BYTES: u64 = 4 * 1024 * 1024;
const MAX_LEDGER_BYTES: u64 = 32 * 1024 * 1024;
const MAX_FRAME_BYTES: usize = 8 * 1024 * 1024;
const MAX_EVENT_LINES: usize = 320;
const MAX_SETTLEMENT_LINES: usize = 16;
const MAX_CACHED_LEDGERS: usize = 8;

#[derive(Serialize, Clone, Debug, Default)]
pub struct PacketStatus {
    pub enabled: bool,
    pub state: String,
    pub runtime_available: bool,
    pub npcap_available: bool,
    pub runtime_root: Option<String>,
    pub runtime_hint: Option<String>,
    pub message: Option<String>,
    pub detail: Option<String>,
    pub status_code: Option<String>,
    pub data_dir: Option<String>,
    pub storage_root: Option<String>,
    pub capture_dir: Option<String>,
    pub archive_root: Option<String>,
    pub session_id: Option<String>,
    pub service: Option<Value>,
    pub manifest: Option<Value>,
    pub battle: Option<Value>,
    pub latest: Option<Value>,
    pub health: Option<Value>,
    pub buffs: Option<Value>,
    pub identities: Option<Value>,
    pub action_events: Vec<Value>,
    pub damage_events: Vec<Value>,
    pub event_summary: Option<Value>,
    pub settlements: Vec<Value>,
}

struct Runtime {
    child: Child,
    data_dir: PathBuf,
    runtime_dir: PathBuf,
    stop_requested: bool,
    exited: bool,
}

fn runtime() -> &'static Mutex<Option<Runtime>> {
    static RUNTIME: OnceLock<Mutex<Option<Runtime>>> = OnceLock::new();
    RUNTIME.get_or_init(|| Mutex::new(None))
}

type EventCache = HashMap<PathBuf, (u64, Option<SystemTime>, Arc<Vec<Value>>)>;

fn event_cache() -> &'static Mutex<EventCache> {
    static CACHE: OnceLock<Mutex<EventCache>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn runtime_candidates(app_data: &Path) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    if let Some(explicit) = std::env::var_os("YANYUN_PACKET_RUNTIME") {
        if !explicit.is_empty() {
            paths.push(PathBuf::from(explicit));
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            paths.push(dir.join("packet-runtime"));
            paths.push(dir.join("runtime").join("packet"));
        }
    }
    paths.push(app_data.join("companion").join("packet-runtime"));
    paths.push(app_data.join("packet-runtime"));
    let mut unique = Vec::new();
    for path in paths {
        if !unique.iter().any(|seen: &PathBuf| seen == &path) {
            unique.push(path);
        }
    }
    unique
}

fn valid_runtime(root: &Path) -> bool {
    [
        "tools/p2-session-service.cjs",
        "tools/p1-live-pipeline.cjs",
        "tools/p2-read-state.py",
        "tools/p2-discover.ps1",
        "tools/list-game-processes.ps1",
        "runtime/node.exe",
        "runtime/python/python.exe",
        "runtime/wireshark/tshark.exe",
        "config/client-build.json",
        "config/win64rh-builds.json",
    ]
    .iter()
    .all(|relative| root.join(relative).is_file())
}

fn resolve_runtime(app_data: &Path) -> (Option<PathBuf>, Vec<PathBuf>) {
    let checked = runtime_candidates(app_data);
    let found = checked.iter().find(|path| valid_runtime(path)).cloned();
    (found, checked)
}

fn runtime_hint() -> String {
    "未找到 packet 运行时。请将自备的本地采集运行时放到 EXE 同目录的 packet-runtime，或设置 YANYUN_PACKET_RUNTIME 指向运行时根目录，然后重新开启监控。".into()
}

fn npcap_available() -> bool {
    if let Some(custom) = std::env::var_os("YANYUN_NPCAP_DLL") {
        return PathBuf::from(custom).is_file();
    }
    let Some(root) = std::env::var_os("SystemRoot").map(PathBuf::from) else {
        return false;
    };
    let system32 = root.join("System32");
    system32.join("Npcap").join("wpcap.dll").is_file() || system32.join("wpcap.dll").is_file()
}

fn clipped(value: Option<&Value>) -> Option<String> {
    let text = value?.as_str()?;
    let clean: String = text
        .chars()
        .filter(|c| !c.is_control() || matches!(c, '\n' | '\t'))
        .take(500)
        .collect();
    let clean = clean.trim();
    (!clean.is_empty()).then(|| clean.to_string())
}

fn read_json(path: &Path) -> Option<Value> {
    let meta = fs::metadata(path).ok()?;
    if !meta.is_file() || meta.len() > MAX_JSON_BYTES {
        return None;
    }
    let bytes = fs::read(path).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn tail_jsonl(path: &Path, max_bytes: u64, max_lines: usize) -> Vec<Value> {
    let Ok(meta) = fs::metadata(path) else {
        return Vec::new();
    };
    if !meta.is_file() {
        return Vec::new();
    }
    let start = meta.len().saturating_sub(max_bytes);
    let Ok(mut file) = File::open(path) else {
        return Vec::new();
    };
    if file.seek(SeekFrom::Start(start)).is_err() {
        return Vec::new();
    }
    let mut bytes = Vec::new();
    if file.read_to_end(&mut bytes).is_err() {
        return Vec::new();
    }
    let text = String::from_utf8_lossy(&bytes);
    let lines = text.lines();
    let lines: Vec<&str> = if start > 0 {
        // A bounded tail normally starts in the middle of a JSONL row.
        lines.skip(1).collect()
    } else {
        lines.collect()
    };
    let mut rows: Vec<Value> = lines
        .into_iter()
        .filter_map(|line| serde_json::from_str::<Value>(line.trim()).ok())
        .filter(|value| value.is_object())
        .collect();
    if rows.len() > max_lines {
        rows.drain(..rows.len() - max_lines);
    }
    rows
}

fn json_rows(text: &str) -> Vec<Value> {
    text.lines()
        .filter_map(|line| serde_json::from_str::<Value>(line.trim()).ok())
        .filter(|value| value.is_object())
        .collect()
}

/// The current runtime stores action/damage ledgers as append-only YLZ1 frames
/// (magic, compressed length, raw length, zlib payload). Validate every frame
/// before exposing rows; a partially written tail frame is ignored.
fn decode_ylz_rows(bytes: &[u8]) -> Vec<Value> {
    let mut rows = Vec::new();
    let mut offset = 0usize;
    while offset.checked_add(12).is_some_and(|end| end <= bytes.len()) {
        if &bytes[offset..offset + 4] != b"YLZ1" {
            break;
        }
        let compressed_len =
            u32::from_le_bytes(bytes[offset + 4..offset + 8].try_into().unwrap()) as usize;
        let raw_len =
            u32::from_le_bytes(bytes[offset + 8..offset + 12].try_into().unwrap()) as usize;
        if compressed_len > MAX_FRAME_BYTES || raw_len > MAX_FRAME_BYTES {
            break;
        }
        let Some(payload_end) = offset
            .checked_add(12)
            .and_then(|start| start.checked_add(compressed_len))
        else {
            break;
        };
        if payload_end > bytes.len() {
            break;
        }
        let mut decoder = ZlibDecoder::new(&bytes[offset + 12..payload_end]);
        let mut decoded = Vec::new();
        if decoder.read_to_end(&mut decoded).is_err() || decoded.len() != raw_len {
            break;
        }
        rows.extend(json_rows(&String::from_utf8_lossy(&decoded)));
        offset = payload_end;
    }
    rows
}

fn read_ledger_rows(path: &Path) -> Arc<Vec<Value>> {
    let Ok(meta) = fs::metadata(path) else {
        return Arc::new(Vec::new());
    };
    if !meta.is_file() {
        return Arc::new(Vec::new());
    }
    let modified = meta.modified().ok();
    let cache_key = (meta.len(), modified);
    if let Ok(cache) = event_cache().lock() {
        if let Some((length, timestamp, rows)) = cache.get(path) {
            if (*length, *timestamp) == cache_key {
                return Arc::clone(rows);
            }
        }
    }
    let rows = if path.extension().and_then(|value| value.to_str()) == Some("ylz") {
        if meta.len() > MAX_LEDGER_BYTES {
            Vec::new()
        } else {
            fs::read(path)
                .map(|bytes| decode_ylz_rows(&bytes))
                .unwrap_or_default()
        }
    } else {
        tail_jsonl(path, MAX_LEDGER_BYTES, usize::MAX)
    };
    let rows = Arc::new(rows);
    if let Ok(mut cache) = event_cache().lock() {
        // The full rows are needed for the session summary, so keep only a
        // bounded number of ledgers instead of retaining every past session.
        if cache.len() >= MAX_CACHED_LEDGERS && !cache.contains_key(path) {
            cache.clear();
        }
        cache.insert(
            path.to_path_buf(),
            (cache_key.0, cache_key.1, Arc::clone(&rows)),
        );
    }
    rows
}

fn tail_rows(rows: &[Value], max_lines: usize) -> Vec<Value> {
    let start = rows.len().saturating_sub(max_lines);
    rows[start..].to_vec()
}

fn read_ledger_tail(path: &Path, max_lines: usize) -> Vec<Value> {
    let rows = read_ledger_rows(path);
    tail_rows(&rows, max_lines)
}

fn ledger_path(directory: &Path, name: &str) -> PathBuf {
    let compressed = directory.join(format!("{name}.ylz"));
    if compressed.is_file() {
        compressed
    } else {
        directory.join(name)
    }
}

fn newest_battle_events(capture_dir: &Path) -> Option<PathBuf> {
    let battles = capture_dir.join("battles");
    let entries = fs::read_dir(battles).ok()?;
    let mut newest: Option<(SystemTime, PathBuf)> = None;
    for entry in entries.flatten() {
        let directory = entry.path();
        let events = directory.join("events");
        if !events.is_dir() {
            continue;
        }
        let mut modified = SystemTime::UNIX_EPOCH;
        for relative in [
            "events",
            "event-layout.json",
            "battle.json",
            "events/action-events.jsonl.ylz",
            "events/damage-events.jsonl.ylz",
            "events/action-events.jsonl",
            "events/damage-events.jsonl",
        ] {
            if let Ok(time) = fs::metadata(directory.join(relative)).and_then(|meta| meta.modified())
            {
                if time > modified {
                    modified = time;
                }
            }
        }
        if newest
            .as_ref()
            .map_or(true, |(current, _)| modified > *current)
        {
            newest = Some((modified, events));
        }
    }
    newest.map(|(_, events)| events)
}

fn event_ledger_directory(capture_dir: &Path) -> (PathBuf, bool) {
    // The patched runtime writes every decoded event to a session-wide root
    // ledger before battle grouping. Use that canonical stream when present so
    // counter-only encounters (which may have no battle clock) are not hidden.
    // Older captures and synthetic fixtures still fall back to the newest
    // battle's append-only ledger.
    let root_actions = ledger_path(capture_dir, "action-events.jsonl");
    let root_damage = ledger_path(capture_dir, "damage-events.jsonl");
    let session_ledger_present = [&root_actions, &root_damage].iter().any(|path| {
        fs::metadata(path)
            .map(|metadata| metadata.len() > 0)
            .unwrap_or(false)
    });
    if session_ledger_present {
        (capture_dir.to_path_buf(), true)
    } else {
        (
            newest_battle_events(capture_dir).unwrap_or_else(|| capture_dir.to_path_buf()),
            false,
        )
    }
}

fn read_event_ledgers(capture_dir: &Path) -> (Arc<Vec<Value>>, Arc<Vec<Value>>, bool) {
    let (directory, session_wide) = event_ledger_directory(capture_dir);
    (
        read_ledger_rows(&ledger_path(&directory, "action-events.jsonl")),
        read_ledger_rows(&ledger_path(&directory, "damage-events.jsonl")),
        session_wide,
    )
}

fn read_event_tails(capture_dir: &Path, max_lines: usize) -> (Vec<Value>, Vec<Value>) {
    let (actions, damage, _) = read_event_ledgers(capture_dir);
    (tail_rows(&actions, max_lines), tail_rows(&damage, max_lines))
}

fn json_i64(value: Option<&Value>) -> Option<i64> {
    value.and_then(|value| {
        value
            .as_i64()
            .or_else(|| value.as_u64().and_then(|number| i64::try_from(number).ok()))
            .or_else(|| {
                value
                    .as_f64()
                    .filter(|number| number.is_finite() && number.fract() == 0.0)
                    .map(|number| number as i64)
            })
    })
}

fn local_actor_from(latest: Option<&Value>, buffs: Option<&Value>) -> Option<String> {
    let latest_actor = latest
        .and_then(|value| value.get("localActor"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty());
    if let Some(actor) = latest_actor {
        return Some(actor.to_string());
    }
    buffs
        .and_then(|value| value.pointer("/localCharacter/actor"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
}

/// Aggregate the complete action/damage ledgers for the current local player.
/// The UI still receives a bounded tail for the live feed, but "承伤" totals
/// and local cast cadence must cover every battle in a multi-pull session
/// instead of only the final 320 rows.
fn summarize_events(
    actions: &[Value],
    damage: &[Value],
    local_actor: Option<&str>,
    session_wide: bool,
) -> Value {
    let local = local_actor.filter(|value| !value.trim().is_empty());
    let mut cast_groups: HashMap<i64, (u64, String, Option<String>)> = HashMap::new();
    let mut local_cast_events = 0u64;
    let mut incoming: HashMap<Option<String>, (f64, u64)> = HashMap::new();
    let mut incoming_total = 0.0f64;
    let mut incoming_count = 0u64;

    if let Some(local) = local {
        for row in actions {
            if row.get("actionKind").and_then(Value::as_str) != Some("cast")
                || row.get("sourceActorHash").and_then(Value::as_str) != Some(local)
            {
                continue;
            }
            let Some(skill) = json_i64(row.get("rawSkillId")) else {
                continue;
            };
            if skill <= 0 {
                continue;
            }
            let Some(at) = row
                .get("observedAt")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|value| !value.is_empty())
            else {
                continue;
            };
            local_cast_events += 1;
            let entry = cast_groups
                .entry(skill)
                .or_insert_with(|| (0, at.to_string(), None));
            entry.0 += 1;
            if entry.0 == 1 {
                continue;
            }
            if at >= entry.1.as_str() {
                entry.2 = Some(std::mem::take(&mut entry.1));
                entry.1 = at.to_string();
            } else if entry.2.as_deref().map_or(true, |previous| at > previous) {
                entry.2 = Some(at.to_string());
            }
        }
        for row in damage {
            if row.get("targetActorHash").and_then(Value::as_str) != Some(local) {
                continue;
            }
            let amount = row
                .get("amount")
                .or_else(|| row.get("hurt"))
                .and_then(Value::as_f64)
                .unwrap_or(0.0);
            if !amount.is_finite() || amount <= 0.0 {
                continue;
            }
            let source = row
                .get("sourceActorHash")
                .and_then(Value::as_str)
                .filter(|value| !value.is_empty())
                .map(str::to_string);
            incoming_total += amount;
            incoming_count += 1;
            let entry = incoming.entry(source).or_insert((0.0, 0));
            entry.0 += amount;
            entry.1 += 1;
        }
    }

    let mut casts: Vec<(String, i64, u64, Option<String>)> = cast_groups
        .into_iter()
        .map(|(skill, (count, last, previous))| (last, skill, count, previous))
        .collect();
    casts.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| b.1.cmp(&a.1)));
    let local_casts: Vec<Value> = casts
        .into_iter()
        .map(|(last, skill, count, previous)| {
            serde_json::json!({
                "rawSkillId": skill,
                "count": count,
                "lastObservedAt": last,
                "previousObservedAt": previous,
            })
        })
        .collect();

    let mut sources: Vec<(Option<String>, f64, u64)> = incoming
        .into_iter()
        .map(|(source, (amount, count))| (source, amount, count))
        .collect();
    sources.sort_by(|a, b| {
        b.1.partial_cmp(&a.1)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| a.0.cmp(&b.0))
    });
    let incoming_by_source: Vec<Value> = sources
        .into_iter()
        .map(|(source, amount, count)| {
            serde_json::json!({
                "sourceActorHash": source,
                "amount": amount,
                "count": count,
            })
        })
        .collect();

    serde_json::json!({
        "schema_version": 1,
        "scope": if session_wide { "session" } else { "latest-battle" },
        "session_wide": session_wide,
        "action_events": actions.len(),
        "damage_events": damage.len(),
        "local_actor": local,
        "local_cast_events": local_cast_events,
        "local_casts": local_casts,
        "incoming_total": incoming_total,
        "incoming_count": incoming_count,
        "incoming_by_source": incoming_by_source,
    })
}

/// Collect every battle's boss actor hash so a multi-pull raid labels earlier
/// bosses as Boss instead of folding them into anonymous 敌方 rows. The live
/// resource snapshot still comes from the current/latest battle.
fn session_boss_hashes(capture_dir: &Path) -> Vec<String> {
    let mut hashes: Vec<String> = Vec::new();
    let Ok(entries) = fs::read_dir(capture_dir.join("battles")) else {
        return hashes;
    };
    let mut directories: Vec<PathBuf> = entries.flatten().map(|entry| entry.path()).collect();
    directories.sort();
    for directory in directories {
        let Some(battle) = read_json(&directory.join("battle.json")) else {
            continue;
        };
        let rows = battle
            .pointer("/statistics/bossHealth/rows")
            .and_then(Value::as_array)
            .or_else(|| {
                battle
                    .pointer("/bossHealth/rows")
                    .and_then(Value::as_array)
            });
        let Some(rows) = rows else {
            continue;
        };
        for row in rows {
            let Some(hash) = row
                .get("actorHash")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|value| !value.is_empty())
            else {
                continue;
            };
            if !hashes.iter().any(|current| current == hash) {
                hashes.push(hash.to_string());
            }
        }
    }
    hashes
}

fn capture_dir_from_service(data_dir: &Path, service: &Value) -> Option<PathBuf> {
    let latest = PathBuf::from(service.get("latestPath")?.as_str()?);
    let canonical = fs::canonicalize(latest).ok()?;
    let root = fs::canonicalize(data_dir).ok()?;
    if !canonical.starts_with(root) {
        return None;
    }
    let dir = canonical.parent()?.to_path_buf();
    (dir.file_name().and_then(|name| name.to_str()) == Some("capture")).then_some(dir)
}

fn source_session(value: &Value) -> Option<&str> {
    value
        .get("source")?
        .get("sessionId")?
        .as_str()
        .filter(|id| !id.is_empty())
}

pub fn status(app_data: &Path) -> PacketStatus {
    let (runtime_dir, _) = resolve_runtime(app_data);
    let runtime_available = runtime_dir.is_some();
    let storage = app_data.join("companion").join("packet");
    let archive = storage.join("archive");
    let mut out = PacketStatus {
        runtime_available,
        npcap_available: npcap_available(),
        runtime_root: runtime_dir
            .as_ref()
            .map(|path| path.to_string_lossy().into_owned()),
        runtime_hint: (!runtime_available).then(runtime_hint),
        storage_root: Some(storage.to_string_lossy().into_owned()),
        archive_root: archive
            .is_dir()
            .then(|| archive.to_string_lossy().into_owned()),
        ..Default::default()
    };

    let active = {
        let Ok(mut guard) = runtime().lock() else {
            out.state = "error".into();
            out.message = Some("数据包监控状态不可用".into());
            return out;
        };
        if let Some(rt) = guard.as_mut() {
            if !rt.exited && !rt.stop_requested && rt.child.try_wait().is_ok_and(|value| value.is_some()) {
                rt.exited = true;
            }
            Some((
                rt.data_dir.clone(),
                rt.runtime_dir.clone(),
                rt.exited,
                rt.stop_requested,
            ))
        } else {
            None
        }
    };
    let Some((data_dir, runtime_dir, exited, stop_requested)) = active else {
        out.state = if runtime_available {
            "off".into()
        } else {
            "runtime_missing".into()
        };
        return out;
    };

    if valid_runtime(&runtime_dir) {
        out.runtime_available = true;
        out.runtime_root = Some(runtime_dir.to_string_lossy().into_owned());
        out.runtime_hint = None;
    }
    out.enabled = !exited && !stop_requested;
    out.state = if exited { "error".into() } else { "running".into() };
    out.data_dir = Some(data_dir.to_string_lossy().into_owned());
    if exited {
        out.message = Some("数据包服务已退出；请检查版本、Npcap 与游戏连接后重试".into());
    }

    let service = read_json(&data_dir.join("service.json"));
    if let Some(service) = service.as_ref() {
        out.message = clipped(service.get("message")).or(out.message);
        out.detail = clipped(service.get("detail"));
        out.status_code = clipped(service.get("statusCode"));
    }
    if let Some(dir) = service
        .as_ref()
        .and_then(|service| capture_dir_from_service(&data_dir, service))
    {
        out.manifest = read_json(&dir.join("manifest.json"));
        out.latest = read_json(&dir.join("latest.json"));
        out.health = read_json(&dir.join("health.json"));
        out.buffs = read_json(&dir.join("live-buffs.json"));
        out.identities = read_json(&dir.join("identities.json"));
        let (actions, damage, session_wide) = read_event_ledgers(&dir);
        let local_actor = local_actor_from(out.latest.as_ref(), out.buffs.as_ref());
        let mut summary = summarize_events(
            &actions,
            &damage,
            local_actor.as_deref(),
            session_wide,
        );
        if let Some(object) = summary.as_object_mut() {
            object.insert(
                "boss_hashes".into(),
                serde_json::json!(session_boss_hashes(&dir)),
            );
        }
        out.event_summary = Some(summary);
        out.action_events = tail_rows(&actions, MAX_EVENT_LINES);
        out.damage_events = tail_rows(&damage, MAX_EVENT_LINES);
        let events_dir = newest_battle_events(&dir).unwrap_or_else(|| dir.clone());
        let root_settlements = ledger_path(&dir, "settlement-details.jsonl");
        let settlement_dir = if fs::metadata(&root_settlements)
            .map(|metadata| metadata.len() > 0)
            .unwrap_or(false)
        {
            &dir
        } else {
            &events_dir
        };
        out.settlements = read_ledger_tail(
            &ledger_path(settlement_dir, "settlement-details.jsonl"),
            MAX_SETTLEMENT_LINES,
        );
        out.battle = events_dir
            .parent()
            .map(|battle_dir| battle_dir.join("battle.json"))
            .and_then(|path| read_json(&path));
        out.capture_dir = Some(dir.to_string_lossy().into_owned());
        if out.health.is_none() {
            out.health = out.latest.as_ref().and_then(|latest| latest.get("health")).cloned();
        }
    }
    let session_id = out
        .manifest
        .as_ref()
        .and_then(source_session)
        .or_else(|| out.latest.as_ref().and_then(source_session))
        .or_else(|| out.buffs.as_ref().and_then(source_session))
        .map(str::to_string);
    out.session_id = session_id;
    out.service = service;
    out
}

#[derive(Clone, Deserialize)]
struct GameProcess {
    pid: u32,
    #[serde(rename = "startedAt")]
    started_at: String,
    path: String,
    accessible: bool,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    title: Option<String>,
}

#[cfg(windows)]
fn foreground_pid() -> Option<u32> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowThreadProcessId,
    };
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return None;
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, &mut pid);
        (pid > 0).then_some(pid)
    }
}

#[cfg(not(windows))]
fn foreground_pid() -> Option<u32> {
    None
}

#[cfg(windows)]
fn hide_window(command: &mut Command) {
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn hide_window(_command: &mut Command) {}

fn powershell_path() -> PathBuf {
    if let Some(root) = std::env::var_os("SystemRoot") {
        let candidate = PathBuf::from(root)
            .join("System32")
            .join("WindowsPowerShell")
            .join("v1.0")
            .join("powershell.exe");
        if candidate.is_file() {
            return candidate;
        }
    }
    PathBuf::from("powershell.exe")
}

fn list_game_processes(runtime_dir: &Path) -> Result<Vec<GameProcess>, String> {
    let script = runtime_dir.join("tools").join("list-game-processes.ps1");
    let mut command = Command::new(powershell_path());
    command
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
        ])
        .arg(&script);
    hide_window(&mut command);
    let output = command
        .output()
        .map_err(|error| format!("无法检查燕云进程：{error}"))?;
    if !output.status.success() {
        let message: String = String::from_utf8_lossy(&output.stderr).trim().chars().take(300).collect();
        return Err(if message.is_empty() {
            "无法检查燕云进程".into()
        } else {
            format!("无法检查燕云进程：{message}")
        });
    }
    let text = String::from_utf8_lossy(&output.stdout);
    let text = text.trim_start_matches('\u{feff}').trim();
    let value: Value = serde_json::from_str(text).map_err(|_| "无法解析燕云进程列表".to_string())?;
    let rows = match value {
        Value::Array(rows) => rows,
        Value::Object(_) => vec![value],
        _ => Vec::new(),
    };
    Ok(rows
        .into_iter()
        .filter_map(|row| serde_json::from_value::<GameProcess>(row).ok())
        .collect())
}

fn select_game_process(rows: Vec<GameProcess>) -> Result<GameProcess, String> {
    let found_any_process = !rows.is_empty();
    let accessible: Vec<GameProcess> = rows
        .into_iter()
        .filter(|row| {
            row.accessible && row.pid > 0 && !row.path.is_empty() && !row.started_at.is_empty()
        })
        .collect();
    if accessible.is_empty() {
        return Err(if found_any_process {
            "发现燕云进程但当前权限无法读取；请以管理员身份运行 Overlay，并确认游戏已进入角色。".into()
        } else {
            "未发现燕云进程；请先启动国际服并进入角色。".into()
        });
    }
    if let Some(pid) = foreground_pid() {
        if let Some(row) = accessible.iter().find(|row| row.pid == pid) {
            return Ok(row.clone());
        }
    }
    let games: Vec<&GameProcess> = accessible
        .iter()
        .filter(|row| {
            let name = row.name.as_deref().unwrap_or("").to_ascii_lowercase();
            let path = row.path.to_ascii_lowercase();
            name == "wwm"
                || name == "yysls"
                || path.ends_with("wwm.exe")
                || path.ends_with("yysls.exe")
        })
        .collect();
    if let Some(row) = games
        .iter()
        .find(|row| row.title.as_deref().is_some_and(|title| !title.trim().is_empty()))
    {
        return Ok((*row).clone());
    }
    games
        .first()
        .map(|row| (*row).clone())
        .ok_or_else(|| "未找到 wwm.exe / yysls.exe 进程；请先启动游戏并进入角色。".into())
}

#[derive(Default)]
struct ArchiveCounts {
    files: u64,
    bytes: u64,
    decoded_files: u64,
    decoded_rows: u64,
}

fn archive_private_name(name: &str) -> bool {
    name.ends_with(".private.tsv") || name.ends_with(".private.json") || name.ends_with(".private.bin")
}

/// Copy only the runtime's already-decoded outputs and expand YLZ1 ledgers to
/// plain JSONL. Raw encrypted transport, session secrets and private
/// initialization bytes are deliberately excluded.
fn archive_capture_tree(
    src: &Path,
    copy_dst: &Path,
    decoded_dst: &Path,
    relative: &Path,
    counts: &mut ArchiveCounts,
) -> Result<(), String> {
    let entries = fs::read_dir(src).map_err(|error| format!("读取 {} 失败：{error}", src.display()))?;
    for entry in entries {
        let entry = entry.map_err(|error| error.to_string())?;
        let file_type = entry.file_type().map_err(|error| error.to_string())?;
        if !file_type.is_dir() && !file_type.is_file() {
            continue;
        }
        let name_os = entry.file_name();
        let name = name_os.to_string_lossy();
        if archive_private_name(&name) {
            continue;
        }
        let child_relative = relative.join(&name_os);
        if file_type.is_dir() {
            archive_capture_tree(
                &entry.path(),
                copy_dst,
                decoded_dst,
                &child_relative,
                counts,
            )?;
            continue;
        }
        let target = copy_dst.join(&child_relative);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|error| format!("无法创建归档目录：{error}"))?;
        }
        let length = entry
            .metadata()
            .map_err(|error| format!("读取 {} 信息失败：{error}", entry.path().display()))?
            .len();
        fs::copy(entry.path(), &target)
            .map_err(|error| format!("复制 {} 失败：{error}", entry.path().display()))?;
        counts.files += 1;
        counts.bytes += length;
        if name.ends_with(".ylz") {
            let bytes = fs::read(entry.path())
                .map_err(|error| format!("读取 {} 失败：{error}", entry.path().display()))?;
            let rows = decode_ylz_rows(&bytes);
            let decoded_name = name.trim_end_matches(".ylz");
            let decoded_target = decoded_dst.join(relative).join(decoded_name);
            if let Some(parent) = decoded_target.parent() {
                fs::create_dir_all(parent)
                    .map_err(|error| format!("无法创建解码归档目录：{error}"))?;
            }
            let mut text = String::new();
            for row in &rows {
                text.push_str(
                    &serde_json::to_string(row).map_err(|error| error.to_string())?,
                );
                text.push('\n');
            }
            fs::write(&decoded_target, text)
                .map_err(|error| format!("写入 {} 失败：{error}", decoded_target.display()))?;
            counts.decoded_files += 1;
            counts.decoded_rows += rows.len() as u64;
        }
    }
    Ok(())
}

/// Persist decoded captures under `<data>/archive/<session>/`. The live
/// runtime still owns `sessions/` and replaces it on the next start, so
/// calling this on stop and again before cleanup keeps prior sessions without
/// duplicating work.
fn archive_sessions(data_dir: &Path) -> Result<Option<PathBuf>, String> {
    let sessions = data_dir.join("sessions");
    if !sessions.is_dir() {
        return Ok(None);
    }
    let archive_root = data_dir.join("archive");
    let mut paths: Vec<PathBuf> = fs::read_dir(&sessions)
        .map_err(|error| format!("读取上次抓包目录失败：{error}"))?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| path.join("capture").is_dir())
        .collect();
    paths.sort();
    let mut found = false;
    for session in paths {
        found = true;
        let Some(name) = session.file_name().and_then(|value| value.to_str()) else {
            continue;
        };
        let target = archive_root.join(name);
        if target.exists() {
            continue;
        }
        fs::create_dir_all(&archive_root)
            .map_err(|error| format!("无法创建完整记录归档目录：{error}"))?;
        let partial = archive_root.join(format!(".{name}.partial-{}", std::process::id()));
        let _ = fs::remove_dir_all(&partial);
        let mut counts = ArchiveCounts::default();
        let capture = session.join("capture");
        let result = archive_capture_tree(
            &capture,
            &partial.join("capture"),
            &partial.join("decoded"),
            Path::new(""),
            &mut counts,
        )
        .and_then(|_| {
            let manifest = serde_json::json!({
                "schemaVersion": 1,
                "session": name,
                "archivedAtMs": SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .map(|value| value.as_millis() as u64)
                    .unwrap_or(0),
                "sourceFiles": counts.files,
                "sourceBytes": counts.bytes,
                "decodedFiles": counts.decoded_files,
                "decodedRows": counts.decoded_rows,
                "excluded": ["transport.private.tsv", "*.private.*"],
                "note": "Decoded runtime outputs only; raw encrypted transport and private state are not archived."
            });
            fs::write(
                partial.join("archive.json"),
                serde_json::to_string_pretty(&manifest).map_err(|error| error.to_string())?,
            )
            .map_err(|error| format!("写入归档清单失败：{error}"))
        });
        if let Err(error) = result {
            let _ = fs::remove_dir_all(&partial);
            return Err(format!("归档上次解码记录失败：{error}"));
        }
        match fs::rename(&partial, &target) {
            Ok(()) => {}
            Err(error) if target.exists() => {
                let _ = fs::remove_dir_all(&partial);
            }
            Err(error) => {
                let _ = fs::remove_dir_all(&partial);
                return Err(format!("完成归档失败：{error}"));
            }
        }
    }
    Ok(found.then_some(archive_root))
}

fn prepare_data_dir(data_dir: &Path) -> Result<(), String> {
    fs::create_dir_all(data_dir).map_err(|error| format!("无法创建本地数据目录：{error}"))?;
    let had_sessions = data_dir.join("sessions").exists();
    // Signal a leftover service from a previous overlay process (if any).
    let _ = fs::write(data_dir.join("stop"), b"");
    std::thread::sleep(Duration::from_millis(if had_sessions { 800 } else { 150 }));
    let _ = fs::remove_file(data_dir.join("stop"));
    for name in ["service.json", "unsupported-build.json", "binding.json", "overlay-service.log"] {
        let _ = fs::remove_file(data_dir.join(name));
    }
    archive_sessions(data_dir)?;
    let sessions = data_dir.join("sessions");
    if sessions.is_dir() {
        fs::remove_dir_all(&sessions).map_err(|error| format!("无法清理上次抓包记录：{error}"))?;
    }
    Ok(())
}

pub fn start(app_data: PathBuf) -> Result<(), String> {
    let (runtime_dir, _) = resolve_runtime(&app_data);
    let runtime_dir = runtime_dir.ok_or_else(runtime_hint)?;
    if !npcap_available() {
        return Err("未检测到 Npcap（System32\\Npcap\\wpcap.dll）。请先安装 Npcap，并以管理员身份运行 Overlay。".into());
    }
    let mut guard = runtime().lock().map_err(|_| "数据包监控状态不可用".to_string())?;
    if let Some(rt) = guard.as_mut() {
        if !rt.exited && !rt.stop_requested && rt.child.try_wait().ok().flatten().is_none() {
            return Ok(());
        }
        if let Some(mut old) = guard.take() {
            let _ = old.child.wait();
        }
    }

    let data_dir = app_data.join("companion").join("packet");
    if let Ok(mut cache) = event_cache().lock() {
        cache.clear();
    }
    prepare_data_dir(&data_dir)?;
    let game = select_game_process(list_game_processes(&runtime_dir)?)?;
    let binding_path = data_dir.join("binding.json");
    let identity_cache = app_data
        .join("companion")
        .join("packet-identity-cache.json");
    let binding = serde_json::json!({
        "pid": game.pid,
        "startedAt": game.started_at,
        "path": game.path,
    });
    fs::write(&binding_path, binding.to_string())
        .map_err(|error| format!("无法写入进程绑定：{error}"))?;

    let log = File::create(data_dir.join("overlay-service.log"))
        .map_err(|error| format!("无法打开数据包服务日志：{error}"))?;
    let log_err = log
        .try_clone()
        .map_err(|error| format!("无法打开数据包服务日志：{error}"))?;
    let mut command = Command::new(runtime_dir.join("runtime").join("node.exe"));
    command
        .current_dir(&runtime_dir)
        .arg(runtime_dir.join("tools").join("p2-session-service.cjs"))
        .arg("--data")
        .arg(&data_dir)
        .arg("--binding")
        .arg(&binding_path)
        .arg("--identity-cache")
        .arg(&identity_cache)
        .stdin(Stdio::piped())
        .stdout(Stdio::from(log))
        .stderr(Stdio::from(log_err));
    hide_window(&mut command);
    let child = command
        .spawn()
        .map_err(|error| format!("无法启动数据包运行时：{error}"))?;
    *guard = Some(Runtime {
        child,
        data_dir,
        runtime_dir,
        stop_requested: false,
        exited: false,
    });
    Ok(())
}

#[cfg(windows)]
fn kill_tree(pid: u32) {
    let taskkill = std::env::var_os("SystemRoot")
        .map(|root| PathBuf::from(root).join("System32").join("taskkill.exe"))
        .unwrap_or_else(|| PathBuf::from("taskkill.exe"));
    let pid_text = pid.to_string();
    let mut command = Command::new(taskkill);
    command.args(["/PID", &pid_text, "/T", "/F"]);
    hide_window(&mut command);
    let _ = command
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

#[cfg(not(windows))]
fn kill_tree(_pid: u32) {}

pub fn stop() -> Result<(), String> {
    let mut guard = runtime().lock().map_err(|_| "数据包监控状态不可用".to_string())?;
    let Some(mut rt) = guard.take() else {
        return Ok(());
    };
    rt.stop_requested = true;
    let _ = fs::write(rt.data_dir.join("stop"), b"");
    if let Some(mut stdin) = rt.child.stdin.take() {
        let _ = stdin.write_all(b"stop\n");
        drop(stdin);
    }
    let deadline = Instant::now() + Duration::from_secs(3);
    loop {
        match rt.child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if Instant::now() < deadline => {
                std::thread::sleep(Duration::from_millis(100));
            }
            _ => {
                kill_tree(rt.child.id());
                let _ = rt.child.kill();
                let _ = rt.child.wait();
                break;
            }
        }
    }
    if let Err(error) = archive_sessions(&rt.data_dir) {
        return Err(format!("数据包服务已停止，但完整记录归档失败：{error}"));
    }
    Ok(())
}

/// Read the newest local session's decoded battles for report generation.
/// Downstream only: battle.json plus decoded event ledgers, never raw capture.
pub fn combat_report(app_data: &Path) -> Result<Value, String> {
    let storage = app_data.join("companion").join("packet");
    let mut captures: Vec<(SystemTime, PathBuf)> = Vec::new();
    for root_name in ["sessions", "archive"] {
        let root = storage.join(root_name);
        let Ok(entries) = fs::read_dir(&root) else { continue };
        for entry in entries.flatten() {
            for capture in [entry.path().join("capture"), entry.path().join("decoded")] {
                if capture.join("battles").is_dir() {
                    let modified = fs::metadata(capture.join("battles"))
                        .and_then(|meta| meta.modified())
                        .unwrap_or(SystemTime::UNIX_EPOCH);
                    captures.push((modified, capture));
                }
            }
        }
    }
    captures.sort_by_key(|(modified, _)| *modified);
    let Some((_, capture)) = captures.pop() else {
        return Err("还没有可生成报告的战斗记录；先开启数据包监控打一场。".into());
    };
    let mut battle_dirs: Vec<PathBuf> = fs::read_dir(capture.join("battles"))
        .map_err(|error| format!("读取战斗记录失败：{error}"))?
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.join("battle.json").is_file())
        .collect();
    battle_dirs.sort();
    battle_dirs.truncate(40);
    let mut battles = Vec::new();
    for dir in battle_dirs {
        let Some(battle) = read_json(&dir.join("battle.json")) else { continue };
        let events = dir.join("events");
        let mut streams = serde_json::Map::new();
        for (key, file) in [
            ("damage", "damage-events.jsonl"),
            ("buff", "buff-events.jsonl"),
            ("action", "action-events.jsonl"),
            ("encounter", "encounter-events.jsonl"),
        ] {
            let rows = read_ledger_rows(&ledger_path(&events, file));
            streams.insert(key.into(), Value::Array(rows.as_ref().clone()));
        }
        battles.push(serde_json::json!({"battle": battle, "streams": streams}));
    }
    if battles.is_empty() {
        return Err("战斗记录为空，无法生成报告。".into());
    }
    Ok(serde_json::json!({"battles": battles, "capture_dir": capture.to_string_lossy()}))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static NEXT: AtomicU64 = AtomicU64::new(0);

    fn temp_dir(name: &str) -> PathBuf {
        let path = std::env::temp_dir().join(format!(
            "yanyun-packet-{}-{}-{}",
            name,
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(&path).unwrap();
        path
    }

    #[test]
    fn reads_only_the_bounded_jsonl_tail() {
        let dir = temp_dir("tail");
        let path = dir.join("events.jsonl");
        let mut text = String::new();
        for index in 0..5 {
            text.push_str(&format!("{{\"sequence\":{index}}}\n"));
        }
        text.push_str("not-json\n");
        fs::write(&path, text).unwrap();
        let rows = tail_jsonl(&path, 1024, 2);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0]["sequence"], 3);
        assert_eq!(rows[1]["sequence"], 4);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn snapshot_path_must_stay_under_its_data_directory() {
        let dir = temp_dir("path");
        let capture = dir.join("sessions").join("one").join("capture");
        fs::create_dir_all(&capture).unwrap();
        let latest = capture.join("latest.json");
        fs::write(&latest, "{}").unwrap();
        let service = serde_json::json!({"latestPath": latest.to_string_lossy()});
        assert_eq!(
            capture_dir_from_service(&dir, &service),
            Some(fs::canonicalize(&capture).unwrap())
        );
        let outside = dir.join("..").join("outside").join("capture").join("latest.json");
        let service = serde_json::json!({"latestPath": outside.to_string_lossy()});
        assert_eq!(capture_dir_from_service(&dir, &service), None);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn process_selection_rejects_inaccessible_rows() {
        let rows = vec![GameProcess {
            pid: 7,
            started_at: "2026-01-01T00:00:00Z".into(),
            path: "C:/Program Files/wwm/wwm.exe".into(),
            accessible: false,
            name: Some("wwm".into()),
            title: Some("燕云十六声".into()),
        }];
        assert!(select_game_process(rows).is_err());
    }

    #[test]
    fn status_reads_the_service_snapshot_and_event_tails() {
        let app_data = temp_dir("status-app");
        let runtime_dir = temp_dir("status-runtime");
        for relative in [
            "tools/p2-session-service.cjs",
            "tools/p1-live-pipeline.cjs",
            "tools/p2-read-state.py",
            "tools/p2-discover.ps1",
            "tools/list-game-processes.ps1",
            "runtime/node.exe",
            "runtime/python/python.exe",
            "runtime/wireshark/tshark.exe",
            "config/client-build.json",
            "config/win64rh-builds.json",
        ] {
            let path = runtime_dir.join(relative);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, "x").unwrap();
        }
        let data_dir = app_data.join("companion").join("packet");
        let capture = data_dir.join("sessions").join("one").join("capture");
        fs::create_dir_all(&capture).unwrap();
        let latest = capture.join("latest.json");
        fs::write(
            &latest,
            serde_json::json!({
                "source": {"mode": "live", "sessionId": "session-smoke"},
                "publishedAt": "2026-01-01T00:00:00.000Z",
                "actors": [{"idHash": "abc", "damage": 10}]
            })
            .to_string(),
        )
        .unwrap();
        fs::write(
            capture.join("health.json"),
            serde_json::json!({"status":"healthy","stale":false,"session":"valid","gap":false})
                .to_string(),
        )
        .unwrap();
        fs::write(
            capture.join("live-buffs.json"),
            serde_json::json!({"status":"observing","buffs":[]}).to_string(),
        )
        .unwrap();
        fs::write(
            capture.join("identities.json"),
            serde_json::json!({
                "names": [{"idHash": "abc", "name": "Smoke Name"}]
            })
            .to_string(),
        )
        .unwrap();
        fs::write(
            capture.join("action-events.jsonl"),
            "{\"sequence\":1,\"actionKind\":\"cast\"}\n",
        )
        .unwrap();
        fs::write(
            capture.join("damage-events.jsonl"),
            "{\"sequence\":1,\"amount\":10}\n",
        )
        .unwrap();
        fs::write(
            capture.join("settlement-details.jsonl"),
            "{\"sequence\":1,\"kind\":\"server-detailed-settlement\"}\n",
        )
        .unwrap();
        fs::write(
            data_dir.join("service.json"),
            serde_json::json!({
                "message": "Capture ready",
                "detail": "",
                "statusCode": null,
                "latestPath": latest.to_string_lossy()
            })
            .to_string(),
        )
        .unwrap();

        let mut command = Command::new("cmd");
        command
            .args(["/C", "ping", "-n", "30", "127.0.0.1"])
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        hide_window(&mut command);
        let child = command.spawn().unwrap();
        *runtime().lock().unwrap() = Some(Runtime {
            child,
            data_dir: data_dir.clone(),
            runtime_dir: runtime_dir.clone(),
            stop_requested: false,
            exited: false,
        });
        let snapshot = status(&app_data);
        if let Some(mut rt) = runtime().lock().unwrap().take() {
            let _ = rt.child.kill();
            let _ = rt.child.wait();
        }
        assert_eq!(snapshot.state, "running");
        assert!(snapshot.enabled);
        assert!(snapshot.runtime_available);
        assert_eq!(snapshot.message.as_deref(), Some("Capture ready"));
        assert_eq!(snapshot.session_id.as_deref(), Some("session-smoke"));
        assert_eq!(snapshot.latest.unwrap()["actors"][0]["damage"], 10);
        assert_eq!(snapshot.health.unwrap()["session"], "valid");
        assert_eq!(snapshot.identities.unwrap()["names"][0]["name"], "Smoke Name");
        assert_eq!(snapshot.action_events.len(), 1);
        assert_eq!(snapshot.damage_events.len(), 1);
        let summary = snapshot.event_summary.unwrap();
        assert_eq!(summary["schema_version"], 1);
        assert_eq!(summary["scope"], "session");
        assert_eq!(summary["action_events"], 1);
        assert_eq!(summary["damage_events"], 1);
        assert_eq!(snapshot.settlements.len(), 1);
        assert!(snapshot.capture_dir.unwrap().ends_with("capture"));
        assert!(snapshot.storage_root.unwrap().ends_with("packet"));
        let _ = fs::remove_dir_all(app_data);
        let _ = fs::remove_dir_all(runtime_dir);
    }

    fn encode_ylz(raw: &str) -> Vec<u8> {
        use flate2::{write::ZlibEncoder, Compression};
        let mut encoder = ZlibEncoder::new(Vec::new(), Compression::fast());
        encoder.write_all(raw.as_bytes()).unwrap();
        let compressed = encoder.finish().unwrap();
        let mut frame = Vec::new();
        frame.extend_from_slice(b"YLZ1");
        frame.extend_from_slice(&(compressed.len() as u32).to_le_bytes());
        frame.extend_from_slice(&(raw.len() as u32).to_le_bytes());
        frame.extend_from_slice(&compressed);
        frame
    }

    #[test]
    fn reads_newest_compressed_battle_events_and_ignores_a_torn_frame() {
        let dir = temp_dir("ylz");
        let capture = dir.join("capture");
        let old = capture.join("battles").join("old").join("events");
        let new = capture.join("battles").join("new").join("events");
        fs::create_dir_all(&old).unwrap();
        fs::create_dir_all(&new).unwrap();
        fs::write(old.join("action-events.jsonl.ylz"), encode_ylz("{\"sequence\":1}\n")).unwrap();
        let mut action = encode_ylz("{\"sequence\":2}\n{\"sequence\":3}\n");
        action.extend_from_slice(&encode_ylz("{\"sequence\":4}\n")[..8]);
        fs::write(new.join("action-events.jsonl.ylz"), action).unwrap();
        fs::write(
            new.join("damage-events.jsonl.ylz"),
            encode_ylz("{\"sequence\":5,\"amount\":10}\n"),
        )
        .unwrap();
        let (actions, damage) = read_event_tails(&capture, 10);
        assert_eq!(actions.len(), 2);
        assert_eq!(actions[0]["sequence"], 2);
        assert_eq!(actions[1]["sequence"], 3);
        assert_eq!(damage.len(), 1);
        assert_eq!(damage[0]["amount"], 10);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn prefers_session_level_ledgers_when_the_runtime_writes_them() {
        let dir = temp_dir("session-ledger");
        let capture = dir.join("capture");
        let battle = capture.join("battles").join("old-clock").join("events");
        fs::create_dir_all(&battle).unwrap();
        fs::write(
            battle.join("action-events.jsonl.ylz"),
            encode_ylz("{\"sequence\":1}\n"),
        )
        .unwrap();
        fs::write(
            capture.join("action-events.jsonl.ylz"),
            encode_ylz("{\"sequence\":10}\n"),
        )
        .unwrap();
        fs::write(
            capture.join("damage-events.jsonl.ylz"),
            encode_ylz("{\"sequence\":20,\"amount\":7}\n"),
        )
        .unwrap();
        let (actions, damage) = read_event_tails(&capture, 10);
        assert_eq!(actions[0]["sequence"], 10);
        assert_eq!(damage[0]["sequence"], 20);
        assert_eq!(damage[0]["amount"], 7);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn summarizes_complete_session_ledgers_beyond_the_bounded_tail() {
        let dir = temp_dir("summary");
        let capture = dir.join("capture");
        fs::create_dir_all(&capture).unwrap();
        let mut action_text = String::new();
        let mut damage_text = String::new();
        for sequence in 1..=330 {
            action_text.push_str(&format!(
                "{{\"sequence\":{sequence},\"actionKind\":\"cast\",\"sourceActorHash\":\"other\",\"rawSkillId\":999,\"observedAt\":\"2026-12-30T03:50:00.000Z\"}}\n"
            ));
            damage_text.push_str(&format!(
                "{{\"sequence\":{sequence},\"sourceActorHash\":\"local\",\"targetActorHash\":\"other\",\"amount\":5,\"observedAt\":\"2026-12-30T03:50:00.000Z\"}}\n"
            ));
        }
        action_text.push_str(&format!(
            "{}\n{}\n{}\n{}\n{}\n",
            serde_json::json!({"sequence": 401, "actionKind": "cast", "sourceActorHash": "local", "rawSkillId": 100, "observedAt": "2026-12-30T04:00:01.000Z"}),
            serde_json::json!({"sequence": 402, "actionKind": "cast", "sourceActorHash": "local", "rawSkillId": 100, "observedAt": "2026-12-30T04:00:11.000Z"}),
            serde_json::json!({"sequence": 403, "actionKind": "snapshot", "sourceActorHash": "local", "rawSkillId": 100, "observedAt": "2026-12-30T04:00:15.000Z"}),
            serde_json::json!({"sequence": 404, "actionKind": "cast", "sourceActorHash": "local", "rawSkillId": 200, "observedAt": "2026-12-30T04:00:21.000Z"}),
            serde_json::json!({"sequence": 405, "actionKind": "cast", "sourceActorHash": "local", "rawSkillId": 100, "observedAt": "2026-12-30T04:00:31.000Z"}),
        ));
        damage_text.push_str(&format!(
            "{}\n{}\n{}\n",
            serde_json::json!({"sequence": 401, "sourceActorHash": "enemy", "targetActorHash": "local", "amount": 10}),
            serde_json::json!({"sequence": 402, "sourceActorHash": "teammate", "targetActorHash": "local", "amount": 20}),
            serde_json::json!({"sequence": 403, "sourceActorHash": "enemy", "targetActorHash": "local", "amount": 5}),
        ));
        fs::write(capture.join("action-events.jsonl"), action_text).unwrap();
        fs::write(capture.join("damage-events.jsonl"), damage_text).unwrap();

        let (actions, damage) = read_event_tails(&capture, 2);
        assert_eq!(actions.len(), 2);
        assert_eq!(actions[1]["sequence"], 405);
        assert_eq!(damage.len(), 2);
        assert_eq!(damage[1]["sequence"], 403);

        let (all_actions, all_damage, session_wide) = read_event_ledgers(&capture);
        assert!(session_wide);
        let summary = summarize_events(&all_actions, &all_damage, Some("local"), session_wide);
        assert_eq!(summary["scope"], "session");
        assert_eq!(summary["action_events"], 335);
        assert_eq!(summary["damage_events"], 333);
        assert_eq!(summary["local_cast_events"], 4);
        assert_eq!(summary["local_casts"].as_array().unwrap().len(), 2);
        assert_eq!(summary["local_casts"][0]["rawSkillId"], 100);
        assert_eq!(summary["local_casts"][0]["count"], 3);
        assert_eq!(
            summary["local_casts"][0]["lastObservedAt"],
            "2026-12-30T04:00:31.000Z"
        );
        assert_eq!(
            summary["local_casts"][0]["previousObservedAt"],
            "2026-12-30T04:00:11.000Z"
        );
        assert_eq!(summary["local_casts"][1]["rawSkillId"], 200);
        assert_eq!(summary["local_casts"][1]["count"], 1);
        assert!(summary["local_casts"][1]["previousObservedAt"].is_null());
        assert_eq!(summary["incoming_total"], 35.0);
        assert_eq!(summary["incoming_count"], 3);
        assert_eq!(summary["incoming_by_source"][0]["sourceActorHash"], "teammate");
        assert_eq!(summary["incoming_by_source"][0]["amount"], 20.0);
        assert_eq!(summary["incoming_by_source"][1]["sourceActorHash"], "enemy");
        assert_eq!(summary["incoming_by_source"][1]["amount"], 15.0);
        assert_eq!(summary["incoming_by_source"][1]["count"], 2);

        let battle = capture.join("battles").join("one");
        fs::create_dir_all(&battle).unwrap();
        fs::write(
            battle.join("battle.json"),
            serde_json::json!({
                "statistics": {
                    "bossHealth": {"rows": [{"actorHash": "boss-one"}]}
                }
            })
            .to_string(),
        )
        .unwrap();
        assert_eq!(session_boss_hashes(&capture), vec!["boss-one".to_string()]);

        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn archives_complete_decoded_outputs_without_raw_transport() {
        let root = temp_dir("archive");
        let data_dir = root.join("packet");
        let session = data_dir.join("sessions").join("session-one");
        let capture = session.join("capture");
        let events = capture.join("battles").join("battle-one").join("events");
        fs::create_dir_all(&events).unwrap();
        fs::write(capture.join("health.json"), "{\"status\":\"healthy\"}").unwrap();
        fs::write(capture.join("transport.private.tsv"), "encrypted transport").unwrap();
        fs::write(session.join("session.private.json"), "{\"secret\":true}").unwrap();
        fs::write(
            events.join("action-events.jsonl.ylz"),
            encode_ylz("{\"sequence\":1,\"actionKind\":\"cast\"}\n"),
        )
        .unwrap();
        fs::write(
            events.join("damage-events.jsonl.ylz"),
            encode_ylz("{\"sequence\":2,\"amount\":10}\n{\"sequence\":3,\"amount\":5}\n"),
        )
        .unwrap();

        prepare_data_dir(&data_dir).unwrap();

        let archived = data_dir.join("archive").join("session-one");
        assert!(archived.join("capture").join("health.json").is_file());
        assert!(!archived
            .join("capture")
            .join("transport.private.tsv")
            .exists());
        assert!(!archived.join("session.private.json").exists());
        let decoded = archived
            .join("decoded")
            .join("battles")
            .join("battle-one")
            .join("events")
            .join("damage-events.jsonl");
        let text = fs::read_to_string(decoded).unwrap();
        assert_eq!(text.lines().count(), 2);
        assert!(text.contains("\"amount\":10"));
        let manifest: Value =
            serde_json::from_str(&fs::read_to_string(archived.join("archive.json")).unwrap())
                .unwrap();
        assert_eq!(manifest["decodedFiles"], 2);
        assert_eq!(manifest["decodedRows"], 3);
        assert!(!data_dir.join("sessions").exists());
        let _ = fs::remove_dir_all(root);
    }

}
