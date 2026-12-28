//! Bundled, original Mandarin voice prompts. No runtime TTS or network.
use serde::Serialize;
macro_rules! clips {
    ($($name:ident => $file:literal),+ $(,)?) => {
        #[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
        #[serde(rename_all = "snake_case")]
        pub enum Clip { $($name),+ }
        impl Clip {
            pub const ALL: &'static [Self] = &[$(Self::$name),+];
            pub fn wav(self, energetic: bool) -> &'static [u8] {
                if energetic {
                    match self { $(Self::$name => include_bytes!(concat!("../voices/xiaoyan-energetic/", $file, ".wav"))),+ }
                } else {
                    match self { $(Self::$name => include_bytes!(concat!("../voices/xiaoyan/", $file, ".wav"))),+ }
                }
            }
        }
    };
}
clips! {
    Preview => "preview", Mechanic => "mechanic", Estimated => "estimated",
    Marked => "marked", Spread => "spread", Evade => "evade", Rescue => "rescue",
    Parry => "parry", Shield => "shield", Focus => "focus", Soak => "soak",
    Heal => "heal", Light => "light", Polarity => "polarity", Candles => "candles",
    Jump => "jump", Core => "core", Chain => "chain", Adds => "adds", Bell => "bell",
}
/// Keep voice calls conservative. A conditional marked-player rule must not
/// order the entire party to spread. Estimated events have a distinct clip.
pub fn for_action(action: &str, estimated: bool) -> Clip {
    if estimated {
        return Clip::Estimated;
    }
    if action.contains("点名") || action.contains("被标记") {
        Clip::Marked
    } else if action.contains("破核") {
        Clip::Core
    } else if action.contains("分摊") {
        Clip::Soak
    } else if action.contains("救援") || action.contains("救人") {
        Clip::Rescue
    } else if action.contains("灯光") {
        Clip::Light
    } else if action.contains("烛台") {
        Clip::Candles
    } else if action.contains("极性") {
        Clip::Polarity
    } else if action.contains("破盾") || action.contains("处理护盾") {
        Clip::Shield
    } else if action.contains("卸势") {
        Clip::Parry
    } else if action.contains("分散") || action.contains("远离队友") {
        Clip::Spread
    } else if action.contains("跳跃") {
        Clip::Jump
    } else if action.contains("锁链") {
        Clip::Chain
    } else if action.contains("治疗") || action.contains("队友血量") {
        Clip::Heal
    } else if action.contains("集火") {
        Clip::Focus
    } else if action.contains("优先处理狼灵")
        || action.contains("处理召唤物")
        || action.contains("击杀火鸟")
        || action.contains("处理巨型傀儡")
    {
        Clip::Adds
    } else if action.contains("钟") {
        Clip::Bell
    } else if action.contains("离开预警")
        || action.contains("注意躲避")
        || action.contains("离开扇形")
    {
        Clip::Evade
    } else {
        Clip::Mechanic
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn all_embedded_wavs_are_real_pcm() {
        for (clip, energetic) in Clip::ALL
            .iter()
            .flat_map(|clip| [(*clip, false), (*clip, true)])
        {
            let wav = clip.wav(energetic);
            assert_eq!(&wav[0..4], b"RIFF");
            assert_eq!(&wav[8..12], b"WAVE");
            assert!(wav.len() > 16000, "{clip:?}: too short");
            let mut i = 12;
            let mut found = false;
            while i + 8 <= wav.len() {
                let n = u32::from_le_bytes(wav[i + 4..i + 8].try_into().unwrap()) as usize;
                let start = i + 8;
                assert!(start + n <= wav.len());
                if &wav[i..i + 4] == b"fmt " {
                    assert_eq!(
                        u16::from_le_bytes(wav[start..start + 2].try_into().unwrap()),
                        1
                    );
                    assert_eq!(
                        u16::from_le_bytes(wav[start + 2..start + 4].try_into().unwrap()),
                        1
                    );
                    assert_eq!(
                        u16::from_le_bytes(wav[start + 14..start + 16].try_into().unwrap()),
                        16
                    );
                }
                if &wav[i..i + 4] == b"data" {
                    assert!(wav[start..start + n]
                        .chunks_exact(2)
                        .any(|b| i16::from_le_bytes([b[0], b[1]]).unsigned_abs() > 1000));
                    found = true;
                }
                i = start + n + (n % 2);
            }
            assert!(found, "{clip:?}");
        }
    }
    #[test]
    fn mappings_are_action_specific_and_estimates_distinct() {
        assert_eq!(for_action("防御分摊", false), Clip::Soak);
        assert_eq!(for_action("被点名者分散，准备卸势", false), Clip::Marked);
        assert_eq!(for_action("分散并保持在灯光内", false), Clip::Light);
        assert_eq!(for_action("优先破盾", false), Clip::Shield);
        assert_eq!(for_action("优先破盾", true), Clip::Estimated);
        assert_eq!(
            for_action("幻驴机制，注意当前游戏提示", false),
            Clip::Mechanic
        );
    }
}
