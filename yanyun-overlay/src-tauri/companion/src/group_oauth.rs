// RFC 8252 loopback callback; no custom URI registry, cookie extraction, or token storage.
// The browser receives only PKCE challenge/state, never bearer credentials.
use std::{io::{Read, Write}, net::{TcpListener, TcpStream}, sync::{Mutex, atomic::{AtomicBool, Ordering}, Arc}, time::{Duration, Instant}};
struct Pending { port: u16, state: String, result: Arc<Mutex<Option<String>>>, stop: Arc<AtomicBool> }
static LOGIN: Mutex<Option<Pending>> = Mutex::new(None);
fn safe_token(s: &str) -> bool { (16..=256).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') }
fn safe_slug(s: &str) -> bool { !s.is_empty() && s.len()<=80 && s.bytes().all(|b| b.is_ascii_alphanumeric() || b==b'-' || b==b'_') }
fn callback(path: &str, state: &str) -> Option<String> {
    let q = path.strip_prefix("/oauth/callback?")?;
    let mut got_state=None; let mut code=None; let mut denied=false;
    for param in q.split('&') {
        let (k,v)=param.split_once('=')?;
        match k {
            "state" if got_state.is_none() => got_state=Some(v),
            "code" if code.is_none() && safe_token(v) => code=Some(v),
            "error" if v=="access_denied" => denied=true,
            _ => return None
        }
    }
    if got_state != Some(state) { return None }
    if denied && code.is_none() { Some("denied".into()) }
    else if !denied { code.map(str::to_owned) } else { None }
}
fn handle(mut stream: TcpStream, state: &str) -> Option<String> {
    let _=stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _=stream.set_write_timeout(Some(Duration::from_secs(2)));
    let mut data=Vec::new(); let mut b=[0u8;512];
    while data.len()<8192 {
        let n=stream.read(&mut b).ok()?; if n==0 { return None }
        data.extend_from_slice(&b[..n]); if data.windows(4).any(|w|w==b"\r\n\r\n") {break}
    }
    let request=std::str::from_utf8(&data).ok()?;
    let mut parts=request.lines().next()?.split_whitespace();
    let result=if parts.next()==Some("GET") { parts.next().and_then(|p|callback(p,state)) } else {None};
    let (status, body)=if result.is_some() { ("200 OK","Return to Yanyun Companion to finish signing in. You may close this page.") } else { ("400 Bad Request","Invalid callback.") };
    let _=write!(stream,"HTTP/1.1 {}\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",status,body.len(),body);
    result
}
pub fn group_login_begin(state: String) -> Result<u16,String> {
    if !safe_token(&state) {return Err("Invalid login state".into())}
    group_login_cancel()?;
    let listener=TcpListener::bind(("127.0.0.1",0)).map_err(|_|"Unable to open local login callback")?;
    listener.set_nonblocking(true).map_err(|_|"Unable to open local login callback")?;
    let port=listener.local_addr().map_err(|_|"Unable to open local login callback")?.port();
    let result=Arc::new(Mutex::new(None)); let stop=Arc::new(AtomicBool::new(false));
    *LOGIN.lock().map_err(|_|"Login unavailable")?=Some(Pending{port,state:state.clone(),result:result.clone(),stop:stop.clone()});
    std::thread::spawn(move || {
        let began=Instant::now();
        while began.elapsed()<Duration::from_secs(1800) && !stop.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((stream,_)) => if let Some(code)=handle(stream,&state) {if let Ok(mut r)=result.lock(){*r=Some(code)};return},
                Err(_) => std::thread::sleep(Duration::from_millis(100))
            }
        }
        if !stop.load(Ordering::Relaxed) { if let Ok(mut r)=result.lock(){*r=Some("expired".into())} }
    });
    Ok(port)
}
fn browser(url: String)->Result<(),String> {
    #[cfg(target_os="windows")] {
        let root=std::env::var_os("SystemRoot").ok_or("Missing Windows system directory")?;
        std::process::Command::new(std::path::PathBuf::from(root).join("explorer.exe")).arg(url).spawn().map(|_|()).map_err(|_|"Could not open browser".into())
    }
    #[cfg(not(target_os="windows"))] {let _=url; Err("Windows only".into())}
}
pub fn group_login_open(client_id:String, challenge:String,state:String,port:u16)->Result<(),String>{
    if !safe_token(&client_id)||!safe_token(&challenge)||!safe_token(&state) {return Err("Invalid login request".into())}
    let lock=LOGIN.lock().map_err(|_|"Login unavailable")?;
    let p=lock.as_ref().ok_or("No pending login")?;
    if p.port!=port||p.state!=state {return Err("No matching login".into())}
    browser(format!("https://yanyun.app/oauth/authorize?response_type=code&client_id={client_id}&redirect_uri=http%3A%2F%2F127.0.0.1%3A{port}%2Foauth%2Fcallback&scope=read&code_challenge={challenge}&code_challenge_method=S256&state={state}&resource=https%3A%2F%2Fyanyun.app%2Fgraphql"))
}
pub fn group_login_poll(state:String)->Result<Option<String>,String>{
    let lock=LOGIN.lock().map_err(|_|"Login unavailable")?;
    let p=lock.as_ref().ok_or("No pending login")?;
    if p.state!=state {return Err("No matching login".into())}
    let r=p.result.lock().map_err(|_|"Login unavailable")?.take(); Ok(r)
}
pub fn group_login_cancel()->Result<(),String>{
    if let Some(p)=LOGIN.lock().map_err(|_|"Login unavailable")?.take(){p.stop.store(true,Ordering::Relaxed)}
    Ok(())
}
pub fn group_open_roster(slug:String,id:Option<String>)->Result<(),String>{
    if !safe_slug(&slug) {return Err("Invalid guild".into())}
    let url=match id {Some(id) if id.len()<=20 && !id.is_empty() && id.bytes().all(|b|b.is_ascii_digit())=>format!("https://yanyun.app/{slug}/car/{id}"),Some(_)=>return Err("Invalid roster".into()),None=>format!("https://yanyun.app/{slug}")};
    browser(url)
}
#[cfg(test)]
mod tests {
 use super::*;
 #[test] fn loopback_is_one_time_and_rejects_wrong_state(){
  let state="01234567890123456789".to_string();let port=group_login_begin(state.clone()).unwrap();
  let mut bad=TcpStream::connect(("127.0.0.1",port)).unwrap();bad.write_all(b"GET /oauth/callback?code=01234567890123456789&state=wrong HTTP/1.1\r\nHost: localhost\r\n\r\n").unwrap();let mut reply=String::new();bad.read_to_string(&mut reply).unwrap();assert!(reply.contains("400 Bad Request"));
  let mut good=TcpStream::connect(("127.0.0.1",port)).unwrap();write!(good,"GET /oauth/callback?code=01234567890123456789&state={state} HTTP/1.1\r\nHost: localhost\r\n\r\n").unwrap();reply.clear();good.read_to_string(&mut reply).unwrap();assert!(reply.contains("200 OK"));
  for _ in 0..100 {if group_login_poll(state.clone()).unwrap().is_some(){assert_eq!(group_login_poll(state.clone()).unwrap(),None); group_login_cancel().unwrap();return;}std::thread::sleep(Duration::from_millis(10));}
  group_login_cancel().unwrap();panic!("Missing callback code");
 }
 #[test] fn callback_validates_state_and_code(){let s="01234567890123456789"; assert_eq!(callback(&format!("/oauth/callback?code={s}&state={s}"),s),Some(s.into())); assert!(callback(&format!("/oauth/callback?code={s}&state=bad"),s).is_none());assert!(callback(&format!("/oauth/callback?code={s}&state={s}&state={s}"),s).is_none()); assert_eq!(callback(&format!("/oauth/callback?error=access_denied&state={s}"),s),Some("denied".into()));}
}
