use crate::{verify_envelope, verify_image, Version, MAX_ENVELOPE};
use reqwest::{blocking::Client, redirect::Policy, Url};
use std::{
    ffi::OsStr,
    fs::{self, File, OpenOptions},
    io::{Read, Write},
    os::windows::{
        ffi::{OsStrExt, OsStringExt},
        process::CommandExt,
    },
    path::{Path, PathBuf},
    process::{self, Child, Command},
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, HANDLE, WAIT_OBJECT_0},
    Storage::FileSystem::ReplaceFileW,
    System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, WaitForSingleObject,
        PROCESS_QUERY_LIMITED_INFORMATION,
    },
};

const FOLDER: &str = ".yanyun-ota-";
const HELPER: &str = "updater-helper.exe";
const IMAGE: &str = "candidate.exe";
const BACKUP: &str = "previous.exe";
const CREATE_NO_WINDOW: u32 = 0x08000000;
const SYNCHRONIZE: u32 = 0x00100000;
const ACK_WAIT: Duration = Duration::from_secs(45);

fn message(_: impl std::fmt::Display) -> String {
    "更新文件操作失败，请检查程序目录权限。".into()
}
fn now() -> Result<u64, String> {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .map_err(message)
}
fn secure(url: &Url) -> bool {
    url.scheme() == "https"
        && url.username().is_empty()
        && url.password().is_none()
        && url.host_str().is_some()
        && url.fragment().is_none()
        && url.port_or_known_default() == Some(443)
}
fn origin(url: &Url) -> Result<Url, String> {
    let parsed = Url::parse(url.as_str()).map_err(|_| "更新渠道地址无效。")?;
    if !secure(&parsed) || parsed.query().is_some() {
        return Err("更新渠道必须使用无凭据的 HTTPS 地址。".into());
    }
    Ok(parsed)
}
fn http(endpoint: &Url) -> Result<Client, String> {
    let first_host = endpoint.host_str().unwrap_or_default().to_owned();
    Client::builder()
        .user_agent(concat!(
            "Yanyun-Portable-Updater/",
            env!("CARGO_PKG_VERSION")
        ))
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(75))
        .redirect(Policy::custom(move |attempt| {
            let url = attempt.url();
            let expected = url.host_str() == Some(first_host.as_str())
                || (first_host == "github.com"
                    && matches!(
                        url.host_str(),
                        Some(
                            "release-assets.githubusercontent.com"
                                | "objects.githubusercontent.com"
                        )
                    ));
            if expected && secure(url) && attempt.previous().len() < 5 {
                attempt.follow()
            } else {
                attempt.error("disallowed portable-channel redirect")
            }
        }))
        .build()
        .map_err(|_| "无法初始化安全更新连接。".into())
}
fn get(client: &Client, url: Url) -> Result<reqwest::blocking::Response, String> {
    let response = client
        .get(url)
        .send()
        .map_err(|_| "更新服务不可用或连接超时。")?;
    if !response.status().is_success() {
        return Err(format!(
            "更新服务返回 HTTP {}。",
            response.status().as_u16()
        ));
    }
    Ok(response)
}
fn fetch(endpoint: &str, key: &str) -> Result<(Client, Vec<u8>, crate::Manifest, Url), String> {
    let url = origin(&Url::parse(endpoint).map_err(|_| "更新渠道地址无效。")?)?;
    let client = http(&url)?;
    let reply = get(&client, url.clone())?;
    let mut contents = Vec::new();
    reply
        .take(MAX_ENVELOPE + 1)
        .read_to_end(&mut contents)
        .map_err(|_| "无法读取更新清单。")?;
    let manifest = verify_envelope(&contents, key, now()?)?;
    let asset = origin(&Url::parse(&manifest.asset_url).map_err(|_| "更新文件地址无效。")?)?;
    if url.host_str() != asset.host_str() {
        return Err("签名更新的下载地址不在指定渠道。".into());
    }
    Ok((client, contents, manifest, asset))
}

pub fn check(endpoint: &str, key: &str, current: &str) -> Result<Option<String>, String> {
    let (_, _, m, _) = fetch(endpoint, key)?;
    Ok((Version::parse(&m.version)? > Version::parse(current)?).then_some(m.version))
}
fn spawn(exe: &Path, args: &[&OsStr]) -> std::io::Result<Child> {
    Command::new(exe)
        .args(args)
        .current_dir(exe.parent().unwrap_or_else(|| Path::new(".")))
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
}
fn wait_marker(path: &Path, process: &mut Child, timeout: Duration) -> bool {
    let start = Instant::now();
    while start.elapsed() < timeout {
        if process.try_wait().ok().flatten().is_some() {
            return false;
        }
        if path.is_file() {
            return true;
        }
        thread::sleep(Duration::from_millis(100));
    }
    false
}
fn write_marker(path: &Path) -> Result<(), String> {
    OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(message)?
        .sync_all()
        .map_err(message)
}

pub fn stage(endpoint: &str, key: &str, current: &str, expected: &str) -> Result<(), String> {
    if Version::parse(expected)? <= Version::parse(current)? {
        return Err("仅允许安装高于本机的签名版本。".into());
    }
    let target = std::env::current_exe()
        .map_err(message)?
        .canonicalize()
        .map_err(message)?;
    let parent = target.parent().ok_or("更新程序目录不存在。")?;
    if let Ok(temp) = std::env::temp_dir().canonicalize() {
        let temp = temp
            .to_string_lossy()
            .trim_end_matches(['\\', '/'])
            .to_lowercase()
            + "\\";
        if target.to_string_lossy().to_lowercase().starts_with(&temp) {
            return Err(
                "请先关闭应用并把 EXE 解压到固定的普通文件夹，不能从 ZIP 临时目录更新。".into(),
            );
        }
    }
    let (client, envelope, m, asset) = fetch(endpoint, key)?;
    if m.version != expected {
        return Err("渠道版本已变化，请重新检查更新。".into());
    }
    let staging = tempfile::Builder::new()
        .prefix(FOLDER)
        .tempdir_in(parent)
        .map_err(message)?;
    let staged = staging.path().join(IMAGE);
    let mut output = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&staged)
        .map_err(message)?;
    let response = get(&client, asset)?;
    if response
        .content_length()
        .is_some_and(|size| size != m.bytes)
    {
        return Err("下载文件长度与签名清单不一致。".into());
    }
    let count = std::io::copy(&mut response.take(m.bytes + 1), &mut output).map_err(message)?;
    if count != m.bytes {
        return Err("下载文件长度与签名清单不一致。".into());
    }
    output.sync_all().map_err(message)?;
    drop(output);
    verify_image(File::open(&staged).map_err(message)?, &m)?;
    let helper = staging.path().join(HELPER);
    fs::copy(&target, &helper).map_err(message)?;
    let mut manifest = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(staging.path().join("manifest.json"))
        .map_err(message)?;
    manifest.write_all(&envelope).map_err(message)?;
    manifest.sync_all().map_err(message)?;
    drop(manifest);
    let pid = process::id().to_string();
    let mut child = spawn(
        &helper,
        &[
            OsStr::new("--portable-update-helper"),
            target.as_os_str(),
            OsStr::new(&pid),
        ],
    )
    .map_err(message)?;
    if !wait_marker(
        &staging.path().join("helper-ready"),
        &mut child,
        Duration::from_secs(20),
    ) {
        let _ = child.kill();
        let _ = child.wait();
        return Err("安全更新助手没有就绪，原版本未改动。".into());
    }
    let _kept = staging.keep();
    Ok(())
}

// The helper is a copy of the running executable, launched without a shell.
fn stage_parent(staging: &Path, target: &Path) -> bool {
    staging.parent() == target.parent()
        && staging
            .file_name()
            .and_then(OsStr::to_str)
            .is_some_and(|name| name.starts_with(FOLDER))
}
struct Handle(HANDLE);
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe {
            CloseHandle(self.0);
        }
    }
}
fn parent_process(pid: u32, expected: &Path) -> Result<Handle, String> {
    let raw = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | SYNCHRONIZE, 0, pid) };
    if raw.is_null() {
        return Err("更新请求的原程序已退出。".into());
    }
    let handle = Handle(raw);
    let mut buf = vec![0u16; 32768];
    let mut size = buf.len() as u32;
    if unsafe { QueryFullProcessImageNameW(raw, 0, buf.as_mut_ptr(), &mut size) } == 0 {
        return Err("无法确认更新的目标程序。".into());
    }
    let path = std::ffi::OsString::from_wide(&buf[..size as usize]);
    if PathBuf::from(path).canonicalize().map_err(message)? != expected {
        return Err("更新的目标程序不匹配。".into());
    }
    Ok(handle)
}
fn wide(path: &Path) -> Vec<u16> {
    path.as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect()
}
fn replace(target: &Path, new: &Path, backup: &Path) -> std::io::Result<()> {
    let (target, new, backup) = (wide(target), wide(new), wide(backup));
    // Windows preserves a backup during the same filesystem replacement operation.
    let ok = unsafe {
        ReplaceFileW(
            target.as_ptr(),
            new.as_ptr(),
            backup.as_ptr(),
            0,
            std::ptr::null(),
            std::ptr::null(),
        )
    };
    if ok == 0 {
        Err(std::io::Error::last_os_error())
    } else {
        Ok(())
    }
}
fn restore(target: &Path, backup: &Path, staging: &Path) -> std::io::Result<()> {
    if target.exists() {
        replace(target, backup, &staging.join("failed.exe"))
    } else {
        fs::rename(backup, target)
    }
}

// true means no UI should launch, even if the helper returns an error.
pub fn helper_mode(key: &str, current: &str) -> bool {
    let mut args = std::env::args_os().skip(1);
    if args.next().as_deref() != Some(OsStr::new("--portable-update-helper")) {
        return false;
    }
    let res: Result<(), String> = (|| {
        let target = PathBuf::from(args.next().ok_or("缺少更新目标。")?)
            .canonicalize()
            .map_err(message)?;
        let pid: u32 = args
            .next()
            .and_then(|s| s.into_string().ok())
            .and_then(|s| s.parse().ok())
            .ok_or("缺少原程序进程。")?;
        if args.next().is_some() {
            return Err("更新参数不匹配。".into());
        }
        let helper = std::env::current_exe()
            .map_err(message)?
            .canonicalize()
            .map_err(message)?;
        let staging = helper.parent().ok_or("更新目录不存在。")?;
        if helper.file_name() != Some(OsStr::new(HELPER)) || !stage_parent(staging, &target) {
            return Err("更新目录不匹配。".into());
        }
        let parent = parent_process(pid, &target)?;
        let mut envelope = Vec::new();
        File::open(staging.join("manifest.json"))
            .map_err(message)?
            .take(MAX_ENVELOPE + 1)
            .read_to_end(&mut envelope)
            .map_err(message)?;
        let m = verify_envelope(&envelope, key, now()?)?;
        if Version::parse(&m.version)? <= Version::parse(current)? {
            return Err("拒绝降级。".into());
        }
        let staged = staging.join(IMAGE);
        let backup = staging.join(BACKUP);
        if backup.exists() {
            return Err("更新备份已存在。".into());
        }
        verify_image(File::open(&staged).map_err(message)?, &m)?;
        write_marker(&staging.join("helper-ready"))?;
        let elapsed = unsafe { WaitForSingleObject(parent.0, 45_000) };
        if elapsed != WAIT_OBJECT_0 {
            return Err("原程序没有退出，未替换文件。".into());
        }
        // Recheck the bytes just before replacing them, after the parent fully exited.
        verify_image(File::open(&staged).map_err(message)?, &m)?;
        if let Err(error) = replace(&target, &staged, &backup) {
            if !target.exists() && backup.exists() {
                restore(&target, &backup, staging)
                    .map_err(|_| "自动恢复失败，请用上一个版本备份恢复。")?;
            }
            if target.exists() {
                let _ = spawn(&target, &[]);
            }
            return Err(message(error));
        }
        if let Ok(mut new) = spawn(
            &target,
            &[
                OsStr::new("--portable-update-rendered"),
                staging.as_os_str(),
            ],
        ) {
            if wait_marker(&staging.join("rendered"), &mut new, ACK_WAIT) {
                let _ = write_marker(&staging.join("applied"));
                // The last version is retained in the staging folder for manual recovery.
                let _ = fs::remove_file(staging.join("manifest.json"));
                return Ok(());
            }
            let _ = new.kill();
            let _ = new.wait();
        }
        restore(&target, &backup, staging).map_err(|_| "自动恢复失败，请用上一个版本备份恢复。")?;
        let _ = spawn(&target, &[]);
        Err("新版本没有完成启动，已恢复上一个版本。".into())
    })();
    if let Err(error) = res {
        if let Ok(path) = std::env::current_exe() {
            if path.file_name() == Some(OsStr::new(HELPER)) {
                let _ = fs::write(path.with_file_name("update-error.txt"), error);
            }
        }
    }
    true
}

pub fn mark_rendered() -> Result<(), String> {
    let mut args = std::env::args_os().skip(1);
    if args.next().as_deref() != Some(OsStr::new("--portable-update-rendered")) {
        return Ok(());
    }
    let stage = PathBuf::from(args.next().ok_or("缺少更新目录。")?)
        .canonicalize()
        .map_err(message)?;
    let target = std::env::current_exe()
        .map_err(message)?
        .canonicalize()
        .map_err(message)?;
    if args.next().is_some()
        || !stage_parent(&stage, &target)
        || !stage.join(BACKUP).is_file()
        || !stage.join("helper-ready").is_file()
    {
        return Err("无法确认更新启动状态。".into());
    }
    let ack = stage.join("rendered");
    if !ack.is_file() {
        write_marker(&ack)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn windows_replaces_and_restores_in_place() {
        let dir = tempfile::tempdir().unwrap();
        let stage = dir.path().join(".yanyun-ota-test");
        fs::create_dir(&stage).unwrap();
        let old = dir.path().join("overlay.exe");
        let new = stage.join(IMAGE);
        let backup = stage.join(BACKUP);
        fs::write(&old, b"old version").unwrap();
        fs::write(&new, b"new version").unwrap();
        assert!(stage_parent(&stage, &old));
        replace(&old, &new, &backup).unwrap();
        assert_eq!(fs::read(&old).unwrap(), b"new version");
        assert_eq!(fs::read(&backup).unwrap(), b"old version");
        restore(&old, &backup, &stage).unwrap();
        assert_eq!(fs::read(&old).unwrap(), b"old version");
        assert_eq!(fs::read(stage.join("failed.exe")).unwrap(), b"new version");
    }
    #[test]
    fn update_urls_are_https_without_secrets() {
        for invalid in [
            "http://example.test/up",
            "https://user@example.test/up",
            "https://example.test:123/up",
            "https://example.test/up?token=x",
        ] {
            assert!(origin(&Url::parse(invalid).unwrap()).is_err());
        }
        assert!(origin(&Url::parse("https://example.test/up").unwrap()).is_ok());
    }
}
