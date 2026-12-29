//! DBM-style, read-only encounter assistant. No authoritative game event stream:
//! known on-screen cues, local learned health/time predictions, and phase anchors.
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
    // Three titles observed in the community video guide and in-game
    // callout reference. Immediate advisories only; no imported timing.
    Rule {
        boss: "Wayfarer",
        cue: "Master",
        action: "乘伞避开范围伤害",
        voice: "Ride the umbrella and dodge",
        learns: false,
    },
    Rule {
        boss: "Wayfarer",
        cue: "Wayward Cloud: Shatter",
        action: "乘伞避开红区，避免伞被毁",
        voice: "Protect the umbrellas",
        learns: false,
    },
    Rule {
        boss: "Wayfarer",
        cue: "Glide over Snow",
        action: "坦克靠风墙边缘，队友背对中心承受击退",
        voice: "Position for knockback",
        learns: false,
    },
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
    // Level-100 group modules: original concise Chinese/English alerts keyed by visible cue.
    rule!(
        "Halcyon",
        "Magnetic Pole Spread",
        "调整极性，准备落地",
        "Change polarity"
    ),
    rule!(
        "Halcyon",
        "Magnetic Outburst",
        "调整极性，避开高地伤害",
        "Change polarity. Avoid damage"
    ),
    rule!(
        "Halcyon",
        "Azure Sword Shadow",
        "用反向极性救援队友",
        "Reverse polarity. Rescue allies"
    ),
    rule!(
        "Halcyon",
        "Iron Bull - Expel Mode",
        "调整铁牛极性，使其碰撞",
        "Reverse bull polarity"
    ),
    rule!(
        "Halcyon",
        "Polarity Shift - Anode",
        "场地极性变化，及时调整",
        "Polarity changed"
    ),
    rule!(
        "Halcyon",
        "Polarity Shift: Cathode",
        "场地极性变化，及时调整",
        "Polarity changed"
    ),
    rule!(
        "Halcyon",
        "Basic Algorithm",
        "两边数值配平",
        "Balance the numbers"
    ),
    rule!(
        "Halcyon",
        "Advanced Arithmetic",
        "两边数值配平",
        "Balance the numbers"
    ),
    rule!(
        "Bai Chuyu",
        "Illusion Gate Opens",
        "幻境门开启，注意躲避",
        "Illusion gate opening"
    ),
    rule!(
        "Bai Chuyu",
        "Trap Generation",
        "按提示进入幻境",
        "Vine traps. Enter illusion"
    ),
    rule!(
        "Bai Chuyu",
        "Twin Vines",
        "协助点名队友分摊",
        "Share damage with marked players"
    ),
    rule!(
        "Bai Chuyu",
        "Spawning Fire",
        "按提示通过火区进入幻境",
        "Fire zone. Enter illusion"
    ),
    rule!(
        "Bai Chuyu",
        "Ground Fire Eruption",
        "分散离开地火",
        "Spread out"
    ),
    rule!(
        "Bai Chuyu",
        "Finale Dual-Weapon Skill",
        "狂暴阶段，准备爆发",
        "Enrage. Finish the boss"
    ),
    rule!(
        "Bai Chuyu",
        "Dual-Weapon Skill - Colossal Blade",
        "双武器机制，注意当前阶段提示",
        "Colossal blade"
    ),
    rule!(
        "Bai Chuyu",
        "Dual-Weapon Skill - Hheng Blade",
        "双武器机制，注意当前阶段提示",
        "Dual blade mechanic"
    ),
    rule!(
        "Lodestar Swordmaster",
        "Wings Aflame",
        "利用锁链拉下 Boss",
        "Chains. Pull boss down"
    ),
    rule!(
        "Lodestar Swordmaster",
        "World Ablaze",
        "用锁链拦截 Boss",
        "Chains. Intercept boss"
    ),
    rule!(
        "Lodestar Swordmaster",
        "Charged Strike",
        "前方锁链打断冲锋",
        "Front chains. Interrupt charge"
    ),
    rule!(
        "Lodestar Swordmaster",
        "Flaming Flying Sword",
        "远离队友，注意飞剑",
        "Flying swords. Spread"
    ),
    rule!(
        "Lodestar Swordmaster",
        "Switch target to Mechanism Shell",
        "转火剑壳，解锁机关",
        "Focus mechanism shell"
    ),
    rule!(
        "Bell Toller",
        "Call of the Bell",
        "注意位置与钟内被困队友",
        "Watch bells. Rescue teammate"
    ),
    rule!(
        "Bell Toller",
        "Endless Echo",
        "引导铜马撞钟，钟口朝向 Boss",
        "Guide horse to bell"
    ),
    rule!(
        "Bell Toller",
        "Terrestrial Drumbeat",
        "钟口朝向 Boss，破盾打断",
        "Face bell at boss"
    ),
    rule!(
        "Bell Toller",
        "Resonant Toll",
        "注意场上钟及共鸣机制",
        "Bell resonance"
    ),
    rule!(
        "Bell Toller",
        "Resonant Toll Mechanic",
        "按提示立钟、引导飞锤",
        "Raise bells. Guide hammer"
    ),
    rule!(
        "Bell Toller",
        "Take My Hammer!",
        "引导锤击命中钟",
        "Guide hammer to bell"
    ),
    rule!(
        "Bell Toller",
        "I'm getting angry!Mechanic",
        "推倒钟，规避共鸣",
        "Kick bells over"
    ),
    rule!(
        "Cat Emperor",
        "Here it comes!",
        "优先破盾",
        "Break the shield"
    ),
    rule!(
        "Cat Emperor",
        "Continuous Torrent",
        "用球引开小猫，跳跃躲水流",
        "Distract kittens. Jump"
    ),
    rule!(
        "Cat Emperor",
        "Kitty Guards",
        "用球引开小猫",
        "Distract kittens"
    ),
    rule!(
        "Cat Emperor",
        "Brocade Carp Torrent",
        "跳跃躲水流",
        "Jump over water"
    ),
    rule!(
        "Inkpincer Scorpion",
        "Suppression Attack",
        "优先处理尾部",
        "Destroy the tail"
    ),
    rule!(
        "Inkpincer Scorpion",
        "Flame Breath",
        "利用金身反射光束",
        "Reflect the beam"
    ),
    rule!(
        "Inkpincer Scorpion",
        "Flame Scatter",
        "反射光束，叠易伤",
        "Reflect the beam"
    ),
    rule!(
        "Inkpincer Scorpion",
        "Flame Zone",
        "反射光束，保持安全区域",
        "Reflect. Keep ground clear"
    ),
    rule!(
        "Inkpincer Scorpion",
        "Absolute Suppression",
        "准备卸势，阻止上甲",
        "Deflect. Stop armor"
    ),
    rule!(
        "Inkpincer Scorpion",
        "Backlash",
        "易伤窗口，集火",
        "Vulnerable. Focus fire"
    ),
    rule!("Murong Yuan", "Severance", "优先破盾", "Break the shield"),
    rule!(
        "Murong Yuan",
        "Summon Firebird",
        "优先击杀火鸟",
        "Focus firebird"
    ),
    rule!(
        "Murong Yuan",
        "Sea of Fire - Command",
        "准备处理爆炸桶",
        "Prepare to move barrels"
    ),
    rule!(
        "Murong Yuan",
        "Blazing Edge",
        "注意爆炸桶连锁",
        "Watch explosive barrels"
    ),
    rule!(
        "Murong Yuan",
        "Sea of Fire",
        "分开相连爆炸桶",
        "Separate chained barrels"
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
pub(crate) fn canonical_boss(s: &str) -> &str {
    match s {
        "睡道人" | "驴道人" | "驢道人" => "Sleeping Daoist",
        "容鸢" => "Murong Yuan",
        "叶万山" => "Ye Wanshan",
        "柏楚玉" => "Bai Chuyu",
        "天涯客" | "天涯客丙申" => "Wayfarer",
        "鹏" | "鵬" => "Peng",
        "青" => "Halcyon",
        "御猫大王" | "御貓大王" => "Cat Emperor",
        "笃墨蝎" | "篤墨蠍" | "篤墨蝎" => "Inkpincer Scorpion",
        "离思赋" | "離思賦" => "Gilded Lament",
        "萧翰" | "蕭翰" => "Xiao Han",
        "司南剑客" => "Lodestar Swordmaster",
        "打更人" => "Bell Toller",
        "桃靨劍姬" | "桃靥剑姬" => "Rosy-Faced Swordsworn",
        "耶律阿不里" => "Yelu A'buli",
        _ => s,
    }
}
pub fn group_pack(boss: &str) -> Option<&'static str> {
    match canonical_boss(boss) {
        "Rosy-Faced Swordsworn" | "Yelu A'buli" => Some("5 人剑试 · Rouge & Rite"),
        "Lodestar Swordmaster" | "Bell Toller" => Some("5 人剑试 · Compass & Chime"),
        "Cat Emperor" | "Inkpincer Scorpion" => Some("5 人剑试 · Pincer Paws"),
        "Wayfarer" | "Peng" => Some("10 人侠境 · Horizon's Chart"),
        "Halcyon" | "Bai Chuyu" => Some("10 人侠境 · Liminal Ascension"),
        "Gilded Lament" | "Xiao Han" => Some("10 人侠境 · Gilded Wolf"),
        "Sleeping Daoist" | "Murong Yuan" => Some("5 / 10 人 · Dream Jinming Pool"),
        "Ye Wanshan" => Some("5 人剑试 · Ye Wanshan"),
        _ => None,
    }
}

fn get_rule(boss: &str, cue: &str) -> Option<&'static Rule> {
    let boss = canonical_boss(boss);
    group_pack(boss)?;
    RULES
        .iter()
        .find(|r| (r.boss == boss || r.boss == "*") && r.cue == cue)
}
pub(crate) fn cue_action(boss: &str, cue: &str) -> Option<&'static str> {
    get_rule(canonical_boss(boss), cue).map(|r| r.action)
}
pub(crate) fn is_boss_specific(boss: &str, cue: &str) -> bool {
    RULES.iter().any(|r| r.boss == boss && r.cue == cue)
}
/// Only exact normalized known cue lines. A generic substring in chat or a
/// different boss's cue is not treated as an urgent warning.
pub fn recognize_cue(boss: &str, text: &str) -> Option<&'static str> {
    let boss = canonical_boss(boss);
    group_pack(boss)?;
    let mut found = None;
    for line in text.lines().take(60) {
        let mut key = compact(line);
        // Exact localized title aliases (not translations of chat text).
        // CN community guide https://news.17173.com/content/02092026/102455999.shtml
        // cross-referenced with Global mechanic names; actual live recognition still
        // requires the same visible boss and exact cue. Do not conflate different
        // variants or introduce fixed timings from another server.
        let localized = match (boss,key.as_str()) {
            ("Sleeping Daoist","幻象驴"|"幻象驢")=>Some("Illusion Donkey"),
            ("Wayfarer","千机化伞"|"千機化傘")=>Some("Artifice Umbrella"),
            ("Wayfarer","千机化伞破"|"千機化傘破")=>Some("Artifice Umbrella: Shatter"),
            ("Wayfarer","暴雨梨花")=>Some("Hailbloom"),
            ("Wayfarer","暴雨梨花破")=>Some("Hailbloom: Shatter"),
            ("Wayfarer","流云无定"|"流雲無定")=>Some("Wayward Cloud"),
            ("Wayfarer","流云"|"流雲")=>Some("Master"),
            ("Wayfarer","流云无定破"|"流雲無定破")=>Some("Wayward Cloud: Shatter"),
            ("Wayfarer","孤鸿掠雪"|"孤鴻掠雪")=>Some("Glide over Snow"),
            ("Wayfarer","千机化戟"|"千機化戟")=>Some("Artifice Halberd"),
            ("Wayfarer","环刃断伞"|"環刃斷傘")=>Some("Umbrella Breaker"),
            ("Wayfarer","龙脊碎岳"|"龍脊碎岳"|"龍脊碎嶽")=>Some("Dragonspine Sunderer"),
            ("Wayfarer","龙脊碎岳极"|"龍脊碎岳極"|"龍脊碎嶽極")=>Some("Dragonspine Sunderer - Supreme"),
            ("Wayfarer","龙脊碎岳破"|"龍脊碎岳破"|"龍脊碎嶽破")=>Some("Dragonspine Sunderer: Shatter"),
            ("Wayfarer","神机化龙"|"神機化龍")=>Some("Dragon Rise"),
            ("Peng","司南黜")=>Some("Lodestar - Expel"),
            ("Peng","司南极"|"司南極")=>Some("Lodestar- Extreme"),
            ("Peng","牢笼黜"|"牢籠黜")=>Some("Cage - Expel"),
            ("Peng","牢笼浮"|"牢籠浮")=>Some("Cage - Float"),
            ("Peng","牢笼联浮"|"牢籠聯浮")=>Some("Cage - Link"),
            ("Peng","万磁天引"|"萬磁天引")=>Some("Magnetic Pull"),
            ("Peng","磁能斩"|"磁能斬")=>Some("Magnetic Slash"),
            _=>None,
        };
        if let Some(cue)=localized {key=compact(cue);}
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
    pub source: &'static str,
    pub text: String,
    pub estimated: bool,
    pub until_ms: u64,
}
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct Speech {
    pub id: u64,
    pub text: String,
    pub clip: crate::voices::Clip,
    pub until_ms: u64,
}
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct Timer {
    pub cue: String,
    pub source: &'static str,
    pub health: Option<(u64, u64)>,
    pub evidence: usize,
    pub remaining_seconds: u64,
    pub remaining_permille: u64,
    pub estimated: bool,
}
#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
pub struct View {
    pub active: bool,
    pub boss: Option<String>,
    pub group_pack: Option<String>,
    pub phase: Option<String>,
    pub next_phase_hint: Option<String>,
    pub learned_triggers: usize,
    pub encounter_context: Option<crate::vision::EncounterContext>,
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
    profiles: crate::raid_triggers::Profiles,
    prediction: crate::raid_triggers::Active,
}
impl Engine {
    pub fn with_profiles(profiles: crate::raid_triggers::Profiles) -> Self {
        Self {
            profiles,
            ..Self::default()
        }
    }
    pub fn set_profiles(&mut self, profiles: crate::raid_triggers::Profiles) {
        self.profiles = profiles;
    }
    pub fn clear(&mut self) {
        let seq = self.sequence;
        let profiles = std::mem::take(&mut self.profiles);
        *self = Self::with_profiles(profiles);
        self.sequence = seq; // do not reuse speech IDs after focus loss
    }
    fn alert(&mut self, t: u64, r: &Rule, estimated: bool, source: &'static str) {
        if estimated {
            if let Some(h) = self.history.get_mut(r.cue) {
                h.notified = true;
            }
        }
        self.sequence = self.sequence.saturating_add(1);
        self.warning = Some(Warning {
            cue: r.cue.into(),
            source,
            text: if estimated {
                format!(
                    "{}预计：{}",
                    if source == "health" {
                        "血量"
                    } else {
                        "时间"
                    },
                    r.action
                )
            } else {
                r.action.into()
            },
            estimated,
            until_ms: t + 3500,
        });
        self.speech = Some(Speech {
            id: self.sequence,
            clip: crate::voices::for_action(r.action, estimated),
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
        self.sample_readings(t, combat, confirmed_boss, raw_boss, cue, &[]);
    }
    pub fn sample_readings(
        &mut self,
        t: u64,
        combat: bool,
        confirmed_boss: Option<&str>,
        raw_boss: Option<&str>,
        cue: Option<&str>,
        readings: &[crate::timeline::Reading],
    ) {
        // Legacy entry point intentionally never opts into cross-pull history.
        self.sample_context_readings(t, combat, confirmed_boss, raw_boss, cue, readings, None);
    }
    pub fn sample_context_readings(
        &mut self,
        t: u64,
        combat: bool,
        confirmed_boss: Option<&str>,
        raw_boss: Option<&str>,
        cue: Option<&str>,
        readings: &[crate::timeline::Reading],
        context: Option<&crate::vision::EncounterContext>,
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
                self.clear();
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
            self.clear();
            return;
        }
        let matched_context = context.filter(|c| crate::raid_triggers::context_matches_boss(c,&boss));
        if self.prediction.set_context(matched_context) {
            // Do not carry stale historical warning/speech across a context loss.
            // A same-pull repeat timer or visible cue is independent of the history gate.
            if self.warning.as_ref().is_some_and(|w| w.estimated && matches!(w.source,"time"|"health")) {
                self.warning = None;
                self.speech = None;
            }
        }
        let mut observed = None;
        if let Some(r) = cue.and_then(|cue| get_rule(&boss, cue)) {
            let repeated = self.active_cue.as_mut().is_some_and(|(active, last)| {
                if active == r.cue {
                    *last = t;
                    true
                } else {
                    false
                }
            });
            if !repeated {
                self.active_cue = Some((r.cue.into(), t));
                let recent = self
                    .history
                    .get(r.cue)
                    .and_then(|h| h.last)
                    .is_some_and(|last| t.saturating_sub(last) < 3000);
                if !recent {
                    observed = Some(r);
                    // Repeating intervals are only valid within one observed
                    // phase; an explicit stage anchor clears stale timers.
                    if crate::raid_triggers::phase_marker(&boss, r.cue).is_some()
                        && !self.prediction.phase_is(r.cue)
                    {
                        self.history.clear();
                    }
                    let h = self.history.entry(r.cue.into()).or_default();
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
                }
            }
        }
        let predicted = self.prediction.on_sample(
            t,
            &boss,
            readings,
            raw_boss.is_some_and(|b| canonical_boss(b) == boss),
            observed.map(|r| r.cue),
            self.warning
                .as_ref()
                .is_none_or(|w| w.estimated || t >= w.until_ms),
            &self.profiles,
        );
        if let Some(r) = observed {
            self.alert(t, r, false, "visible");
        } else if self
            .warning
            .as_ref()
            .is_none_or(|w| w.estimated || t >= w.until_ms)
        {
            if let Some((cue, kind)) = predicted {
                if let Some(r) = get_rule(&boss, &cue) {
                    self.alert(t, r, true, kind);
                }
            }
        }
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
        if let Some(boss) = self.boss.clone() {
            if let Some((cue, kind)) =
                self.prediction
                    .tick(t, &boss, &self.profiles, self.warning.is_none())
            {
                if let Some(r) = get_rule(&boss, &cue) {
                    self.alert(t, r, true, kind);
                }
            }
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
                self.alert(t, r, true, "repeat");
            }
        }
    }
    pub fn prediction_target(&self, cue: &str, source: &str) -> Option<(Option<u64>, Option<crate::timeline::Reading>, usize)> {
        if source == "repeat" {
            return self.history.get(cue)?.due.map(|(due, _)| (Some(due), None, 3));
        }
        self.prediction.prediction_target(self.boss.as_deref()?, cue, source, &self.profiles)
    }
    pub fn learned_trigger_count(&self, boss: &str) -> usize {
        self.profiles.triggers.iter().filter(|p| p.boss == boss
            && self.prediction.context() == Some(&p.context)).count()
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
                    source: "repeat",
                    health: None,
                    evidence: 3,
                    remaining_seconds: remaining.div_ceil(1000),
                    remaining_permille: (remaining * 1000 / period).min(1000),
                    estimated: true,
                })
            })
            .collect();
        if let Some(boss) = self.boss.as_deref() {
            for a in self.prediction.advisories(t, boss, &self.profiles) {
                // Do not double-list a current-pull repeat timer and a
                // historical predicted timer for the same mechanism.
                if timers.iter().any(|x| x.cue == a.cue) {
                    continue;
                }
                let fraction = if let Some((hp, threshold)) = a.health {
                    (hp.saturating_sub(threshold) * 1000
                        / (1000u64.saturating_sub(threshold).max(1)))
                    .min(1000)
                } else {
                    (a.remaining_ms * 1000 / a.period_ms.max(1)).min(1000)
                };
                timers.push(Timer {
                    cue: a.cue,
                    source: a.kind,
                    health: a.health,
                    evidence: a.evidence,
                    remaining_seconds: a.remaining_ms.div_ceil(1000),
                    remaining_permille: fraction,
                    estimated: true,
                });
            }
        }
        timers.sort_by_key(|x| (x.source == "health", x.remaining_seconds));
        if timers.len() > 3 && !timers[..3].iter().any(|x| x.source == "health") {
            if let Some(i) = timers.iter().position(|x| x.source == "health") {
                let hp = timers.remove(i);
                timers[2] = hp;
            }
        }
        timers.truncate(3);
        View {
            active: self.started.is_some(),
            boss: self.boss.clone(),
            group_pack: self
                .boss
                .as_deref()
                .and_then(group_pack)
                .map(str::to_string),
            phase: self.prediction.label(),
            next_phase_hint: self
                .boss
                .as_deref()
                .and_then(|b| self.prediction.next_phase_hint(b))
                .map(str::to_string),
            learned_triggers: self.boss.as_deref().map_or(0, |b| self.learned_trigger_count(b)),
            encounter_context: self.prediction.context().cloned(),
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
    fn group_modules_cover_priority_raids_and_exclude_unconfigured_world_bosses() {
        for b in [
            "Rosy-Faced Swordsworn",
            "Yelu A'buli",
            "Lodestar Swordmaster",
            "Bell Toller",
            "Cat Emperor",
            "Inkpincer Scorpion",
        ] {
            assert!(group_pack(b).unwrap().starts_with("5 人"));
        }
        for b in [
            "Wayfarer",
            "Peng",
            "Halcyon",
            "Bai Chuyu",
            "Gilded Lament",
            "Xiao Han",
        ] {
            assert!(group_pack(b).unwrap().starts_with("10 人"));
        }
        assert!(group_pack("Sleeping Daoist").unwrap().starts_with("5 / 10"));
        assert_eq!(recognize_cue("Unknown World Boss", "Core Break"), None);
        assert_eq!(
            recognize_cue("Lodestar Swordmaster", "Wings Aflame"),
            Some("Wings Aflame")
        );
        assert_eq!(
            recognize_cue("Halcyon", "Magnetic Pole Spread"),
            Some("Magnetic Pole Spread")
        );
        assert_eq!(
            recognize_cue("Cat Emperor", "Continuous Torrent"),
            Some("Continuous Torrent")
        );
        assert_eq!(recognize_cue("Bai Chuyu", "Wings Aflame"), None);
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
        assert_eq!(e.prediction_target("Dragon Rise","repeat"),Some((Some(61000),None,3)));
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
    #[test]
    fn learned_health_prediction_integrates_with_voice_and_focus_reset() {
        use crate::raid_triggers::{Basis, Profiles, Trigger, PULL};
        use crate::timeline::{Metric, Reading};
        let context=crate::vision::EncounterContext{encounter:"Horizon's Chart".into(),players:10,difficulty:"Hard".into()};
        let mut e = Engine::with_profiles(Profiles {
            triggers: vec![Trigger {
                context:context.clone(),
                boss: "Wayfarer".into(),
                phase: PULL.into(),
                cue: "Dragon Rise".into(),
                basis: Basis::Health(Metric::BossBarFillTenths, 700),
                evidence: 3,
            }],
        });
        for (t, hp) in [(0, 990), (1000, 760), (2000, 728), (3000, 720)] {
            e.sample_context_readings(
                t,
                true,
                Some("Wayfarer"),
                Some("Wayfarer"),
                None,
                &[Reading {
                    metric: Metric::BossBarFillTenths,
                    value: hp,
                }],
                Some(&context),
            );
            e.tick(t);
        }
        let v = e.view(3000);
        assert_eq!(v.warning.as_ref().unwrap().source, "health");
        assert!(v.warning.unwrap().estimated);
        assert_eq!(v.speech.unwrap().clip, crate::voices::Clip::Estimated);
        assert_eq!(e.prediction_target("Dragon Rise","health"),Some((None,Some(Reading {
            metric:Metric::BossBarFillTenths,value:700,
        }),3)));
        e.sample(3500, false, None, None, None);
        assert!(!e.view(3500).active);
        // Profile retained, but re-entering in mid-fight doesn't rearm it.
        e.sample_context_readings(
            4000,
            true,
            Some("Wayfarer"),
            Some("Wayfarer"),
            None,
            &[Reading {
                metric: Metric::BossBarFillTenths,
                value: 710,
            }],
            Some(&context),
        );
        assert!(e.view(4000).warning.is_none());
        assert_eq!(e.view(4000).learned_triggers, 1);
    }
    #[test]
    fn unknown_or_conflicting_context_preserves_visible_and_repeat_but_blocks_history() {
        use crate::raid_triggers::{Basis, Profiles, Trigger, PULL};
        use crate::timeline::{Metric,Reading};
        let ctx=crate::vision::EncounterContext{encounter:"Horizon's Chart".into(),players:10,difficulty:"Hard".into()};
        let make=|| Engine::with_profiles(Profiles {triggers:vec![Trigger {
            context:ctx.clone(), boss:"Wayfarer".into(),phase:PULL.into(),cue:"Dragon Rise".into(),
            basis:Basis::Health(Metric::BossBarFillTenths,700),evidence:3
        }]});
        let mut absent=make();
        for (t,hp) in [(0,990),(1000,760),(2000,728),(3000,720)] {
            absent.sample_readings(t,true,Some("Wayfarer"),Some("Wayfarer"),None,
                &[Reading{metric:Metric::BossBarFillTenths,value:hp}]);
        }
        assert_eq!(absent.view(3000).learned_triggers,0);
        assert!(absent.view(3000).warning.is_none());
        let mut e=make();
        for (t,hp) in [(0,990),(1000,760),(2000,728),(3000,720)] {
            e.sample_context_readings(t,true,Some("Wayfarer"),Some("Wayfarer"),None,
                &[Reading{metric:Metric::BossBarFillTenths,value:hp}],Some(&ctx));
        }
        assert_eq!(e.view(3000).warning.as_ref().unwrap().source,"health");
        let other=crate::vision::EncounterContext{difficulty:"Normal".into(),..ctx.clone()};
        e.sample_context_readings(3500,true,Some("Wayfarer"),Some("Wayfarer"),Some("Hailbloom"),&[],Some(&other));
        assert_eq!(e.view(3500).warning.as_ref().unwrap().source,"visible");
        assert!(e.view(3500).encounter_context.is_none());
        assert_eq!(e.view(3500).learned_triggers,0);
        assert!(e.prediction_target("Dragon Rise","health").is_none());
        e.sample_context_readings(4000,true,Some("Wayfarer"),Some("Wayfarer"),None,&[],Some(&ctx));
        assert!(e.view(4000).encounter_context.is_none());
    }

}


#[cfg(test)]
mod localized_cue_tests {
    use super::*;
    #[test]
    fn selected_current_raid_chinese_cues_are_exact_and_boss_scoped() {
        assert_eq!(recognize_cue("天涯客","千机化伞"),Some("Artifice Umbrella"));
        assert_eq!(recognize_cue("Wayfarer","龍脊碎嶽·極"),Some("Dragonspine Sunderer - Supreme"));
        assert_eq!(recognize_cue("鹏","司南·极"),Some("Lodestar- Extreme"));
        assert_eq!(recognize_cue("Peng","牢籠·聯·浮"),Some("Cage - Link"));
        assert_eq!(recognize_cue("Peng","千机化伞"),None);
        assert_eq!(recognize_cue("Wayfarer","快躲千机化伞"),None);
        assert_eq!(recognize_cue("Wayfarer","千机化伞\n龙脊碎岳"),None);
        assert_eq!(recognize_cue("Wayfarer","流云"),Some("Master"));
        assert_eq!(recognize_cue("Wayfarer","流雲無定·破"),Some("Wayward Cloud: Shatter"));
        assert_eq!(recognize_cue("Wayfarer","孤鸿掠雪"),Some("Glide over Snow"));
        assert_eq!(recognize_cue("Peng","孤鸿掠雪"),None);
        assert_eq!(recognize_cue("Wayfarer","注意孤鸿掠雪"),None);
    }
}
