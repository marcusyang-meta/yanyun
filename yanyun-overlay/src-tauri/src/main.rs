#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod group_oauth;
mod group_credentials;
use std::io::Write;
#[cfg(target_os = "windows")]
use std::{
    os::windows::process::CommandExt,
    process::Command,
    sync::atomic::{AtomicBool, Ordering},
};
use tauri::Manager;
#[cfg(target_os = "windows")]
static RUNNING: AtomicBool = AtomicBool::new(false);

#[tauri::command]
async fn companion_start(app: tauri::AppHandle) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    if RUNNING.load(Ordering::Acquire) {
        return Err("Wait for redemption operation to finish.".into());
    }
    let dir = timeline_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || yanyun_companion::start(dir))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn companion_stop() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(yanyun_companion::stop)
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
fn companion_status() -> yanyun_companion::Status {
    yanyun_companion::status()
}
#[tauri::command]
async fn packet_start(app: tauri::AppHandle) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || yanyun_companion::packet::start(dir))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn packet_stop() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(yanyun_companion::packet::stop)
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn packet_status(
    app: tauri::AppHandle,
) -> Result<yanyun_companion::packet::PacketStatus, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || yanyun_companion::packet::status(&dir))
        .await
        .map_err(|e| e.to_string())
}
#[tauri::command]
async fn packet_combat_report(
    app: tauri::AppHandle,
) -> Result<serde_json::Value, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || yanyun_companion::packet::combat_report(&dir))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
fn packet_open_storage(app: tauri::AppHandle) -> Result<(), String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("companion")
        .join("packet");
    if !dir.is_dir() {
        return Err("本地记录目录尚未创建；请先开启一次数据包监控。".into());
    }
    #[cfg(target_os = "windows")]
    {
        let root = std::env::var_os("SystemRoot").ok_or("Missing Windows system directory")?;
        std::process::Command::new(std::path::PathBuf::from(root).join("explorer.exe"))
            .arg(&dir)
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = dir;
        Err("Windows only".into())
    }
}
#[tauri::command]
fn companion_set_voice_enabled(enabled: bool) {
    yanyun_companion::set_voice_enabled(enabled);
}

#[tauri::command]
fn companion_set_voice_pack(pack: String) -> Result<(), String> {
    yanyun_companion::set_voice_pack(&pack)
}
#[tauri::command]
fn companion_preview_voice() -> Result<(), String> {
    yanyun_companion::preview_voice()
}
fn timeline_dir(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|p| p.join("companion").join("timeline"))
        .map_err(|e| e.to_string())
}
#[tauri::command]
async fn companion_history(
    app: tauri::AppHandle,
) -> Result<Vec<yanyun_companion::timeline::Summary>, String> {
    let dir = timeline_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || yanyun_companion::history(&dir))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn companion_session(
    app: tauri::AppHandle,
    id: String,
) -> Result<yanyun_companion::timeline::Session, String> {
    let dir = timeline_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || yanyun_companion::session(&dir, &id))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn companion_export(
    app: tauri::AppHandle,
    id: String,
    format: String,
) -> Result<String, String> {
    if format != "json" && format != "csv" {
        return Err("Invalid export format".into());
    }
    let dir = timeline_dir(&app)?;
    let download = app.path().download_dir().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let s = yanyun_companion::session(&dir, &id)?;
        let bytes = if format == "csv" {
            yanyun_companion::timeline::csv(&s).into_bytes()
        } else {
            serde_json::to_vec_pretty(&s).map_err(|e| e.to_string())?
        };
        // Filename derives from a validated native session, never caller-supplied path; never overwrite.
        for n in 0..1000 {
            let suffix = if n == 0 {
                String::new()
            } else {
                format!("-{n}")
            };
            let path = download.join(format!(
                "Yanyun-Timeline-{}{}.{}",
                s.summary.id, suffix, format
            ));
            match std::fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&path)
            {
                Ok(mut f) => {
                    f.write_all(&bytes).map_err(|e| e.to_string())?;
                    return Ok(path.to_string_lossy().into_owned());
                }
                Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
                Err(e) => return Err(e.to_string()),
            }
        }
        Err("Too many existing exports".into())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
fn companion_open_tools() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let root = std::env::var_os("SystemRoot").ok_or("Missing Windows system directory")?;
        std::process::Command::new(std::path::PathBuf::from(root).join("explorer.exe"))
            .arg("https://yanyun.app/")
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Windows only".into())
    }
}
// Open only the service's documented public capability link (or the Hub).
// No generic URL/shell capability is exposed to the WebView.
#[tauri::command]
fn companion_open_grouping(code: Option<String>) -> Result<(), String> {
    let url = match code {
        Some(code) if code.len() == 7 && code.bytes().all(|b| b.is_ascii_alphanumeric()) => {
            format!("https://yanyun.app/c/{}", code)
        }
        Some(_) => return Err("Invalid grouping share code".into()),
        None => "https://yanyun.app/".to_string(),
    };
    #[cfg(target_os = "windows")]
    {
        let root = std::env::var_os("SystemRoot").ok_or("Missing Windows system directory")?;
        std::process::Command::new(std::path::PathBuf::from(root).join("explorer.exe"))
            .arg(url)
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = url;
        Err("Windows only".into())
    }
}
// The guide opens only its pinned community reference pages in the default
// browser, never inside the privileged local WebView.
#[tauri::command]
fn companion_open_guide_source(url: String) -> Result<(), String> {
    let allowed = matches!(url.as_str(),
        "https://www.whereguildsmeet.org/bosses/rosy-faced-swordsworn"
        | "https://www.whereguildsmeet.org/bosses/yelu-abuli"
        | "https://www.whereguildsmeet.org/bosses/lodestar-swordmaster"
        | "https://www.whereguildsmeet.org/bosses/bell-toller"
        | "https://www.whereguildsmeet.org/bosses/cat-emperor"
        | "https://www.whereguildsmeet.org/bosses/inkpincer-scorpion"
        | "https://www.whereguildsmeet.org/bosses/wayfarer"
        | "https://www.whereguildsmeet.org/bosses/peng"
        | "https://www.whereguildsmeet.org/bosses/bai-chuyu"
        | "https://www.whereguildsmeet.org/bosses/halcyon"
        | "https://www.whereguildsmeet.org/bosses/gilded-lament"
        | "https://www.whereguildsmeet.org/bosses/xiao-han"
        | "https://www.whereguildsmeet.org/bosses/sleeping-daoist"
        | "https://www.whereguildsmeet.org/bosses/murong-yuan"
        | "https://www.whereguildsmeet.org/bosses/ye-wanshan"
        | "https://www.wherewindsmeetgame.org/guides/where-winds-meet-rouge-and-rite"
        | "https://www.wherewindsmeetgame.org/guides/where-winds-meet-horizons-chart"
        | "https://www.whereguildsmeet.org/guides/bai-chuyu-halcyon"
        | "https://zilliongamer.com/wwm/c/guides/win-dreamjinming-pool-supreme"
    );
    if !allowed {
        return Err("Unknown pinned guide source".into());
    }
    #[cfg(target_os = "windows")]
    {
        let root = std::env::var_os("SystemRoot").ok_or("Missing Windows system directory")?;
        std::process::Command::new(std::path::PathBuf::from(root).join("explorer.exe"))
            .arg(url)
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Windows only".into())
    }
}
// Fixed local script, structured arguments only. No arbitrary shell/command capability.
#[tauri::command]
async fn desktop_action(payload: serde_json::Value) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "windows")]
    {
        if yanyun_companion::status().enabled {
            return Err("Stop the read-only Companion before redemption automation.".into());
        }
        let action = payload.get("action").and_then(|v| v.as_str()).unwrap_or("");
        if action != "capture" && action != "redeem" && action != "auto" {
            return Err("Invalid desktop action".into());
        }
        let raw = serde_json::to_string(&payload).map_err(|e| e.to_string())?;
        if raw.len() > 16000 {
            return Err("Invalid request size".into());
        }
        if RUNNING.swap(true, Ordering::AcqRel) {
            return Err("Desktop action already running".into());
        }
        let result = tauri::async_runtime::spawn_blocking(move || {
            let root = std::env::var_os("SystemRoot").ok_or("Missing Windows system directory")?;
            let ps = std::path::PathBuf::from(root)
                .join("System32")
                .join("WindowsPowerShell")
                .join("v1.0")
                .join("powershell.exe");
            let output = Command::new(ps)
                .args([
                    "-NoLogo",
                    "-NoProfile",
                    "-NonInteractive",
                    "-STA",
                    "-Command",
                    include_str!("desktop.ps1"),
                ])
                .env("YANYUN_DESKTOP_PAYLOAD", raw)
                .creation_flags(0x08000000)
                .output()
                .map_err(|e| e.to_string())?;
            if !output.status.success() {
                return Err(
                    "Windows desktop step stopped; check focus and calibration.".to_string()
                );
            }
            serde_json::from_slice(&output.stdout)
                .map_err(|_| "Unrecognized desktop response".to_string())
        })
        .await;
        RUNNING.store(false, Ordering::Release);
        result.map_err(|e| e.to_string())?
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = payload;
        Err("Desktop automation requires Windows.".into())
    }
}
#[tauri::command]
fn companion_set_group_reminder(title: Option<String>, starts_at_ms: Option<u64>) -> Result<(), String> {
    yanyun_companion::set_group_reminder(title, starts_at_ms)
}

mod portable_update;

fn main() {
    if portable_update::boot() { return; }
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![
            portable_update::portable_update_check,
            portable_update::portable_update_install,
            portable_update::portable_update_rendered,
            desktop_action,
            companion_start,
            companion_stop,
            companion_status,
            packet_start,
            packet_stop,
            packet_status,
            packet_combat_report,
            packet_open_storage,
            companion_set_voice_enabled,
            companion_set_voice_pack,
            companion_preview_voice,
            companion_open_tools,
            companion_open_grouping,
            companion_open_guide_source,
            group_oauth::group_login_begin,
            group_oauth::group_login_open,
            group_oauth::group_login_poll,
            group_oauth::group_login_cancel,
            group_oauth::group_open_roster,
            group_credentials::group_credentials_save,
            group_credentials::group_credentials_load,
            group_credentials::group_credentials_clear,
            companion_set_group_reminder,
            companion_history,
            companion_session,
            companion_export
        ])
        .build(tauri::generate_context!())
        .expect("failed to run Yanyun Code Overlay")
        .run(|_, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                let _ = yanyun_companion::stop();
                let _ = yanyun_companion::packet::stop();
            }
        });
}
