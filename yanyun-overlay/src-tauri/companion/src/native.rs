use super::*;
use std::{
    ptr::{null, null_mut},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex, OnceLock,
    },
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use windows::{
    Graphics::Imaging::{BitmapAlphaMode, BitmapPixelFormat, SoftwareBitmap},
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
static STOP: AtomicBool = AtomicBool::new(false);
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
    state().lock().map(|s| s.clone()).unwrap_or_default()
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
}
fn phase(p: &str) {
    modify(|s| {
        s.phase = p.into();
        reset_scene(s);
        s.error = None
    })
}
fn error(s: &str) {
    modify(|x| {
        x.phase = "error".into();
        reset_scene(x);
        x.error = Some(s.to_string())
    })
}

pub fn start() -> Result<(), String> {
    start_inner(false)
}
fn start_inner(fixture: bool) -> Result<(), String> {
    let mut guard = task().lock().map_err(|_| "Companion worker unavailable")?;
    if guard.as_ref().is_some_and(|h| !h.is_finished()) {
        return Ok(());
    }
    if let Some(old) = guard.take() {
        let _ = old.join();
    }
    STOP.store(false, Ordering::Release);
    modify(|s| {
        *s = Status::default();
        s.enabled = true;
        s.phase = "waiting".into()
    });
    *guard = Some(
        thread::Builder::new()
            .name("yanyun-companion".into())
            .spawn(move || supervise(fixture))
            .map_err(|e| {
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
    last: Instant,
    filter: SceneFilter,
    engine: OcrEngine,
    scene: Scene,
    scene_start: Instant,
}
type CaptureError = Box<dyn std::error::Error + Send + Sync>;
impl GraphicsCaptureApiHandler for Capture {
    type Flags = usize;
    type Error = CaptureError;
    fn new(ctx: Context<Self::Flags>) -> Result<Self, Self::Error> {
        let engine = OcrEngine::TryCreateFromUserProfileLanguages()?;
        Ok(Self {
            hwnd: ctx.flags,
            last: Instant::now() - Duration::from_secs(2),
            filter: SceneFilter::default(),
            engine,
            scene: Scene::Unknown,
            scene_start: Instant::now(),
        })
    }
    fn on_frame_arrived(
        &mut self,
        frame: &mut Frame,
        control: InternalCaptureControl,
    ) -> Result<(), Self::Error> {
        if STOP.load(Ordering::Acquire) || unsafe { GetForegroundWindow() as usize } != self.hwnd {
            control.stop();
            return Ok(());
        }
        // WGC supplies GPU textures; only 4 capped rectangles are ever copied to CPU. No full-frame readback or queue.
        let period = if self.scene == Scene::Combat {
            Duration::from_millis(750)
        } else {
            Duration::from_millis(1200)
        };
        if self.last.elapsed() < period {
            return Ok(());
        }
        self.last = Instant::now();
        let begin = Instant::now();
        let mut joined = String::new();
        for (x, y, r, b) in regions(frame.width(), frame.height()) {
            if STOP.load(Ordering::Acquire)
                || unsafe { GetForegroundWindow() as usize } != self.hwnd
            {
                return Ok(());
            }
            let crop = frame.buffer_crop(x, y, r, b)?;
            let mut packed = Vec::new();
            let pixels = crop.as_nopadding_buffer(&mut packed);
            let buf = CryptographicBuffer::CreateFromByteArray(pixels)?;
            let bitmap = SoftwareBitmap::CreateCopyWithAlphaFromBuffer(
                &buf,
                BitmapPixelFormat::Bgra8,
                (r - x) as i32,
                (b - y) as i32,
                BitmapAlphaMode::Ignore,
            )?;
            let result = self.engine.RecognizeAsync(&bitmap)?.join()?;
            let txt = result.Text()?.to_string();
            joined.push_str(&txt);
            joined.push('\n');
        }
        if STOP.load(Ordering::Acquire) || unsafe { GetForegroundWindow() as usize } != self.hwnd {
            return Ok(());
        }
        let next = self.filter.update(classify(&joined));
        let changed = next != self.scene;
        if changed {
            self.scene = next;
            self.scene_start = Instant::now()
        }
        modify(|s| {
            s.phase = "observing".into();
            s.error = None;
            s.scene = self.scene;
            s.label = self.scene.label().into();
            s.hint = self.scene.hint().into();
            s.samples = s.samples.saturating_add(1);
            s.last_sample_ms = Some(now_ms());
            s.processing_ms = Some(begin.elapsed().as_millis() as u64);
            s.observed_seconds = if self.scene == Scene::Unknown {
                0
            } else {
                self.scene_start.elapsed().as_secs()
            };
            if changed {
                if s.recent.len() >= 50 {
                    s.recent.remove(0);
                }
                s.recent.push(SceneEvent {
                    scene: self.scene,
                    at_ms: now_ms(),
                });
            }
        });
        Ok(())
    }
}
fn begin(w: Window) -> Result<CaptureControl<Capture, CaptureError>, String> {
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
        w.as_raw_hwnd() as usize,
    );
    Capture::start_free_threaded(settings)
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
            let line = if s.phase == "observing"
                && s.last_sample_ms
                    .is_some_and(|t| now_ms().saturating_sub(t) < 5000)
            {
                format!("燕云 Companion  ·  {}\n{}", s.label, s.hint)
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
fn pump() {
    unsafe {
        let mut m: MSG = std::mem::zeroed();
        while PeekMessageW(&mut m, null_mut(), 0, 0, PM_REMOVE) != 0 {
            TranslateMessage(&m);
            DispatchMessageW(&m);
        }
    }
}
fn place_hud(hwnd: HWND, target: Window) {
    unsafe {
        let mut rect: RECT = std::mem::zeroed();
        if GetWindowRect(target.as_raw_hwnd(), &mut rect) == 0 {
            return;
        }
        let dpi = GetDpiForWindow(target.as_raw_hwnd()).max(96);
        let w = (330 * dpi / 96) as i32;
        let h = (68 * dpi / 96) as i32;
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
fn supervise(fixture: bool) {
    // Initialize WinRT on this supervisor as well as the capture library’s internal worker.
    let _rt = WinRt::new();
    let Some(hud) = create_hud() else {
        error("无法创建原生悬浮窗");
        modify(|s| s.enabled = false);
        return;
    };
    let mut session: Option<(Window, CaptureControl<Capture, CaptureError>)> = None;
    let mut attempted: Option<Window> = None;
    let mut last_label = String::new();
    let mut last_rect: Option<(i32, i32, i32, i32)> = None;
    while !STOP.load(Ordering::Acquire) {
        pump();
        let current = target(fixture);
        if let Some((w, c)) = session.as_ref() {
            if Some(*w) != current || c.is_finished() {
                let (w, control) = session.take().unwrap();
                let _ = control.stop();
                if Some(w) == current {
                    error("画面采集已停止；切回游戏或重新启用 Companion。");
                } else {
                    phase("waiting");
                }
            }
        }
        if current.is_none() {
            attempted = None;
            unsafe { ShowWindow(hud, SW_HIDE) };
            last_rect = None;
        }
        if let Some(w) = current {
            if session.is_none() && attempted != Some(w) {
                attempted = Some(w);
                phase("connecting");
                match begin(w) {
                    Ok(c) => session = Some((w, c)),
                    Err(e) => error(&e),
                }
            }
            let mut rect: RECT = unsafe { std::mem::zeroed() };
            unsafe { GetWindowRect(w.as_raw_hwnd(), &mut rect) };
            let bounds = (rect.left, rect.top, rect.right, rect.bottom);
            if last_rect != Some(bounds) {
                place_hud(hud, w);
                last_rect = Some(bounds);
            }
            let s = status();
            let fresh = s
                .last_sample_ms
                .is_some_and(|t| now_ms().saturating_sub(t) < 5000);
            let key = format!("{}:{}:{}", s.phase, s.label, fresh);
            if key != last_label {
                unsafe { InvalidateRect(hud, null(), 0) };
                last_label = key;
            }
        } else if status().phase != "waiting" {
            phase("waiting")
        }
        thread::sleep(Duration::from_millis(200));
    }
    if let Some((_, c)) = session.take() {
        let _ = c.stop();
    }
    unsafe {
        DestroyWindow(hud);
    };
    modify(|s| {
        s.enabled = false;
        s.phase = "off".into();
        reset_scene(s);
        s.error = None;
    });
}

// Native fixture runs only in this process and targets a window we create ourselves. Never uses the real game.
static FIXTURE_PAINT: AtomicBool = AtomicBool::new(false);
unsafe extern "system" fn fixture_proc(hwnd: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    if msg == WM_PAINT {
        let mut ps: PAINTSTRUCT = std::mem::zeroed();
        let dc = BeginPaint(hwnd, &mut ps);
        let mut r: RECT = std::mem::zeroed();
        GetClientRect(hwnd, &mut r);
        let bg = CreateSolidBrush(0xFFFFFF);
        FillRect(dc, &r, bg);
        DeleteObject(bg);
        SetTextColor(dc, 0);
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
        let mut s = wide("GEAR ATTRIBUTES");
        let mut t = RECT {
            left: 25,
            top: 20,
            right: 400,
            bottom: 90,
        };
        DrawTextW(
            dc,
            s.as_mut_ptr(),
            -1,
            &mut t,
            DT_LEFT | DT_TOP | DT_SINGLELINE,
        );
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
            70,
            50,
            1100,
            720,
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
    start_inner(true)?;
    let started = Instant::now();
    let mut ok = false;
    let mut seen_hud = false;
    let mut lost = 0;
    while started.elapsed() < Duration::from_secs(25) {
        unsafe { InvalidateRect(hwnd, null(), 0) };
        pump();
        let s = status();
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
        if s.scene == Scene::Gear && s.samples >= 2 && seen_hud && lost == 0 {
            ok = true;
            break;
        }
        if s.phase == "error" {
            break;
        }
        thread::sleep(Duration::from_millis(150));
    }
    let result = status();
    let _ = stop();
    unsafe {
        DestroyWindow(hwnd);
    }
    if ok {
        println!(
            "COMPANION_GUI PASS samples={} scene={:?} hud={} focus_losses={}",
            result.samples, result.scene, seen_hud, lost
        );
        Ok(())
    } else {
        Err(format!(
            "COMPANION_GUI FAIL phase={} samples={} scene={:?} hud={} focus_losses={} error={:?}",
            result.phase, result.samples, result.scene, seen_hud, lost, result.error
        ))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "requires a visible disposable Windows desktop"]
    fn actual_window_capture_and_focus() {
        super::smoke().unwrap();
    }
}
