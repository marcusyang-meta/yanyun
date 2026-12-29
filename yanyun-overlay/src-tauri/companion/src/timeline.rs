//! Local, bounded timeline of *observations*. Events are not reconstructed combat packets.
use crate::{vision, Scene, SceneFilter};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, fs, io::Write, path::Path, sync::OnceLock};

const MAX_EVENTS: usize = 20_000;
const MAX_FILE: u64 = 16 * 1024 * 1024;
pub const GAP_MS: u64 = 5_000;
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Metric {
    BossHpTenths,
    BossBarFillTenths,
    VisibleTimerSeconds,
    VisibleDamageTotal,
    BattleClockSeconds,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Reading {
    pub metric: Metric,
    pub value: u64,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Reason {
    FocusLost,
    CaptureError,
    NoRecentFrame,
    UserStopped,
    Closed,
    NoMatchingLabels,
    ChangedScene,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum EventKind {
    SessionStarted,
    PredictionAuditStarted,
    EncounterContextObserved {
        context: vision::EncounterContext,
        source: String,
    },
    EncounterContextInvalidated {
        reason: String,
        source: String,
    },
    CaptureResumed,
    CapturePaused {
        reason: Reason,
    },
    CaptureUnavailable,
    SceneEntered {
        scene: Scene,
    },
    SceneLeft {
        scene: Scene,
        observed_ms: u64,
        reason: Reason,
    },
    MetricObserved {
        reading: Reading,
        previous: Option<u64>,
    },
    MetricUnavailable {
        metric: Metric,
    },
    BossIdentified {
        boss: String,
    },
    BossNameUnavailable,
    PromptObserved {
        prompt: String,
    },
    /// One new, recognized boss-specific visible cue, with same-frame HP if available.
    MechanicDetected {
        boss: String,
        prompt: String,
        reading: Option<Reading>,
    },
    PromptUnavailable,
    PredictionIssued {
        prediction_id: u64,
        boss: String,
        prompt: String,
        source: String,
        expected_elapsed_ms: Option<u64>,
        reading: Option<Reading>,
        evidence: Option<usize>,
    },
    PredictionResolved {
        prediction_id: u64,
        boss: String,
        prompt: String,
        source: String,
        outcome: PredictionOutcome,
    },
    PhaseObserved {
        boss: String,
        prompt: String,
        phase: String,
        source: String,
    },
    CalibrationSnapshot {
        boss: String,
        learned_triggers: usize,
        source: String,
    },
    SessionStopped,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PredictionOutcome { Observed, ExpiredUnconfirmed, Interrupted }

struct PendingPrediction {
    id: u64,
    boss: String,
    prompt: String,
    source: String,
    due: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Event {
    pub seq: u64,
    pub at_ms: u64,
    pub elapsed_ms: u64,
    #[serde(flatten)]
    pub data: EventKind,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Summary {
    pub id: String,
    pub started_at_ms: u64,
    pub ended_at_ms: Option<u64>,
    pub elapsed_ms: u64,
    pub sampled_ms: u64,
    pub combat_observed_ms: u64,
    pub samples: u64,
    pub event_count: u64,
    pub dropped_events: u64,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Session {
    pub schema_version: u32,
    pub summary: Summary,
    pub events: Vec<Event>,
}
#[derive(Debug, Clone, Default)]
pub struct View {
    pub summary: Option<Summary>,
    pub recent: Vec<Event>,
    pub readings: Vec<Reading>,
    pub scene: Option<Scene>,
    pub scene_ms: u64,
    pub context: vision::Context,
}

// Strictly anchored, same-line, explicitly labelled observations. Never infer from free-floating numerals.
// Normalize whitespace between CJK glyphs only by matching flexible spacing; text never persists.
fn patterns() -> &'static [Regex; 3] {
    static P: OnceLock<[Regex; 3]> = OnceLock::new();
    P.get_or_init(||[
 Regex::new(r"(?i)^\s*(?:boss\s*(?:hp|health)|首\s*[领領]\s*血\s*量)\s*(?:[:：]|[•·][.．]?)?\s*(\d{1,3}(?:\.\d)?)\s*[%％]\s*$").unwrap(),
 Regex::new(r"(?i)^\s*(?:total\s*damage(?:\s*dealt)?|damage\s*dealt\s*total|[总總]\s*[伤傷]\s*害)\s*(?:[:：]|[•·][.．]?)?\s*(\d{1,12}|\d{1,3}(?:,\d{3}){1,3})\s*$").unwrap(),
 Regex::new(r"(?i)^\s*(?:battle\s*time|combat\s*time|[战戰]\s*[斗鬥]\s*[时時]\s*[间間])\s*(?:[:：]|[•·][.．]?)?\s*(\d{1,3}):([0-5]\d)\s*$").unwrap(),
])
}
pub fn parse_metrics(lines: &str) -> Vec<Reading> {
    let mut found: BTreeMap<Metric, Option<u64>> = BTreeMap::new();
    let [hp, damage, clock] = patterns();
    for line in lines.lines().take(200) {
        let (metric, value) = if let Some(c) = hp.captures(line) {
            let mut it = c[1].split('.');
            let whole = it.next().and_then(|s| s.parse::<u64>().ok());
            let dec = it.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
            (
                Metric::BossHpTenths,
                whole.map(|w| w * 10 + dec).filter(|&n| n <= 1000),
            )
        } else if let Some(c) = damage.captures(line) {
            (
                Metric::VisibleDamageTotal,
                c[1].replace(',', "").parse().ok(),
            )
        } else if let Some(c) = clock.captures(line) {
            (
                Metric::BattleClockSeconds,
                c[1].parse::<u64>()
                    .ok()
                    .zip(c[2].parse::<u64>().ok())
                    .map(|(m, s)| m * 60 + s),
            )
        } else {
            continue;
        };
        // Conflicting duplicates, invalid readings, and OCR ambiguity are unavailable rather than averaged.
        found
            .entry(metric)
            .and_modify(|old| {
                if *old != value {
                    *old = None
                }
            })
            .or_insert(value);
    }
    found
        .into_iter()
        .filter_map(|(metric, value)| value.map(|value| Reading { metric, value }))
        .collect()
}

#[derive(Default)]
struct LabelFilter {
    current: Option<String>,
    candidate: Option<String>,
    count: u8,
}
impl LabelFilter {
    fn update(&mut self, value: Option<String>) -> Option<Option<String>> {
        if self.candidate == value {
            self.count = self.count.saturating_add(1)
        } else {
            self.candidate = value;
            self.count = 1
        }
        if self.count >= 2 && self.current != self.candidate {
            self.current = self.candidate.clone();
            Some(self.current.clone())
        } else {
            None
        }
    }
}
pub struct Recorder {
    pub session: Session,
    active: bool,
    last_sample: Option<u64>,
    filter: SceneFilter,
    scene: Scene,
    scene_since: Option<u64>,
    scene_last: Option<u64>,
    last_metrics: BTreeMap<Metric, (u64, u8)>,
    latest: Vec<Reading>,
    seq: u64,
    boss: LabelFilter,
    prompt: LabelFilter,
    pending_predictions: Vec<PendingPrediction>,
    phase_marker: Option<String>,
    calibration: Option<(String, usize)>,
    encounter: Option<vision::EncounterContext>,
    encounter_candidate: Option<vision::EncounterContext>,
    encounter_count: u8,
    encounter_conflict: bool,
}
impl Recorder {
    pub fn new(id: String, at_ms: u64) -> Self {
        let mut r = Self {
            session: Session {
                schema_version: 3,
                summary: Summary {
                    id,
                    started_at_ms: at_ms,
                    ended_at_ms: None,
                    elapsed_ms: 0,
                    sampled_ms: 0,
                    combat_observed_ms: 0,
                    samples: 0,
                    event_count: 0,
                    dropped_events: 0,
                },
                events: vec![],
            },
            active: false,
            last_sample: None,
            filter: SceneFilter::default(),
            scene: Scene::Unknown,
            scene_since: None,
            scene_last: None,
            last_metrics: BTreeMap::new(),
            latest: vec![],
            seq: 0,
            boss: LabelFilter::default(),
            prompt: LabelFilter::default(),
            pending_predictions: vec![],
            phase_marker: None,
            calibration: None,
            encounter: None,
            encounter_candidate: None,
            encounter_count: 0,
            encounter_conflict: false,
        };
        r.push(at_ms, 0, EventKind::SessionStarted);
        r.push(at_ms, 0, EventKind::PredictionAuditStarted);
        r
    }
    fn push(&mut self, at: u64, t: u64, data: EventKind) {
        self.seq += 1;
        let s = &mut self.session;
        s.summary.event_count = self.seq;
        s.summary.elapsed_ms = s.summary.elapsed_ms.max(t);
        if s.events.len() >= MAX_EVENTS {
            s.events.remove(0);
            s.summary.dropped_events += 1
        }
        s.events.push(Event {
            seq: self.seq,
            at_ms: at,
            elapsed_ms: t,
            data,
        });
    }
    fn elapsed(&mut self, t: u64) -> u64 {
        let t = t.max(self.session.summary.elapsed_ms);
        self.session.summary.elapsed_ms = t;
        t
    }
    fn resolve_predictions(&mut self, at: u64, t: u64, observed: Option<(&str, &str)>, close: bool, clean: bool) {
        let pending = std::mem::take(&mut self.pending_predictions);
        for p in pending {
            let matched = observed.is_some_and(|(boss, prompt)| p.boss == boss && p.prompt == prompt);
            if matched || close {
                let outcome = if matched { PredictionOutcome::Observed }
                    else if clean && p.due.is_some_and(|due| t >= due) { PredictionOutcome::ExpiredUnconfirmed }
                    else { PredictionOutcome::Interrupted };
                self.push(at, t, EventKind::PredictionResolved {
                    prediction_id: p.id, boss: p.boss, prompt: p.prompt, source: p.source, outcome,
                });
            } else { self.pending_predictions.push(p); }
        }
    }
    pub fn interrupt_predictions(&mut self, at: u64, t: u64) {
        self.resolve_predictions(at, t, None, true, false);
        self.phase_marker = None;
        self.calibration = None;
    }
    fn invalidate_encounter(&mut self, at: u64, t: u64, reason: &str) {
        if self.encounter_conflict { return; }
        self.encounter_conflict = true;
        self.encounter = None;
        self.encounter_candidate = None;
        self.encounter_count = 0;
        self.calibration = None;
        // Repeated cues in this pull are independent of cross-pull model context.
        let pending = std::mem::take(&mut self.pending_predictions);
        for p in pending {
            if p.source == "repeat" { self.pending_predictions.push(p); }
            else { self.push(at,t,EventKind::PredictionResolved {
                prediction_id:p.id,boss:p.boss,prompt:p.prompt,source:p.source,outcome:PredictionOutcome::Interrupted,
            }); }
        }
        self.push(at,t,EventKind::EncounterContextInvalidated { reason:reason.into(), source:"visible".into() });
    }
    pub fn encounter_context(&self) -> Option<&vision::EncounterContext> {
        self.encounter.as_ref()
    }
    /// Two consecutive exact observations; an explicit conflict poisons this
    /// scene instead of permitting a new label to silently change history scope.
    pub fn observe_encounter(&mut self, at:u64,t:u64,raw:Scene,reading:vision::EncounterReading) {
        if !self.active || self.scene != Scene::Combat || self.session.summary.ended_at_ms.is_some()
            || self.encounter_conflict { return; }
        if raw != Scene::Combat {
            self.encounter_count = 0;
            return;
        }
        if let Some(c)=self.encounter.as_ref() {
            if self.boss.current.as_deref().is_some_and(|boss| !crate::raid_triggers::context_matches_boss(c,crate::assistant::canonical_boss(boss))) {
                self.invalidate_encounter(at,t,"boss_context_mismatch");
                return;
            }
        }
        match reading {
            vision::EncounterReading::Ambiguous => self.invalidate_encounter(at,t,"ambiguous_visible_labels"),
            vision::EncounterReading::Unknown => {
                self.encounter_count=0;
            },
            vision::EncounterReading::Confirmed(c) => {
                if self.encounter.as_ref().is_some_and(|old|old!=&c)
                    || self.encounter_candidate.as_ref().is_some_and(|old|old!=&c)
                    || self.boss.current.as_deref().is_some_and(|boss| !crate::raid_triggers::context_matches_boss(&c,crate::assistant::canonical_boss(boss))) {
                    self.invalidate_encounter(at,t,"conflicting_visible_context");
                    return;
                }
                if self.encounter.is_some() { return; }
                if self.encounter_candidate.as_ref()==Some(&c) {
                    self.encounter_count=self.encounter_count.saturating_add(1);
                } else {
                    self.encounter_candidate=Some(c.clone());
                    self.encounter_count=1;
                }
                if self.encounter_count>=2 {
                    self.encounter=Some(c.clone());
                    self.calibration=None;
                    self.push(at,t,EventKind::EncounterContextObserved{context:c,source:"visible".into()});
                }
            },
        }
    }
    pub fn record_prediction(&mut self, at: u64, t: u64, prediction_id: u64, boss: &str,
        prompt: &str, source: &str, target: Option<(Option<u64>, Option<Reading>, usize)>) {
        if !self.active || self.scene != Scene::Combat || self.session.summary.ended_at_ms.is_some()
            || crate::assistant::group_pack(boss).is_none()
            || !matches!(source, "health" | "time" | "repeat") { return; }
        // Never bind a reissued forecast to an earlier ambiguous warning.
        if self.pending_predictions.iter().any(|p| p.boss == boss && p.prompt == prompt) {
            // Close only the superseded warning(s), not other independent timers.
            let pending = std::mem::take(&mut self.pending_predictions);
            for p in pending {
                if p.boss == boss && p.prompt == prompt {
                    self.push(at,t,EventKind::PredictionResolved { prediction_id:p.id, boss:p.boss,prompt:p.prompt,source:p.source,outcome:PredictionOutcome::Interrupted });
                } else { self.pending_predictions.push(p); }
            }
        }
        let (due, reading, evidence) = target.map_or((None, None, None), |(d,r,n)| (d,r,Some(n)));
        self.push(at,t,EventKind::PredictionIssued { prediction_id,boss:boss.into(),prompt:prompt.into(),
            source:source.into(),expected_elapsed_ms:due,reading,evidence });
        self.pending_predictions.push(PendingPrediction { id:prediction_id,boss:boss.into(),prompt:prompt.into(),source:source.into(),due });
    }
    pub fn record_calibration(&mut self, at:u64,t:u64,boss:&str,n:usize) {
        if self.session.summary.ended_at_ms.is_some() || crate::assistant::group_pack(boss).is_none() { return; }
        if self.calibration.as_ref().is_some_and(|(b,c)| b == boss && *c == n) { return; }
        self.calibration = Some((boss.into(),n));
        self.push(at,t,EventKind::CalibrationSnapshot{boss:boss.into(),learned_triggers:n,source:"local_history".into()});
    }
    fn leave(&mut self, at: u64, t: u64, reason: Reason) {
        self.resolve_predictions(at,t,None,true,reason == Reason::ChangedScene);
        self.phase_marker = None;
        self.calibration = None;
        self.encounter = None;
        self.encounter_candidate = None;
        self.encounter_count = 0;
        self.encounter_conflict = false;
        if self.scene != Scene::Unknown {
            let span = self
                .scene_last
                .unwrap_or(t)
                .saturating_sub(self.scene_since.unwrap_or(t));
            self.push(
                at,
                t,
                EventKind::SceneLeft {
                    scene: self.scene,
                    observed_ms: span,
                    reason,
                },
            )
        }
        self.scene = Scene::Unknown;
        self.scene_since = None;
        self.scene_last = None;
        self.last_metrics.clear();
        self.latest.clear();
        self.boss = LabelFilter::default();
        self.prompt = LabelFilter::default();
    }
    pub fn pause(&mut self, at: u64, t: u64, reason: Reason) {
        let t = self.elapsed(t);
        if self.active {
            self.leave(at, t, reason);
            self.push(at, t, EventKind::CapturePaused { reason });
            self.active = false;
        }
        self.last_sample = None;
        self.filter = SceneFilter::default();
        self.latest.clear();
    }
    pub fn failure(&mut self, at: u64, t: u64) {
        let t = self.elapsed(t);
        if self.active {
            self.pause(at, t, Reason::CaptureError)
        } else {
            self.push(at, t, EventKind::CaptureUnavailable)
        }
    }
    pub fn tick(&mut self, at: u64, t: u64) -> bool {
        if self.active
            && self
                .last_sample
                .is_some_and(|x| t.saturating_sub(x) >= GAP_MS)
        {
            self.pause(at, t, Reason::NoRecentFrame);
            true
        } else {
            false
        }
    }
    pub fn observe(&mut self, at: u64, t: u64, raw: Scene, readings: &[Reading]) {
        if self.session.summary.ended_at_ms.is_some() {
            return;
        }
        let t = self.elapsed(t);
        self.tick(at, t);
        let previous_sample = self.last_sample;
        let was_active = self.active;
        if !was_active {
            self.active = true;
            self.push(at, t, EventKind::CaptureResumed);
        }
        let next = self.filter.update(raw);
        if let Some(prev) = previous_sample.filter(|_| was_active) {
            let delta = t.saturating_sub(prev).min(GAP_MS);
            self.session.summary.sampled_ms += delta;
            if self.scene == Scene::Combat
                && raw == Scene::Combat
                && next == Scene::Combat
                && self.scene_last == Some(prev)
            {
                self.session.summary.combat_observed_ms += delta;
            }
        }
        if next != self.scene {
            self.leave(
                at,
                t,
                if next == Scene::Unknown {
                    Reason::NoMatchingLabels
                } else {
                    Reason::ChangedScene
                },
            );
            self.scene = next;
            if next != Scene::Unknown {
                self.scene_since = Some(t);
                self.scene_last = Some(t);
                self.push(at, t, EventKind::SceneEntered { scene: next })
            }
        }
        if raw == self.scene && self.scene != Scene::Unknown {
            self.scene_last = Some(t);
        }
        self.latest.clear();
        if self.scene == Scene::Combat && raw != Scene::Combat {
            let prior: Vec<_> = self.last_metrics.keys().copied().collect();
            self.last_metrics.clear();
            for metric in prior {
                self.push(at, t, EventKind::MetricUnavailable { metric })
            }
        }
        if self.scene == Scene::Combat && raw == Scene::Combat {
            self.latest.extend_from_slice(readings);
            for &reading in readings {
                let old = self.last_metrics.get(&reading.metric).map(|x| x.0);
                if old != Some(reading.value) {
                    self.push(
                        at,
                        t,
                        EventKind::MetricObserved {
                            reading,
                            previous: old,
                        },
                    )
                }
                self.last_metrics.insert(reading.metric, (reading.value, 0));
            }
            let absent: Vec<Metric> = self
                .last_metrics
                .keys()
                .copied()
                .filter(|metric| !readings.iter().any(|r| r.metric == *metric))
                .collect();
            for metric in absent {
                let n = self.last_metrics.get_mut(&metric).unwrap();
                n.1 += 1;
                if n.1 >= 2 || metric == Metric::BossBarFillTenths {
                    self.last_metrics.remove(&metric);
                    self.push(at, t, EventKind::MetricUnavailable { metric })
                }
            }
        }
        self.session.summary.samples += 1;
        self.last_sample = Some(t);
    }
    pub fn observe_hud(
        &mut self,
        at: u64,
        t: u64,
        raw: Scene,
        readings: &[Reading],
        context: vision::Context,
    ) {
        self.observe(at, t, raw, readings);
        if self.session.summary.ended_at_ms.is_some() {
            return;
        }
        let t = self.session.summary.elapsed_ms;
        if self.scene == Scene::Combat && raw == Scene::Combat {
            if let Some(value) = self.boss.update(context.boss) {
                self.interrupt_predictions(at,t);
                self.push(
                    at,
                    t,
                    match value {
                        Some(boss) => EventKind::BossIdentified { boss },
                        None => EventKind::BossNameUnavailable,
                    },
                );
            }
            if let Some(value) = self.prompt.update(context.prompt) {
                self.push(
                    at,
                    t,
                    match value {
                        Some(prompt) => EventKind::PromptObserved { prompt },
                        None => EventKind::PromptUnavailable,
                    },
                );
            }
        } else if raw != Scene::Combat {
            self.interrupt_predictions(at,t);
            if self.boss.current.is_some() {
                self.push(at, t, EventKind::BossNameUnavailable)
            }
            if self.prompt.current.is_some() {
                self.push(at, t, EventKind::PromptUnavailable)
            }
            self.boss = LabelFilter::default();
            self.prompt = LabelFilter::default();
        }
    }
    pub fn record_mechanic(
        &mut self,
        at: u64,
        t: u64,
        boss: &str,
        prompt: &str,
        reading: Option<Reading>,
    ) {
        if self.scene == Scene::Combat && self.active && self.session.summary.ended_at_ms.is_none()
        {
            let t = self.elapsed(t);
            self.resolve_predictions(at,t,Some((boss,prompt)),false,false);
            if let Some(label) = crate::raid_triggers::phase_marker(boss,prompt) {
                if self.phase_marker.as_deref() != Some(prompt) {
                    self.resolve_predictions(at,t,None,true,true);
                    self.phase_marker = Some(prompt.into());
                    self.push(at,t,EventKind::PhaseObserved { boss:boss.into(), prompt:prompt.into(), phase:label.into(),source:"visible".into() });
                }
            }
            self.push(
                at,
                t,
                EventKind::MechanicDetected {
                    boss: boss.into(),
                    prompt: prompt.into(),
                    reading,
                },
            );
        }
    }
    pub fn finish(&mut self, at: u64, t: u64) {
        if self.session.summary.ended_at_ms.is_some() {
            return;
        }
        let t = self.elapsed(t);
        self.pause(at, t, Reason::UserStopped);
        self.push(at, t, EventKind::SessionStopped);
        self.session.summary.ended_at_ms = Some(at);
    }
    pub fn view(&self) -> View {
        View {
            summary: Some(self.session.summary.clone()),
            recent: self
                .session
                .events
                .iter()
                .rev()
                .take(100)
                .rev()
                .cloned()
                .collect(),
            readings: self.latest.clone(),
            context: vision::Context {
                boss: self.boss.current.clone(),
                prompt: self.prompt.current.clone(),
            },
            scene: Some(self.scene),
            scene_ms: self
                .scene_last
                .unwrap_or(0)
                .saturating_sub(self.scene_since.unwrap_or(0)),
        }
    }
}
fn valid_id(id: &str) -> bool {
    (1..=80).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_digit() || b == b'-')
}
fn file(dir: &Path, id: &str) -> Result<std::path::PathBuf, String> {
    if !valid_id(id) {
        return Err("Invalid session id".into());
    }
    Ok(dir.join(format!("{id}.json")))
}
pub fn save(dir: &Path, session: &Session) -> Result<(), String> {
    let dest = file(dir, &session.summary.id)?;
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let bytes = serde_json::to_vec(session).map_err(|e| e.to_string())?;
    if bytes.len() as u64 > MAX_FILE {
        return Err("Timeline exceeds storage limit".into());
    }
    let tmp = dest.with_extension("tmp");
    {
        let mut out = fs::File::create(&tmp).map_err(|e| e.to_string())?;
        out.write_all(&bytes)
            .and_then(|_| out.sync_all())
            .map_err(|e| e.to_string())?
    }
    fs::rename(&tmp, &dest).map_err(|e| e.to_string())
}
pub fn load(dir: &Path, id: &str) -> Result<Session, String> {
    let p = file(dir, id)?;
    if fs::metadata(&p).map_err(|e| e.to_string())?.len() > MAX_FILE {
        return Err("Timeline too large".into());
    }
    let r: Session = serde_json::from_slice(&fs::read(&p).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    if r.summary.id != id || !matches!(r.schema_version, 2 | 3) {
        return Err("Timeline identity or schema mismatch".into());
    }
    Ok(r)
}
pub fn list(dir: &Path) -> Result<Vec<Summary>, String> {
    if !dir.exists() {
        return Ok(vec![]);
    }
    let mut ids: Vec<_> = fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .filter_map(Result::ok)
        .filter_map(|e| {
            let p = e.path();
            (p.extension()?.to_str()? == "json")
                .then(|| p.file_stem()?.to_str().map(str::to_string))
                .flatten()
        })
        .filter(|id| valid_id(id))
        .collect();
    ids.sort_by(|a, b| b.cmp(a));
    let mut out: Vec<_> = ids
        .into_iter()
        .take(100)
        .filter_map(|id| load(dir, &id).ok().map(|s| s.summary))
        .collect();
    out.sort_by_key(|x| std::cmp::Reverse(x.started_at_ms));
    Ok(out)
}
pub fn csv(session: &Session) -> String {
    let mut out = String::from(
        "sequence,utc_ms,elapsed_ms,event,scene,metric,value,previous,observed_ms,reason,boss,prompt,source,prediction_id,expected_elapsed_ms,evidence,outcome,phase,learned_triggers,encounter,players,difficulty\r\n",
    );
    for e in &session.events {
        let mut row = vec![
            e.seq.to_string(),
            e.at_ms.to_string(),
            e.elapsed_ms.to_string(),
            String::new(),
            String::new(),
            String::new(),
            String::new(),
            String::new(),
            String::new(),
            String::new(),
        ];
        let v = serde_json::to_value(&e.data).unwrap_or_default();
        let read = |key: &str| {
            v.get(key)
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .to_string()
        };
        row[3] = read("kind");
        row[4] = read("scene");
        row[9] = read("reason");
        if let Some(m) = v.get("reading") {
            row[5] = m["metric"].as_str().unwrap_or("").into();
            row[6] = m["value"]
                .as_u64()
                .map(|x| x.to_string())
                .unwrap_or_default()
        } else {
            row[5] = read("metric");
        }
        row[7] = v["previous"]
            .as_u64()
            .map(|x| x.to_string())
            .unwrap_or_default();
        row[8] = v["observed_ms"]
            .as_u64()
            .map(|x| x.to_string())
            .unwrap_or_default();
        for k in ["boss", "prompt"] {
            let v = read(k);
            row.push(format!("\"{}\"", v.replace('"', "\"\"")));
        }
        for k in ["source", "prediction_id", "expected_elapsed_ms", "evidence", "outcome", "phase", "learned_triggers"] {
            let value = v[k].as_str().map(str::to_string).or_else(|| v[k].as_u64().map(|n|n.to_string())).unwrap_or_default();
            row.push(format!("\"{}\"",value.replace('"',"\"\"")));
        }
        for k in ["encounter", "players", "difficulty"] {
            let value = v["context"][k].as_str().map(str::to_string).or_else(||v["context"][k].as_u64().map(|n|n.to_string())).unwrap_or_default();
            row.push(format!("\"{}\"",value.replace('"',"\"\"")));
        }
        out.push_str(&row.join(","));
        out.push_str("\r\n")
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn encounter_latches_twice_and_conflict_only_interrupts_historical_predictions() {
        use vision::{EncounterContext, EncounterReading};
        let mut r=Recorder::new("200-1".into(),200);
        let mode=EncounterContext{encounter:"Horizon's Chart".into(),players:10,difficulty:"Hard".into()};
        let hard=EncounterReading::Confirmed(mode.clone());
        for t in [0,750] { r.observe(200+t,t,Scene::Combat,&[]); }
        r.observe_encounter(1000,800,Scene::Combat,hard.clone());
        assert!(r.encounter_context().is_none());
        r.observe_encounter(1100,900,Scene::Combat,EncounterReading::Unknown);
        r.observe_encounter(1200,1000,Scene::Combat,hard.clone());
        assert!(r.encounter_context().is_none());
        r.observe_encounter(1300,1100,Scene::Combat,hard.clone());
        assert_eq!(r.encounter_context(),Some(&mode));
        r.record_prediction(1400,1200,1,"Wayfarer","Dragon Rise","time",Some((Some(5000),None,3)));
        r.record_prediction(1500,1300,2,"Wayfarer","Hailbloom","repeat",Some((Some(5000),None,3)));
        let normal=EncounterReading::Confirmed(EncounterContext{difficulty:"Normal".into(),..mode.clone()});
        r.observe_encounter(1600,1400,Scene::Combat,normal);
        assert!(r.encounter_context().is_none());
        assert_eq!(r.pending_predictions.iter().map(|p|p.id).collect::<Vec<_>>(),vec![2]);
        for t in [1500,1600,1700] { r.observe_encounter(200+t,t,Scene::Combat,hard.clone()); }
        assert!(r.encounter_context().is_none());
        r.pause(2200,2000,Reason::FocusLost);
        for t in [2500,3000] { r.observe(200+t,t,Scene::Combat,&[]); }
        r.observe_encounter(3300,3100,Scene::Combat,hard.clone());
        r.observe_encounter(3400,3200,Scene::Combat,hard);
        assert_eq!(r.encounter_context(),Some(&mode));
        assert_eq!(r.session.events.iter().filter(|e|matches!(e.data,EventKind::EncounterContextInvalidated{..})).count(),1);
    }
    #[test]
    fn prediction_audit_records_visible_matches_expiration_and_interruption_separately() {
        let mut r = Recorder::new("100-1".into(), 100);
        for t in [0, 750] { r.observe(100+t,t,Scene::Combat,&[]); }
        assert_eq!(r.view().scene,Some(Scene::Combat));
        assert_eq!(r.session.schema_version,3);
        r.record_calibration(900,800,"Wayfarer",2);
        r.record_calibration(900,800,"Wayfarer",2);
        let hp = Reading { metric:Metric::BossHpTenths,value:600 };
        r.record_prediction(1100,1000,1,"Wayfarer","Artifice Halberd","time",Some((Some(2400),None,3)));
        r.record_prediction(1200,1100,2,"Wayfarer","Hailbloom","repeat",Some((Some(2000),None,3)));
        r.record_prediction(1300,1200,3,"Wayfarer","Dragon Rise","health",Some((None,Some(hp),3)));
        r.record_mechanic(2500,2400,"Wayfarer","Artifice Halberd",Some(hp));
        r.record_prediction(2600,2500,4,"Wayfarer","Hailbloom","time",Some((Some(4000),None,2)));
        r.pause(5000,4900,Reason::FocusLost);
        let mut outcomes = vec![];
        for e in &r.session.events {
            if let EventKind::PredictionResolved{prediction_id,outcome,..}=e.data { outcomes.push((prediction_id,outcome)); }
        }
        assert_eq!(outcomes,vec![(1,PredictionOutcome::Observed),(2,PredictionOutcome::ExpiredUnconfirmed),
            (3,PredictionOutcome::Interrupted),(4,PredictionOutcome::Interrupted)]);
        assert_eq!(r.session.events.iter().filter(|e| matches!(e.data,EventKind::MechanicDetected{..})).count(),1);
        assert_eq!(r.session.events.iter().filter(|e| matches!(e.data,EventKind::PhaseObserved{..})).count(),1);
        assert_eq!(r.session.events.iter().filter(|e| matches!(e.data,EventKind::CalibrationSnapshot{..})).count(),1);
        let serialized = serde_json::to_string(&r.session).unwrap();
        let decoded: Session = serde_json::from_str(&serialized).unwrap();
        assert_eq!(decoded.events,r.session.events);
        assert!(csv(&decoded).contains("expired_unconfirmed"));
        assert!(csv(&decoded).contains("expected_elapsed_ms"));
    }
    #[test]
    fn strict_parse() {
        // Windows OCR rendered the fixture’s colon as a bullet and dot; normalize the separator only, never the digits.
        assert_eq!(
            parse_metrics("BOSS HP•. 75%"),
            vec![Reading {
                metric: Metric::BossHpTenths,
                value: 750
            }]
        );

        assert_eq!(
            parse_metrics("Boss HP: 75.2%\nTotal Damage: 1,234,567\nBattle Time: 02:35"),
            vec![
                Reading {
                    metric: Metric::BossHpTenths,
                    value: 752
                },
                Reading {
                    metric: Metric::VisibleDamageTotal,
                    value: 1234567
                },
                Reading {
                    metric: Metric::BattleClockSeconds,
                    value: 155
                }
            ]
        );
        assert_eq!(
            parse_metrics("首 领 血 量：0%\n总伤害 42\n战斗时间 00:05"),
            vec![
                Reading {
                    metric: Metric::BossHpTenths,
                    value: 0
                },
                Reading {
                    metric: Metric::VisibleDamageTotal,
                    value: 42
                },
                Reading {
                    metric: Metric::BattleClockSeconds,
                    value: 5
                }
            ]
        );
        assert!(parse_metrics("Boss HP: 110%\nPlayer damage 99\nBoss HP: 75% and 70%\nTotal damage: 1,23\nBattle Time: 1:99").is_empty());
        assert!(parse_metrics("Boss HP: 70%\nBoss HP: 75%").is_empty());
        assert!(parse_metrics("Boss HP\n50%\nrandom 99999").is_empty());
    }
    fn visual_frame(
        r: &mut Recorder,
        tracker: &mut vision::Tracker,
        t: u64,
        candidate: Option<vision::Bar>,
        size: (u32, u32),
    ) {
        let confirmed = tracker.update(candidate, size.0, size.1);
        let raw = crate::scene_with_bar(Scene::Unknown, confirmed);
        let readings: Vec<_> = confirmed
            .into_iter()
            .map(|bar| Reading {
                metric: Metric::BossBarFillTenths,
                value: bar.fill_tenths,
            })
            .collect();
        r.observe_hud(100 + t, t, raw, &readings, vision::Context::default());
    }

    #[test]
    fn one_missed_bar_does_not_split_a_confirmed_fight() {
        let mut r = Recorder::new("100-1".into(), 100);
        let mut tracker = vision::Tracker::default();
        let size = (890, 500);
        let b = vision::Bar {
            rect: vision::Rect {
                x: 289,
                y: 23,
                w: 321,
                h: 5,
            },
            fill_tenths: 750,
            rows: 5,
        };
        for i in 0..3 {
            visual_frame(&mut r, &mut tracker, i * 750, Some(b), size);
        }
        assert_eq!(r.view().scene, Some(Scene::Combat));
        assert_eq!(r.view().readings[0].value, 750);
        visual_frame(&mut r, &mut tracker, 2250, None, size);
        assert_eq!(r.view().scene, Some(Scene::Combat));
        assert!(r.view().readings.is_empty());
        let b2 = vision::Bar {
            fill_tenths: 600,
            ..b
        };
        visual_frame(&mut r, &mut tracker, 3000, Some(b2), size);
        assert_eq!(r.view().scene, Some(Scene::Combat));
        assert_eq!(r.view().readings[0].value, 600);
        assert!(r.session.events.iter().any(|event| matches!(
            event.data,
            EventKind::MetricUnavailable {
                metric: Metric::BossBarFillTenths
            }
        )));
        assert!(r.session.events.iter().any(|event| matches!(
            event.data,
            EventKind::MetricObserved {
                reading: Reading {
                    metric: Metric::BossBarFillTenths,
                    value: 600
                },
                previous: None,
            }
        )));
        assert!(!r
            .session
            .events
            .iter()
            .any(|event| matches!(event.data, EventKind::SceneLeft { .. })));
        assert_eq!(
            r.session.summary.combat_observed_ms, 0,
            "missing samples must not count as observed combat"
        );
        visual_frame(&mut r, &mut tracker, 3750, Some(b2), size);
        assert_eq!(r.session.summary.combat_observed_ms, 750);
        visual_frame(&mut r, &mut tracker, 4500, None, size);
        visual_frame(&mut r, &mut tracker, 5250, None, size);
        assert_eq!(r.view().scene, Some(Scene::Unknown));
        assert_eq!(
            r.session
                .events
                .iter()
                .filter(|event| matches!(
                    event.data,
                    EventKind::SceneEntered {
                        scene: Scene::Combat
                    }
                ))
                .count(),
            1
        );
        assert_eq!(
            r.session
                .events
                .iter()
                .filter(|event| matches!(
                    event.data,
                    EventKind::SceneLeft {
                        scene: Scene::Combat,
                        ..
                    }
                ))
                .count(),
            1
        );
    }

    #[test]
    fn focus_or_frame_gap_reacquires_geometry_and_combat() {
        for reason in [Reason::FocusLost, Reason::NoRecentFrame] {
            let mut r = Recorder::new("100-1".into(), 100);
            let mut tracker = vision::Tracker::default();
            let size = (890, 500);
            let b = vision::Bar {
                rect: vision::Rect {
                    x: 289,
                    y: 23,
                    w: 321,
                    h: 5,
                },
                fill_tenths: 750,
                rows: 5,
            };
            for i in 0..3 {
                visual_frame(&mut r, &mut tracker, i * 750, Some(b), size);
            }
            assert_eq!(r.view().scene, Some(Scene::Combat));
            if reason == Reason::NoRecentFrame {
                assert!(r.tick(8100, 8000));
            } else {
                r.pause(8100, 8000, reason);
            }
            tracker.reset();
            visual_frame(&mut r, &mut tracker, 8750, Some(b), size);
            assert_eq!(r.view().scene, Some(Scene::Unknown));
            assert!(r.view().readings.is_empty());
            visual_frame(&mut r, &mut tracker, 9500, Some(b), size);
            assert_eq!(r.view().scene, Some(Scene::Unknown));
            visual_frame(&mut r, &mut tracker, 10250, Some(b), size);
            assert_eq!(r.view().scene, Some(Scene::Combat));
            assert_eq!(
                r.session
                    .events
                    .iter()
                    .filter(|event| matches!(
                        event.data,
                        EventKind::SceneEntered {
                            scene: Scene::Combat
                        }
                    ))
                    .count(),
                2
            );
        }
    }

    #[test]
    fn lifecycle_and_gap() {
        let mut r = Recorder::new("100-1".into(), 100);
        let b = Reading {
            metric: Metric::BossHpTenths,
            value: 900,
        };
        r.observe(100, 0, Scene::Combat, &[b]);
        assert_eq!(r.view().scene, Some(Scene::Unknown));
        r.observe(1100, 1000, Scene::Combat, &[b]);
        r.observe(2100, 2000, Scene::Combat, &[b]);
        assert_eq!(r.session.summary.combat_observed_ms, 1000);
        assert!(r.tick(8100, 8000));
        assert_eq!(r.view().scene, Some(Scene::Unknown));
        assert!(r.view().readings.is_empty());
        r.observe(9100, 9000, Scene::Combat, &[b]);
        assert_eq!(r.view().scene, Some(Scene::Unknown));
        r.observe(10100, 10000, Scene::Combat, &[b]);
        r.finish(11100, 11000);
        assert_eq!(r.session.summary.combat_observed_ms, 1000);
        assert_eq!(
            r.session
                .events
                .iter()
                .filter(|e| matches!(e.data, EventKind::CaptureResumed))
                .count(),
            2
        );
        assert!(r.session.events.iter().any(|e| matches!(
            e.data,
            EventKind::CapturePaused {
                reason: Reason::NoRecentFrame
            }
        )));
        assert!(matches!(
            r.session.events.last().unwrap().data,
            EventKind::SessionStopped
        ));
    }
    #[test]
    fn no_duplicate_metric_and_unavailable() {
        let mut r = Recorder::new("100-2".into(), 100);
        let value = Reading {
            metric: Metric::VisibleDamageTotal,
            value: 100,
        };
        for t in [0, 1000, 2000] {
            r.observe(t + 100, t, Scene::Combat, &[value]);
        }
        assert_eq!(
            r.session
                .events
                .iter()
                .filter(|e| matches!(e.data, EventKind::MetricObserved { .. }))
                .count(),
            1
        );
        r.observe(3100, 3000, Scene::Combat, &[]);
        r.observe(4100, 4000, Scene::Combat, &[]);
        assert!(r
            .session
            .events
            .iter()
            .any(|x| matches!(x.data, EventKind::MetricUnavailable { .. })));
        r.observe(5100, 5000, Scene::Combat, &[value]);
        assert!(matches!(
            r.session.events.last().unwrap().data,
            EventKind::MetricObserved { previous: None, .. }
        ));
    }
    // This is an idealized cadence characterization, not a game cue-duration claim.
    // Feed the actual Recorder only already-recognized labels, at exactly 750 ms.
    #[test]
    fn prompt_recall_phase_sweep_exposes_two_sample_limit() {
        for (duration, expected) in [(750, 0), (1000, 250), (1200, 450), (1500, 750)] {
            let mut recorded = 0;
            for phase in 0..750u64 {
                let mut r = Recorder::new("100-1".into(), 100);
                let start = 3000 + phase;
                for t in (0..6750u64).step_by(750) {
                    let prompt =
                        (start <= t && t < start + duration).then(|| "Illusion Donkey".to_owned());
                    r.observe_hud(
                        100 + t,
                        t,
                        Scene::Combat,
                        &[],
                        vision::Context { boss: None, prompt },
                    );
                }
                let hits=r.session.events.iter().filter(|event|matches!(&event.data,EventKind::PromptObserved{prompt} if prompt=="Illusion Donkey")).count();
                assert!(hits <= 1);
                recorded += hits;
            }
            assert_eq!(recorded, expected, "duration={duration} ms");
        }
    }

    #[test]
    fn vision_context_and_gap_are_recorded() {
        let mut r = Recorder::new("100-4".into(), 100);
        let context = vision::Context {
            boss: Some("Sleeping Daoist".into()),
            prompt: Some("Illusion Donkey".into()),
        };
        let readings = [
            Reading {
                metric: Metric::BossBarFillTenths,
                value: 656,
            },
            Reading {
                metric: Metric::VisibleTimerSeconds,
                value: 3471,
            },
        ];
        for t in [0, 1000, 2000, 3000] {
            r.observe_hud(t + 100, t, Scene::Combat, &readings, context.clone())
        }
        assert_eq!(r.view().context, context);
        assert_eq!(
            r.session
                .events
                .iter()
                .filter(
                    |e| matches!(&e.data,EventKind::BossIdentified{boss} if boss=="Sleeping Daoist")
                )
                .count(),
            1
        );
        assert_eq!(r.session.events.iter().filter(|e|matches!(&e.data,EventKind::PromptObserved{prompt} if prompt=="Illusion Donkey")).count(),1);
        r.observe_hud(4100, 4000, Scene::Combat, &[], vision::Context::default());
        assert!(r.session.events.iter().any(|e| matches!(
            e.data,
            EventKind::MetricUnavailable {
                metric: Metric::BossBarFillTenths
            }
        )));
        r.pause(5100, 5000, Reason::FocusLost);
        assert!(r.view().context.boss.is_none());
        let csv = csv(&r.session);
        assert!(
            csv.contains("Sleeping Daoist")
                && csv.contains("Illusion Donkey")
                && csv.contains("boss_bar_fill_tenths")
        );
    }
    #[test]
    fn persistence_and_export() {
        let dir = std::env::temp_dir().join(format!("yanyun-timeline-test-{}", std::process::id()));
        let mut r = Recorder::new("100-3".into(), 100);
        save(&dir, &r.session).unwrap();
        r.observe(100, 0, Scene::Gear, &[]);
        r.finish(1100, 1000);
        save(&dir, &r.session).unwrap();
        let s = load(&dir, "100-3").unwrap();
        assert_eq!(s.summary.ended_at_ms, Some(1100));
        assert_eq!(list(&dir).unwrap().len(), 1);
        assert!(csv(&s).contains("session_stopped"));
        assert!(load(&dir, "../oops").is_err());
        fs::remove_dir_all(dir).unwrap();
    }
}
