#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#[cfg(target_os = "windows")]
use std::{os::windows::process::CommandExt, process::Command, sync::atomic::{AtomicBool, Ordering}};
#[cfg(target_os = "windows")]
static RUNNING: AtomicBool = AtomicBool::new(false);

#[tauri::command]
async fn companion_start() -> Result<(), String> {
    #[cfg(target_os="windows")]
    if RUNNING.load(Ordering::Acquire) { return Err("Wait for redemption operation to finish.".into()); }
    tauri::async_runtime::spawn_blocking(yanyun_companion::start).await.map_err(|e|e.to_string())?
}
#[tauri::command]
async fn companion_stop() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(yanyun_companion::stop).await.map_err(|e|e.to_string())?
}
#[tauri::command]
fn companion_status() -> yanyun_companion::Status { yanyun_companion::status() }

#[tauri::command]
fn companion_open_tools() -> Result<(),String> {
    #[cfg(target_os="windows")]
    { let root=std::env::var_os("SystemRoot").ok_or("Missing Windows system directory")?;
      std::process::Command::new(std::path::PathBuf::from(root).join("explorer.exe")).arg("https://yanyun.app/").spawn().map(|_|()).map_err(|e|e.to_string()) }
    #[cfg(not(target_os="windows"))]
    { Err("Windows only".into()) }
}
// Fixed local script, structured arguments only. No arbitrary shell/command capability.
#[tauri::command]
async fn desktop_action(payload: serde_json::Value) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "windows")]
    {
        if yanyun_companion::status().enabled { return Err("Stop the read-only Companion before redemption automation.".into()); }
        let action = payload.get("action").and_then(|v| v.as_str()).unwrap_or("");
        if action != "capture" && action != "redeem" && action != "auto" { return Err("Invalid desktop action".into()); }
        let raw = serde_json::to_string(&payload).map_err(|e| e.to_string())?;
        if raw.len() > 16000 { return Err("Invalid request size".into()); }
        if RUNNING.swap(true, Ordering::AcqRel) { return Err("Desktop action already running".into()); }
        let result = tauri::async_runtime::spawn_blocking(move || {
            let root = std::env::var_os("SystemRoot").ok_or("Missing Windows system directory")?;
            let ps = std::path::PathBuf::from(root).join("System32").join("WindowsPowerShell").join("v1.0").join("powershell.exe");
            let output = Command::new(ps)
                .args(["-NoLogo","-NoProfile","-NonInteractive","-STA","-Command", include_str!("desktop.ps1")])
                .env("YANYUN_DESKTOP_PAYLOAD",raw)
                .creation_flags(0x08000000)
                .output().map_err(|e| e.to_string())?;
            if !output.status.success() {
                return Err("Windows desktop step stopped; check focus and calibration.".to_string());
            }
            serde_json::from_slice(&output.stdout).map_err(|_| "Unrecognized desktop response".to_string())
        }).await;
        RUNNING.store(false,Ordering::Release);
        result.map_err(|e| e.to_string())?
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = payload;
        Err("Desktop automation requires Windows.".into())
    }
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![desktop_action, companion_start, companion_stop, companion_status, companion_open_tools])
        .run(tauri::generate_context!())
        .expect("failed to run Yanyun Code Overlay");
}
