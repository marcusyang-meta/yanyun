// Windows Credential Manager: the refresh grant is encrypted by the OS for
// the current user's local machine. No token is written to WebView storage,
// a config file, a command line, or logs. The access token is memory-only.
use serde_json::{json, Value};
fn valid(s: &str) -> bool {
    (16..=256).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}
fn encode(client_id: &str, refresh_token: &str) -> Result<Vec<u8>, String> {
    if !valid(client_id) || !valid(refresh_token) { return Err("Invalid credential format".into()); }
    Ok(format!("{client_id}\n{refresh_token}").into_bytes())
}
fn decode(data: &[u8]) -> Result<Value, String> {
    if data.len() > 513 { return Err("Invalid credential format".into()); }
    let s = std::str::from_utf8(data).map_err(|_| "Invalid credential format")?;
    let (client_id, refresh_token) = s.split_once('\n').ok_or("Invalid credential format")?;
    if !valid(client_id) || !valid(refresh_token) { return Err("Invalid credential format".into()); }
    Ok(json!({"clientId":client_id,"refreshToken":refresh_token}))
}

#[cfg(target_os="windows")]
mod win {
    use super::*;
    use std::{ffi::c_void, ptr};
    const CRED_TYPE_GENERIC:u32=1;
    const CRED_PERSIST_LOCAL_MACHINE:u32=2;
    const ERROR_NOT_FOUND:i32=1168;
    const MAX_BLOB:usize=513;
    #[repr(C)]
    struct FileTime { low:u32, high:u32 }
    #[repr(C)]
    struct Credential {
        flags:u32, kind:u32, target:*mut u16, comment:*mut u16, last_written:FileTime,
        blob_size:u32, blob:*mut u8, persist:u32, attribute_count:u32, attributes:*mut c_void,
        target_alias:*mut u16, username:*mut u16,
    }
    #[link(name="Advapi32")]
    extern "system" {
        fn CredReadW(target:*const u16,kind:u32,flags:u32,credential:*mut *mut Credential)->i32;
        fn CredWriteW(credential:*const Credential,flags:u32)->i32;
        fn CredDeleteW(target:*const u16,kind:u32,flags:u32)->i32;
        fn CredFree(buffer:*mut c_void);
    }
    const TARGET:&str="Yanyun.Companion.OAuth.Read.v1";
    fn target(name:&str)->Vec<u16>{name.encode_utf16().chain([0]).collect()}
    fn error_not_found()->bool {std::io::Error::last_os_error().raw_os_error()==Some(ERROR_NOT_FOUND)}
    struct Guard(*mut Credential);
    impl Drop for Guard { fn drop(&mut self){unsafe {CredFree(self.0.cast())}} }
    pub fn save(client_id:&str,refresh_token:&str)->Result<(),String>{save_for(TARGET,client_id,refresh_token)}
    fn save_for(name:&str,client_id:&str,refresh_token:&str)->Result<(),String>{
        let mut blob=encode(client_id,refresh_token)?;
        // Generic credentials need no Windows username; it is merely a
        // readable label, not the user's Yanyun/Discord identity.
        let mut name=target(name);
        let mut label:Vec<u16>="Yanyun read-only OAuth".encode_utf16().chain([0]).collect();
        let value=Credential{flags:0,kind:CRED_TYPE_GENERIC,target:name.as_mut_ptr(),comment:ptr::null_mut(),
            last_written:FileTime{low:0,high:0},blob_size:blob.len() as u32,blob:blob.as_mut_ptr(),
            persist:CRED_PERSIST_LOCAL_MACHINE,attribute_count:0,attributes:ptr::null_mut(),
            target_alias:ptr::null_mut(),username:label.as_mut_ptr()};
        let ok=unsafe {CredWriteW(&value,0)};
        blob.fill(0);
        if ok!=0{Ok(())}else{Err("Windows Credential Manager could not save login".into())}
    }
    pub fn load()->Result<Option<Value>,String>{load_for(TARGET)}
    fn load_for(name:&str)->Result<Option<Value>,String>{
        let name=target(name);let mut raw=ptr::null_mut();
        let ok=unsafe{CredReadW(name.as_ptr(),CRED_TYPE_GENERIC,0,&mut raw)};
        if ok==0 {return if error_not_found(){Ok(None)}else{Err("Windows Credential Manager unavailable".into())}}
        if raw.is_null(){return Err("Windows Credential Manager returned no login".into())}
        let guard=Guard(raw);
        let cred=unsafe{&mut *guard.0};
        if cred.kind!=CRED_TYPE_GENERIC||cred.blob.is_null()||cred.blob_size==0||cred.blob_size as usize>MAX_BLOB {return Err("Invalid credential format".into())}
        let data=unsafe{std::slice::from_raw_parts_mut(cred.blob,cred.blob_size as usize)};
        let result=decode(data);
        data.fill(0);
        result.map(Some)
    }
    pub fn clear()->Result<(),String>{clear_for(TARGET)}
    fn clear_for(name:&str)->Result<(),String>{
        let name=target(name);let ok=unsafe{CredDeleteW(name.as_ptr(),CRED_TYPE_GENERIC,0)};
        if ok!=0||error_not_found(){Ok(())}else{Err("Windows Credential Manager could not remove login".into())}
    }
    #[cfg(test)]
    mod tests {
        use super::*;
        #[test]
        fn real_windows_credential_manager_round_trip_and_rotation() {
            // Disposable isolated synthetic entry; never touch actual saved login.
            let key=format!("Yanyun.Companion.Test.{}",std::process::id());
            struct Cleanup(String);
            impl Drop for Cleanup {fn drop(&mut self){let _=clear_for(&self.0);}}
            let _cleanup=Cleanup(key.clone());
            let c="yyc_abcdefghijklmnopqrstuv";let r="yygr_abcdefghijklmnopqrstuv";
            let rotated="yygr_rotatedabcdefghijklmnopqrstuv";
            clear_for(&key).unwrap();assert!(load_for(&key).unwrap().is_none());
            save_for(&key,c,r).unwrap();assert_eq!(load_for(&key).unwrap().unwrap()["refreshToken"],r);
            save_for(&key,c,rotated).unwrap();assert_eq!(load_for(&key).unwrap().unwrap()["refreshToken"],rotated);
            clear_for(&key).unwrap();assert!(load_for(&key).unwrap().is_none());
        }
    }
}
pub fn group_credentials_save(client_id:String,refresh_token:String)->Result<(),String>{
    #[cfg(target_os="windows")] {win::save(&client_id,&refresh_token)}
    #[cfg(not(target_os="windows"))] {let _=(client_id,refresh_token);Err("Windows Credential Manager unavailable".into())}
}
pub fn group_credentials_load()->Result<Option<Value>,String>{
    #[cfg(target_os="windows")] {win::load()}
    #[cfg(not(target_os="windows"))] {Ok(None)}
}
pub fn group_credentials_clear()->Result<(),String>{
    #[cfg(target_os="windows")] {win::clear()}
    #[cfg(not(target_os="windows"))] {Ok(())}
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn credential_format_round_trip_and_bounds(){
        let c="yyc_abcdefghijklmnopqrstuv";let r="yygr_abcdefghijklmnopqrstuv";
        let payload=encode(c,r).unwrap();let result=decode(&payload).unwrap();
        assert_eq!(result["clientId"],c);assert_eq!(result["refreshToken"],r);
        assert!(encode("bad",r).is_err());assert!(decode(b"invalid").is_err());assert!(decode(&vec![b'x';514]).is_err());
    }
}
