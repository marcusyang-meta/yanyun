use serde::{Deserialize, Serialize};
pub mod assistant;
pub mod hotkeys;
pub mod group_reminder;
pub mod group_oauth;
pub mod group_credentials;
pub mod packet;
pub use group_reminder::set_group_reminder;
pub mod raid_triggers;
mod quick_guide;
#[cfg(test)]
mod replay_fixture;
pub mod timeline;
pub mod vision;
pub mod voices;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Scene {
    Unknown,
    Combat,
    Gear,
    Exploration,
    Activities,
}
impl Scene {
    pub fn label(self) -> &'static str {
        match self {
            Self::Unknown => "未识别当前场景",
            Self::Combat => "战斗界面",
            Self::Gear => "装备界面",
            Self::Exploration => "任务 / 探索",
            Self::Activities => "活动界面",
        }
    }
    pub fn hint(self) -> &'static str {
        match self {
            Self::Unknown => "等待可识别的画面",
            Self::Combat => "战斗记录 · 仅可见信息",
            Self::Gear => "调律计算器 · 配装建议",
            Self::Exploration => "探索攻略 · 任务指引",
            Self::Activities => "百业 · 活动 · 兑换码",
        }
    }
}
// Require specific visible interface labels. Generic combat numbers, subtitles, and chat must not be treated as events.
pub fn classify(text: &str) -> Scene {
    let s = text.to_lowercase();
    let compact: String = s.chars().filter(|c| !c.is_whitespace()).collect();
    let has = |labels: &[&str]| labels.iter().any(|x| compact.contains(&x.replace(' ', "")));
    let gear = has(&[
        "equipment attributes",
        "gear attributes",
        "attuning",
        "装备属性",
        "调律",
        "裝備屬性",
        "調律",
    ]);
    let combat = has(&[
        "boss health",
        "boss hp",
        "combat statistics",
        "damage statistics",
        "battle time",
        "combat time",
        "total damage",
        "战斗时间",
        "戰鬥時間",
        "总伤害",
        "總傷害",
        "首领血量",
        "首領血量",
        "伤害统计",
        "傷害統計",
    ]);
    let exploration = has(&[
        "quest tracking",
        "quest objective",
        "任务追踪",
        "任務追蹤",
        "任务目标",
        "任務目標",
    ]);
    let activities = has(&[
        "event calendar",
        "guild activities",
        "activity calendar",
        "活动日历",
        "活動日曆",
        "百业活动",
        "百業活動",
    ]);
    let choices = [
        (gear, Scene::Gear),
        (combat, Scene::Combat),
        (exploration, Scene::Exploration),
        (activities, Scene::Activities),
    ];
    let mut found = choices
        .into_iter()
        .filter(|(yes, _)| *yes)
        .map(|(_, scene)| scene);
    match (found.next(), found.next()) {
        (Some(scene), None) => scene,
        _ => Scene::Unknown,
    }
}
#[derive(Debug, Clone, Serialize)]
pub struct SceneEvent {
    pub scene: Scene,
    pub at_ms: u64,
}
#[derive(Debug, Clone, Serialize)]
pub struct Status {
    pub enabled: bool,
    pub phase: String,
    pub scene: Scene,
    pub label: String,
    pub hint: String,
    pub samples: u64,
    pub last_sample_ms: Option<u64>,
    pub processing_ms: Option<u64>,
    pub observed_seconds: u64,
    pub error: Option<String>,
    pub recent: Vec<SceneEvent>,
    pub session: Option<timeline::Summary>,
    pub recent_events: Vec<timeline::Event>,
    pub readings: Vec<timeline::Reading>,
    pub storage_error: Option<String>,
    pub boss_name: Option<String>,
    pub visible_boss: Option<String>,
    pub visible_dungeon: Option<String>,
    pub last_visible_boss: Option<String>,
    pub last_visible_dungeon: Option<String>,
    pub matched_dungeon: Option<String>,
    pub chinese_ocr_available: bool,
    pub game_ocr_language: Option<String>,
    pub mechanic_prompt: Option<String>,
    pub visible_mechanic_action: Option<String>,
    pub assistant: assistant::View,
    pub voice_enabled: bool,
    pub voice_pack: String,
    pub voice_available: bool,
    pub hud_visible: bool,
    pub hud_hotkey_available: bool,
    pub voice_hotkey_available: bool,
    pub group_reminder: Option<group_reminder::View>,
}
impl Default for Status {
    fn default() -> Self {
        Self {
            enabled: false,
            phase: "off".into(),
            scene: Scene::Unknown,
            label: Scene::Unknown.label().into(),
            hint: Scene::Unknown.hint().into(),
            samples: 0,
            last_sample_ms: None,
            processing_ms: None,
            observed_seconds: 0,
            error: None,
            recent: Vec::new(),
            session: None,
            recent_events: vec![],
            readings: vec![],
            storage_error: None,
            boss_name: None,
            visible_boss: None,
            visible_dungeon: None,
            last_visible_boss: None,
            last_visible_dungeon: None,
            matched_dungeon: None,
            chinese_ocr_available: false,
            game_ocr_language: None,
            mechanic_prompt: None,
            visible_mechanic_action: None,
            assistant: assistant::View::default(),
            voice_enabled: true,
            voice_pack: "energetic".into(),
            voice_available: false,
            hud_visible: true,
            hud_hotkey_available:false,
            voice_hotkey_available:false,
            group_reminder:None,
        }
    }
}
/// A currently confirmed pixel measurement is evidence of combat only when
/// OCR does not identify a different, known scene.
pub fn scene_with_bar(textual: Scene, confirmed: Option<vision::Bar>) -> Scene {
    if confirmed.is_some() && matches!(textual, Scene::Unknown | Scene::Combat) {
        Scene::Combat
    } else {
        textual
    }
}

/// Keep a previously confirmed fight through a shield or occluded red bar
/// only when the same exact Boss name AND a boss-specific mechanic are
/// independently visible. Other recognized scenes cannot be overridden.
pub fn phase_evidence(
    previous: Scene,
    textual: Scene,
    stable_boss: Option<&str>,
    visible_boss: Option<&str>,
    cue: Option<&str>,
) -> bool {
    if previous != Scene::Combat || !matches!(textual, Scene::Unknown | Scene::Combat) {
        return false;
    }
    let (Some(stable), Some(visible), Some(cue)) = (stable_boss, visible_boss, cue) else {
        return false;
    };
    let stable = assistant::canonical_boss(stable);
    assistant::canonical_boss(visible) == stable && assistant::is_boss_specific(stable, cue)
}

#[derive(Default)]
pub struct SceneFilter {
    last: Option<Scene>,
    count: u8,
    current: Option<Scene>,
}
impl SceneFilter {
    pub fn update(&mut self, scene: Scene) -> Scene {
        if self.last == Some(scene) {
            self.count = self.count.saturating_add(1)
        } else {
            self.last = Some(scene);
            self.count = 1
        };
        if self.count >= 2 {
            self.current = Some(scene)
        };
        self.current.unwrap_or(Scene::Unknown)
    }
}
// Cap each GPU readback at a small region. Bounds are normalized to survive DPI/resolution changes.
pub fn regions(w: u32, h: u32) -> Vec<(u32, u32, u32, u32)> {
    if w < 320 || h < 200 {
        return vec![];
    }
    let region = |cx: u32, cy: u32| {
        let cw = (w / 3).clamp(160, 960).min(w);
        let ch = (h / 5).clamp(90, 300).min(h);
        let x = cx.saturating_sub(cw / 2).min(w - cw);
        let y = if cy == h / 8 {0} else {cy.saturating_sub(ch / 2).min(h - ch)};
        (x, y, x + cw, y + ch)
    };
    vec![
        region(w / 6, h / 8),
        region(w / 2, h / 8),
        region(w * 5 / 6, h / 8),
        region(w / 6, h / 2),
    ]
}
#[cfg(windows)]
mod native;
#[cfg(windows)]
pub use native::{
    history, preview_voice, session, set_voice_enabled, set_voice_pack, smoke, start, status, stop,
};
#[cfg(not(windows))]
pub fn set_voice_enabled(_enabled: bool) {}
#[cfg(not(windows))]
pub fn set_voice_pack(_pack: &str) -> Result<(), String> {
    Err("Windows only".into())
}
#[cfg(not(windows))]
pub fn preview_voice() -> Result<(), String> {
    Err("Windows only".into())
}
#[cfg(not(windows))]
pub fn start(_dir: std::path::PathBuf) -> Result<(), String> {
    Err("Windows only".into())
}
#[cfg(not(windows))]
pub fn stop() -> Result<(), String> {
    Ok(())
}
#[cfg(not(windows))]
pub fn session(dir: &std::path::Path, id: &str) -> Result<timeline::Session, String> {
    timeline::load(dir, id)
}
#[cfg(not(windows))]
pub fn history(dir: &std::path::Path) -> Result<Vec<timeline::Summary>, String> {
    timeline::list(dir)
}
#[cfg(not(windows))]
pub fn status() -> Status {
    Status::default()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn conservative_scene() {
        assert_eq!(classify("GEAR ATTRIBUTES\nCrit 30%"), Scene::Gear);
        assert_eq!(classify("首领血量"), Scene::Combat);
        assert_eq!(classify("quest tracking"), Scene::Exploration);
        assert_eq!(classify("Event Calendar"), Scene::Activities);
        assert_eq!(classify("Combat 123456 Boss"), Scene::Unknown);
        assert_eq!(classify("Equipment attributes Boss HP"), Scene::Unknown);
    }
    #[test]
    fn stable_transition() {
        let mut f = SceneFilter::default();
        assert_eq!(f.update(Scene::Gear), Scene::Unknown);
        assert_eq!(f.update(Scene::Gear), Scene::Gear);
        assert_eq!(f.update(Scene::Unknown), Scene::Gear);
        assert_eq!(f.update(Scene::Unknown), Scene::Unknown);
    }
    #[test]
    fn bounded_readback() {
        for (w, h) in [(320, 200), (1920, 1080), (3840, 2160), (7680, 4320)] {
            for (x, y, r, b) in regions(w, h) {
                assert!(r <= w && b <= h && r > x && b > y && r - x <= 960 && b - y <= 300)
            }
        }
        assert!(regions(100, 100).is_empty());
    }
    #[test]
    fn shield_phase_requires_same_visible_boss_and_specific_cue() {
        assert!(phase_evidence(
            Scene::Combat,
            Scene::Unknown,
            Some("Wayfarer"),
            Some("Wayfarer"),
            Some("Dragonspine Sunderer")
        ));
        assert!(!phase_evidence(
            Scene::Combat,
            Scene::Gear,
            Some("Wayfarer"),
            Some("Wayfarer"),
            Some("Dragonspine Sunderer")
        ));
        assert!(!phase_evidence(
            Scene::Unknown,
            Scene::Unknown,
            Some("Wayfarer"),
            Some("Wayfarer"),
            Some("Dragonspine Sunderer")
        ));
        assert!(!phase_evidence(
            Scene::Combat,
            Scene::Unknown,
            Some("Wayfarer"),
            Some("Peng"),
            Some("Dragonspine Sunderer")
        ));
        assert!(!phase_evidence(
            Scene::Combat,
            Scene::Unknown,
            Some("Wayfarer"),
            Some("Wayfarer"),
            Some("Core Break")
        ));
    }
}
