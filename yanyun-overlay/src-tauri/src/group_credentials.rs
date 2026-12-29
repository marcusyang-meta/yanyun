use serde_json::Value;
#[tauri::command]
pub fn group_credentials_save(client_id:String,refresh_token:String)->Result<(),String>{
    yanyun_companion::group_credentials::group_credentials_save(client_id,refresh_token)
}
#[tauri::command]
pub fn group_credentials_load()->Result<Option<Value>,String>{
    yanyun_companion::group_credentials::group_credentials_load()
}
#[tauri::command]
pub fn group_credentials_clear()->Result<(),String>{
    yanyun_companion::group_credentials::group_credentials_clear()
}
