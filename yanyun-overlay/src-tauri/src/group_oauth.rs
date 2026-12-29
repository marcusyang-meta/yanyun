//! Thin command wrappers; the bounded loopback and OAuth browser URL validation
//! live in the companion crate so native CI exercises the real implementation.
#[tauri::command]
pub fn group_login_begin(state:String)->Result<u16,String>{
    yanyun_companion::group_oauth::group_login_begin(state)
}
#[tauri::command]
pub fn group_login_open(client_id:String,challenge:String,state:String,port:u16)->Result<(),String>{
    yanyun_companion::group_oauth::group_login_open(client_id,challenge,state,port)
}
#[tauri::command]
pub fn group_login_poll(state:String)->Result<Option<String>,String>{
    yanyun_companion::group_oauth::group_login_poll(state)
}
#[tauri::command]
pub fn group_login_cancel()->Result<(),String>{
    yanyun_companion::group_oauth::group_login_cancel()
}
#[tauri::command]
pub fn group_open_roster(slug:String,id:Option<String>)->Result<(),String>{
    yanyun_companion::group_oauth::group_open_roster(slug,id)
}
