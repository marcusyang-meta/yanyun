use serde_json::{json, Value};

const VERSION: &str = env!("CARGO_PKG_VERSION");

#[cfg(all(windows, target_arch = "x86_64"))]
const CHANNEL: (Option<&str>, Option<&str>) = (
    option_env!("YANYUN_PORTABLE_OTA_MANIFEST_URL"),
    option_env!("YANYUN_PORTABLE_OTA_PUBLIC_KEY"),
);

pub fn boot() -> bool {
    #[cfg(all(windows, target_arch = "x86_64"))]
    {
        yanyun_portable_updater::windows::helper_mode(CHANNEL.1.unwrap_or_default(), VERSION)
    }
    #[cfg(not(all(windows, target_arch = "x86_64")))]
    {
        false
    }
}

#[tauri::command]
pub async fn portable_update_check() -> Result<Value, String> {
    #[cfg(all(windows, target_arch = "x86_64"))]
    if let (Some(endpoint), Some(key)) = CHANNEL {
        if !endpoint.is_empty() && !key.is_empty() {
            let version = tauri::async_runtime::spawn_blocking(move || {
                yanyun_portable_updater::windows::check(endpoint, key, VERSION)
            })
            .await
            .map_err(|_| "更新检查中断。")??;
            return Ok(
                json!({"current": VERSION,"status": if version.is_some() {"available"} else {"current"}, "version": version}),
            );
        }
    }
    Ok(json!({"status":"disabled","current":VERSION}))
}

#[tauri::command]
pub async fn portable_update_install(app: tauri::AppHandle, version: String) -> Result<(), String> {
    #[cfg(all(windows, target_arch = "x86_64"))]
    if let (Some(endpoint), Some(key)) = CHANNEL {
        use std::sync::atomic::{AtomicBool, Ordering};
        static UPDATING: AtomicBool = AtomicBool::new(false);
        if !endpoint.is_empty() && !key.is_empty() {
            if UPDATING.swap(true, Ordering::AcqRel) {
                return Err("更新正在处理。".into());
            }
            let result = tauri::async_runtime::spawn_blocking(move || {
                yanyun_portable_updater::windows::stage(endpoint, key, VERSION, &version)
            })
            .await;
            match result {
                Ok(Ok(())) => {
                    app.exit(0);
                    return Ok(());
                }
                other => {
                    UPDATING.store(false, Ordering::Release);
                    return other.map_err(|_| "更新下载中断。".to_string())?;
                }
            }
        }
    }
    let _ = (&app, &version);
    Err("此版本没有已配置的签名更新渠道。".into())
}

#[tauri::command]
pub fn portable_update_rendered() -> Result<(), String> {
    #[cfg(all(windows, target_arch = "x86_64"))]
    {
        yanyun_portable_updater::windows::mark_rendered()
    }
    #[cfg(not(all(windows, target_arch = "x86_64")))]
    {
        Ok(())
    }
}
