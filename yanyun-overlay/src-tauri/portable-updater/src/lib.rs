//! Authentication and bounds for the standalone Windows executable update channel.
use ed25519_dalek::{Signature, VerifyingKey};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::io::Read;

#[cfg(windows)]
pub mod windows;

pub const MAX_ENVELOPE: u64 = 24 * 1024;
pub const MAX_IMAGE: u64 = 96 * 1024 * 1024;
const DOMAIN: &[u8] = b"YANYUN-PORTABLE-UPDATE-V1\0";
const MAX_LIFETIME: u64 = 180 * 24 * 60 * 60;

#[derive(Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Version(u32, u32, u32);

impl Version {
    pub fn parse(s: &str) -> Result<Self, String> {
        let nums: Vec<_> = s.split('.').collect();
        if nums.len() != 3
            || nums.iter().any(|s| {
                s.is_empty()
                    || s.len() > 10
                    || !s.bytes().all(|b| b.is_ascii_digit())
                    || (s.len() > 1 && s.starts_with('0'))
            })
        {
            return Err("更新版本格式无效。".into());
        }
        let parse = |s: &str| {
            s.parse::<u32>()
                .map_err(|_| "更新版本格式无效。".to_string())
        };
        Ok(Self(parse(nums[0])?, parse(nums[1])?, parse(nums[2])?))
    }
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope {
    payload: String,
    signature: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Manifest {
    pub schema: u32,
    pub channel: String,
    pub target: String,
    pub version: String,
    pub asset_url: String,
    pub sha256: String,
    pub bytes: u64,
    pub issued_at: u64,
    pub expires_at: u64,
}

fn unhex<const N: usize>(value: &str) -> Result<[u8; N], String> {
    if value.len() != 2 * N || !value.is_ascii() {
        return Err("签名或哈希格式无效。".into());
    }
    let mut result = [0; N];
    for (i, byte) in result.iter_mut().enumerate() {
        *byte = u8::from_str_radix(&value[i * 2..i * 2 + 2], 16)
            .map_err(|_| "签名或哈希格式无效。".to_string())?;
    }
    Ok(result)
}

pub fn verify_envelope(body: &[u8], trusted_key: &str, now: u64) -> Result<Manifest, String> {
    if body.len() as u64 > MAX_ENVELOPE {
        return Err("更新清单过大。".into());
    }
    let envelope: Envelope = serde_json::from_slice(body).map_err(|_| "更新清单无效。")?;
    let key = VerifyingKey::from_bytes(&unhex(trusted_key)?).map_err(|_| "更新公钥无效。")?;
    let sig = Signature::from_bytes(&unhex(&envelope.signature)?);
    let mut msg = DOMAIN.to_vec();
    msg.extend_from_slice(envelope.payload.as_bytes());
    key.verify_strict(&msg, &sig)
        .map_err(|_| "更新签名验证失败。")?;
    let m: Manifest =
        serde_json::from_str(&envelope.payload).map_err(|_| "已签名清单格式无效。")?;
    if m.schema != 1 || m.channel != "stable" || m.target != "windows-x86_64" {
        return Err("更新渠道或平台不匹配。".into());
    }
    Version::parse(&m.version)?;
    if m.bytes < 70 || m.bytes > MAX_IMAGE || m.asset_url.len() > 2048 {
        return Err("更新文件大小或地址无效。".into());
    }
    unhex::<32>(&m.sha256)?;
    if m.issued_at > now.saturating_add(300)
        || m.expires_at <= now
        || m.expires_at <= m.issued_at
        || m.expires_at - m.issued_at > MAX_LIFETIME
    {
        return Err("更新清单已过期或时间无效，请检查系统时间。".into());
    }
    Ok(m)
}

pub fn verify_image<R: Read>(image: R, version: &Manifest) -> Result<(), String> {
    let mut buf = [0; 32 * 1024];
    let mut reader = image.take(version.bytes + 1);
    let mut hash = Sha256::new();
    let mut received = 0;
    let mut header = Vec::new();
    loop {
        let n = reader.read(&mut buf).map_err(|_| "无法读取更新文件。")?;
        if n == 0 {
            break;
        }
        received += n as u64;
        if header.len() < 16 * 1024 {
            let to_collect = n.min(16 * 1024 - header.len());
            header.extend_from_slice(&buf[..to_collect]);
        }
        hash.update(&buf[..n]);
    }
    let actual: [u8; 32] = hash.finalize().into();
    if received != version.bytes || actual != unhex::<32>(&version.sha256)? {
        return Err("下载文件大小或 SHA-256 与签名清单不一致。".into());
    }
    if header.len() < 64 || &header[..2] != b"MZ" {
        return Err("更新文件不是 Windows 可执行程序。".into());
    }
    let pe = u32::from_le_bytes(header[60..64].try_into().unwrap()) as usize;
    let Some(machine) = pe.checked_add(6).and_then(|end| header.get(pe..end)) else {
        return Err("更新文件的 Windows 头部无效。".into());
    };
    if machine != b"PE\0\0\x64\x86" {
        return Err("更新文件不是 64 位 Windows 程序。".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};
    use serde_json::{json, Value};

    // Public, deterministic test material; never accepted by production builds unless someone
    // deliberately compiles this key into them. This is not a production signing secret.
    const TEST_BYTES: [u8; 32] = [29; 32];
    fn hex(bytes: &[u8]) -> String {
        bytes.iter().map(|x| format!("{x:02x}")).collect()
    }
    fn file() -> Vec<u8> {
        let mut bytes = vec![0; 160];
        bytes[..2].copy_from_slice(b"MZ");
        bytes[60] = 120;
        bytes[120..126].copy_from_slice(b"PE\0\0\x64\x86");
        bytes
    }
    fn payload() -> Value {
        let file = file();
        json!({"schema":1,"channel":"stable","target":"windows-x86_64","version":"0.4.7",
            "asset_url":"https://example.test/portable.exe","sha256":hex(&Sha256::digest(&file)),
            "bytes":file.len(),"issued_at":1_000_000,"expires_at":1_004_000})
    }
    fn signed(p: Value) -> Vec<u8> {
        let payload = p.to_string();
        let mut data = DOMAIN.to_vec();
        data.extend(payload.as_bytes());
        let signature = SigningKey::from_bytes(&TEST_BYTES).sign(&data);
        serde_json::to_vec(&json!({"payload":payload,"signature":hex(&signature.to_bytes())}))
            .unwrap()
    }
    fn key() -> String {
        hex(SigningKey::from_bytes(&TEST_BYTES)
            .verifying_key()
            .as_bytes())
    }
    fn verify(data: &[u8]) -> Result<Manifest, String> {
        verify_envelope(data, &key(), 1_000_100)
    }

    #[test]
    fn valid_signed_manifest_and_windows_image() {
        let m = verify(&signed(payload())).unwrap();
        assert_eq!(m.version, "0.4.7");
        verify_image(&file()[..], &m).unwrap();
    }
    #[test]
    fn changed_payload_and_wrong_key_are_rejected() {
        let data = signed(payload());
        let mut envelope: Value = serde_json::from_slice(&data).unwrap();
        envelope["payload"] = json!(envelope["payload"]
            .as_str()
            .unwrap()
            .replace("0.4.7", "0.4.8"));
        assert!(verify(&serde_json::to_vec(&envelope).unwrap()).is_err());
        let another = SigningKey::from_bytes(&[30; 32]).verifying_key();
        assert!(verify_envelope(&data, &hex(another.as_bytes()), 1_000_100).is_err());
    }
    #[test]
    fn expiry_wrong_target_and_malformed_fields_are_rejected() {
        for (field, value) in [
            ("expires_at", json!(1_000_100)),
            ("issued_at", json!(1_003_000)),
            ("target", json!("windows-arm64")),
            ("channel", json!("nightly")),
            ("bytes", json!(MAX_IMAGE + 1)),
            ("version", json!("0.04.7")),
        ] {
            let mut p = payload();
            p[field] = value;
            assert!(verify(&signed(p)).is_err(), "{field}");
        }
    }
    #[test]
    fn length_hash_and_windows_machine_are_independent_checks() {
        let m = verify(&signed(payload())).unwrap();
        let mut image = file();
        image[80] = 1;
        assert!(verify_image(&image[..], &m).is_err());
        assert!(verify_image(&image[..150], &m).is_err());
        image[124] = 0x4c;
        image[125] = 0x01;
        let mut p = payload();
        p["sha256"] = json!(hex(&Sha256::digest(&image)));
        let verified = verify(&signed(p)).unwrap();
        assert!(verify_image(&image[..], &verified).is_err());
    }
    #[test]
    fn versions_compare_numerically_and_reject_ambiguous_values() {
        assert!(Version::parse("0.4.10").unwrap() > Version::parse("0.4.9").unwrap());
        assert!(Version::parse("0.4.6").unwrap() > Version::parse("0.4.5").unwrap());
        for bad in [
            "0.4",
            "v0.4.7",
            "0.4.7-beta",
            "0.4.7 ",
            "0.4.-1",
            "0.4.4294967296",
            "0.04.6",
        ] {
            assert!(Version::parse(bad).is_err(), "{bad}");
        }
    }
}
