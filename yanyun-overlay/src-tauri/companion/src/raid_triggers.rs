//! Local encounter estimates from complete recorded pulls. Never treat a community
//! video timestamp, a single HP sample, or an unconfirmed mode as a fixed game rule.
use crate::timeline::{EventKind, Metric, Reading, Session};
use crate::{vision::EncounterContext, Scene};
use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;

pub const PULL: &str = "pull";
const MAX_SESSIONS: usize = 24;
const FRESH_MS: u64 = 2500;
const HIGH_HP: u64 = 950;
const LOW_HP: u64 = 50;
const HP_LEAD: u64 = 30;
const HP_MAX_DROP: u64 = 100;
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Basis {
    Health(Metric, u64),
    Time(u64),
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Trigger {
    pub context: EncounterContext,
    pub boss: String,
    pub phase: String,
    pub cue: String,
    pub basis: Basis,
    pub evidence: usize,
}
#[derive(Debug, Clone, Default)]
pub struct Profiles {
    pub triggers: Vec<Trigger>,
}
/// Only a separately observed, complete context may select a profile; the
/// boss-to-module mapping only validates the encounter name and cannot fill
/// in the actual size or difficulty.
pub fn context_matches_boss(context: &EncounterContext, boss: &str) -> bool {
    matches!(context.players, 5 | 10)
        && crate::vision::DIFFICULTIES.contains(&context.difficulty.as_str())
        && crate::assistant::group_pack(boss).and_then(|p| p.split_once(" · ").map(|(_, name)| name)) == Some(context.encounter.as_str())
}
/// Recognized stage anchors, not a guessed order or a numeric HP threshold.
/// Each label is scoped to the observed mechanic; future stages only arise
/// from another observed anchor. Sources: Where Guilds Meet boss callouts,
/// community encounter guides (see README).
pub fn phase_marker(boss: &str, cue: &str) -> Option<&'static str> {
    Some(match (boss, cue) {
        ("Wayfarer", "Artifice Halberd") => "风暴乘伞",
        ("Wayfarer", "Dragonspine Sunderer") => "盾阶段 · 第一轮挡枪",
        ("Wayfarer", "Dragonspine Sunderer - Supreme") => "盾阶段 · 第二轮挡枪",
        ("Peng", "Magnetic Pull") => "磁力护盾",
        ("Peng", "Lodestar- Extreme") => "四剑机制",
        ("Rosy-Faced Swordsworn", "Spectacle Puppet - Giant") => "巨型傀儡",
        ("Yelu A'buli", "Wolf Drum - Supreme") => "狼灵破盾",
        ("Yelu A'buli", "Fox Trance - Supreme") => "鹰灵显形",
        ("Bai Chuyu", "Illusion Gate Opens") => "幻境门",
        ("Halcyon", "Magnetic Pole Spread") => "极性机制",
        ("Gilded Lament", "Watersleeve Dance") => "水袖护盾",
        ("Xiao Han", "Cataclysm") => "破盾机制",
        ("Lodestar Swordmaster", "Wings Aflame") => "锁链翼火",
        ("Bell Toller", "Resonant Toll Mechanic") => "钟共鸣",
        ("Cat Emperor", "Here it comes!") => "猫皇护盾",
        ("Inkpincer Scorpion", "Absolute Suppression") => "上甲阻止",
        ("Sleeping Daoist", "Stampede of Donkeys") => "驴群机制",
        ("Murong Yuan", "Sea of Fire - Command") => "火海预备",
        ("Murong Yuan", "Sea of Fire") => "火海机制",
        ("Ye Wanshan", "Inferno Sweep") => "骑兵冲锋",
        _ => return None,
    })
}
/// A verified guide describes a 20-second window to collide the first pair
/// of umbrellas. The clock is anchored to *observed* text, not cast packets:
/// visual guidance only; do not announce failure when completion is unknown.
pub fn phase_window(boss: &str, cue: &str) -> Option<(&'static str, u64)> {
    match (boss, cue) {
        ("Wayfarer", "Artifice Umbrella") => Some(("碰伞窗口", 20_000)),
        _ => None,
    }
}
pub fn health(readings: &[Reading]) -> Option<Reading> {
    readings
        .iter()
        .find(|r| r.metric == Metric::BossHpTenths && r.value <= 1000)
        .or_else(|| {
            readings
                .iter()
                .find(|r| r.metric == Metric::BossBarFillTenths && r.value <= 1000)
        })
        .copied()
}
#[derive(Clone, Debug)]
struct Point {
    pull_id: u64,
    cue: String,
    phase: String,
    hp: Reading,
    time: u64,
}
#[derive(Default)]
struct Pull {
    pull_id: u64,
    boss: Option<String>,
    context: Option<EncounterContext>,
    saw_mechanic: bool,
    start: Option<u64>,
    phase: String,
    phase_at: u64,
    high: bool,
    low: bool,
    valid: bool,
    last_hp: Option<(u64, Reading)>,
    points: Vec<Point>,
}
impl Pull {
    fn fresh(t: u64) -> Self {
        Self {
            valid: true,
            pull_id: t,
            phase: PULL.into(),
            phase_at: t,
            start: Some(t),
            ..Default::default()
        }
    }
    fn point(&mut self, t: u64, boss: &str, cue: &str, hp: Option<Reading>) {
        self.saw_mechanic = true;
        // Do not attribute any pre-confirmation event retroactively.
        // Shared challenge mechanics remain excluded regardless of context.
        if self.context.as_ref().is_none_or(|c| !context_matches_boss(c, boss))
            || !crate::assistant::is_boss_specific(boss, cue) {
            return;
        }
        if let Some(hp) =
            hp.filter(|r| matches!(r.metric, Metric::BossHpTenths | Metric::BossBarFillTenths))
        {
            if self.high && hp.value > 0 && hp.value <= 940 {
                self.points.push(Point {
                    pull_id: self.pull_id,
                    cue: cue.into(),
                    phase: self.phase.clone(),
                    hp,
                    time: t.saturating_sub(self.phase_at),
                });
            }
        }
        if phase_marker(boss, cue).is_some() && self.phase != cue {
            self.phase = cue.into();
            self.phase_at = t;
        }
    }
    fn finish(self, out: &mut Vec<(EncounterContext, String, Point)>) {
        if !self.valid || !self.high || !self.low {
            return;
        }
        let Some(boss) = self.boss else { return };
        let Some(context) = self.context.filter(|c| context_matches_boss(c, &boss)) else { return; };
        // A single cue in a single phase is needed for cross-run inference.
        // Multiple casts within a phase remain the current-pull repeat timer.
        let mut counts = BTreeMap::new();
        for p in &self.points {
            *counts
                .entry((p.phase.clone(), p.cue.clone()))
                .or_insert(0usize) += 1;
        }
        out.extend(
            self.points
                .into_iter()
                .filter(|p| counts.get(&(p.phase.clone(), p.cue.clone())) == Some(&1))
                .map(|p| (context.clone(), boss.clone(), p)),
        );
    }
}
fn session_points(session: &Session) -> Vec<(EncounterContext, String, Point)> {
    if session.summary.dropped_events != 0 {
        return vec![];
    }
    let exact_events = session
        .events
        .iter()
        .any(|e| matches!(e.data, EventKind::MechanicDetected { .. }));
    let mut out = Vec::new();
    let mut pull: Option<Pull> = None;
    let mut last_event = 0;
    for ev in &session.events {
        let t = ev.elapsed_ms;
        if t < last_event {
            return vec![];
        }
        last_event = t;
        match &ev.data {
            EventKind::SceneEntered {
                scene: Scene::Combat,
            } => {
                // An unexpected second enter without a clean leave is not
                // a complete encounter. Drop the unterminated observation.
                pull = Some(Pull::fresh(t));
            }
            EventKind::SceneLeft {
                scene: Scene::Combat,
                reason,
                ..
            } => {
                if let Some(p) = pull.take() {
                    if matches!(
                        reason,
                        crate::timeline::Reason::ChangedScene
                            | crate::timeline::Reason::NoMatchingLabels
                    ) {
                        p.finish(&mut out);
                    }
                }
            }
            EventKind::CapturePaused { .. }
            | EventKind::CaptureUnavailable
            | EventKind::SessionStopped => {
                pull = None;
            }
            _ => {
                let Some(p) = pull.as_mut() else {
                    continue;
                };
                match &ev.data {
                    EventKind::BossIdentified { boss } => {
                        let b = crate::assistant::canonical_boss(boss);
                        if crate::assistant::group_pack(b).is_none() {
                            p.valid = false;
                        }
                        if p.boss.as_deref().is_some_and(|old| old != b) {
                            // A name change in one continuous scene isn't a verified new pull.
                            p.valid = false;
                        } else if p.boss.is_none() {
                            if t.saturating_sub(p.pull_id) > 5000 {
                                p.valid = false;
                            }
                            p.boss = Some(b.into());
                            p.start = Some(t);
                            p.phase_at = t;
                            p.high = p.last_hp.is_some_and(|(at, r)| {
                                t.saturating_sub(at) <= FRESH_MS && r.value >= HIGH_HP
                            });
                        }
                    }
                    EventKind::BossNameUnavailable => {
                        p.last_hp = None;
                    }
                    EventKind::EncounterContextObserved { context, source } => {
                        if source != "visible"
                            || p.saw_mechanic
                            || t.saturating_sub(p.pull_id) > 5000
                            || p.context.as_ref().is_some_and(|old| old != context)
                        {
                            p.valid = false;
                        } else {
                            p.context = Some(context.clone());
                        }
                    }
                    EventKind::EncounterContextInvalidated { .. } => p.valid = false,
                    EventKind::MetricObserved { reading, .. }
                        if matches!(
                            reading.metric,
                            Metric::BossHpTenths | Metric::BossBarFillTenths
                        ) && reading.value <= 1000 =>
                    {
                        if let Some((last, prev)) = p.last_hp {
                            if prev.metric == reading.metric
                                && t - last <= FRESH_MS
                                && reading.value > prev.value + 200
                            {
                                p.valid = false;
                            }
                        }
                        p.last_hp = Some((t, *reading));
                        if p.boss.is_some()
                            && p.start
                                .is_some_and(|start| t.saturating_sub(start) <= FRESH_MS)
                            && reading.value >= HIGH_HP
                        {
                            p.high = true;
                        }
                        if p.boss.is_some() {
                            p.low = reading.value <= LOW_HP;
                        }
                    }
                    EventKind::MetricUnavailable { metric }
                        if matches!(metric, Metric::BossHpTenths | Metric::BossBarFillTenths) =>
                    {
                        if p.last_hp.is_some_and(|(_, r)| r.metric == *metric) {
                            p.last_hp = None;
                        }
                    }
                    EventKind::PromptObserved { prompt } if !exact_events => {
                        let Some(boss) = p.boss.clone() else {
                            continue;
                        };
                        let Some(cue) = crate::assistant::recognize_cue(&boss, prompt) else {
                            continue;
                        };
                        let hp = p
                            .last_hp
                            .filter(|(at, _)| t.saturating_sub(*at) <= FRESH_MS)
                            .map(|(_, r)| r);
                        p.point(t, &boss, cue, hp);
                    }
                    EventKind::MechanicDetected {
                        boss,
                        prompt,
                        reading,
                    } => {
                        if p.boss.as_deref() != Some(boss.as_str()) {
                            continue;
                        }
                        let Some(cue) = crate::assistant::recognize_cue(boss, prompt) else {
                            continue;
                        };
                        p.point(t, boss, cue, *reading);
                    }
                    _ => {}
                }
            }
        }
    }
    out
}
#[derive(Default)]
pub struct Evidence {
    points: BTreeMap<(EncounterContext, String, String, String, Metric), BTreeMap<(String, u64), Point>>,
}
impl Evidence {
    pub fn ingest(&mut self, s: &Session) {
        for (context, boss, point) in session_points(s) {
            let entry = self
                .points
                .entry((
                    context,
                    boss,
                    point.phase.clone(),
                    point.cue.clone(),
                    point.hp.metric,
                ))
                .or_default();
            // Reprocessing the same live session is idempotent; independent
            // clean pulls in one launch count separately.
            entry.insert((s.summary.id.clone(), point.pull_id), point);
            while entry.len() > MAX_SESSIONS {
                entry.pop_first();
            }
        }
    }
    pub fn profiles(&self) -> Profiles {
        let mut result = Profiles::default();
        let mut unique = BTreeSet::new();
        // Exact HP is preferred when both kinds had reliable, distinct sessions.
        for ((context, boss, phase, cue, metric), distinct) in &self.points {
            let pts: Vec<_> = distinct.values().collect();
            if pts.len() < 3 {
                continue;
            }
            let mut hs: Vec<_> = pts.iter().map(|p| p.hp.value).collect();
            let mut ts: Vec<_> = pts.iter().map(|p| p.time).collect();
            hs.sort_unstable();
            ts.sort_unstable();
            let hr = hs[hs.len() - 1] - hs[0];
            let tr = ts[ts.len() - 1] - ts[0];
            // Distinguish candidate health vs time dependence by requiring a
            // different pull pace. If both are similar, remain unclassified.
            let basis = if hr <= 30 && tr >= 8000 {
                Basis::Health(*metric, hs[hs.len() / 2])
            } else if tr <= 3000 && hr >= 50 && ts[0] >= 6000 {
                Basis::Time(ts[ts.len() / 2])
            } else {
                continue;
            };
            if unique.insert((context.clone(), boss.clone(), phase.clone(), cue.clone())) {
                result.triggers.push(Trigger {
                    context: context.clone(),
                    boss: boss.clone(),
                    phase: phase.clone(),
                    cue: cue.clone(),
                    basis,
                    evidence: pts.len(),
                });
            }
        }
        result
    }
}
pub fn learn(sessions: &[Session]) -> Profiles {
    let mut e = Evidence::default();
    for s in sessions.iter().take(MAX_SESSIONS) {
        e.ingest(s);
    }
    e.profiles()
}
pub fn load_evidence(dir: &Path) -> Evidence {
    let mut evidence = Evidence::default();
    // Avoid loading all 100 timeline files just to build a bounded startup profile.
    let mut ids: Vec<_> = std::fs::read_dir(dir)
        .into_iter()
        .flatten()
        .filter_map(Result::ok)
        .filter_map(|e| {
            let p = e.path();
            (p.extension()?.to_str()? == "json")
                .then(|| p.file_stem()?.to_str().map(str::to_string))
                .flatten()
        })
        .collect();
    ids.sort_by(|a, b| b.cmp(a));
    for id in ids.into_iter().take(MAX_SESSIONS) {
        if let Ok(s) = crate::timeline::load(dir, &id) {
            evidence.ingest(&s);
        }
    }
    evidence
}
#[derive(Debug, Clone)]
pub struct Advisory {
    pub cue: String,
    pub kind: &'static str,
    pub remaining_ms: u64,
    pub period_ms: u64,
    pub health: Option<(u64, u64)>,
    pub evidence: usize,
}
#[derive(Default)]
pub struct Active {
    context: Option<EncounterContext>,
    context_conflicted: bool,
    phase: String,
    label: Option<String>,
    anchor: Option<u64>,
    latest_exact: Option<u64>,
    last_hp: Option<(u64, Reading)>,
    pending: BTreeSet<String>,
    fired: BTreeSet<String>,
    seen: BTreeSet<String>,
    deadline: Option<(&'static str, u64, u64)>,
    current_hp: Option<Reading>,
}
impl Active {
    /// A context may become confirmed within one continuous pull. Once it
    /// conflicts or is invalidated, a fresh observed pull is required.
    pub fn set_context(&mut self, value: Option<&EncounterContext>) -> bool {
        if self.context.as_ref() == value {return false;}
        if self.context.is_some() { self.context_conflicted = true; }
        self.context = if self.context_conflicted { None } else { value.cloned() };
        self.pending.clear();
        self.last_hp = None;
        true
    }
    pub fn context(&self) -> Option<&EncounterContext> { self.context.as_ref() }
    /// Return the original model target, not a reconstructed target from rounded UI seconds.
    pub fn prediction_target(
        &self, boss: &str, cue: &str, source: &str, profiles: &Profiles,
    ) -> Option<(Option<u64>, Option<Reading>, usize)> {
        let p = profiles.triggers.iter().find(|p| self.context.as_ref() == Some(&p.context) && p.boss == boss && p.phase == self.phase
            && p.cue == cue && matches!((p.basis, source), (Basis::Time(_), "time") | (Basis::Health(_, _), "health")))?;
        match p.basis {
            Basis::Time(period) => Some((Some(self.anchor?.saturating_add(period)), None, p.evidence)),
            Basis::Health(metric, value) => Some((None, Some(Reading { metric, value }), p.evidence)),
        }
    }
    pub fn label(&self) -> Option<String> {
        self.label.clone()
    }
    pub fn phase_is(&self, cue: &str) -> bool {
        self.phase == cue
    }
    pub fn next_phase_hint(&self, boss: &str) -> Option<&'static str> {
        match (boss, self.phase.as_str()) {
            ("Wayfarer", "Dragonspine Sunderer") => Some("下一环节：两处标记放伞，随后另一队挡枪"),
            ("Wayfarer", "Dragonspine Sunderer - Supreme") => Some("下一环节：两处标记放伞破盾"),
            _ => None,
        }
    }
    pub fn on_sample(
        &mut self,
        t: u64,
        boss: &str,
        readings: &[Reading],
        exact_boss: bool,
        observed: Option<&str>,
        may_alert: bool,
        profiles: &Profiles,
    ) -> Option<(String, &'static str)> {
        if exact_boss {
            self.latest_exact = Some(t);
        }
        let hp = if exact_boss { health(readings) } else { None };
        self.current_hp = hp;
        if self.phase.is_empty() {
            self.phase = PULL.into();
            if hp.is_some_and(|r| r.value >= HIGH_HP) {
                self.anchor = Some(t);
            }
        }
        if let Some(cue) = observed {
            self.seen.insert(cue.into());
            if let Some(label) = phase_marker(boss, cue) {
                if self.phase != cue {
                    self.phase = cue.into();
                    self.label = Some(label.into());
                    self.anchor = Some(t);
                    self.pending.clear();
                    self.fired.clear();
                    self.seen.clear();
                    self.seen.insert(cue.into());
                    self.deadline = None;
                    self.last_hp = None;
                }
            }
            if let Some((name, period)) = phase_window(boss, cue) {
                self.deadline = Some((name, t + period, period));
            } else {
                // A new mechanic can mean the phase moved on; early
                // completion isn't visible, so retire the advisory window.
                self.deadline = None;
            }
        }
        let previous = self.last_hp;
        self.last_hp = hp.map(|x| (t, x));
        if hp.is_none() || previous.is_none_or(|(at, _)| t.saturating_sub(at) > FRESH_MS) {
            self.pending.clear();
        }
        let mut fire = None;
        for p in profiles
            .triggers
            .iter()
            .filter(|p| self.context.as_ref() == Some(&p.context) && p.boss == boss && p.phase == self.phase)
        {
            if self.anchor.is_none() || self.fired.contains(&p.cue) || self.seen.contains(&p.cue) {
                continue;
            }
            let Basis::Health(metric, threshold) = p.basis else {
                continue;
            };
            let Some(h) = hp.filter(|r| r.metric == metric) else {
                self.pending.remove(&p.cue);
                continue;
            };
            let Some((at, prev)) =
                previous.filter(|(at, r)| t.saturating_sub(*at) <= FRESH_MS && r.metric == metric)
            else {
                self.pending.remove(&p.cue);
                continue;
            };
            let _ = at;
            let lead = (threshold + HP_LEAD).min(1000);
            // Two fresh descending HP observations, not a single OCR spike,
            // missing frame, heal, or large geometry jump.
            if h.value > prev.value || prev.value - h.value > HP_MAX_DROP {
                self.pending.remove(&p.cue);
                continue;
            }
            if self.pending.contains(&p.cue)
                && h.value <= lead
                && h.value + HP_MAX_DROP >= threshold
            {
                if observed.is_none() && may_alert && fire.is_none() {
                    fire = Some((p.cue.clone(), "health"));
                    self.fired.insert(p.cue.clone());
                    self.pending.remove(&p.cue);
                }
            } else if prev.value > lead && h.value <= lead && h.value + HP_MAX_DROP >= threshold {
                self.pending.insert(p.cue.clone());
            } else {
                self.pending.remove(&p.cue);
            }
        }
        fire
    }
    pub fn tick(
        &mut self,
        t: u64,
        boss: &str,
        profiles: &Profiles,
        may_alert: bool,
    ) -> Option<(String, &'static str)> {
        let anchor = self.anchor?;
        if self.deadline.is_some_and(|(_, d, _)| t >= d) {
            self.deadline = None;
        }
        for p in profiles
            .triggers
            .iter()
            .filter(|p| self.context.as_ref() == Some(&p.context) && p.boss == boss && p.phase == self.phase)
        {
            let Basis::Time(period) = p.basis else {
                continue;
            };
            if self.fired.contains(&p.cue) || self.seen.contains(&p.cue) {
                continue;
            }
            let due = anchor.saturating_add(period);
            if t >= due {
                self.fired.insert(p.cue.clone());
            } else if may_alert
                && self
                    .latest_exact
                    .is_some_and(|last| t.saturating_sub(last) <= FRESH_MS)
                && due - t <= 5000
            {
                self.fired.insert(p.cue.clone());
                return Some((p.cue.clone(), "time"));
            }
        }
        None
    }
    pub fn advisories(&self, t: u64, boss: &str, profiles: &Profiles) -> Vec<Advisory> {
        let mut out = vec![];
        if let Some((name, due, period)) = self.deadline.filter(|(_, d, _)| t < *d) {
            out.push(Advisory {
                cue: name.into(),
                kind: "phase",
                remaining_ms: due - t,
                period_ms: period,
                health: None,
                evidence: 0,
            });
        }
        let Some(anchor) = self.anchor else {
            return out;
        };
        if !self
            .latest_exact
            .is_some_and(|last| t.saturating_sub(last) <= FRESH_MS)
        {
            return out;
        }
        for p in profiles
            .triggers
            .iter()
            .filter(|p| self.context.as_ref() == Some(&p.context) && p.boss == boss && p.phase == self.phase && !self.seen.contains(&p.cue))
        {
            match p.basis {
                Basis::Time(period) if t < anchor + period => out.push(Advisory {
                    cue: p.cue.clone(),
                    kind: "time",
                    remaining_ms: anchor + period - t,
                    period_ms: period,
                    health: None,
                    evidence: p.evidence,
                }),
                Basis::Health(metric, threshold) => {
                    if let Some(h) = self
                        .current_hp
                        .filter(|h| h.metric == metric && h.value > threshold)
                    {
                        out.push(Advisory {
                            cue: p.cue.clone(),
                            kind: "health",
                            remaining_ms: 0,
                            period_ms: 1,
                            health: Some((h.value, threshold)),
                            evidence: p.evidence,
                        });
                    }
                }
                _ => {}
            }
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::timeline::{Event, EventKind, Reason, Summary};
    fn ctx(players: u8, difficulty: &str) -> EncounterContext {
        EncounterContext { encounter: "Horizon's Chart".into(), players, difficulty: difficulty.into() }
    }
    fn active_context() -> Active {
        let mut a=Active::default();
        a.set_context(Some(&ctx(10,"Hard")));
        a
    }
    fn hp(value: u64) -> Reading {
        Reading {
            metric: Metric::BossBarFillTenths,
            value,
        }
    }
    fn run(id: &str, at: u64, health_at: u64, clean: bool, repeats: bool) -> Session {
        let mut events = vec![];
        let mut push = |t, data| {
            events.push(Event {
                seq: 0,
                at_ms: t,
                elapsed_ms: t,
                data,
            })
        };
        push(
            0,
            EventKind::SceneEntered {
                scene: Scene::Combat,
            },
        );
        push(
            750,
            EventKind::MetricObserved {
                reading: hp(990),
                previous: None,
            },
        );
        push(
            750,
            EventKind::BossIdentified {
                boss: "Wayfarer".into(),
            },
        );
        push(
            1000,
            EventKind::EncounterContextObserved { context:ctx(10,"Hard"), source:"visible".into() },
        );
        push(
            at,
            EventKind::MetricObserved {
                reading: hp(health_at),
                previous: Some(990),
            },
        );
        push(
            at,
            EventKind::PromptObserved {
                prompt: "Dragon Rise".into(),
            },
        );
        if repeats {
            push(
                at + 1000,
                EventKind::MetricObserved {
                    reading: hp(health_at - 30),
                    previous: Some(health_at),
                },
            );
            push(
                at + 1000,
                EventKind::PromptObserved {
                    prompt: "Dragon Rise".into(),
                },
            );
        }
        push(
            at + 4000,
            EventKind::MetricObserved {
                reading: hp(30),
                previous: Some(health_at),
            },
        );
        push(
            at + 5000,
            EventKind::SceneLeft {
                scene: Scene::Combat,
                observed_ms: at + 5000,
                reason: if clean {
                    Reason::ChangedScene
                } else {
                    Reason::FocusLost
                },
            },
        );
        Session {
            schema_version: 3,
            summary: Summary {
                id: id.into(),
                started_at_ms: 0,
                ended_at_ms: Some(at + 5000),
                elapsed_ms: at + 5000,
                sampled_ms: 0,
                combat_observed_ms: 0,
                samples: 8,
                event_count: events.len() as u64,
                dropped_events: 0,
            },
            events,
        }
    }
    #[test]
    fn learns_only_cross_run_health_with_different_pace() {
        let p = learn(&[
            run("a", 18000, 705, true, false),
            run("b", 35000, 700, true, false),
            run("c", 47000, 695, true, false),
        ]);
        assert_eq!(p.triggers.len(), 1);
        assert_eq!(
            p.triggers[0].basis,
            Basis::Health(Metric::BossBarFillTenths, 700)
        );
        assert_eq!(p.triggers[0].evidence, 3);
        assert_eq!(
            learn(&[
                run("a", 18000, 705, true, false),
                run("a", 35000, 700, true, false),
                run("c", 47000, 695, true, false)
            ])
            .triggers
            .len(),
            0
        );
        assert_eq!(
            learn(&[
                run("a", 18000, 705, true, false),
                run("b", 35000, 700, false, false),
                run("c", 47000, 695, true, false)
            ])
            .triggers
            .len(),
            0
        );
        assert_eq!(
            learn(&[
                run("a", 18000, 705, true, false),
                run("b", 35000, 700, true, true),
                run("c", 47000, 695, true, false)
            ])
            .triggers
            .len(),
            0
        );
    }
    #[test]
    fn distinguishes_time_from_health_and_rejects_ambiguous_correlation() {
        let p = learn(&[
            run("a", 20750, 800, true, false),
            run("b", 21750, 700, true, false),
            run("c", 19750, 570, true, false),
        ]);
        assert_eq!(p.triggers[0].basis, Basis::Time(20000));
        assert!(learn(&[
            run("a", 20750, 700, true, false),
            run("b", 21750, 701, true, false),
            run("c", 19750, 698, true, false)
        ])
        .triggers
        .is_empty());
    }
    fn health_profile() -> Profiles {
        Profiles {
            triggers: vec![Trigger {
                context:ctx(10,"Hard"),
                boss: "Wayfarer".into(),
                phase: PULL.into(),
                cue: "Dragon Rise".into(),
                basis: Basis::Health(Metric::BossBarFillTenths, 700),
                evidence: 3,
            }],
        }
    }
    #[test]
    fn hp_approach_requires_stable_fresh_crossing_and_is_one_shot() {
        let p = health_profile();
        let mut a = active_context();
        assert_eq!(
            a.on_sample(0, "Wayfarer", &[hp(995)], true, None, true, &p),
            None
        );
        assert_eq!(
            a.on_sample(1000, "Wayfarer", &[hp(760)], true, None, true, &p),
            None
        ); // big drop is not a trigger
        assert_eq!(
            a.on_sample(2000, "Wayfarer", &[hp(728)], true, None, true, &p),
            None
        );
        assert_eq!(
            a.on_sample(3000, "Wayfarer", &[hp(721)], true, None, true, &p),
            Some(("Dragon Rise".into(), "health"))
        );
        assert_eq!(
            a.on_sample(4000, "Wayfarer", &[hp(715)], true, None, true, &p),
            None
        );
        assert_eq!(
            a.on_sample(5000, "Wayfarer", &[hp(755)], true, None, true, &p),
            None
        );
        assert_eq!(
            a.on_sample(6000, "Wayfarer", &[hp(729)], true, None, true, &p),
            None
        );
        assert_eq!(
            a.on_sample(7000, "Wayfarer", &[hp(718)], true, None, true, &p),
            None
        );
    }
    #[test]
    fn gap_wrong_boss_mid_pull_and_observed_event_suppress_health_guess() {
        let p = health_profile();
        let mut a = active_context();
        a.on_sample(0, "Wayfarer", &[hp(990)], true, None, true, &p);
        a.on_sample(1000, "Wayfarer", &[hp(750)], true, None, true, &p);
        a.on_sample(2000, "Wayfarer", &[hp(725)], true, None, true, &p);
        assert_eq!(
            a.on_sample(3000, "Wayfarer", &[], false, None, true, &p),
            None
        );
        assert_eq!(
            a.on_sample(4000, "Wayfarer", &[hp(721)], true, None, true, &p),
            None
        );
        let mut late = active_context();
        late.on_sample(0, "Wayfarer", &[hp(760)], true, None, true, &p);
        late.on_sample(1000, "Wayfarer", &[hp(725)], true, None, true, &p);
        assert_eq!(
            late.on_sample(2000, "Wayfarer", &[hp(721)], true, None, true, &p),
            None
        );
        let mut b = active_context();
        b.on_sample(0, "Wayfarer", &[hp(990)], true, None, true, &p);
        b.on_sample(1000, "Wayfarer", &[hp(750)], true, None, true, &p);
        b.on_sample(2000, "Wayfarer", &[hp(725)], true, None, true, &p);
        assert_eq!(
            b.on_sample(
                3000,
                "Wayfarer",
                &[hp(720)],
                true,
                Some("Dragon Rise"),
                true,
                &p
            ),
            None
        );
        assert_eq!(
            b.on_sample(4000, "Wayfarer", &[hp(710)], true, None, true, &p),
            None
        );
    }
    #[test]
    fn observed_stage_anchor_resets_time_and_static_window_is_visual_only() {
        let p = Profiles {
            triggers: vec![Trigger {
                context:ctx(10,"Hard"),
                boss: "Wayfarer".into(),
                phase: "Dragonspine Sunderer".into(),
                cue: "Dragonspine Sunderer: Shatter".into(),
                basis: Basis::Time(20000),
                evidence: 3,
            }],
        };
        let mut a = active_context();
        a.on_sample(
            0,
            "Wayfarer",
            &[hp(990)],
            true,
            Some("Artifice Umbrella"),
            true,
            &p,
        );
        assert_eq!(a.advisories(0, "Wayfarer", &p)[0].kind, "phase");
        assert_eq!(a.advisories(0, "Wayfarer", &p)[0].remaining_ms, 20000);
        assert_eq!(a.tick(16000, "Wayfarer", &p, true), None);
        a.on_sample(
            30000,
            "Wayfarer",
            &[hp(550)],
            true,
            Some("Dragonspine Sunderer"),
            true,
            &p,
        );
        assert_eq!(a.label().as_deref(), Some("盾阶段 · 第一轮挡枪"));
        assert_eq!(a.advisories(30000, "Wayfarer", &p)[0].remaining_ms, 20000);
        assert_eq!(a.tick(44900, "Wayfarer", &p, true), None); // stale screenshot cannot fire
        a.on_sample(45000, "Wayfarer", &[hp(520)], true, None, true, &p);
        assert_eq!(
            a.tick(45000, "Wayfarer", &p, true),
            Some(("Dragonspine Sunderer: Shatter".into(), "time"))
        );
        assert_eq!(a.tick(46000, "Wayfarer", &p, true), None);
        a.on_sample(
            47000,
            "Wayfarer",
            &[hp(550)],
            true,
            Some("Dragonspine Sunderer - Supreme"),
            true,
            &p,
        );
        assert!(a.advisories(48000, "Wayfarer", &p).is_empty());
    }

    #[test]
    fn exact_single_frame_records_are_preferred_without_double_counting() {
        let mut runs = vec![
            run("a", 18000, 705, true, false),
            run("b", 35000, 700, true, false),
            run("c", 47000, 695, true, false),
        ];
        for s in &mut runs {
            let index = s
                .events
                .iter()
                .position(|e| matches!(e.data, EventKind::PromptObserved { .. }))
                .unwrap();
            let hp = match s.events[index - 1].data {
                EventKind::MetricObserved { reading, .. } => reading,
                _ => panic!(),
            };
            let t = s.events[index].elapsed_ms;
            s.events.insert(
                index,
                Event {
                    seq: 0,
                    at_ms: t,
                    elapsed_ms: t,
                    data: EventKind::MechanicDetected {
                        boss: "Wayfarer".into(),
                        prompt: "Dragon Rise".into(),
                        reading: Some(hp),
                    },
                },
            );
            s.summary.event_count = s.events.len() as u64;
        }
        let p = learn(&runs);
        assert_eq!(p.triggers.len(), 1);
        assert_eq!(p.triggers[0].evidence, 3);
        let mut e = Evidence::default();
        for s in &runs {
            e.ingest(s);
            e.ingest(s);
        }
        assert_eq!(e.profiles().triggers[0].evidence, 3);
    }
    #[test]
    fn continuous_session_automatically_counts_distinct_completed_pulls() {
        let mut session = run("same", 18000, 705, true, false);
        let mut next_start = session.events.last().unwrap().elapsed_ms + 1000;
        for (t, h) in [(35000, 700), (47000, 695)] {
            let r = run("unused", t, h, true, false);
            for mut event in r.events {
                event.elapsed_ms += next_start;
                event.at_ms += next_start;
                session.events.push(event);
            }
            next_start = session.events.last().unwrap().elapsed_ms + 1000;
        }
        session.summary.ended_at_ms = None;
        session.summary.event_count = session.events.len() as u64;
        let p = learn(&[session]);
        assert_eq!(p.triggers.len(), 1);
        assert_eq!(
            p.triggers[0].basis,
            Basis::Health(Metric::BossBarFillTenths, 700)
        );
    }
    #[test]
    fn mixed_size_and_difficulty_never_pool_or_match() {
        let a=run("a",18000,705,true,false);
        let mut b=run("b",35000,700,true,false);
        let mut c=run("c",47000,695,true,false);
        for ev in &mut b.events {
            if let EventKind::EncounterContextObserved {context,..}=&mut ev.data {
                *context=ctx(5,"Hard");
            }
        }
        for ev in &mut c.events {
            if let EventKind::EncounterContextObserved {context,..}=&mut ev.data {
                *context=ctx(10,"Normal");
            }
        }
        assert!(learn(&[a.clone(),b,c]).triggers.is_empty());
        let known=learn(&[a,run("e",35000,700,true,false),run("f",47000,695,true,false)]);
        assert_eq!(known.triggers.len(),1);
        for mismatch in [None,Some(ctx(5,"Hard")),Some(ctx(10,"Normal"))] {
            let mut active=Active::default();
            active.set_context(mismatch.as_ref());
            for (t,h) in [(0,990),(1000,760),(2000,728),(3000,720)] {
                assert_eq!(active.on_sample(t,"Wayfarer",&[hp(h)],true,None,true,&known),None);
                assert!(active.advisories(t,"Wayfarer",&known).is_empty());
            }
        }
    }
    #[test]
    fn unknown_old_or_conflicting_context_never_trains() {
        let mut runs=vec![run("a",18000,705,true,false),run("b",35000,700,true,false),run("c",47000,695,true,false)];
        for s in &mut runs {
            s.schema_version=2;
            s.events.retain(|e|!matches!(e.data,EventKind::EncounterContextObserved{..}));
        }
        assert!(learn(&runs).triggers.is_empty());
        let mut bad=run("x",47000,695,true,false);
        let t=bad.events.last().unwrap().elapsed_ms;
        bad.events.insert(bad.events.len()-1,Event{seq:0,elapsed_ms:t-1,at_ms:t-1,
            data:EventKind::EncounterContextInvalidated{reason:"conflicting_mode".into(),source:"visible".into()}});
        assert!(learn(&[run("a",18000,705,true,false),run("b",35000,700,true,false),bad]).triggers.is_empty());
    }

}
