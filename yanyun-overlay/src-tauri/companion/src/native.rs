use super::*;
use std::{
    path::{Path, PathBuf},
    ptr::{null, null_mut},
    sync::{
        atomic::{AtomicBool, AtomicU64, AtomicU8, Ordering},
        Arc, Mutex, OnceLock,
    },
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use windows::{
    Graphics::Imaging::{BitmapAlphaMode, BitmapPixelFormat, SoftwareBitmap},
    Globalization::Language,
    Media::Ocr::OcrEngine,
    Security::Cryptography::CryptographicBuffer,
};
use windows_capture::{
    capture::{CaptureControl, Context, GraphicsCaptureApiHandler},
    frame::Frame,
    graphics_capture_api::InternalCaptureControl,
    settings::*,
    window::Window,
};
use windows_sys::Win32::{
    Foundation::*,
    Graphics::Gdi::*,
    System::{
        LibraryLoader::GetModuleHandleW,
        Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION},
    },
    UI::{HiDpi::GetDpiForWindow, WindowsAndMessaging::*},
};

static STATE: OnceLock<Mutex<Status>> = OnceLock::new();
static TASK: OnceLock<Mutex<Option<thread::JoinHandle<()>>>> = OnceLock::new();
static VOICE_ENABLED: AtomicBool = AtomicBool::new(true);
static VOICE_PACK: AtomicU8 = AtomicU8::new(0);
static STOP: AtomicBool = AtomicBool::new(false);
static PENDING_STOP: AtomicBool = AtomicBool::new(false);
static NEXT_ID: AtomicU64 = AtomicU64::new(0);
struct Live {
    recorder: timeline::Recorder,
    assistant: assistant::Engine,
    evidence: crate::raid_triggers::Evidence,
    last_scene: Scene,
    last_detected_id: u64,
    last_prediction_id: u64,
    start: Instant,
    dir: Option<PathBuf>,
    last_saved: Instant,
    last_flushed: Option<(u64, u64)>,
}
static LIVE: OnceLock<Mutex<Option<Live>>> = OnceLock::new();
fn live() -> &'static Mutex<Option<Live>> {
    LIVE.get_or_init(|| Mutex::new(None))
}
fn elapsed(l: &Live) -> u64 {
    l.start.elapsed().as_millis() as u64
}
fn sync_view(v: timeline::View, assistant: assistant::View) {
    modify(|s| {
        s.assistant = assistant;
        s.session = v.summary;
        s.recent_events = v.recent;
        s.readings = v.readings;
        s.boss_name = v.context.boss;
        s.mechanic_prompt = v.context.prompt;
        s.observed_seconds = v.scene_ms / 1000;
        if let Some(scene) = v.scene {
            s.scene = scene;
            s.label = scene.label().into();
            s.hint = scene.hint().into();
        }
    })
}
fn record_estimated_warning(l: &mut Live, t: u64, view: &assistant::View) -> bool {
    if let (Some(w), Some(speech), Some(boss)) =
        (view.warning.as_ref(), view.speech.as_ref(), view.boss.as_deref())
    {
        if w.estimated && speech.id > l.last_prediction_id {
            l.last_prediction_id = speech.id;
            let target = l.assistant.prediction_target(&w.cue, w.source);
            l.recorder.record_prediction(now_ms(), t, speech.id, boss, &w.cue, w.source, target);
            return true;
        }
    }
    false
}
fn observe(
    raw: Scene,
    readings: &[timeline::Reading],
    context: vision::Context,
    instant_cue: Option<&str>,
    encounter: vision::EncounterReading,
) -> Scene {
    let mut g = live().lock().unwrap();
    let Some(l) = g.as_mut() else {
        return Scene::Unknown;
    };
    let t = elapsed(l);
    let prior_boss = l.assistant.view(t).boss;
    let raw_boss = context.boss.clone();
    l.recorder.observe_hud(now_ms(), t, raw, readings, context);
    l.recorder.observe_encounter(now_ms(), t, raw, encounter);
    let v = l.recorder.view();
    let scene = v.scene.unwrap_or(Scene::Unknown);
    if l.last_scene == Scene::Combat && scene != Scene::Combat {
        l.evidence.ingest(&l.recorder.session);
        l.assistant.set_profiles(l.evidence.profiles());
        if let Some(boss) = prior_boss.as_deref() {
            l.recorder.record_calibration(now_ms(), t, boss, l.assistant.learned_trigger_count(boss));
        }
    }
    l.last_scene = scene;
    l.assistant.sample_context_readings(
        t,
        scene == Scene::Combat,
        v.context.boss.as_deref(),
        raw_boss.as_deref(),
        instant_cue,
        readings,
        l.recorder.encounter_context(),
    );
    l.assistant.tick(t);
    let assistant = l.assistant.view(t);
    let mut recorded = false;
    if prior_boss.is_some() && assistant.boss != prior_boss {
        l.recorder.interrupt_predictions(now_ms(), t);
        recorded = true;
    }
    if let Some(boss) = assistant.boss.as_deref() {
        l.recorder.record_calibration(now_ms(),t,boss,assistant.learned_triggers);
        recorded = true;
    }
    recorded |= record_estimated_warning(l,t,&assistant);
    if let (Some(w), Some(speech), Some(boss)) = (
        assistant.warning.as_ref(),
        assistant.speech.as_ref(),
        assistant.boss.as_deref(),
    ) {
        if w.source == "visible" && speech.id > l.last_detected_id {
            if raw_boss
                .as_deref()
                .is_some_and(|b| assistant::canonical_boss(b) == boss)
                && raw == Scene::Combat
                && instant_cue == Some(w.cue.as_str())
            {
                l.last_detected_id = speech.id;
                l.recorder.record_mechanic(
                    now_ms(),
                    t,
                    boss,
                    &w.cue,
                    crate::raid_triggers::health(readings),
                );
                recorded = true;
            }
        }
    }
    let v = if recorded { l.recorder.view() } else { v };
    drop(g);
    sync_view(v, assistant);
    scene
}
fn record_pause(reason: timeline::Reason) {
    let mut g = live().lock().unwrap();
    if let Some(l) = g.as_mut() {
        let t = elapsed(l);
        l.recorder.pause(now_ms(), t, reason);
        l.assistant.clear();
        let v = l.recorder.view();
        let assistant = l.assistant.view(t);
        drop(g);
        sync_view(v, assistant);
    }
}
fn record_tick() -> bool {
    let mut g = live().lock().unwrap();
    if let Some(l) = g.as_mut() {
        let t = elapsed(l);
        if l.recorder.tick(now_ms(), t) {
            l.assistant.clear();
            let v = l.recorder.view();
            let assistant = l.assistant.view(t);
            drop(g);
            sync_view(v, assistant);
            return true;
        }
    }
    false
}
fn flush(force: bool) {
    let pending = {
        let mut g = live().lock().unwrap();
        let Some(l) = g.as_mut() else { return };
        let counts = (
            l.recorder.session.summary.event_count,
            l.recorder.session.summary.samples,
        );
        if !force
            && (l.last_saved.elapsed() < Duration::from_secs(5) || l.last_flushed == Some(counts))
        {
            return;
        }
        l.last_saved = Instant::now();
        l.dir.clone().map(|dir| (dir, l.recorder.session.clone()))
    };
    if let Some((dir, record)) = pending {
        let result = timeline::save(&dir, &record);
        if result.is_ok() {
            if let Some(l) = live().lock().unwrap().as_mut() {
                if l.recorder.session.summary.id == record.summary.id {
                    l.last_flushed = Some((record.summary.event_count, record.summary.samples));
                }
            }
        }
        modify(|s| s.storage_error = result.err());
    }
}
fn finish() {
    let mut g = live().lock().unwrap();
    if let Some(l) = g.as_mut() {
        let t = elapsed(l);
        l.recorder.finish(now_ms(), t);
        l.assistant.clear();
        let v = l.recorder.view();
        let assistant = l.assistant.view(t);
        drop(g);
        sync_view(v, assistant);
        flush(true);
    }
}
pub fn session(dir: &Path, id: &str) -> Result<timeline::Session, String> {
    let g = live().lock().map_err(|_| "Timeline unavailable")?;
    if let Some(l) = g.as_ref() {
        if l.recorder.session.summary.id == id && l.dir.as_deref() == Some(dir) {
            return Ok(l.recorder.session.clone());
        }
    }
    drop(g);
    timeline::load(dir, id)
}
pub fn history(dir: &Path) -> Result<Vec<timeline::Summary>, String> {
    let mut all = timeline::list(dir)?;
    let g = live().lock().map_err(|_| "Timeline unavailable")?;
    if let Some(l) = g.as_ref() {
        if l.dir.as_deref() == Some(dir) {
            let summary = &l.recorder.session.summary;
            all.retain(|s| s.id != summary.id);
            all.insert(0, summary.clone());
            all.truncate(100)
        }
    }
    Ok(all)
}

fn state() -> &'static Mutex<Status> {
    STATE.get_or_init(|| Mutex::new(Status::default()))
}
fn task() -> &'static Mutex<Option<thread::JoinHandle<()>>> {
    TASK.get_or_init(|| Mutex::new(None))
}
fn modify(f: impl FnOnce(&mut Status)) {
    if let Ok(mut s) = state().lock() {
        f(&mut s)
    }
}
pub fn status() -> Status {
    let mut s=state().lock().map(|s| s.clone()).unwrap_or_default();
    s.group_reminder=crate::group_reminder::view();
    s
}
pub fn set_voice_enabled(enabled: bool) {
    VOICE_ENABLED.store(enabled, Ordering::Release);
    modify(|s| s.voice_enabled = enabled);
    if !enabled {
        stop_clip();
    }
}
fn voice_pack() -> &'static str {
    match VOICE_PACK.load(Ordering::Acquire) {
        1 => "english",
        2 => "xiaoyan",
        _ => "energetic",
    }
}
pub fn set_voice_pack(pack: &str) -> Result<(), String> {
    let val = match pack {
        "energetic" => 0,
        "xiaoyan" => 2,
        "english" => 1,
        _ => return Err("Unknown voice pack".into()),
    };
    VOICE_PACK.store(val, Ordering::Release);
    stop_clip();
    modify(|s| {
        s.voice_pack = pack.into();
        s.voice_available = false;
    });
    Ok(())
}
// A static embedded WAV is kept alive for the entire async WinMM playback.
fn play_clip(clip: voices::Clip, energetic: bool) -> bool {
    use windows::Win32::Media::Audio::{PlaySoundA, SND_ASYNC, SND_MEMORY, SND_NODEFAULT};
    unsafe {
        PlaySoundA(
            windows::core::PCSTR(clip.wav(energetic).as_ptr()),
            None,
            SND_ASYNC | SND_MEMORY | SND_NODEFAULT,
        )
        .as_bool()
    }
}
fn stop_clip() {
    use windows::Win32::Media::Audio::{PlaySoundA, SND_FLAGS};
    unsafe {
        let _ = PlaySoundA(windows::core::PCSTR::null(), None, SND_FLAGS(0));
    }
}
pub fn preview_voice() -> Result<(), String> {
    if play_clip(voices::Clip::Preview, voice_pack() != "xiaoyan") {
        if voice_pack() != "english" {
            modify(|s| s.voice_available = true);
        }
        Ok(())
    } else {
        Err("无法播放语音，请检查 Windows 默认输出设备和音量。".into())
    }
}
fn refresh_assistant() {
    let (view, timeline) = {
        let mut g = live().lock().unwrap();
        let Some(l) = g.as_mut() else { return };
        let t = elapsed(l);
        let prior_boss = l.assistant.view(t).boss;
        l.assistant.tick(t);
        let view = l.assistant.view(t);
        let mut recorded = false;
        if prior_boss.is_some() && view.boss != prior_boss {
            l.recorder.interrupt_predictions(now_ms(),t);
            recorded = true;
        }
        recorded |= record_estimated_warning(l,t,&view);
        (view, recorded.then(|| l.recorder.view()))
    };
    if let Some(v) = timeline {
        sync_view(v, view);
    } else {
        modify(|s| s.assistant = view);
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(Some(0)).collect()
}
fn reset_scene(s: &mut Status) {
    s.scene = Scene::Unknown;
    s.label = s.scene.label().into();
    s.hint = s.scene.hint().into();
    s.observed_seconds = 0;
    s.last_sample_ms = None;
    s.processing_ms = None;
    s.readings.clear();
    s.boss_name = None;
    s.visible_boss = None;
    s.visible_dungeon = None;
    s.game_ocr_language = None;
    s.matched_dungeon = None;
    s.mechanic_prompt = None;
    s.visible_mechanic_action = None;
    s.assistant = assistant::View::default();
}
fn phase(p: &str) {
    modify(|s| {
        s.phase = p.into();
        reset_scene(s);
        s.error = None
    })
}
fn error(s: &str) {
    {
        let mut g = live().lock().unwrap();
        if let Some(l) = g.as_mut() {
            let t = elapsed(l);
            l.recorder.failure(now_ms(), t);
            l.assistant.clear();
            let v = l.recorder.view();
            let assistant = l.assistant.view(t);
            drop(g);
            sync_view(v, assistant);
        }
    }
    modify(|x| {
        x.phase = "error".into();
        reset_scene(x);
        x.error = Some(s.to_string())
    })
}

pub fn start(dir: PathBuf) -> Result<(), String> {
    start_inner(false, Some(dir))
}
fn start_inner(fixture: bool, dir: Option<PathBuf>) -> Result<(), String> {
    let mut guard = task().lock().map_err(|_| "Companion worker unavailable")?;
    if guard.as_ref().is_some_and(|h| !h.is_finished()) {
        return Ok(());
    }
    if let Some(old) = guard.take() {
        let _ = old.join();
    }
    if PENDING_STOP.load(Ordering::Acquire) {
        return Err("Previous capture is still closing; wait or restart Companion.".into());
    }
    STOP.store(false, Ordering::Release);
    modify(|s| {
        *s = Status::default();
        s.voice_enabled = VOICE_ENABLED.load(Ordering::Acquire);
        s.voice_pack = voice_pack().into();
        s.enabled = true;
        s.phase = "waiting".into()
    });
    let now = now_ms();
    let id = format!(
        "{}-{}-{}",
        now,
        std::process::id(),
        NEXT_ID.fetch_add(1, Ordering::Relaxed)
    );
    let evidence = if fixture {
        crate::raid_triggers::Evidence::default()
    } else {
        dir.as_deref()
            .map(crate::raid_triggers::load_evidence)
            .unwrap_or_default()
    };
    let profiles = evidence.profiles();
    let l = Live {
        recorder: timeline::Recorder::new(id, now),
        assistant: assistant::Engine::with_profiles(profiles),
        evidence,
        last_scene: Scene::Unknown,
        last_detected_id: 0,
        last_prediction_id: 0,
        start: Instant::now(),
        dir,
        last_saved: Instant::now() - Duration::from_secs(6),
        last_flushed: None,
    };
    let v = l.recorder.view();
    *live().lock().unwrap() = Some(l);
    sync_view(v, assistant::View::default());
    flush(true);
    *guard = Some(
        thread::Builder::new()
            .name("yanyun-companion".into())
            .spawn(move || supervise(fixture))
            .map_err(|e| {
                finish();
                modify(|s| s.enabled = false);
                e.to_string()
            })?,
    );
    Ok(())
}
pub fn stop() -> Result<(), String> {
    let mut worker = task().lock().map_err(|_| "Companion worker unavailable")?;
    STOP.store(true, Ordering::Release);
    if let Some(t) = worker.take() {
        t.join().map_err(|_| "Companion worker panicked")?;
    }
    modify(|s| {
        s.enabled = false;
        s.phase = "off".into();
        reset_scene(s);
        s.error = None;
    });
    Ok(())
}
fn process_name(pid: u32) -> Option<String> {
    unsafe {
        let p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if p.is_null() {
            return None;
        }
        let mut buf = [0u16; 1024];
        let mut n = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(p, 0, buf.as_mut_ptr(), &mut n);
        CloseHandle(p);
        if ok == 0 {
            return None;
        }
        let full = String::from_utf16_lossy(&buf[..n as usize]);
        full.rsplit(['\\', '/']).next().map(|s| s.to_lowercase())
    }
}
fn target(fixture: bool) -> Option<Window> {
    let w = Window::foreground().ok()?;
    let title = w.title().ok()?;
    let pid = w.process_id().ok()?;
    if fixture {
        return (title == "Yanyun Companion Fixture" && pid == std::process::id()).then_some(w);
    }
    // Exact product title or branded prefix; no arbitrary window/desktop capture, no process VM access.
    let lower = title.to_lowercase();
    let branded = lower == "where winds meet"
        || lower.starts_with("where winds meet -")
        || title == "燕云十六声"
        || title.starts_with("燕云十六声 -");
    if !branded {
        return None;
    }
    let exe = process_name(pid)?;
    let approved = exe == "wwm.exe"
        || exe == "wwmglobal.exe"
        || exe == "wwm_global.exe"
        || exe == "wherewindsmeet.exe"
        || exe == "yanyun.exe"
        || exe.starts_with("wwmclient")
        || exe.starts_with("wwm-win64");
    (approved && w.is_valid() && !unsafe { IsIconic(w.as_raw_hwnd()) != 0 }).then_some(w)
}

struct Capture {
    hwnd: usize,
    cancelled: Arc<AtomicBool>,
    fixture: bool,
    visual: vision::Tracker,
    last: Instant,
    engine: OcrEngine,
    chinese_engine: Option<OcrEngine>,
    english_engine: Option<OcrEngine>,
    visible_boss: vision::StableLabel,
    visible_dungeon: vision::StableLabel,
    game_language: Option<bool>, // true = Chinese, false = Latin/English, None = unconfirmed
    scene: Scene,
}
type CaptureError = Box<dyn std::error::Error + Send + Sync>;
fn ocr_lines(engine: &OcrEngine, pixels: &[u8], width: u32, height: u32) -> Result<String, CaptureError> {
    let buf = CryptographicBuffer::CreateFromByteArray(pixels)?;
    let bitmap = SoftwareBitmap::CreateCopyWithAlphaFromBuffer(
        &buf, BitmapPixelFormat::Bgra8, width as i32, height as i32, BitmapAlphaMode::Ignore)?;
    let result = engine.RecognizeAsync(&bitmap)?.join()?;
    let mut lines = String::new();
    for line in result.Lines()? {
        lines.push_str(&line.Text()?.to_string()); lines.push('\n');
    }
    Ok(lines)
}
/// Small 2x nearest-neighbor image for thin high-resolution Chinese HUD text.
/// Allocation is bounded by boss_name_roi; nothing is saved to disk.
fn enlarge_label(pixels:&[u8],w:u32,h:u32)->Vec<u8> {
    enlarge_label_by(pixels,w,h,2)
}
fn enlarge_label_by(pixels:&[u8],w:u32,h:u32,scale:u32)->Vec<u8>{
    let mut out=Vec::with_capacity(w as usize*h as usize*4*scale as usize*scale as usize);
    for y in 0..h as usize {
        let row=&pixels[y*w as usize*4..(y+1)*w as usize*4];
        for _ in 0..scale { for p in row.chunks_exact(4) {for _ in 0..scale {out.extend_from_slice(p);}} }
    }
    out
}
impl GraphicsCaptureApiHandler for Capture {
    type Flags = (usize, Arc<AtomicBool>, bool);
    type Error = CaptureError;
    fn new(ctx: Context<Self::Flags>) -> Result<Self, Self::Error> {
        let engine = OcrEngine::TryCreateFromUserProfileLanguages()?;
        let explicit = |tag: &str| {
            let lang = Language::CreateLanguage(&windows::core::HSTRING::from(tag)).ok()?;
            if !OcrEngine::IsLanguageSupported(&lang).ok()? { return None; }
            OcrEngine::TryCreateFromLanguage(&lang).ok()
        };
        let chinese_engine = explicit("zh-Hans").or_else(|| explicit("zh-CN"))
            .or_else(|| explicit("zh-Hant")).or_else(|| explicit("zh-TW"));
        let english_engine = explicit("en-US").or_else(|| explicit("en-GB"));
        modify(|s|s.chinese_ocr_available=chinese_engine.is_some()
            || engine.RecognizerLanguage().and_then(|l|l.LanguageTag()).map(|t|t.to_string().starts_with("zh")).unwrap_or(false));
        Ok(Self {
            hwnd: ctx.flags.0,
            cancelled: ctx.flags.1,
            fixture: ctx.flags.2,
            visual: vision::Tracker::default(),
            last: Instant::now() - Duration::from_secs(2),
            engine,
            chinese_engine,
            english_engine,
            visible_boss: vision::StableLabel::default(),
            visible_dungeon: vision::StableLabel::default(),
            game_language: None,
            scene: Scene::Unknown,
        })
    }
    fn on_frame_arrived(
        &mut self,
        frame: &mut Frame,
        _control: InternalCaptureControl,
    ) -> Result<(), Self::Error> {
        if self.cancelled.load(Ordering::Acquire)
            || STOP.load(Ordering::Acquire)
            || unsafe { GetForegroundWindow() as usize } != self.hwnd
        {
            self.visual.reset();
            self.visible_boss.reset(); self.visible_dungeon.reset();
            return Ok(());
        }
        // WGC supplies GPU textures; one vision rectangle plus at most four capped OCR rectangles are copied. No full-frame readback or queue.
        let period = if self.scene == Scene::Combat {
            Duration::from_millis(750)
        } else {
            Duration::from_millis(1200)
        };
        let since_sample = self.last.elapsed();
        if since_sample < period {
            return Ok(());
        }
        // Do not carry confirmed geometry across a long frame gap. Focus loss
        // cancels this capture instance as before.
        if since_sample >= Duration::from_millis(timeline::GAP_MS) {
            self.visual.reset();
            self.visible_boss.reset();self.visible_dungeon.reset();
        }
        self.last = Instant::now();
        let begin = Instant::now();
        let (width, height) = (frame.width(), frame.height());
        #[cfg(test)]
        let replay_picture_active = {
            let state = replay_paint().lock().unwrap();
            if let Some(state) = state.as_ref() {
                if state.size != (width, height) {
                    return Err("Picture replay WGC geometry differs from source".into());
                }
                state
                    .current_index
                    .is_some_and(|i| state.painted.contains(&i))
            } else {
                false
            }
        };
        // Read a narrow top-centre rectangle before OCR. No frame queues or full-screen readback.
        let candidate = if let Some(roi) = vision::boss_roi(width, height) {
            let mut crop = frame.buffer_crop(roi.x, roi.y, roi.x + roi.w, roi.y + roi.h)?;
            let stride = crop.row_pitch() as usize;
            self.visual
                .candidate(crop.as_raw_buffer(), stride, roi, width, height)
        } else {
            None
        };
        let confirmed = self.visual.update(candidate, width, height);
        // The actual Chinese client paints the name over the topmost 2–3% of
        // the window, *before* the bar. Read this narrow area on every sample,
        // regardless of combat geometry and profile language.
        let mut label_reading=vision::LabelReading::Absent;
        let mut name_text=String::new();
        if let Some(r)=vision::boss_name_roi(width,height) {
            let crop=frame.buffer_crop(r.x,r.y,r.x+r.w,r.y+r.h)?;
            let mut packed=Vec::new();
            let pixels=crop.as_nopadding_buffer(&mut packed);
            // Read Chinese explicitly when installed, including on an English
            // Windows profile; fall back to profile/English without installing packs.
            let (scaled,sw,sh) = if r.w<=1600 && r.h<=130 {
                (enlarge_label(pixels,r.w,r.h),r.w*2,r.h*2)
            } else {(pixels.to_vec(),r.w,r.h)};
            if let Some(engine)=self.chinese_engine.as_ref() {
                if let Ok(lines)=ocr_lines(engine,&scaled,sw,sh) {
                    label_reading=vision::boss_label(&lines,true);
                    if label_reading.name().is_some() {self.game_language=Some(vision::has_han(&lines));}
                    name_text=lines;
                }
            }
            // Exact canonical names only; a recognized Chinese title needs no
            // second OCR pass. An ambiguous label never becomes a guess.
            if label_reading==vision::LabelReading::Absent {
                let engine=self.english_engine.as_ref().unwrap_or(&self.engine);
                if let Ok(lines)=ocr_lines(engine,&scaled,sw,sh) {
                    label_reading=vision::boss_label(&lines,true);
                    if label_reading.name().is_some() {self.game_language=Some(vision::has_han(&lines));}
                    name_text.push_str(&lines);
                }
                if label_reading==vision::LabelReading::Absent {
                    // The profile language may be different from the English engine.
                    if let Ok(lines)=ocr_lines(&self.engine,pixels,r.w,r.h) {
                        label_reading=vision::boss_label(&lines,true);
                        if label_reading.name().is_some() {self.game_language=Some(vision::has_han(&lines));}
                        name_text.push_str(&lines);
                    }
                }
            }
        }
        // The broad title crop contains decorative icons and the bar. In
        // compressed footage this can obscure a tiny central title. Only
        // retry the tighter strip when a separate bar measurement confirms
        // its context, and never override an ambiguous or already known name.
        if label_reading==vision::LabelReading::Absent && confirmed.is_some() {
            if self.cancelled.load(Ordering::Acquire) || STOP.load(Ordering::Acquire) ||
                unsafe { GetForegroundWindow() as usize } != self.hwnd {return Ok(());}
            if let Some(r)=vision::boss_title_roi(width,height) {
                let crop=frame.buffer_crop(r.x,r.y,r.x+r.w,r.y+r.h)?;
                let mut packed=Vec::new();
                let pixels=crop.as_nopadding_buffer(&mut packed);
                let scale=if r.h<48 {4} else {2};
                let scaled=enlarge_label_by(pixels,r.w,r.h,scale);
                let primary=match self.game_language {
                    Some(true)=>self.chinese_engine.as_ref().unwrap_or(&self.engine),
                    _=>self.english_engine.as_ref().unwrap_or(&self.engine),
                };
                if let Ok(lines)=ocr_lines(primary,&scaled,r.w*scale,r.h*scale){
                    label_reading=vision::boss_label(&lines,false);
                    if label_reading.name().is_some(){self.game_language=Some(vision::has_han(&lines));}
                }
                if label_reading==vision::LabelReading::Absent&&self.game_language.is_none(){
                    if let Some(cn)=self.chinese_engine.as_ref(){
                        if let Ok(lines)=ocr_lines(cn,&scaled,r.w*scale,r.h*scale){
                            label_reading=vision::boss_label(&lines,true);
                            if label_reading.name().is_some(){self.game_language=Some(vision::has_han(&lines));}
                        }
                    }
                }
            }
        }
        let mut joined = String::new();
        let mut top = String::new();
        let mut timer_text = String::new();
        for (index, (x, y, r, b)) in regions(width, height).into_iter().enumerate() {
            if candidate.is_some() && index == 3 {
                continue;
            }
            let (x, y, r, b) = if candidate.is_some() && index == 2 {
                if let Some(t) = vision::timer_roi(width, height) {
                    (t.x, t.y, t.x + t.w, t.y + t.h)
                } else {
                    (x, y, r, b)
                }
            } else {
                (x, y, r, b)
            }; // real boss HUD: visual plus two targeted OCR crops
            if self.cancelled.load(Ordering::Acquire)
                || STOP.load(Ordering::Acquire)
                || unsafe { GetForegroundWindow() as usize } != self.hwnd
            {
                self.visual.reset();
                return Ok(());
            }
            let crop = frame.buffer_crop(x, y, r, b)?;
            let mut packed = Vec::new();
            let pixels = crop.as_nopadding_buffer(&mut packed);
            let preferred=match self.game_language {
                Some(true)=>self.chinese_engine.as_ref().unwrap_or(&self.engine),
                Some(false)|None=>self.english_engine.as_ref().unwrap_or(&self.engine),
            };
            let mut lines=ocr_lines(preferred,pixels,r-x,b-y)?;
            if self.game_language.is_none() && index!=3 {
                // Until game's language is known, try both on bounded top HUD
                // regions. Only a known exact dungeon or boss, not chat/player
                // text, can select the recognizer.
                if let Some(cn)=self.chinese_engine.as_ref() {
                    if let Ok(other)=ocr_lines(cn,pixels,r-x,b-y) {
                        let label=vision::visible_encounter(&other).name().is_some()
                            || (index==1&&confirmed.is_some()&&vision::boss_label(&other,true).name().is_some());
                        if label&&vision::has_han(&other) {self.game_language=Some(true);lines=other;}
                        else {lines.push_str(&other);}
                    }
                }
                if self.game_language.is_none()&&vision::visible_encounter(&lines).name().is_some()&&!vision::has_han(&lines) {
                    self.game_language=Some(false);
                }
            }
            if index == 1 {
                top = lines.clone()
            }
            if index == 2 {
                timer_text = lines.clone()
            }
            joined.push_str(&lines);
        }
        if self.cancelled.load(Ordering::Acquire)
            || STOP.load(Ordering::Acquire)
            || unsafe { GetForegroundWindow() as usize } != self.hwnd
        {
            self.visual.reset();
            self.visible_boss.reset(); self.visible_dungeon.reset();
            return Ok(());
        }
        if self.fixture {
            println!(
                "VISION_FIXTURE candidate={:?} confirmed={} OCR {:?} timer {:?}",
                candidate,
                confirmed.is_some(),
                joined,
                timer_text
            );
        }
        // Old fixture/alternative layouts put a name just below the bar. Only
        // consult that broader crop for identity when geometry confirms it.
        if label_reading==vision::LabelReading::Absent {
            let broad=vision::boss_label(&top,false);
            if confirmed.is_some() || (self.scene==Scene::Combat &&
                broad.name().is_some_and(|n|status().assistant.boss.as_deref()==Some(n))) {
                label_reading=broad;
            }
        }
        let visible_label=self.visible_boss.update_with_bar(label_reading,confirmed.is_some());
        let dungeon_label=vision::visible_encounter(&name_text).combine(vision::visible_encounter(&joined));
        let visible_dungeon=self.visible_dungeon.update(dungeon_label);
        // Boss names and mechanic titles occupy different UI regions. The
        // existing top crop can miss a later screen-centre warning (especially
        // on 4K), so scan at most two extra bounded central bands only for a
        // current known boss and only when the top held no exact cue.
        let previous_boss=status().assistant.boss;
        let cue_boss: Option<&str>=match label_reading {
            vision::LabelReading::Ambiguous=>None,
            _=>match label_reading.name().or(visible_label) {
                Some(b)=>Some(b),
                None if self.scene==Scene::Combat=>previous_boss.as_deref(),
                None=>None,
            }
        };
        let mut cue_text=top.clone();
        if let Some(boss)=cue_boss {
            if assistant::group_pack(boss).is_some() && assistant::recognize_cue(boss,&cue_text).is_none() {
                let preferred=match self.game_language {
                    Some(true)=>self.chinese_engine.as_ref().unwrap_or(&self.engine),
                    Some(false)|None=>self.english_engine.as_ref().unwrap_or(&self.engine),
                };
                for r in vision::mechanic_rois(width,height) {
                    if self.cancelled.load(Ordering::Acquire) || STOP.load(Ordering::Acquire) ||
                        unsafe { GetForegroundWindow() as usize } != self.hwnd { return Ok(()); }
                    let crop=frame.buffer_crop(r.x,r.y,r.x+r.w,r.y+r.h)?;
                    let mut packed=Vec::new();
                    let pixels=crop.as_nopadding_buffer(&mut packed);
                    if let Ok(lines)=ocr_lines(preferred,pixels,r.w,r.h) {
                        cue_text.push('\n');
                        cue_text.push_str(&lines);
                    }
                    // Once an exact cue is seen no second crop or extra OCR is
                    // needed. Never scan chat or interpret arbitrary prose.
                    if assistant::recognize_cue(boss,&cue_text).is_some() {break;}
                }
            }
        }
        let visible_action=cue_boss.and_then(|b|assistant::recognize_cue(b,&cue_text)
            .and_then(|cue|assistant::cue_action(b,cue)));
        let textual = classify(&joined);
        let mut raw = crate::scene_with_bar(textual, confirmed);
        let mut readings = if raw == Scene::Combat {
            timeline::parse_metrics(&joined)
        } else {
            vec![]
        };
        let mut context = vision::Context::default();
        let mut instant_cue = None;
        if raw == Scene::Combat && confirmed.is_some() {
            let bar = confirmed.unwrap();
            if !readings
                .iter()
                .any(|x| x.metric == timeline::Metric::BossHpTenths)
            {
                readings.insert(
                    0,
                    timeline::Reading {
                        metric: timeline::Metric::BossBarFillTenths,
                        value: bar.fill_tenths,
                    },
                );
            }
            if let Some(value) = vision::visible_timer(&timer_text) {
                readings.push(timeline::Reading {
                    metric: timeline::Metric::VisibleTimerSeconds,
                    value,
                });
            }
            context.boss = label_reading.name().map(str::to_string);
            let stable_boss = status().assistant.boss;
            instant_cue = context
                .boss
                .as_deref()
                .or(stable_boss.as_deref())
                .and_then(|b| assistant::recognize_cue(b, &cue_text));
            context.prompt = instant_cue
                .or_else(|| vision::prompt(&top))
                .map(str::to_string);
        }
        if instant_cue.is_none()
            && self.scene == Scene::Combat
            && matches!(textual, Scene::Unknown | Scene::Combat)
        {
            // A short occlusion must not silence a known, exact mechanic cue.
            // The Engine still requires a recently confirmed boss and combat.
            let stable = status().assistant.boss;
            instant_cue = stable
                .as_deref()
                .and_then(|b| assistant::recognize_cue(b, &cue_text));
            let visible = label_reading.name();
            if crate::phase_evidence(self.scene, textual, stable.as_deref(), visible, instant_cue) {
                raw = Scene::Combat;
                context.boss = visible.map(str::to_string);
                context.prompt = instant_cue.map(str::to_string);
                // A gold or locked bar is not an authorized numeric HP sample.
                // Preserve the confirmed phase but don't synthesize health.
            }
        }
        // Explicit combat labels can establish combat separately from a red bar.
        // A standalone name alone only updates the view-only target below.
        if raw==Scene::Combat && context.boss.is_none() {
            context.boss=label_reading.name().map(str::to_string);
        }
        let encounter = if raw == Scene::Combat {
            if label_reading==vision::LabelReading::Ambiguous || dungeon_label==vision::LabelReading::Ambiguous {
                vision::EncounterReading::Ambiguous
            } else {
                vision::encounter_context(&joined, &timer_text)
            }
        } else {
            vision::EncounterReading::Unknown
        };
        self.scene = observe(raw, &readings, context, instant_cue, encounter);
        #[cfg(test)]
        if replay_picture_active {
            if let Some(state) = replay_paint().lock().unwrap().as_mut() {
                // The callback started while a picture was painted. This is not
                // a claim that its pixels match that exact DWM frame index.
                state.capture_samples_during_picture += 1;
            }
        }
        modify(|s| {
            s.phase = "observing".into();
            s.visible_boss=visible_label.map(str::to_string);
            if let Some(label)=visible_label { s.last_visible_boss=Some(label.to_string()); }
            s.visible_dungeon=visible_dungeon.map(str::to_string);
            if let Some(dungeon)=visible_dungeon { s.last_visible_dungeon=Some(dungeon.to_string()); }
            s.matched_dungeon=visible_label.and_then(vision::boss_module).map(str::to_string);
            s.visible_mechanic_action=visible_action.map(str::to_string);
            s.game_ocr_language=self.game_language.map(|zh|if zh {"zh"} else {"en"}).map(str::to_string);
            s.error = None;
            s.samples = s.samples.saturating_add(1);
            s.last_sample_ms = Some(now_ms());
            s.processing_ms = Some(begin.elapsed().as_millis() as u64);
        });
        Ok(())
    }
}
type CaptureController = CaptureControl<Capture, CaptureError>;
fn begin(w: Window, fixture: bool) -> Result<(CaptureController, Arc<AtomicBool>), String> {
    let cancelled = Arc::new(AtomicBool::new(false));
    // 24H2+ supports an OS-side update throttle. Older installations use application pacing.
    let throttled=windows_capture::graphics_capture_api::GraphicsCaptureApi::is_minimum_update_interval_supported().unwrap_or(false);
    let settings = Settings::new(
        w,
        CursorCaptureSettings::WithoutCursor,
        DrawBorderSettings::Default,
        SecondaryWindowSettings::Default,
        if throttled {
            MinimumUpdateIntervalSettings::Custom(Duration::from_millis(500))
        } else {
            MinimumUpdateIntervalSettings::Default
        },
        DirtyRegionSettings::Default,
        ColorFormat::Bgra8,
        (w.as_raw_hwnd() as usize, cancelled.clone(), fixture),
    );
    Capture::start_free_threaded(settings)
        .map(|c| (c, cancelled))
        .map_err(|e| format!("窗口采集无法启动：{e}。请确认 Windows OCR 语言包与图形采集可用。"))
}

struct WinRt(bool);
impl WinRt {
    fn new() -> Self {
        Self(unsafe {
            windows::Win32::System::WinRT::RoInitialize(
                windows::Win32::System::WinRT::RO_INIT_MULTITHREADED,
            )
            .is_ok()
        })
    }
}
impl Drop for WinRt {
    fn drop(&mut self) {
        if self.0 {
            unsafe { windows::Win32::System::WinRT::RoUninitialize() }
        }
    }
}
struct LocalVoice(Option<windows::Win32::Media::Speech::ISpVoice>);
impl LocalVoice {
    fn new(fixture: bool) -> Self {
        use windows::Win32::{
            Media::Speech::{ISpVoice, SpVoice},
            System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER},
        };
        if fixture {
            return Self(None);
        }
        let voice =
            unsafe { CoCreateInstance::<_, ISpVoice>(&SpVoice, None, CLSCTX_INPROC_SERVER) }.ok();
        Self(voice)
    }
    fn speak(&self, text: &str) -> bool {
        use windows::Win32::Media::Speech::{SPF_ASYNC, SPF_IS_NOT_XML, SPF_PURGEBEFORESPEAK};
        if let Some(voice) = &self.0 {
            let words = wide(text);
            return unsafe {
                voice.Speak(
                    windows::core::PCWSTR(words.as_ptr()),
                    (SPF_ASYNC.0 | SPF_PURGEBEFORESPEAK.0 | SPF_IS_NOT_XML.0) as u32,
                    None,
                )
            }
            .is_ok();
        }
        false
    }
    fn cancel(&self) {
        stop_clip();
        let _ = self.speak("");
    }
}
// Hosted QA only: synthesize a short original spoken phrase into a temp
// WAV without needing an audio endpoint. This is not a speaker-output test.
#[cfg(test)]
fn speech_file_probe() -> Result<usize, String> {
    use windows::Win32::{
        Media::{
            Audio::WAVEFORMATEX,
            Speech::{ISpStream, ISpVoice, SpStream, SpVoice, SPFM_CREATE_ALWAYS, SPF_IS_NOT_XML},
        },
        System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER},
    };
    let path = std::env::temp_dir().join(format!(
        "Yanyun-Voice-Probe-{}-{}.wav",
        std::process::id(),
        now_ms()
    ));
    let result = (|| -> windows::core::Result<()> {
        let v: ISpVoice = unsafe { CoCreateInstance(&SpVoice, None, CLSCTX_INPROC_SERVER) }?;
        let stream: ISpStream = unsafe { CoCreateInstance(&SpStream, None, CLSCTX_INPROC_SERVER) }?;
        let name = wide(&path.to_string_lossy());
        let guid = windows::core::GUID::from_u128(0xc31adbae_527f_4ff5_a230_f62bb61ff70c);
        let fmt = WAVEFORMATEX {
            wFormatTag: 1,
            nChannels: 1,
            nSamplesPerSec: 22050,
            nAvgBytesPerSec: 44100,
            nBlockAlign: 2,
            wBitsPerSample: 16,
            cbSize: 0,
        };
        unsafe {
            stream.BindToFile(
                windows::core::PCWSTR(name.as_ptr()),
                SPFM_CREATE_ALWAYS,
                Some(&guid),
                Some(&fmt),
                0,
            )?;
            v.SetOutput(&stream, false)?;
            v.SetVolume(100)?;
            let words = wide("Mechanic warning. Move to safety.");
            v.Speak(
                windows::core::PCWSTR(words.as_ptr()),
                SPF_IS_NOT_XML.0 as u32,
                None,
            )?;
            stream.Close()?;
        }
        Ok(())
    })();
    let out = if let Err(e) = result {
        Err(e.to_string())
    } else {
        std::fs::read(&path)
            .map_err(|e| e.to_string())
            .and_then(|bytes| {
                if bytes.len() < 512 || &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WAVE" {
                    return Err("Missing WAV data".into());
                }
                let mut cursor = 12usize;
                while cursor + 8 <= bytes.len() {
                    let n = u32::from_le_bytes(bytes[cursor + 4..cursor + 8].try_into().unwrap())
                        as usize;
                    let start = cursor + 8;
                    let Some(end) = start.checked_add(n) else {
                        break;
                    };
                    if end > bytes.len() {
                        break;
                    }
                    if &bytes[cursor..cursor + 4] == b"data" {
                        let audible = bytes[start..end]
                            .chunks_exact(2)
                            .filter(|s| i16::from_le_bytes([s[0], s[1]]).unsigned_abs() > 50)
                            .count();
                        return if audible > 100 {
                            Ok(n)
                        } else {
                            Err("Silent synthesized data".into())
                        };
                    }
                    cursor = end + (n % 2);
                }
                Err("No PCM data chunk".into())
            })
    };
    let _ = std::fs::remove_file(path);
    out
}
// The same layout is used to size and paint the native click-through window.
// Logical pixels scale with the owning game window DPI.
const GUIDE_HEADER: i32 = 25;
const GUIDE_ROW: i32 = 44;
fn hud_main_height(s: &Status, now: u64) -> i32 {
    if s.phase == "observing" && s.assistant.active &&
        s.last_sample_ms.is_some_and(|t| now.saturating_sub(t) < 5000) {
        146 + if s.assistant.warning.is_some() { 32 } else { 0 }
            + s.assistant.timers.len().min(3) as i32 * 26
            + if s.assistant.next_phase_hint.is_some() { 26 } else { 0 }
    } else { 88 }
}
fn hud_height(s: &Status, now: u64) -> i32 {
    hud_main_height(s, now) +
        crate::quick_guide::rows(s, now).map_or(0, |rows| GUIDE_HEADER + rows.len() as i32 * GUIDE_ROW) +
        if s.group_reminder.is_some() { 30 } else { 0 }
}
const HUD_TITLE: &str = "Yanyun Companion HUD";
const HUD_CLASS: &str = "YanyunCompanionHudV1";
unsafe extern "system" fn hud_proc(hwnd: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match msg {
        WM_MOUSEACTIVATE => MA_NOACTIVATE as isize,
        WM_NCHITTEST => HTTRANSPARENT as isize,
        WM_PAINT => {
            let mut ps: PAINTSTRUCT = std::mem::zeroed();
            let dc = BeginPaint(hwnd, &mut ps);
            let mut rect: RECT = std::mem::zeroed();
            GetClientRect(hwnd, &mut rect);
            let brush = CreateSolidBrush(0x201A16);
            FillRect(dc, &rect, brush);
            DeleteObject(brush);
            SetBkMode(dc, TRANSPARENT as i32);
            SetTextColor(dc, 0xDFD7B8);
            let dpi = GetDpiForWindow(hwnd).max(96);
            let font = CreateFontW(
                -((17 * dpi / 96) as i32),
                0,
                0,
                0,
                500,
                0,
                0,
                0,
                DEFAULT_CHARSET as u32,
                0,
                0,
                0,
                0,
                wide("Microsoft YaHei UI").as_ptr(),
            );
            let prev = SelectObject(dc, font);
            let pad = (10 * dpi / 96) as i32;
            rect.left += pad;
            rect.top += pad;
            rect.right -= pad;
            let s = status();
            let paint_now = now_ms();
            let line = if s.phase == "observing"
                && s.last_sample_ms
                    .is_some_and(|t| paint_now.saturating_sub(t) < 5000)
            {
                {
                    let metrics = s
                        .readings
                        .iter()
                        .take(2)
                        .map(|r| match r.metric {
                            timeline::Metric::BossBarFillTenths => {
                                format!("血条 ≈{:.1}%", r.value as f64 / 10.0)
                            }
                            timeline::Metric::VisibleTimerSeconds => {
                                format!("画面 {}:{:02}", r.value / 60, r.value % 60)
                            }
                            timeline::Metric::BossHpTenths => {
                                format!("HP {:.1}%", r.value as f64 / 10.0)
                            }
                            timeline::Metric::VisibleDamageTotal => format!("总伤害 {}", r.value),
                            timeline::Metric::BattleClockSeconds => {
                                format!("计时 {}:{:02}", r.value / 60, r.value % 60)
                            }
                        })
                        .collect::<Vec<_>>()
                        .join(" · ");
                    format!(
                        "燕云 Companion  ·  {}\n{}{}",
                        s.visible_boss.as_deref().or(s.boss_name.as_deref()).map(vision::boss_display).unwrap_or(&s.label),
                        if let Some(dungeon)=s.visible_dungeon.as_deref() {
                            format!("可见副本：{}{}",vision::encounter_display(dungeon),if metrics.is_empty(){String::new()}else{format!(" · {metrics}")})
                        } else if let Some(dungeon)=s.matched_dungeon.as_deref() {
                            format!("对应攻略：{}{}",vision::encounter_display(dungeon),if metrics.is_empty(){String::new()}else{format!(" · {metrics}")})
                        } else if metrics.is_empty() { s.hint.clone() } else { metrics },
                        s.visible_mechanic_action.as_ref().or(s.mechanic_prompt.as_ref())
                            .map(|p| format!("\n机制：{p}"))
                            .unwrap_or_default()
                    )
                }
            } else if s.phase == "error" {
                "燕云 Companion\n采集不可用 · 查看设置".into()
            } else {
                "燕云 Companion\n等待画面识别…".into()
            };
            let mut text = wide(&line);
            DrawTextW(
                dc,
                text.as_mut_ptr(),
                -1,
                &mut rect,
                DT_LEFT | DT_TOP | DT_WORDBREAK | DT_NOPREFIX,
            );
            if s.phase == "observing"
                && s.assistant.active
                && s.last_sample_ms
                    .is_some_and(|t| paint_now.saturating_sub(t) < 5000)
            {
                let scale = dpi as i32;
                let unit = |v: i32| v * scale / 96;
                let mut y = rect.top + unit(70);
                let heading = format!(
                    "机制助手 · {:02}:{:02}{}",
                    s.assistant.observed_seconds / 60,
                    s.assistant.observed_seconds % 60,
                    s.assistant
                        .phase
                        .as_ref()
                        .map(|p| format!(" · {}", p))
                        .unwrap_or_default()
                );
                let mut text = wide(&heading);
                let mut row = RECT {
                    left: rect.left,
                    top: y,
                    right: rect.right,
                    bottom: y + unit(23),
                };
                SetTextColor(dc, 0x8FD4FF);
                DrawTextW(
                    dc,
                    text.as_mut_ptr(),
                    -1,
                    &mut row,
                    DT_LEFT | DT_TOP | DT_SINGLELINE | DT_NOPREFIX,
                );
                y += unit(24);
                if let Some(warning) = s.assistant.warning.as_ref() {
                    let fill = CreateSolidBrush(if warning.estimated {
                        0x3C514F
                    } else {
                        0x285C9A
                    });
                    let bar = RECT {
                        left: rect.left,
                        top: y,
                        right: rect.right,
                        bottom: y + unit(28),
                    };
                    FillRect(dc, &bar, fill);
                    DeleteObject(fill);
                    let mut label = wide(&format!(
                        "{} {}",
                        if warning.estimated { "≈" } else { "!" },
                        warning.text
                    ));
                    let mut wr = RECT {
                        left: rect.left + unit(5),
                        top: y + unit(4),
                        right: rect.right - unit(3),
                        bottom: y + unit(28),
                    };
                    SetTextColor(dc, 0xFFFFFF);
                    DrawTextW(
                        dc,
                        label.as_mut_ptr(),
                        -1,
                        &mut wr,
                        DT_LEFT | DT_TOP | DT_SINGLELINE | DT_NOPREFIX | DT_END_ELLIPSIS,
                    );
                    y += unit(32);
                }
                for timer in s.assistant.timers.iter().take(3) {
                    let bar = RECT {
                        left: rect.left,
                        top: y,
                        right: rect.right,
                        bottom: y + unit(23),
                    };
                    let background = CreateSolidBrush(0x3D3330);
                    FillRect(dc, &bar, background);
                    DeleteObject(background);
                    let progress = RECT {
                        right: bar.left
                            + ((bar.right - bar.left).max(0) as u64 * timer.remaining_permille
                                / 1000) as i32,
                        ..bar
                    };
                    let brush = CreateSolidBrush(0x935738);
                    FillRect(dc, &progress, brush);
                    DeleteObject(brush);
                    let label_text = if let Some((hp, th)) = timer.health {
                        format!(
                            "≈ HP {:.1}%→{:.1}% · {}",
                            hp as f64 / 10.0,
                            th as f64 / 10.0,
                            timer.cue
                        )
                    } else {
                        format!("≈ {} · {}s", timer.cue, timer.remaining_seconds)
                    };
                    let mut label = wide(&label_text);
                    let mut tr = RECT {
                        left: bar.left + unit(4),
                        top: bar.top + unit(2),
                        right: bar.right - unit(3),
                        bottom: bar.bottom,
                    };
                    SetTextColor(dc, 0xFFFFFF);
                    DrawTextW(
                        dc,
                        label.as_mut_ptr(),
                        -1,
                        &mut tr,
                        DT_LEFT | DT_TOP | DT_SINGLELINE | DT_NOPREFIX | DT_END_ELLIPSIS,
                    );
                    y += unit(26);
                }
                if let Some(hint) = s.assistant.next_phase_hint.as_ref() {
                    let mut line = wide(hint);
                    let mut rr = RECT {
                        left: rect.left,
                        top: y,
                        right: rect.right,
                        bottom: y + unit(26),
                    };
                    SetTextColor(dc, 0xE2D69E);
                    DrawTextW(
                        dc,
                        line.as_mut_ptr(),
                        -1,
                        &mut rr,
                        DT_LEFT | DT_TOP | DT_SINGLELINE | DT_NOPREFIX | DT_END_ELLIPSIS,
                    );
                    y += unit(26);
                }
                if s.assistant.warning.is_none() && s.assistant.timers.is_empty() {
                    let mut line = wide("等待有效机制 · 血量/时间估算依赖历史");
                    let mut rr = RECT {
                        left: rect.left,
                        top: y,
                        right: rect.right,
                        bottom: y + unit(26),
                    };
                    SetTextColor(dc, 0xB9B9B9);
                    DrawTextW(
                        dc,
                        line.as_mut_ptr(),
                        -1,
                        &mut rr,
                        DT_LEFT | DT_TOP | DT_SINGLELINE | DT_NOPREFIX | DT_END_ELLIPSIS,
                    );
                }
            }
            if let Some(rows) = crate::quick_guide::rows(&s, paint_now) {
                let unit = |v: i32| v * dpi as i32 / 96;
                let mut y = unit(hud_main_height(&s, paint_now));
                let mut heading = wide("副本速查 · 按游戏提示执行");
                let mut header = RECT {left: rect.left, top: y, right: rect.right, bottom: y + unit(GUIDE_HEADER)};
                SetTextColor(dc, 0x8FD4FF);
                DrawTextW(dc, heading.as_mut_ptr(), -1, &mut header,
                    DT_LEFT | DT_TOP | DT_SINGLELINE | DT_NOPREFIX);
                y += unit(GUIDE_HEADER);
                for row in rows {
                    let mut label = wide(row);
                    let mut block = RECT {left: rect.left, top: y, right: rect.right, bottom: y + unit(GUIDE_ROW)};
                    SetTextColor(dc, 0xE7E7E7);
                    DrawTextW(dc, label.as_mut_ptr(), -1, &mut block,
                        DT_LEFT | DT_TOP | DT_WORDBREAK | DT_NOPREFIX | DT_END_ELLIPSIS);
                    y += unit(GUIDE_ROW);
                }
            }
            if let Some(group)=s.group_reminder.as_ref() {
                let scale=dpi as i32;
                let row=RECT{left:rect.left,top:rect.bottom-(28*scale/96),right:rect.right,bottom:rect.bottom-2};
                let bg=CreateSolidBrush(if group.soon{0x285C9A}else{0x3D3330});
                FillRect(dc,&row,bg);DeleteObject(bg);
                let text=if group.due {format!("双十计划已到 · {}",group.title)}
                    else{format!("双十计划 · {} 分钟 · {}",group.minutes_until,group.title)};
                let mut label=wide(&text);
                let mut tr=RECT{left:row.left+4,top:row.top+2,..row};
                SetTextColor(dc,0xFFFFFF);
                DrawTextW(dc,label.as_mut_ptr(),-1,&mut tr,DT_LEFT|DT_TOP|DT_SINGLELINE|DT_NOPREFIX|DT_END_ELLIPSIS);
            }
            #[cfg(test)]
            trace_replay_hud(&s, paint_now);
            SelectObject(dc, prev);
            DeleteObject(font);
            EndPaint(hwnd, &ps);
            0
        }
        _ => DefWindowProcW(hwnd, msg, w, l),
    }
}
fn create_hud() -> Option<HWND> {
    unsafe {
        let class = wide(HUD_CLASS);
        let title = wide(HUD_TITLE);
        let instance = GetModuleHandleW(null());
        let mut wc: WNDCLASSW = std::mem::zeroed();
        wc.lpfnWndProc = Some(hud_proc);
        wc.hInstance = instance;
        wc.lpszClassName = class.as_ptr();
        RegisterClassW(&wc);
        let hwnd = CreateWindowExW(
            WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST,
            class.as_ptr(),
            title.as_ptr(),
            WS_POPUP,
            0,
            0,
            330,
            66,
            null_mut(),
            null_mut(),
            instance,
            null(),
        );
        if hwnd.is_null() {
            None
        } else {
            SetLayeredWindowAttributes(hwnd, 0, 225, LWA_ALPHA);
            Some(hwnd)
        }
    }
}
fn pump() -> u8 {
    let mut actions=0;
    unsafe {
        let mut m: MSG = std::mem::zeroed();
        while PeekMessageW(&mut m, null_mut(), 0, 0, PM_REMOVE) != 0 {
            if m.message==WM_HOTKEY && m.hwnd.is_null() {
                actions ^= crate::hotkeys::action(m.wParam);
            } else {
                TranslateMessage(&m);
                DispatchMessageW(&m);
            }
        }
    }
    actions
}
fn place_hud(hwnd: HWND, target: Window, assistant_height: i32) {
    unsafe {
        let mut rect: RECT = std::mem::zeroed();
        if GetWindowRect(target.as_raw_hwnd(), &mut rect) == 0 {
            return;
        }
        let dpi = GetDpiForWindow(target.as_raw_hwnd()).max(96);
        let w = (360 * dpi / 96) as i32;
        let h = (assistant_height as u32 * dpi / 96) as i32;
        SetWindowPos(
            hwnd,
            HWND_TOPMOST,
            (rect.right - w - 16).max(rect.left),
            rect.top + 48,
            w,
            h,
            SWP_NOACTIVATE | SWP_SHOWWINDOW,
        );
    }
}
fn retire(control: CaptureController, cancelled: Arc<AtomicBool>) -> thread::JoinHandle<()> {
    // The supervisor is the only owner of shutdown; no callback posts a competing stop. Do not block the HUD/message pump while teardown is in progress.
    cancelled.store(true, Ordering::Release);
    PENDING_STOP.store(true, Ordering::Release);
    thread::spawn(move || {
        let _ = if control.is_finished() {
            control.wait()
        } else {
            control.stop()
        };
        PENDING_STOP.store(false, Ordering::Release);
    })
}
fn supervise(fixture: bool) {
    // Initialize WinRT on this supervisor as well as the capture library’s internal worker.
    let _rt = WinRt::new();
    let voice = LocalVoice::new(fixture);
    modify(|s| s.voice_available = voice_pack() == "english" && voice.0.is_some());
    let mut previous_pack = voice_pack();
    let mut last_speech_id = 0;
    let mut voice_active = false;
    let mut voice_boss: Option<String> = None;
    let Some(hud) = create_hud() else {
        error("无法创建原生悬浮窗");
        finish();
        modify(|s| s.enabled = false);
        return;
    };
    let mut session: Option<(Window, CaptureController, Arc<AtomicBool>)> = None;
    let mut retiring: Option<(thread::JoinHandle<()>, Instant)> = None;
    let mut attempted: Option<Window> = None;
    let mut last_label = String::new();
    let mut last_rect: Option<(i32, i32, i32, i32, i32)> = None;
    let mut hotkeys=crate::hotkeys::NativeHotkeys::default();
    let mut controls=crate::hotkeys::ControlState{hud_visible:true,voice_enabled:VOICE_ENABLED.load(Ordering::Acquire)};
    let mut reported_hotkeys=0;
    while !STOP.load(Ordering::Acquire) {
        let actions=pump();
        if record_tick() {
            phase("stale");
        }
        flush(false);
        let current = target(fixture);
        // Only the verified foreground game window owns these shortcuts. No
        // global keyboard hooks, injection, or simulated game key presses.
        controls.voice_enabled=VOICE_ENABLED.load(Ordering::Acquire);
        let before=controls;
        controls.apply(actions,hotkeys.registered(),current.is_some()&&!fixture);
        let registered=hotkeys.sync(current.is_some()&&!fixture);
        if before.voice_enabled!=controls.voice_enabled{set_voice_enabled(controls.voice_enabled);}
        if before.hud_visible!=controls.hud_visible{
            last_rect=None;
            if !controls.hud_visible{unsafe{ShowWindow(hud,SW_HIDE)};}
            modify(|s|s.hud_visible=controls.hud_visible);
        }
        if registered!=reported_hotkeys{
            reported_hotkeys=registered;
            modify(|s|{s.hud_hotkey_available=registered&crate::hotkeys::HUD_BIT!=0;s.voice_hotkey_available=registered&crate::hotkeys::VOICE_BIT!=0;});
        }
        if retiring.as_ref().is_some_and(|(j, _)| j.is_finished()) {
            let (j, _) = retiring.take().unwrap();
            let _ = j.join();
        }
        if let Some((w, c, _)) = session.as_ref() {
            if Some(*w) != current || c.is_finished() {
                let (w, control, cancelled) = session.take().unwrap();
                cancelled.store(true, Ordering::Release);
                if Some(w) == current {
                    error("画面采集已停止；切回游戏或重新启用 Companion。");
                } else {
                    record_pause(timeline::Reason::FocusLost);
                    phase("waiting");
                }
                retiring = Some((retire(control, cancelled), Instant::now()));
            }
        }
        if retiring
            .as_ref()
            .is_some_and(|(_, t)| t.elapsed() > Duration::from_secs(4))
            && current.is_some()
            && status().phase != "error"
        {
            error("上一轮窗口采集仍在退出；暂停至退出完成。");
        }
        if current.is_none() {
            if voice_active {
                voice.cancel();
                voice_active = false;
            }
            attempted = None;
            unsafe { ShowWindow(hud, SW_HIDE) };
            last_rect = None;
        }
        if let Some(w) = current {
            if session.is_none() && retiring.is_none() && attempted != Some(w) {
                attempted = Some(w);
                phase("connecting");
                match begin(w, fixture) {
                    Ok((c, cancelled)) => session = Some((w, c, cancelled)),
                    Err(e) => error(&e),
                }
            }
            refresh_assistant();
            let s = status();
            let assistant_height = hud_height(&s, now_ms());
            let mut rect: RECT = unsafe { std::mem::zeroed() };
            unsafe { GetWindowRect(w.as_raw_hwnd(), &mut rect) };
            let bounds = (
                rect.left,
                rect.top,
                rect.right,
                rect.bottom,
                assistant_height,
            );
            if controls.hud_visible && last_rect != Some(bounds) {
                place_hud(hud, w, assistant_height);
                last_rect = Some(bounds);
            }
            // Suppress all stale speech on focus/phase change, boss switch and mute.
            if previous_pack != voice_pack() {
                if voice_active {
                    voice.cancel();
                    voice_active = false;
                }
                if let Some(speech) = s.assistant.speech.as_ref() {
                    last_speech_id = last_speech_id.max(speech.id);
                }
                previous_pack = voice_pack();
            }
            if voice_boss != s.assistant.boss {
                if voice_active {
                    voice.cancel();
                    voice_active = false;
                }
                voice_boss = s.assistant.boss.clone();
            }
            let may_speak = s.voice_enabled
                && s.phase == "observing"
                && s.assistant.active
                && s.last_sample_ms
                    .is_some_and(|t| now_ms().saturating_sub(t) < 5000);
            if !may_speak {
                if voice_active {
                    voice.cancel();
                    voice_active = false;
                }
                if let Some(speech) = s.assistant.speech.as_ref() {
                    last_speech_id = last_speech_id.max(speech.id);
                }
            } else if let Some(speech) = s.assistant.speech.as_ref() {
                if speech.id > last_speech_id {
                    voice_active = if fixture {
                        false
                    } else if voice_pack() != "english" {
                        play_clip(speech.clip, voice_pack() == "energetic")
                    } else {
                        voice.speak(&speech.text)
                    };
                    modify(|s| s.voice_available = voice_active);
                    last_speech_id = speech.id;
                }
            }
            let fresh = s
                .last_sample_ms
                .is_some_and(|t| now_ms().saturating_sub(t) < 5000);
            let key = format!(
                "{}:{}:{}:{:?}:{:?}:{:?}:{:?}:{:?}:{}",
                s.phase,
                s.label,
                fresh,
                s.readings,
                (&s.boss_name,&s.visible_boss,&s.visible_dungeon,&s.matched_dungeon),
                (&s.mechanic_prompt,&s.visible_mechanic_action),
                (&s.assistant.warning, &s.assistant.phase, &s.group_reminder),
                s.assistant.timers,
                s.assistant.observed_seconds
            );
            if key != last_label {
                unsafe { InvalidateRect(hud, null(), 0) };
                last_label = key;
            }
        } else if status().phase != "waiting" {
            phase("waiting")
        }
        thread::sleep(Duration::from_millis(200));
    }
    hotkeys.sync(false);
    voice.cancel();
    modify(|s| {s.voice_available = false;s.hud_hotkey_available=false;s.voice_hotkey_available=false;});
    if let Some((_, c, cancelled)) = session.take() {
        retiring = Some((retire(c, cancelled), Instant::now()));
    }
    // Allow Win32 callbacks to settle, but never hang on a driver during app shutdown.
    if let Some((j, _)) = retiring.take() {
        let start = Instant::now();
        while !j.is_finished() && start.elapsed() < Duration::from_secs(5) {
            pump();
            thread::sleep(Duration::from_millis(50));
        }
        if j.is_finished() {
            let _ = j.join();
        }
    }

    unsafe {
        DestroyWindow(hud);
    };
    finish();
    modify(|s| {
        s.enabled = false;
        s.phase = "off".into();
        reset_scene(s);
        s.error = None;
    });
}

// Real-picture replay is test-only. The installed binary cannot request it,
// and it still uses the existing same-process fixture target checks.
#[cfg(test)]
struct ReplayPaint {
    size: (u32, u32),
    pixels: Option<Vec<u8>>,
    current_index: Option<usize>,
    painted: std::collections::BTreeSet<usize>,
    paint_error: bool,
    capture_samples_during_picture: u64,
    source_started: Option<Instant>,
    hud_trace: Vec<serde_json::Value>,
    hud_trace_truncated: bool,
}
#[cfg(test)]
static REPLAY_PAINT: OnceLock<Mutex<Option<ReplayPaint>>> = OnceLock::new();
#[cfg(test)]
fn replay_paint() -> &'static Mutex<Option<ReplayPaint>> {
    REPLAY_PAINT.get_or_init(|| Mutex::new(None))
}
#[cfg(test)]
fn trace_replay_hud(s:&Status, paint_now:u64){
    let mut lock=replay_paint().lock().unwrap();
    let Some(p)=lock.as_mut() else{return;};
    let Some(started)=p.source_started else{return;};
    let fresh=s.phase=="observing" && s.last_sample_ms.is_some_and(|t|paint_now.saturating_sub(t)<5000);
    let rows=crate::quick_guide::rows(s,paint_now);
    let boss=if fresh{s.visible_boss.as_deref().or(s.assistant.boss.as_deref()).or(s.boss_name.as_deref())}else{None};
    let painted_warning=s.assistant.warning.as_ref().filter(|_|fresh&&s.assistant.active);
    let warning=painted_warning.filter(|w|!w.estimated&&w.source=="visible");
    let prediction=painted_warning.filter(|w|w.estimated||w.source!="visible");
    let payload=serde_json::json!({
        "boss":boss,"guide_rows":rows.map_or(0,|r|r.len()),
        "guide_text":rows,
        "visible_action":if fresh{s.visible_mechanic_action.as_deref()}else{None},
        "warning_cue":warning.map(|w|&w.cue),"warning_action":warning.map(|w|&w.text),
        "prediction_cue":prediction.map(|w|&w.cue),"prediction_action":prediction.map(|w|&w.text),
        "prediction_source":prediction.map(|w|&w.source),"prediction_estimated":prediction.map(|w|w.estimated)
    });
    if p.hud_trace.last().is_some_and(|last|last["state"]==payload){return;}
    if p.hud_trace.len()>=4096 {p.hud_trace_truncated=true;return;}
    p.hud_trace.push(serde_json::json!({"at_ms":started.elapsed().as_millis() as u64,
        "source_frame_index":p.current_index,"state":payload}));
}
#[cfg(test)]
unsafe fn paint_replay(hwnd: HWND, dc: HDC) -> bool {
    let mut lock = replay_paint().lock().unwrap();
    let Some(data) = lock.as_mut() else {
        return false;
    };
    let (width, height) = data.size;
    let mut client: RECT = std::mem::zeroed();
    GetClientRect(hwnd, &mut client);
    // Blank frame for gaps; never stretch or silently hold the preceding frame.
    let black = CreateSolidBrush(0);
    FillRect(dc, &client, black);
    DeleteObject(black);
    if let Some(bytes) = &data.pixels {
        let mut bmi: BITMAPINFO = std::mem::zeroed();
        bmi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        bmi.bmiHeader.biWidth = width as i32;
        bmi.bmiHeader.biHeight = -(height as i32); // top-down BGRA
        bmi.bmiHeader.biPlanes = 1;
        bmi.bmiHeader.biBitCount = 32;
        bmi.bmiHeader.biCompression = BI_RGB;
        let lines = SetDIBitsToDevice(
            dc,
            0,
            0,
            width,
            height,
            0,
            0,
            0,
            height,
            bytes.as_ptr().cast(),
            &bmi,
            DIB_RGB_COLORS,
        );
        if lines != height as i32 {
            data.paint_error = true;
        } else if let Some(index) = data.current_index {
            data.painted.insert(index);
        }
    } else {
        // A 2x2 marker outside all recognition ROIs lets WGC see fresh blank
        // frames during preroll and gaps without fabricating game pixels.
        let color = if FIXTURE_PAINT.fetch_xor(true, Ordering::Relaxed) {
            0x222222
        } else {
            0x444444
        };
        let brush = CreateSolidBrush(color);
        let corner = RECT {
            left: client.right - 2,
            top: client.bottom - 2,
            right: client.right,
            bottom: client.bottom,
        };
        FillRect(dc, &corner, brush);
        DeleteObject(brush);
    }
    true
}

// Native fixture runs only in this process and targets a window we create ourselves. Never uses the real game.
static FIXTURE_PAINT: AtomicBool = AtomicBool::new(false);
static FIXTURE_STAGE: AtomicU64 = AtomicU64::new(0);
unsafe extern "system" fn fixture_proc(hwnd: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    if msg == WM_PAINT {
        let mut ps: PAINTSTRUCT = std::mem::zeroed();
        let dc = BeginPaint(hwnd, &mut ps);
        #[cfg(test)]
        if paint_replay(hwnd, dc) {
            EndPaint(hwnd, &ps);
            return 0;
        }
        let mut r: RECT = std::mem::zeroed();
        GetClientRect(hwnd, &mut r);
        let stage = FIXTURE_STAGE.load(Ordering::Relaxed);
        let bg = CreateSolidBrush(if stage == 0 {
            0xFFFFFF
        } else if stage >= 3 {
            0x2D2D5F
        } else {
            0x696969
        });
        FillRect(dc, &r, bg);
        DeleteObject(bg);
        SetTextColor(dc, if stage == 0 { 0 } else { 0xFFFFFF });
        SetBkMode(dc, TRANSPARENT as i32);
        let font = CreateFontW(
            -28,
            0,
            0,
            0,
            700,
            0,
            0,
            0,
            DEFAULT_CHARSET as u32,
            0,
            0,
            0,
            0,
            wide("Arial").as_ptr(),
        );
        let prev = SelectObject(dc, font);
        if stage == 0 {
            let mut label = wide("GEAR ATTRIBUTES");
            let mut t = RECT {
                left: 25,
                top: 20,
                right: 400,
                bottom: 90,
            };
            DrawTextW(
                dc,
                label.as_mut_ptr(),
                -1,
                &mut t,
                DT_LEFT | DT_TOP | DT_SINGLELINE,
            );
        } else if stage == 7 || stage == 8 {
            // Disposable borderless pre-pull fixture: top-edge text, no HP bar
            // or combat labels. Use Chinese only if system recognizer exists.
            let f=CreateFontW(-21,0,0,0,500,0,0,0,DEFAULT_CHARSET as u32,0,0,0,0,
                wide(if stage==7 {"Arial"} else {"Microsoft YaHei UI"}).as_ptr());
            let old=SelectObject(dc,f);
            let mut name=wide(if stage==7 {"Wayfarer"} else {"柏楚玉"});
            let mut tr=RECT{left:r.right/3,top:5,right:r.right*2/3,bottom:32};
            DrawTextW(dc,name.as_mut_ptr(),-1,&mut tr,DT_CENTER|DT_TOP|DT_SINGLELINE);
            SelectObject(dc,old);DeleteObject(f);
        } else {
            // Game-shaped synthetic UI: no labelled HP or percentage. Actual red fill on dark track.
            let width = r.right - r.left;
            let left = width * 325 / 1000;
            let bw = width * 365 / 1000;
            let bar = RECT {
                left,
                top: 12,
                right: left + bw,
                bottom: 21,
            };
            if stage < 3 {
                let track = CreateSolidBrush(0x333335);
                FillRect(dc, &bar, track);
                DeleteObject(track);
            }
            if stage != 4 {
                // Stage 3/5: dark red track merges with the background.
                // Stage 4: entirely absent red fill, exactly one sampled miss.
                let percent = match stage {
                    1 => 75,
                    2 => 50,
                    3 => 8,
                    _ => 35,
                };
                let fill = RECT {
                    left,
                    top: 12,
                    right: left + bw * percent / 100,
                    bottom: 21,
                };
                let red = CreateSolidBrush(0x6469BF);
                FillRect(dc, &fill, red);
                DeleteObject(red);
            }
            let mut name = wide("Sleeping Daoist");
            let mut name_rect = RECT {
                left: width / 3,
                top: 28,
                right: width * 2 / 3,
                bottom: 65,
            };
            DrawTextW(
                dc,
                name.as_mut_ptr(),
                -1,
                &mut name_rect,
                DT_CENTER | DT_TOP | DT_SINGLELINE,
            );
            let mut mechanic = wide("Illusion Donkey");
            let mut prompt_rect = RECT {
                left: width / 3,
                top: (r.bottom / 3).max(180),
                right: width * 2 / 3,
                bottom: (r.bottom / 3).max(180) + 42,
            };
            DrawTextW(
                dc,
                mechanic.as_mut_ptr(),
                -1,
                &mut prompt_rect,
                DT_CENTER | DT_TOP | DT_SINGLELINE,
            );
            let mut clock = wide("57:51");
            let mut timer_rect = RECT {
                left: width * 78 / 100,
                top: 25,
                right: width * 95 / 100,
                bottom: 65,
            };
            DrawTextW(
                dc,
                clock.as_mut_ptr(),
                -1,
                &mut timer_rect,
                DT_RIGHT | DT_TOP | DT_SINGLELINE,
            );
        }
        let color = if FIXTURE_PAINT.fetch_xor(true, Ordering::Relaxed) {
            0x444444
        } else {
            0xCCCCCC
        };
        let block = CreateSolidBrush(color);
        let corner = RECT {
            left: r.right - 20,
            top: r.bottom - 20,
            right: r.right,
            bottom: r.bottom,
        };
        FillRect(dc, &corner, block);
        DeleteObject(block);
        SelectObject(dc, prev);
        DeleteObject(font);
        EndPaint(hwnd, &ps);
        0
    } else {
        DefWindowProcW(hwnd, msg, w, l)
    }
}
pub fn smoke() -> Result<(), String> {
    if std::env::var("GITHUB_ACTIONS").as_deref() != Ok("true")
        || std::env::var("RUNNER_ENVIRONMENT").as_deref() != Ok("github-hosted")
    {
        return Err("Fixture requires disposable hosted runner".into());
    }
    let hwnd = unsafe {
        let name = wide("YanyunCompanionFixtureV1");
        let title = wide("Yanyun Companion Fixture");
        let instance = GetModuleHandleW(null());
        let mut wc: WNDCLASSW = std::mem::zeroed();
        wc.lpfnWndProc = Some(fixture_proc);
        wc.hInstance = instance;
        wc.lpszClassName = name.as_ptr();
        RegisterClassW(&wc);
        CreateWindowExW(
            0,
            name.as_ptr(),
            title.as_ptr(),
            WS_OVERLAPPEDWINDOW | WS_VISIBLE,
            20,
            20,
            900,
            650,
            null_mut(),
            null_mut(),
            instance,
            null(),
        )
    };
    if hwnd.is_null() {
        return Err("fixture window creation failed".into());
    }
    unsafe {
        ShowWindow(hwnd, SW_SHOW);
        SetForegroundWindow(hwnd);
        UpdateWindow(hwnd);
    }
    let dir = std::env::temp_dir().join(format!(
        "Yanyun-Timeline-Gui-{}-{}",
        std::process::id(),
        now_ms()
    ));
    FIXTURE_STAGE.store(0, Ordering::Relaxed);
    start_inner(true, Some(dir.clone()))?;
    let started = Instant::now();
    let mut seen_hud = false;
    let mut lost = 0;
    let mut stage = 0;
    let mut miss_after_sample = 0;
    let mut recovered_without_split = false;
    let mut assistant_warning_seen = false;
    while started.elapsed() < Duration::from_secs(60) {
        unsafe { InvalidateRect(hwnd, null(), 0) };
        pump();
        let s = status();
        if !assistant_warning_seen
            && s.assistant
                .warning
                .as_ref()
                .is_some_and(|w| w.cue == "Illusion Donkey" && !w.estimated)
        {
            assistant_warning_seen = true;
            println!(
                "DBM_GUI observed_warning cue=Illusion Donkey speech_queued={}",
                s.assistant
                    .speech
                    .as_ref()
                    .is_some_and(|x| x.clip == voices::Clip::Mechanic)
            );
        }
        let hud = unsafe { FindWindowW(wide(HUD_CLASS).as_ptr(), wide(HUD_TITLE).as_ptr()) };
        if !hud.is_null() && unsafe { IsWindowVisible(hud) } != 0 {
            seen_hud = true;
            let flags = unsafe { GetWindowLongPtrW(hud, GWL_EXSTYLE) } as u32;
            if flags & (WS_EX_NOACTIVATE | WS_EX_TRANSPARENT | WS_EX_TOPMOST)
                != (WS_EX_NOACTIVATE | WS_EX_TRANSPARENT | WS_EX_TOPMOST)
            {
                break;
            }
        }
        if unsafe { GetForegroundWindow() } != hwnd {
            lost += 1;
        }
        if stage == 0 && s.scene == Scene::Gear && s.samples >= 2 && seen_hud && lost == 0 {
            stage = 1;
            FIXTURE_STAGE.store(1, Ordering::Relaxed);
            println!("TIMELINE_GUI gear_confirmed samples={}", s.samples);
        } else if stage == 1
            && s.scene == Scene::Combat
            && s.readings.iter().any(|r| {
                r.metric == timeline::Metric::BossBarFillTenths && r.value.abs_diff(750) <= 18
            })
        {
            stage = 2;
            FIXTURE_STAGE.store(2, Ordering::Relaxed);
            println!("VISION_GUI boss_bar≈75% samples={}", s.samples);
        } else if stage == 2
            && s.readings.iter().any(|r| {
                r.metric == timeline::Metric::BossBarFillTenths && r.value.abs_diff(500) <= 18
            })
            && s.boss_name.as_deref() == Some("Sleeping Daoist")
            && s.mechanic_prompt.as_deref() == Some("Illusion Donkey")
            && s.visible_mechanic_action.is_some()
            && s.readings
                .iter()
                .any(|r| r.metric == timeline::Metric::VisibleTimerSeconds && r.value == 3471)
        {
            stage = 3;
            FIXTURE_STAGE.store(3, Ordering::Relaxed);
            println!(
                "VISION_GUI boss_bar≈50% name={:?} prompt={:?} timer=57:51 samples={}",
                s.boss_name, s.mechanic_prompt, s.samples
            );
        } else if stage == 3
            && s.scene == Scene::Combat
            && s.readings.iter().any(|r| {
                r.metric == timeline::Metric::BossBarFillTenths && r.value.abs_diff(80) <= 20
            })
        {
            println!("VISION_GUI tracked_dark_bar≈8% samples={}", s.samples);
            miss_after_sample = s.samples;
            stage = 4;
            FIXTURE_STAGE.store(4, Ordering::Relaxed);
        } else if stage == 4
            && s.samples > miss_after_sample
            && s.scene == Scene::Combat
            && !s
                .readings
                .iter()
                .any(|r| r.metric == timeline::Metric::BossBarFillTenths)
        {
            println!(
                "VISION_GUI missing_bar_no_stale_value samples={}",
                s.samples
            );
            stage = 5;
            FIXTURE_STAGE.store(5, Ordering::Relaxed);
        } else if stage == 5
            && s.scene == Scene::Combat
            && s.readings.iter().any(|r| {
                r.metric == timeline::Metric::BossBarFillTenths && r.value.abs_diff(350) <= 20
            })
        {
            recovered_without_split = s
                .recent_events
                .iter()
                .filter(|e| {
                    matches!(
                        e.data,
                        timeline::EventKind::SceneEntered {
                            scene: Scene::Combat
                        }
                    )
                })
                .count()
                == 1
                && !s.recent_events.iter().any(|e| {
                    matches!(
                        e.data,
                        timeline::EventKind::SceneLeft {
                            scene: Scene::Combat,
                            ..
                        }
                    )
                });
            println!(
                "VISION_GUI recovered_bar≈35% no_split={} samples={}",
                recovered_without_split, s.samples
            );
            stage = 6;
            break;
        }
        if s.phase == "error" {
            break;
        }
        thread::sleep(Duration::from_millis(150));
    }
    let result = status();
    let mut pause_seen = false;
    let mut resumed = false;
    if stage == 6 && recovered_without_split && lost == 0 {
        // Deliberately switch only between two isolated, self-created test windows. Never real game input.
        let other = unsafe {
            CreateWindowExW(
                0,
                wide("YanyunCompanionFixtureV1").as_ptr(),
                wide("Yanyun Companion NonTarget Fixture").as_ptr(),
                WS_OVERLAPPEDWINDOW | WS_VISIBLE,
                90,
                90,
                700,
                450,
                null_mut(),
                null_mut(),
                GetModuleHandleW(null()),
                null(),
            )
        };
        if !other.is_null() {
            unsafe {
                ShowWindow(other, SW_SHOW);
                SetForegroundWindow(other);
            }
            let p = Instant::now();
            while p.elapsed() < Duration::from_secs(8) {
                pump();
                let s = status();
                if s.recent_events.iter().any(|e| {
                    matches!(
                        e.data,
                        timeline::EventKind::CapturePaused {
                            reason: timeline::Reason::FocusLost
                        }
                    )
                }) {
                    pause_seen = true;
                    println!("TIMELINE_GUI focus_pause_recorded");
                    break;
                }
                thread::sleep(Duration::from_millis(100));
            }
            unsafe {
                DestroyWindow(other);
                SetForegroundWindow(hwnd);
            };
            let p = Instant::now();
            while p.elapsed() < Duration::from_secs(12) {
                unsafe { InvalidateRect(hwnd, null(), 0) };
                pump();
                if status()
                    .recent_events
                    .iter()
                    .filter(|e| matches!(e.data, timeline::EventKind::CaptureResumed))
                    .count()
                    >= 2
                {
                    resumed = true;
                    println!("TIMELINE_GUI capture_resumed");
                    break;
                }
                thread::sleep(Duration::from_millis(150));
            }
        }
    }
    let id = result.session.as_ref().map(|x| x.id.clone());
    let cleanup = thread::spawn(stop);
    let deadline = Instant::now();
    while !cleanup.is_finished() && deadline.elapsed() < Duration::from_secs(10) {
        pump();
        thread::sleep(Duration::from_millis(50));
    }
    if cleanup.is_finished() {
        let _ = cleanup.join();
    } else {
        return Err("Fixture stop timed out".into());
    }
    unsafe {
        DestroyWindow(hwnd);
    }
    let persisted = id.as_deref().and_then(|id| timeline::load(&dir, id).ok());
    let persisted_ok = persisted.as_ref().is_some_and(|s| {
        s.summary.ended_at_ms.is_some()
            && s.events.iter().any(|e| {
                matches!(
                    e.data,
                    timeline::EventKind::MetricObserved {
                        reading: timeline::Reading {
                            metric: timeline::Metric::BossBarFillTenths,
                            value
                        },
                        ..
                    } if value.abs_diff(500)<=18
                )
            })
            && [80,350].into_iter().all(|expected|s.events.iter().any(|e| matches!(e.data,
                timeline::EventKind::MetricObserved{reading:timeline::Reading{metric:timeline::Metric::BossBarFillTenths,value},..} if value.abs_diff(expected)<=20)))
            && s.events.iter().any(|e|matches!(e.data,timeline::EventKind::MetricUnavailable{metric:timeline::Metric::BossBarFillTenths}))
            && s.events.iter().any(|e|matches!(&e.data,timeline::EventKind::BossIdentified{boss} if boss=="Sleeping Daoist"))
            && s.events.iter().any(|e|matches!(&e.data,timeline::EventKind::PromptObserved{prompt} if prompt=="Illusion Donkey"))
            && s.events.iter().any(|e|matches!(&e.data,timeline::EventKind::MechanicDetected{boss,prompt,reading:Some(_)} if boss=="Sleeping Daoist" && prompt=="Illusion Donkey"))
            && s.events.iter().any(|e|matches!(e.data,timeline::EventKind::SessionStopped))
    });
    if persisted_ok {
        let _ = std::fs::remove_dir_all(&dir);
    }
    if stage == 6
        && assistant_warning_seen
        && recovered_without_split
        && seen_hud
        && lost == 0
        && pause_seen
        && resumed
        && persisted_ok
    {
        let _rt = WinRt::new();
        let speech = LocalVoice::new(false);
        let queued = speech
            .0
            .as_ref()
            .is_some_and(|v| unsafe { v.SetVolume(0) }.is_ok() && speech.speak("Mechanic warning"));
        speech.cancel();
        #[cfg(test)]
        match speech_file_probe() {
            Ok(bytes) => {
                println!("DBM_GUI voice_synthesis_wav_bytes={bytes} non_silent=true (no playback)")
            }
            Err(e) => println!("DBM_GUI voice_synthesis_unavailable={e}"),
        }
        println!(
            "DBM_GUI speech_api_available={} muted_queue_accepted={} (not audible test)",
            speech.0.is_some(),
            queued
        );
        let clip_accepted = play_clip(voices::Clip::Preview, voice_pack() != "xiaoyan");
        stop_clip();
        println!("DBM_GUI embedded_mandarin_clips={} preview_playback_accepted={} (speaker output not verified)", voices::Clip::ALL.len(), clip_accepted);
        println!(
            "COMPANION_GUI PASS stage={} hud={} focus_losses={} pause={} resumed={} persisted={}",
            stage, seen_hud, lost, pause_seen, resumed, persisted_ok
        );
        Ok(())
    } else {
        Err(format!("COMPANION_GUI FAIL stage={} phase={} samples={} scene={:?} hud={} focus_losses={} pause={} resumed={} persisted={} error={:?}",stage,result.phase,result.samples,result.scene,seen_hud,lost,pause_seen,resumed,persisted_ok,result.error))
    }
}

#[cfg(test)]
fn run_picture_replay(manifest: &Path) -> Result<(), String> {
    use crate::replay_fixture::Replay;
    if std::env::var("GITHUB_ACTIONS").as_deref() != Ok("true")
        || std::env::var("RUNNER_ENVIRONMENT").as_deref() != Ok("github-hosted")
    {
        return Err("Picture replay requires a disposable hosted Windows runner".into());
    }
    if task()
        .lock()
        .map_err(|_| "Companion worker unavailable")?
        .as_ref()
        .is_some_and(|h| !h.is_finished())
    {
        return Err("A capture is already running".into());
    }
    let replay = Replay::open(manifest)?;
    let (width, height) = replay.size();
    if unsafe { GetSystemMetrics(SM_CXSCREEN) } < width as i32 + 10
        || unsafe { GetSystemMetrics(SM_CYSCREEN) } < height as i32 + 10
    {
        return Err("Source geometry cannot fit the hosted display at 1:1 scale".into());
    }
    let hwnd = unsafe {
        let name = wide("YanyunCompanionPictureReplayFixtureV1");
        let title = wide("Yanyun Companion Fixture"); // existing same-process fixture allowlist
        let instance = GetModuleHandleW(null());
        let mut wc: WNDCLASSW = std::mem::zeroed();
        wc.lpfnWndProc = Some(fixture_proc);
        wc.hInstance = instance;
        wc.lpszClassName = name.as_ptr();
        RegisterClassW(&wc);
        // Borderless so window crop and source pixels have the same geometry.
        CreateWindowExW(
            0,
            name.as_ptr(),
            title.as_ptr(),
            WS_POPUP | WS_VISIBLE,
            10,
            10,
            width as i32,
            height as i32,
            null_mut(),
            null_mut(),
            instance,
            null(),
        )
    };
    if hwnd.is_null() {
        return Err("Could not create picture replay window".into());
    }
    let mut client: RECT = unsafe { std::mem::zeroed() };
    unsafe {
        GetClientRect(hwnd, &mut client);
        ShowWindow(hwnd, SW_SHOW);
        SetForegroundWindow(hwnd);
    }
    if client.right - client.left != width as i32
        || client.bottom - client.top != height as i32
        || unsafe { GetForegroundWindow() } != hwnd
    {
        unsafe {
            DestroyWindow(hwnd);
        }
        return Err("Picture replay viewport or foreground could not be verified".into());
    }
    *replay_paint().lock().unwrap() = Some(ReplayPaint {
        size: (width, height),
        pixels: None,
        current_index: None,
        painted: std::collections::BTreeSet::new(),
        paint_error: false,
        capture_samples_during_picture: 0,
        source_started: None,
        hud_trace: Vec::new(),
        hud_trace_truncated: false,
    });
    let dir = std::env::temp_dir().join(format!(
        "Yanyun-Picture-Replay-{}-{}",
        std::process::id(),
        now_ms()
    ));
    if let Err(e) = start_inner(true, Some(dir.clone())) {
        *replay_paint().lock().unwrap() = None;
        unsafe {
            DestroyWindow(hwnd);
        }
        return Err(e);
    }
    let outcome = (|| -> Result<serde_json::Value, String> {
        let ready = Instant::now();
        loop {
            unsafe {
                InvalidateRect(hwnd, null(), 0);
            }
            pump();
            let s = status();
            if s.phase == "error" {
                return Err(format!("Capture error {:?}", s.error));
            }
            if unsafe { GetForegroundWindow() } != hwnd {
                return Err("Fixture lost foreground during preroll".into());
            }
            if s.samples >= 2 {
                break;
            }
            if ready.elapsed() >= Duration::from_secs(15) {
                return Err("No fresh capture samples during preroll".into());
            }
            thread::sleep(Duration::from_millis(50));
        }
        let start_elapsed = live()
            .lock()
            .unwrap()
            .as_ref()
            .map(elapsed)
            .ok_or("Missing replay session")?;
        let start = Instant::now();
        if let Some(state)=replay_paint().lock().unwrap().as_mut(){state.source_started=Some(start);}
        let mut active_frame = None;
        let mut rendered = std::collections::BTreeSet::new();
        let mut max_lateness = 0u64;
        let mut unexpected_focus = 0u64;
        let end_ms = replay.duration_ms().saturating_add(1800); // observe the trailing gap
        while start.elapsed().as_millis() < (end_ms as u128) {
            if unsafe { GetForegroundWindow() } != hwnd {
                unexpected_focus += 1;
            }
            let at = start.elapsed().as_millis() as u64;
            let wanted = replay.frame_at(at);
            if wanted != active_frame {
                let pixels = match wanted {
                    Some(index) => Some(replay.read_frame(index)?),
                    None => None,
                };
                {
                    let mut state = replay_paint().lock().unwrap();
                    let state = state.as_mut().ok_or("Replay state lost")?;
                    state.pixels = pixels;
                    state.current_index = wanted;
                }
                active_frame = wanted;
                if let Some(index) = wanted {
                    rendered.insert(index);
                    max_lateness = max_lateness.max(
                        (start.elapsed().as_millis() as u64)
                            .saturating_sub(replay.offset_ms(index)),
                    );
                }
            }
            unsafe {
                InvalidateRect(hwnd, null(), 0);
            }
            pump();
            let s = status();
            if s.phase == "error" {
                return Err(format!("Capture error {:?}", s.error));
            }
            thread::sleep(Duration::from_millis(25));
        }
        let s = status();
        let (painted, paint_error, picture_samples, hud_trace, hud_trace_truncated) = {
            let state = replay_paint().lock().unwrap();
            let state = state.as_ref().ok_or("Replay state lost")?;
            (
                state.painted.clone(),
                state.paint_error,
                state.capture_samples_during_picture,
                state.hud_trace.clone(),
                state.hud_trace_truncated,
            )
        };
        let id = s
            .session
            .as_ref()
            .map(|s| s.id.clone())
            .ok_or("No replay session")?;
        Ok(serde_json::json!({
            "mode":format!("{:?}", replay.mode()),"width":width,"height":height,
            "source_zero_session_elapsed_ms":start_elapsed,"source_duration_ms":replay.duration_ms(),
            "scheduled_frames":replay.frame_count(),"submitted_frame_indices":rendered,"painted_frame_indices":painted,
            "gdi_paint_error":paint_error,"capture_samples_started_while_picture_painted":picture_samples,
            "max_submit_lateness_ms":max_lateness,"unexpected_focus_losses":unexpected_focus,
            "capture_samples_including_preroll":s.samples,"session_id":id,
            "hud_trace":hud_trace,"hud_trace_truncated":hud_trace_truncated
        }))
    })();
    // Run cleanup even when loading pixels or the capture fails.
    let cleanup = thread::spawn(stop);
    let deadline = Instant::now();
    while !cleanup.is_finished() && deadline.elapsed() < Duration::from_secs(10) {
        pump();
        thread::sleep(Duration::from_millis(25));
    }
    let cleanup_ok = cleanup.is_finished();
    let cleanup_result = if cleanup_ok {
        cleanup
            .join()
            .map_err(|_| "Replay stop worker panicked".to_owned())
            .and_then(|r| r)
    } else {
        Err("Replay stop timed out".into())
    };
    *replay_paint().lock().unwrap() = None;
    unsafe {
        DestroyWindow(hwnd);
    }
    cleanup_result?;
    let report = outcome?;
    let id = report["session_id"].as_str().ok_or("No session ID")?;
    let session = timeline::load(&dir, id)?;
    if session.summary.ended_at_ms.is_none() {
        return Err("Replay timeline did not finish".into());
    }
    let output = dir.join("report.json");
    std::fs::write(
        &output,
        serde_json::to_vec_pretty(&report).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    std::fs::write(dir.join("timeline.csv"), timeline::csv(&session)).map_err(|e| e.to_string())?;
    println!(
        "PICTURE_REPLAY result={} report={}",
        report,
        output.display()
    );
    // This validates the test transport, not the correctness of cues or pixels.
    // Those are compared against source-relative manually annotated references.
    if report["unexpected_focus_losses"].as_u64() != Some(0)
        || report["gdi_paint_error"].as_bool() != Some(false)
        || report["capture_samples_started_while_picture_painted"]
            .as_u64()
            .unwrap_or(0)
            == 0
        || report["painted_frame_indices"]
            .as_array()
            .is_none_or(|a| a.len() != replay.frame_count())
        || report["capture_samples_including_preroll"]
            .as_u64()
            .unwrap_or(0)
            <= 2
    {
        return Err("Picture replay transport was incomplete; inspect report".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "requires a hosted Windows runner and local silent visual fixture"]
    fn actual_picture_replay() {
        let manifest = std::env::var_os("YANYUN_PICTURE_REPLAY_MANIFEST")
            .expect("Supply a local bounded replay manifest");
        super::run_picture_replay(std::path::Path::new(&manifest)).unwrap();
    }
    #[test]
    #[ignore = "requires a visible disposable Windows desktop"]
    fn actual_name_before_pull() {
        use super::*;
        FIXTURE_STAGE.store(7, Ordering::Relaxed);
        let hwnd=unsafe {
            let cls=wide("YanyunNameFixtureV1");let title=wide("Yanyun Companion Fixture");
            let instance=GetModuleHandleW(null());
            let mut wc:WNDCLASSW=std::mem::zeroed();
            wc.lpfnWndProc=Some(fixture_proc);wc.hInstance=instance;wc.lpszClassName=cls.as_ptr();RegisterClassW(&wc);
            let hwnd=CreateWindowExW(0,cls.as_ptr(),title.as_ptr(),WS_POPUP|WS_VISIBLE,
                20,20,1280,720,null_mut(),null_mut(),instance,null());
            assert!(!hwnd.is_null());ShowWindow(hwnd,SW_SHOW);SetForegroundWindow(hwnd);UpdateWindow(hwnd);
            hwnd
        };
        let dir=std::env::temp_dir().join(format!("Yanyun-Name-Gui-{}-{}",std::process::id(),now_ms()));
        start_inner(true,Some(dir)).unwrap();
        let start=Instant::now();
        let mut pass=false;let mut chinese=None;let mut chinese_start=None;
        while start.elapsed()<Duration::from_secs(40) {
            unsafe {InvalidateRect(hwnd,null(),0)};pump();
            let s=status();
            if s.phase=="error"||s.assistant.active||s.scene==Scene::Combat {break;}
            if !pass&&s.visible_boss.as_deref()==Some("Wayfarer")&&s.matched_dungeon.as_deref()==Some("Horizon's Chart") {
                let hud=unsafe { FindWindowW(wide(HUD_CLASS).as_ptr(),wide(HUD_TITLE).as_ptr()) };
                let mut bounds: RECT=unsafe{std::mem::zeroed()};
                let shown=!hud.is_null() && unsafe { IsWindowVisible(hud)!=0 && GetWindowRect(hud,&mut bounds)!=0 };
                let dpi=unsafe{GetDpiForWindow(hwnd)}.max(96);
                let expected=hud_height(&s,now_ms())*dpi as i32/96;
                if !shown || bounds.bottom-bounds.top!=expected {
                    thread::sleep(Duration::from_millis(120));continue;
                }
                let rows=crate::quick_guide::rows(&s,now_ms()).unwrap();
                assert_eq!(rows.len(),4);
                assert!(rows[1].contains("碰伞")&&rows[3].contains("二队"));
                assert!(bounds.bottom-bounds.top>88*dpi as i32/96);
                pass=true;
                println!("NAME_GUI pre-pull Wayfarer recognized, matched guide, four HUD guide rows, DBM inactive");
                if s.chinese_ocr_available {
                    FIXTURE_STAGE.store(8,Ordering::Relaxed);
                    chinese_start=Some(s.samples);
                } else {println!("NAME_GUI Chinese recognizer not installed on this runner; Chinese alias unit test still runs");break;}
            }
            // The Chinese title identifies a different boss, never the
            // retained English identity.
            if let Some(at)=chinese_start {
                if s.samples>=at+4 {
                    chinese=Some(s.visible_boss.as_deref()==Some("Bai Chuyu"));
                    break;
                }
            }
            thread::sleep(Duration::from_millis(120));
        }
        let s=status();
        let cleanup=thread::spawn(stop);
        let deadline=Instant::now()+Duration::from_secs(10);
        while !cleanup.is_finished() && Instant::now()<deadline {pump();thread::sleep(Duration::from_millis(25));}
        assert!(cleanup.is_finished(),"name fixture cleanup timed out");
        assert!(cleanup.join().unwrap().is_ok());unsafe{DestroyWindow(hwnd);}
        FIXTURE_STAGE.store(0,Ordering::Relaxed);
        assert!(pass,"pre-pull name missing: phase={} samples={}",s.phase,s.samples);
        if chinese_start.is_some() {assert_eq!(chinese,Some(true),"Chinese name not recognized")};
        assert!(!s.assistant.active&&s.scene!=Scene::Combat);
    }
    #[test]
    #[ignore = "requires a visible disposable Windows desktop"]
    fn actual_window_capture_and_focus() {
        super::smoke().unwrap();
    }
}
