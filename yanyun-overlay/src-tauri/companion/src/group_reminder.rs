//! Minimal, in-memory next departure passed by the authenticated read-only
//! grouping client. No roster/credentials/activity mutation or background IO.
use serde::Serialize;
use std::sync::{Mutex,OnceLock};
use std::time::{SystemTime,UNIX_EPOCH};
const MAX_FUTURE_MS:u64=30*24*60*60*1000;
const STALE_MS:u64=15*60*1000;
const AFTER_MS:u64=2*60*1000;
#[derive(Clone,Debug)]
struct Reminder {title:String,starts_at_ms:u64,updated_at_ms:u64}
#[derive(Clone,Debug,PartialEq,Eq,Serialize)]
pub struct View {pub title:String,pub starts_at_ms:u64,pub minutes_until:u64,pub due:bool,pub soon:bool}
static NEXT:OnceLock<Mutex<Option<Reminder>>>=OnceLock::new();
fn now()->u64 {SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64}
fn state()->&'static Mutex<Option<Reminder>> {NEXT.get_or_init(||Mutex::new(None))}
fn make(title:Option<String>,starts_at_ms:Option<u64>,at:u64)->Result<Option<Reminder>,String>{
    match (title,starts_at_ms){
        (None,None)=>Ok(None),
        (Some(title),Some(starts_at_ms))=>{
            // Avoid control text/bidi overrides in the native drawn label.
            let title:String=title.chars().filter(|c|!c.is_control()&&!matches!(*c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}')).take(60).collect();
            let title=title.trim();
            if title.is_empty()||starts_at_ms<at.saturating_sub(AFTER_MS)||starts_at_ms>at.saturating_add(MAX_FUTURE_MS){
                return Err("Invalid departure title or time".into());
            }
            Ok(Some(Reminder{title:title.into(),starts_at_ms,updated_at_ms:at}))
        }
        _=>Err("Departure reminder needs both title and time (or neither)".into())
    }
}
pub fn set_group_reminder(title:Option<String>,starts_at_ms:Option<u64>)->Result<(),String>{
    let next=make(title,starts_at_ms,now())?;
    *state().lock().map_err(|_|"Group reminder unavailable")?=next;Ok(())
}
fn view_at(r:&Reminder,at:u64)->Option<View>{
    if at.saturating_sub(r.updated_at_ms)>STALE_MS||at>r.starts_at_ms.saturating_add(AFTER_MS){return None;}
    let remaining=r.starts_at_ms.saturating_sub(at);
    Some(View{title:r.title.clone(),starts_at_ms:r.starts_at_ms,minutes_until:remaining.div_ceil(60_000),due:remaining==0,soon:remaining<=5*60*1000})
}
pub fn view()->Option<View>{
    let next=state().lock().ok()?;view_at(next.as_ref()?,now())
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn reminder_counts_down_and_expires_or_stales(){
        let at=1_800_000_000_000;let r=make(Some("双十\n车".into()),Some(at+6*60_000),at).unwrap().unwrap();
        assert_eq!(view_at(&r,at).unwrap().title,"双十车");
        assert_eq!(view_at(&r,at).unwrap().minutes_until,6);
        assert!(view_at(&r,at+60_000).unwrap().soon);
        assert!(view_at(&r,at+6*60_000).unwrap().due);
        assert!(view_at(&r,at+8*60_000+1).is_none());
        let r=make(Some("晚车".into()),Some(at+60*60_000),at).unwrap().unwrap();
        assert!(view_at(&r,at+STALE_MS+1).is_none());
    }
    #[test]
    fn validates_minimum_and_clears(){
        let at=1_800_000_000_000;
        assert!(make(None,None,at).unwrap().is_none());
        assert!(make(Some("车".into()),None,at).is_err());
        assert!(make(Some(" ".into()),Some(at),at).is_err());
        assert!(make(Some("过期".into()),Some(at-3*60_000),at).is_err());
    }
}
