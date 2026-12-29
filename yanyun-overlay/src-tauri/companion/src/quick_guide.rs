//! View-only guide selection. Static advice never starts combat, triggers audio,
//! trains a timer, or guesses a difficulty.
use crate::Status;
include!("quick_guide.generated.rs");

pub(crate) fn rows(s: &Status, now_ms: u64) -> Option<&'static [&'static str]> {
    if s.phase != "observing" ||
        !s.last_sample_ms.is_some_and(|t| now_ms.saturating_sub(t) < 5000) {
        return None;
    }
    let boss = s.visible_boss.as_deref().or_else(|| {
        if s.assistant.active { s.assistant.boss.as_deref() } else { None }
    })?;
    let guide = lookup(crate::assistant::canonical_boss(boss))?;
    Some(if s.assistant.active { &guide[1..] } else { &guide[..] })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pre_pull_guide_is_actual_advice_not_just_title() {
        let mut s = Status::default();
        s.phase = "observing".into();
        s.last_sample_ms = Some(1000);
        s.visible_boss = Some("Wayfarer".into());
        let rows = rows(&s, 1001).unwrap();
        assert_eq!(rows.len(), 4);
        assert!(rows[0].contains("五人"));
        assert!(rows[1].contains("碰伞"));
        assert!(rows[2].contains("风眼"));
        assert!(rows[3].contains("二队"));
        assert!(!s.assistant.active);
    }
    #[test]
    fn combat_keeps_mechanics_and_stale_or_unknown_clears_them() {
        let mut s = Status::default();
        s.phase = "observing".into();
        s.last_sample_ms = Some(1000);
        s.visible_boss = Some("Wayfarer".into());
        s.assistant.active = true;
        s.assistant.boss = Some("Wayfarer".into());
        assert_eq!(rows(&s, 1000).unwrap().len(), 3);
        s.visible_boss = Some("Peng".into());
        assert!(rows(&s, 1000).unwrap()[0].contains("电笼"));
        s.visible_boss = Some("Unrecognized".into());
        assert!(rows(&s, 1000).is_none());
        s.visible_boss = None;
        assert!(rows(&s, 1000).unwrap()[0].contains("碰伞"));
        assert!(rows(&s, 6000).is_none());
        s.phase = "waiting".into();
        assert!(rows(&s, 1000).is_none());
        s.phase = "observing".into();
        s.assistant.active = false;
        s.boss_name = Some("Wayfarer".into());
        assert!(rows(&s, 1000).is_none());
    }
}
