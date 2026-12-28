//! DBM-style, read-only encounter assistant. No authoritative game event stream:
//! only exact known on-screen cues, and explicitly estimated recurring intervals.
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Clone, Copy)]
struct Rule {
    boss: &'static str,
    cue: &'static str,
    action: &'static str,
    voice: &'static str,
    learns: bool,
}
macro_rules! rule {
    ($boss:literal,$cue:literal,$action:literal,$voice:literal) => {
        Rule {
            boss: $boss,
            cue: $cue,
            action: $action,
            voice: $voice,
            learns: true,
        }
    };
}
const RULES: &[Rule] = &[
    rule!(
        "Sleeping Daoist",
        "Illusion Donkey",
        "幻驴机制，注意当前游戏提示",
        "Illusion donkeys"
    ),
    rule!(
        "Sleeping Daoist",
        "Stampede of Donkeys",
        "注意驴群，跟随当前机制提示",
        "Donkey stampede"
    ),
    rule!(
        "Sleeping Daoist",
        "Summon Dream Donkey",
        "注意召唤物，按副本机制处理",
        "Donkeys summoned"
    ),
    rule!(
        "Sleeping Daoist",
        "Levitation Curse",
        "注意浮空目标，准备救援",
        "Levitation. Watch your team"
    ),
    rule!(
        "Wayfarer",
        "Artifice Umbrella",
        "注意乘伞与碰撞机制",
        "Umbrella mechanic"
    ),
    rule!(
        "Wayfarer",
        "Artifice Umbrella: Shatter",
        "被标记者远离分身",
        "Marked players move away"
    ),
    rule!(
        "Wayfarer",
        "Hailbloom",
        "被点名者分散，准备卸势",
        "Spread if marked"
    ),
    rule!(
        "Wayfarer",
        "Hailbloom: Shatter",
        "被点名者分散，准备卸势",
        "Spread if marked"
    ),
    rule!(
        "Wayfarer",
        "Wayward Cloud",
        "注意范围伤害与乘伞",
        "Umbrellas. Area damage"
    ),
    rule!(
        "Wayfarer",
        "Artifice Halberd",
        "利用乘伞进入风暴中心",
        "Umbrellas to the center"
    ),
    rule!(
        "Wayfarer",
        "Umbrella Breaker",
        "飞伞离开预警区",
        "Move umbrellas out"
    ),
    rule!(
        "Wayfarer",
        "Dragonspine Sunderer",
        "注意挡枪，团队准备卸势",
        "Block the charge"
    ),
    rule!(
        "Wayfarer",
        "Dragonspine Sunderer - Supreme",
        "注意挡枪，团队准备卸势",
        "Block the charge"
    ),
    rule!(
        "Wayfarer",
        "Dragonspine Sunderer: Shatter",
        "飞伞移至标记位置",
        "Move umbrellas to marks"
    ),
    rule!(
        "Wayfarer",
        "Dragon Rise",
        "看点名，利用伞规避伤害",
        "Marked players. Take shelter"
    ),
    rule!(
        "Peng",
        "Lodestar - Expel",
        "注意引导落剑位置",
        "Guide the falling sword"
    ),
    rule!(
        "Peng",
        "Cage - Expel",
        "带电队友连线救人",
        "Link up. Rescue caged players"
    ),
    rule!(
        "Peng",
        "Cage - Float",
        "带电队友跳跃救援",
        "Jump and rescue"
    ),
    rule!(
        "Peng",
        "Cage - Link",
        "连线同步救援",
        "Link up. Rescue together"
    ),
    rule!(
        "Peng",
        "Magnetic Pull",
        "利用带电连线阻止蓄力",
        "Stop the ultimate"
    ),
    rule!("Peng", "Combo Clash", "离开扇形范围", "Move out"),
    rule!(
        "Peng",
        "Lodestar- Extreme",
        "注意读条，优先处理四把剑",
        "Destroy the swords"
    ),
    rule!(
        "Peng",
        "Magnetic Slash",
        "离开预警区域",
        "Move out of the fan"
    ),
    rule!(
        "Rosy-Faced Swordsworn",
        "Floral Cascade",
        "进入灯光，准备卸势",
        "Move into the light"
    ),
    rule!(
        "Rosy-Faced Swordsworn",
        "Fae Bloom",
        "分散并保持在灯光内",
        "Spread. Stay in the light"
    ),
    rule!(
        "Rosy-Faced Swordsworn",
        "Fae Shimmer",
        "被点名者准备卸势",
        "Marked players. Deflect"
    ),
    rule!(
        "Rosy-Faced Swordsworn",
        "Fae Bladefall",
        "进入灯光，准备卸势",
        "Light. Prepare to deflect"
    ),
    rule!(
        "Rosy-Faced Swordsworn",
        "Spectacle Puppet - Giant",
        "优先处理巨型傀儡",
        "Focus the giant puppet"
    ),
    rule!(
        "Yelu A'buli",
        "Wolf Drum",
        "狼灵机制，准备反制",
        "Wolf spirit. Prepare to counter"
    ),
    rule!(
        "Yelu A'buli",
        "Wolf Drum - Supreme",
        "狼灵机制，准备破盾",
        "Wolf spirit. Break the shield"
    ),
    rule!(
        "Yelu A'buli",
        "Summon Eagle",
        "注意鹰灵，准备处理召唤物",
        "Eagle spirits"
    ),
    rule!(
        "Yelu A'buli",
        "Summon Wolf",
        "优先处理狼灵",
        "Focus wolf spirits"
    ),
    rule!("Yelu A'buli", "Fox Trance", "优先处理狐火", "Focus foxfire"),
    rule!(
        "Yelu A'buli",
        "Fox Trance - Supreme",
        "鹰灵显形机制",
        "Eagle spirit. Reveal foxfire"
    ),
    rule!(
        "Yelu A'buli",
        "Foxfire Blast",
        "注意地面火，远离队友",
        "Ground fire. Move away"
    ),
    rule!(
        "Yelu A'buli",
        "Foxtance Jail",
        "狼灵进入火墙救援",
        "Wolf spirit. Rescue teammate"
    ),
    rule!(
        "Ye Wanshan",
        "Inferno Sweep",
        "注意骑兵冲锋和安全区域",
        "Cavalry charge. Move to safety"
    ),
    rule!(
        "Gilded Lament",
        "Light Candlestand",
        "注意点亮烛台",
        "Light the candlestands"
    ),
    rule!(
        "Gilded Lament",
        "Shriek",
        "注意烛台状态，准备团伤",
        "Check candlestands. Raid damage"
    ),
    rule!(
        "Gilded Lament",
        "Painted Screen Manipulation",
        "烛台状态将改变",
        "Candlestands changing"
    ),
    rule!(
        "Gilded Lament",
        "Icefly - Star",
        "点名者注意烛台状态",
        "Marked player. Check candlestands"
    ),
    rule!(
        "Gilded Lament",
        "Icefly - Moon",
        "左灭右亮",
        "Left off. Right on"
    ),
    rule!(
        "Gilded Lament",
        "Icefly - Orb",
        "拦截飞向烛台的投射物",
        "Block projectiles"
    ),
    rule!(
        "Gilded Lament",
        "Painted Screen Check - Candlestand",
        "即将检查烛台",
        "Candlestand check"
    ),
    rule!(
        "Gilded Lament",
        "Painted Screen Check - Poem",
        "按对应字站位",
        "Match your character position"
    ),
    rule!(
        "Gilded Lament",
        "Watersleeve Dance",
        "优先处理护盾",
        "Break the shield"
    ),
    rule!(
        "Xiao Han",
        "Sandstorm",
        "防御抵抗牵引",
        "Guard against sandstorm"
    ),
    rule!("Xiao Han", "Cataclysm", "优先破盾", "Break the shield"),
    rule!(
        "Xiao Han",
        "Blazing Path",
        "冲刺穿越火焰",
        "Dash through flames"
    ),
    rule!(
        "Xiao Han",
        "Damage Share",
        "防御分摊",
        "Guard and share damage"
    ),
    rule!(
        "Xiao Han",
        "Soul Shackles",
        "冲刺激断锁链",
        "Dash to break chains"
    ),
    rule!(
        "Xiao Han",
        "Sun Piercer",
        "防御来箭",
        "Guard against arrows"
    ),
    rule!(
        "Xiao Han",
        "Boulder Impact",
        "注意冲刺处理巨石",
        "Dash through boulders"
    ),
    rule!(
        "Xiao Han",
        "Arrow Rain",
        "注意把箭引到边缘",
        "Bait arrows to the edge"
    ),
    rule!(
        "*",
        "Core Break",
        "控制技能破核，集火",
        "Control and destroy the core"
    ),
    rule!(
        "*",
        "Blood Sacrifice",
        "注意被点名队友的治疗要求",
        "Blood sacrifice. Healers watch target"
    ),
    Rule {
        boss: "*",
        cue: "Bloodbath",
        action: "注意团队血量",
        voice: "Watch party health",
        learns: false,
    },
    rule!(
        "*",
        "Ferrying Immortality",
        "注意当前机制提示",
        "Mechanic warning"
    ),
];
fn compact(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(|c| c.to_lowercase())
        .collect()
}
fn canonical_boss(s: &str) -> &str {
    match s {
        "睡道人" => "Sleeping Daoist",
        "容鸢" => "Murong Yuan",
        "叶万山" => "Ye Wanshan",
        "桃靨劍姬" | "桃靥剑姬" => "Rosy-Faced Swordsworn",
        "耶律阿不里" => "Yelu A'buli",
        _ => s,
    }
}
fn get_rule(boss: &str, cue: &str) -> Option<&'static Rule> {
    let boss = canonical_boss(boss);
    RULES
        .iter()
        .find(|r| (r.boss == boss || r.boss == "*") && r.cue == cue)
}
/// Only exact normalized known cue lines. A generic substring in chat or a
/// different boss's cue is not treated as an urgent warning.
pub fn recognize_cue(boss: &str, text: &str) -> Option<&'static str> {
    let boss = canonical_boss(boss);
    let mut found = None;
    for line in text.lines().take(60) {
        let mut key = compact(line);
        if boss == "Sleeping Daoist" && matches!(key.as_str(), "幻象驴" | "幻象驢") {
            key = compact("Illusion Donkey");
        }
        for r in RULES.iter().filter(|r| r.boss == boss || r.boss == "*") {
            if !key.is_empty() && key == compact(r.cue) {
                if found.is_some_and(|old| old != r.cue) {
                    return None;
                }
                found = Some(r.cue);
            }
        }
    }
    found
}
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct Warning {
    pub cue: String,
    pub text: String,
    pub estimated: bool,
    pub until_ms: u64,
}
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct Speech {
    pub id: u64,
    pub text: String,
    pub until_ms: u64,
}
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct Timer {
    pub cue: String,
    pub remaining_seconds: u64,
    pub remaining_permille: u64,
    pub estimated: bool,
}
#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
pub struct View {
    pub active: bool,
    pub boss: Option<String>,
    pub observed_seconds: u64,
    pub warning: Option<Warning>,
    pub timers: Vec<Timer>,
    pub speech: Option<Speech>,
}
#[derive(Default)]
struct History {
    previous: Option<u64>,
    last: Option<u64>,
    due: Option<(u64, u64)>, // deadline, learned period
    notified: bool,
}
#[derive(Default)]
pub struct Engine {
    started: Option<u64>,
    boss: Option<String>,
    last_frame: Option<u64>,
    last_boss: Option<u64>,
    active_cue: Option<(String, u64)>,
    history: BTreeMap<String, History>,
    warning: Option<Warning>,
    speech: Option<Speech>,
    sequence: u64,
}
impl Engine {
    pub fn clear(&mut self) {
        let seq = self.sequence;
        *self = Self::default();
        self.sequence = seq; // do not reuse speech IDs after focus loss
    }
    fn alert(&mut self, t: u64, r: &Rule, estimated: bool) {
        self.sequence = self.sequence.saturating_add(1);
        self.warning = Some(Warning {
            cue: r.cue.into(),
            text: if estimated {
                format!("预计即将出现：{}", r.action)
            } else {
                r.action.into()
            },
            estimated,
            until_ms: t + 3500,
        });
        self.speech = Some(Speech {
            id: self.sequence,
            text: if estimated {
                format!("Estimated soon. {}", r.voice)
            } else {
                r.voice.into()
            },
            until_ms: t + 2500,
        });
    }
    pub fn sample(
        &mut self,
        t: u64,
        combat: bool,
        confirmed_boss: Option<&str>,
        raw_boss: Option<&str>,
        cue: Option<&str>,
    ) {
        if !combat {
            self.clear();
            return;
        }
        if self
            .last_frame
            .is_some_and(|last| t.saturating_sub(last) >= 5000)
        {
            self.clear();
        }
        self.last_frame = Some(t);
        if self.started.is_none() {
            self.started = Some(t);
        }
        if let Some(b) = confirmed_boss {
            let b = canonical_boss(b);
            if self.boss.as_deref() != Some(b) {
                // Boss switching cannot inherit timers or a spoken warning.
                let seq = self.sequence;
                *self = Self::default();
                self.sequence = seq;
                self.started = Some(t);
                self.last_frame = Some(t);
                self.boss = Some(b.into());
            }
            self.last_boss = Some(t);
        }
        if self
            .last_boss
            .is_some_and(|last| t.saturating_sub(last) >= 5000)
        {
            self.clear();
            self.started = Some(t);
            self.last_frame = Some(t);
        }
        if self
            .active_cue
            .as_ref()
            .is_some_and(|(_, last)| t.saturating_sub(*last) >= 1500)
            && cue.is_none()
        {
            self.active_cue = None;
        }
        let Some(boss) = self.boss.clone() else {
            return;
        };
        if raw_boss.is_some_and(|b| canonical_boss(b) != boss) {
            return;
        }
        let Some(r) = cue.and_then(|cue| get_rule(&boss, cue)) else {
            return;
        };
        if let Some((active, last)) = self.active_cue.as_mut() {
            if active == r.cue {
                *last = t;
                return;
            }
        }
        self.active_cue = Some((r.cue.into(), t));
        let h = self.history.entry(r.cue.into()).or_default();
        if h.last.is_some_and(|last| t.saturating_sub(last) < 3000) {
            return;
        }
        h.due = None;
        h.notified = false;
        if r.learns {
            if let (Some(first), Some(last)) = (h.previous, h.last) {
                let a = last.saturating_sub(first);
                let b = t.saturating_sub(last);
                let period = (a + b) / 2;
                let tolerance = (period / 8).clamp(1000, 3000);
                if (6000..=180000).contains(&a)
                    && (6000..=180000).contains(&b)
                    && a.abs_diff(b) <= tolerance
                {
                    h.due = Some((t + period, period));
                }
            }
        }
        h.previous = h.last;
        h.last = Some(t);
        self.alert(t, r, false);
    }
    pub fn tick(&mut self, t: u64) {
        if self
            .last_frame
            .is_none_or(|last| t.saturating_sub(last) >= 5000)
        {
            self.clear();
            return;
        }
        if self
            .last_boss
            .is_some_and(|last| t.saturating_sub(last) >= 5000)
        {
            self.clear();
            return;
        }
        if self.warning.as_ref().is_some_and(|w| t >= w.until_ms) {
            self.warning = None;
        }
        if self.speech.as_ref().is_some_and(|s| t >= s.until_ms) {
            self.speech = None;
        }
        let mut upcoming: Option<(String, u64)> = None;
        for (cue, h) in &mut self.history {
            if let Some((due, _)) = h.due {
                if t >= due {
                    // A missed estimate invalidates that timer. Never free-running guesses.
                    h.due = None;
                } else if !h.notified
                    && due - t <= 5000
                    && upcoming.as_ref().is_none_or(|(_, d)| due < *d)
                {
                    upcoming = Some((cue.clone(), due));
                }
            }
        }
        if self.warning.is_some() {
            return;
        }
        if let (Some((cue, _)), Some(boss)) = (upcoming, self.boss.clone()) {
            if let Some(r) = get_rule(&boss, &cue) {
                if let Some(h) = self.history.get_mut(&cue) {
                    h.notified = true;
                }
                self.alert(t, r, true);
            }
        }
    }
    pub fn view(&self, t: u64) -> View {
        let mut timers: Vec<_> = self
            .history
            .iter()
            .filter_map(|(cue, h)| {
                let (due, period) = h.due?;
                if t >= due {
                    return None;
                }
                let remaining = due - t;
                Some(Timer {
                    cue: cue.clone(),
                    remaining_seconds: remaining.div_ceil(1000),
                    remaining_permille: (remaining * 1000 / period).min(1000),
                    estimated: true,
                })
            })
            .collect();
        timers.sort_by_key(|x| x.remaining_seconds);
        timers.truncate(3);
        View {
            active: self.started.is_some(),
            boss: self.boss.clone(),
            observed_seconds: self.started.map_or(0, |s| t.saturating_sub(s) / 1000),
            warning: self.warning.clone(),
            timers,
            speech: self.speech.clone(),
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn sample(e: &mut Engine, t: u64, cue: Option<&str>) {
        e.sample(t, true, Some("Wayfarer"), Some("Wayfarer"), cue)
    }
    #[test]
    fn exact_known_one_frame_alert_no_repeat() {
        assert_eq!(
            recognize_cue("Wayfarer", "Dragon Rise"),
            Some("Dragon Rise")
        );
        assert_eq!(recognize_cue("Peng", "Dragon Rise"), None);
        assert_eq!(recognize_cue("Wayfarer", "someone said Dragon Rise"), None);
        assert_eq!(
            recognize_cue("Wayfarer", "Dragon Rise\nUmbrella Breaker"),
            None
        );
        let mut e = Engine::default();
        sample(&mut e, 1000, Some("Dragon Rise"));
        let first = e.view(1000);
        assert!(!first.warning.unwrap().estimated);
        let id = first.speech.unwrap().id;
        sample(&mut e, 1750, Some("Dragon Rise"));
        assert_eq!(e.view(1750).speech.unwrap().id, id);
        sample(&mut e, 2500, None);
        sample(&mut e, 3250, Some("Dragon Rise"));
        assert_eq!(e.sequence, id); // OCR flicker did not make a second cast
    }
    #[test]
    fn timers_only_after_three_regular_observations_and_expire() {
        let mut e = Engine::default();
        for t in (0..=41000).step_by(1000) {
            sample(
                &mut e,
                t,
                if [1000, 21000, 41000].contains(&t) {
                    Some("Dragon Rise")
                } else {
                    None
                },
            );
            e.tick(t);
        }
        let v = e.view(41000);
        assert_eq!(v.timers.len(), 1);
        assert_eq!(v.timers[0].remaining_seconds, 20);
        assert!(v.timers[0].estimated);
        for t in (42000..=56000).step_by(1000) {
            sample(&mut e, t, None);
            e.tick(t);
        }
        let v = e.view(56000);
        assert!(v.warning.unwrap().estimated);
        let id = e.sequence;
        e.tick(56200);
        assert_eq!(e.sequence, id);
        for t in (57000..=61000).step_by(1000) {
            sample(&mut e, t, None);
            e.tick(t);
        }
        assert!(e.view(61000).timers.is_empty());
    }
    #[test]
    fn irregular_intervals_and_focus_gaps_do_not_invent_timers() {
        let mut e = Engine::default();
        for t in (0..=61000).step_by(1000) {
            sample(
                &mut e,
                t,
                if [1000, 11000, 61000].contains(&t) {
                    Some("Dragon Rise")
                } else {
                    None
                },
            );
            e.tick(t);
        }
        assert!(e.view(61000).timers.is_empty());
        e.tick(66000);
        assert!(!e.view(66000).active);
        sample(&mut e, 67000, Some("Dragon Rise"));
        e.sample(67750, false, None, None, None);
        assert!(!e.view(67750).active);
    }
    #[test]
    fn boss_change_or_wrong_profile_cannot_leak_alerts() {
        let mut e = Engine::default();
        sample(&mut e, 1000, Some("Dragon Rise"));
        e.sample(1750, true, Some("Peng"), Some("Peng"), Some("Dragon Rise"));
        assert_eq!(e.view(1750).boss.as_deref(), Some("Peng"));
        assert!(e.view(1750).warning.is_none());
        e.sample(2500, true, Some("Peng"), Some("Peng"), Some("Cage - Expel"));
        assert_eq!(e.view(2500).warning.unwrap().cue, "Cage - Expel");
    }
    #[test]
    fn isolated_miss_retains_profile_but_does_not_repeat_voice() {
        let mut e = Engine::default();
        sample(&mut e, 1000, Some("Dragon Rise"));
        e.sample(1750, true, None, None, None);
        assert_eq!(e.view(1750).boss.as_deref(), Some("Wayfarer"));
        sample(&mut e, 2500, Some("Dragon Rise"));
        assert_eq!(e.sequence, 1);
    }
}
