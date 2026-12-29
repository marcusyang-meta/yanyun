//! Foreground-only Windows hotkeys for the companion itself. No keyboard hook,
//! key injection, or forwarding input to the game. Registration can fail when
//! another app owns a shortcut, in which case the existing UI remains usable.
pub(crate) const HUD_ID: usize=0x5941;
pub(crate) const VOICE_ID: usize=0x5942;
pub(crate) const HUD_BIT:u8=1;
pub(crate) const VOICE_BIT:u8=2;
#[derive(Debug,Clone,Copy,PartialEq,Eq)]
pub struct ControlState {pub hud_visible:bool,pub voice_enabled:bool}
impl Default for ControlState {fn default()->Self{Self{hud_visible:true,voice_enabled:true}}}
impl ControlState {
    pub fn apply(&mut self,actions:u8,registered:u8,game_foreground:bool){
        if !game_foreground{return;}
        let accepted=actions&registered;
        if accepted&HUD_BIT!=0{self.hud_visible=!self.hud_visible;}
        if accepted&VOICE_BIT!=0{self.voice_enabled=!self.voice_enabled;}
    }
}
pub(crate) fn action(id:usize)->u8 {match id{HUD_ID=>HUD_BIT,VOICE_ID=>VOICE_BIT,_=>0}}

#[cfg(windows)]
#[derive(Default)]
pub(crate) struct NativeHotkeys{active:bool,registered:u8}
#[cfg(windows)]
impl NativeHotkeys {
    pub fn sync(&mut self, foreground:bool)->u8 {
        use windows_sys::Win32::UI::Input::KeyboardAndMouse::{RegisterHotKey,UnregisterHotKey,MOD_ALT,MOD_CONTROL,MOD_NOREPEAT,VK_F9,VK_F10};
        use std::ptr::null_mut;
        if foreground==self.active {return self.registered;}
        if foreground {
            self.active=true;
            let flags=MOD_ALT|MOD_CONTROL|MOD_NOREPEAT;
            if unsafe{RegisterHotKey(null_mut(),HUD_ID as i32,flags,VK_F9 as u32)}!=0{self.registered|=HUD_BIT;}
            if unsafe{RegisterHotKey(null_mut(),VOICE_ID as i32,flags,VK_F10 as u32)}!=0{self.registered|=VOICE_BIT;}
        } else {
            if self.registered&HUD_BIT!=0{unsafe{UnregisterHotKey(null_mut(),HUD_ID as i32)};}
            if self.registered&VOICE_BIT!=0{unsafe{UnregisterHotKey(null_mut(),VOICE_ID as i32)};}
            self.active=false;
            self.registered=0;
        }
        self.registered
    }
    pub fn registered(&self)->u8{self.registered}
}
#[cfg(windows)]
impl Drop for NativeHotkeys {fn drop(&mut self){self.sync(false);}}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn actions_only_affect_companion_when_registered_and_game_foreground(){
        let mut s=ControlState::default();
        s.apply(HUD_BIT|VOICE_BIT,HUD_BIT|VOICE_BIT,false);
        assert_eq!(s,ControlState::default());
        s.apply(HUD_BIT|VOICE_BIT,HUD_BIT,true);
        assert_eq!(s,ControlState{hud_visible:false,voice_enabled:true});
        s.apply(VOICE_BIT,VOICE_BIT,true);
        assert!(!s.voice_enabled);
        s.apply(HUD_BIT|VOICE_BIT,HUD_BIT|VOICE_BIT,true);
        assert_eq!(s,ControlState::default());
    }
    #[test]
    fn unknown_ids_and_surplus_messages_cannot_toggle(){
        assert_eq!(action(0),0);assert_eq!(action(HUD_ID),HUD_BIT);assert_eq!(action(VOICE_ID),VOICE_BIT);
        let mut s=ControlState::default();
        // Press/release twice before the next pump leaves same state; no key repeat.
        s.apply(action(HUD_ID)^action(HUD_ID),HUD_BIT,true);
        assert_eq!(s,ControlState::default());
    }
}

#[cfg(all(test,windows))]
mod native_tests {
    use super::*;
    #[test]
    fn isolated_windows_registers_and_releases_hotkeys(){
        let mut keys=NativeHotkeys::default();
        let mask=keys.sync(true);
        println!("COMPANION_HOTKEYS registered_mask={mask} (actual keyboard not injected)");
        assert_eq!(keys.registered(),mask);
        assert_eq!(keys.sync(false),0);
        assert_eq!(keys.registered(),0);
    }
}
