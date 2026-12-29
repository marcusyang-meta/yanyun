//! Bounded, read-only visual HUD recognition. The result is a pixel fill estimate, not exact game HP.
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;
/// Whitelisted labels from the visible top HUD only; never inferred from boss identity.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct EncounterContext {
    pub encounter: String,
    pub players: u8,
    pub difficulty: String,
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum EncounterReading {
    Unknown,
    Confirmed(EncounterContext),
    Ambiguous,
}
pub const ENCOUNTERS: &[&str] = &[
    "Rouge & Rite", "Compass & Chime", "Pincer Paws", "Horizon's Chart",
    "Liminal Ascension", "Gilded Wolf", "Dream Jinming Pool", "Ye Wanshan",
];
/// Names are independent from party size and difficulty. A bare exact HUD label
/// can select a guide, never a calibrated difficulty profile.
pub fn canonical_encounter(label: &str) -> Option<&'static str> {
    let label = compact(label);
    let aliases = [
        ("定极分更", "Compass & Chime"), ("定極分更", "Compass & Chime"),
        ("笃山衔蝉", "Pincer Paws"), ("篤山銜蟬", "Pincer Paws"),
        ("鲲鹏图千山", "Horizon's Chart"), ("鯤鵬圖千山", "Horizon's Chart"),
        ("玉魄染青苍", "Liminal Ascension"), ("玉魄染青蒼", "Liminal Ascension"),
        ("白裳殁天狼", "Gilded Wolf"), ("白裳歿天狼", "Gilded Wolf"),
        ("云梦金明池", "Dream Jinming Pool"), ("雲夢金明池", "Dream Jinming Pool"),
        ("叶万山", "Ye Wanshan"), ("葉萬山", "Ye Wanshan"),
    ];
    ENCOUNTERS.iter().copied().find(|n| compact(n)==label)
        .or_else(|| aliases.iter().find(|(n,_)| compact(n)==label).map(|(_,canonical)|*canonical))
}
pub fn encounter_display(name: &str) -> &str {
    match name {
        "Compass & Chime" => "定极分更",
        "Pincer Paws" => "笃山衔蝉",
        "Horizon's Chart" => "鲲鹏图千山",
        "Liminal Ascension" => "玉魄染青苍",
        "Gilded Wolf" => "白裳殁天狼",
        "Dream Jinming Pool" => "云梦金明池",
        "Ye Wanshan" => "叶万山",
        _ => name,
    }
}
pub fn boss_display(name: &str) -> &str {
    match name {
        "Wayfarer" => "天涯客",
        "Peng" => "鹏",
        "Halcyon" => "青",
        "Bai Chuyu" => "柏楚玉",
        "Rosy-Faced Swordsworn" => "桃靥剑姬",
        "Yelu A'buli" => "耶律阿不里",
        "Lodestar Swordmaster" => "司南剑客",
        "Bell Toller" => "打更人",
        "Cat Emperor" => "御猫大王",
        "Inkpincer Scorpion" => "笃墨蝎",
        "Gilded Lament" => "离思赋",
        "Xiao Han" => "萧翰",
        "Sleeping Daoist" => "睡道人",
        "Murong Yuan" => "容鸢",
        "Ye Wanshan" => "叶万山",
        _ => name,
    }
}
pub fn boss_module(boss: &str) -> Option<&'static str> {
    crate::assistant::group_pack(boss).and_then(|p|p.split_once(" · ").map(|(_,name)|name))
}
/// Exact visible dungeon labels, optionally following the displayed field name.
pub fn visible_encounter(text: &str) -> LabelReading {
    let mut r=LabelReading::Absent;
    for line in text.lines().take(60) {
        for part in line.split(['·','•','|','｜']) {
            let part=part.trim();
            let field=part.split_once([':', '：']).filter(|(key,_)|
                matches!(compact(key).as_str(),"encounter"|"dungeon"|"副本"|"侠境"|"俠境"|"试剑"|"試劍"));
            let value=field.map(|(_,value)|value.trim()).unwrap_or(part);
            if let Some(name)=canonical_encounter(value) {
                if name!="Ye Wanshan" || field.is_some() {
                    r=r.combine(LabelReading::Known(name));
                }
            }
        }
    }
    r
}
pub const DIFFICULTIES: &[&str] = &[
    "Normal", "Hard", "Legend", "Hero", "Legendary", "Nightmare", "Expert", "Challenge",
    "Speedrun", "Supreme",
];
/// Recognize exact labels, not a substring inside an arbitrary sentence. Composite
/// banners are accepted when all three fields are present; bare numeric values
/// in the timer crop cannot supply a party size.
pub fn encounter_context(top: &str, timer: &str) -> EncounterReading {
    use std::collections::BTreeSet;
    static SIZE: OnceLock<Regex> = OnceLock::new();
    static BANNER_SIZE: OnceLock<Regex> = OnceLock::new();
    let size = SIZE.get_or_init(|| Regex::new(r"(?i)^(?:(?:raid size|party size)\s*[:：]\s*(5|10)(?:\s*(?:-\s*)?(?:players?|人))?|mode\s*[:：]\s*(5|10)\s*-\s*players?)$").unwrap());
    let banner_size = BANNER_SIZE.get_or_init(|| Regex::new(r"(?i)^(5|10)\s*(?:-\s*)?(?:players?|人)$").unwrap());
    let exact_name = |candidate: &str| canonical_encounter(candidate);
    let exact_diff = |candidate: &str| DIFFICULTIES.iter().copied().find(|d|d.eq_ignore_ascii_case(candidate));
    let mut names = BTreeSet::new();
    let mut sizes = BTreeSet::new();
    let mut diffs = BTreeSet::new();
    let mut invalid = false;
    for line in top.lines().take(40).chain(timer.lines().take(40)) {
        let parts: Vec<String> = line.split(['·','•','|','｜']).map(|s| s.split_whitespace().collect::<Vec<_>>().join(" ")).collect();
        // Exact three-field banner is the only place where an unlabeled count
        // or difficulty can be trusted. Standalone "Players: 10" may be occupancy.
        if parts.len()==3 {
            let n:Vec<_>=parts.iter().filter_map(|s|exact_name(s)).collect();
            let z:Vec<_>=parts.iter().filter_map(|s|banner_size.captures(s).and_then(|c|c[1].parse::<u8>().ok())).collect();
            let d:Vec<_>=parts.iter().filter_map(|s|exact_diff(s)).collect();
            if n.len()==1 && z.len()==1 && d.len()==1 {
                names.insert(n[0]);sizes.insert(z[0]);diffs.insert(d[0]);
                continue;
            }
        }
        for part in parts {
            let part=part.trim();
            let Some((key,value))=part.split_once([':', '：']) else { continue; };
            let key=key.trim().to_ascii_lowercase();
            let value=value.trim();
            if key=="encounter" || key=="dungeon" {
                if let Some(name)=exact_name(value){names.insert(name);}else{invalid=true;}
            } else if matches!(key.as_str(),"raid size"|"party size"|"mode") {
                if let Some(n)=size.captures(part).and_then(|c|c.get(1).or_else(||c.get(2))).and_then(|m|m.as_str().parse::<u8>().ok()) {
                    sizes.insert(n);
                } else if key!="mode" || value.to_ascii_lowercase().contains("player") || value.contains('人') { invalid=true; }
            } else if key=="difficulty" {
                if let Some(d)=exact_diff(value){diffs.insert(d);}else{invalid=true;}
            }
        }
    }
    if invalid || names.len()>1 || sizes.len()>1 || diffs.len()>1 {
        return EncounterReading::Ambiguous;
    }
    let (Some(name),Some(players),Some(diff)) = (names.first(),sizes.first(),diffs.first()) else { return EncounterReading::Unknown; };
    EncounterReading::Confirmed(EncounterContext{encounter:(*name).into(),players:*players,difficulty:(*diff).into()})
}
#[cfg(test)]
mod encounter_tests {
    use super::*;
    #[test]
    fn visible_names_are_independent_of_combat_and_mode() {
        for (alias,name) in [("天涯客","Wayfarer"),("天涯客 丙申","Wayfarer"),("鹏","Peng"),("青","Halcyon"),("御猫大王","Cat Emperor"),("笃墨蝎","Inkpincer Scorpion"),("离思赋","Gilded Lament"),("萧翰","Xiao Han"),("驴道人","Sleeping Daoist")] {
            assert_eq!(boss_label(alias,true).name(),Some(name));
        }
        assert_eq!(boss_label("天涯客\nWayfarer",true).name(),Some("Wayfarer"));
        assert!(has_han("天涯客"));assert!(!has_han("Wayfarer"));
        assert_eq!(boss_label("青山",true),LabelReading::Absent);
        assert_eq!(boss_label("天涯客\n鹏",true),LabelReading::Ambiguous);
        assert_eq!(visible_encounter("鲲鹏图千山").name(),Some("Horizon's Chart"));
        assert_eq!(visible_encounter("副本：鲲鹏图千山").name(),Some("Horizon's Chart"));
        assert_eq!(visible_encounter("挑战鲲鹏图千山！"),LabelReading::Absent);
        assert_eq!(visible_encounter("鲲鹏图千山\n玉魄染青苍"),LabelReading::Ambiguous);
        assert_eq!(encounter_context("鲲鹏图千山","57:39"),EncounterReading::Unknown);
        let mut f=StableLabel::default();
        assert_eq!(f.update(LabelReading::Known("Wayfarer")),None);
        assert_eq!(f.update(LabelReading::Known("Wayfarer")),Some("Wayfarer"));
        assert_eq!(f.update(LabelReading::Known("Peng")),None);
        assert_eq!(f.update(LabelReading::Known("Peng")),Some("Peng"));
        f.reset(); assert_eq!(f.update(LabelReading::Absent),None);
    }
    #[test]
    fn name_roi_includes_live_1440p_and_4k_header() {
        for (w,h) in [(1920,1080),(2560,1440),(3840,2160)] {
            let r=boss_name_roi(w,h).unwrap();
            // Real 2560×1440 target name occupies y=25–49, x=1238–1322.
            assert_eq!(r.y,0);
            assert!(r.h * 1440 >= 49*h);
            assert!(r.x<=w*48/100 && r.x+r.w>=w*52/100);
            assert!(r.w<=1600);
        }
    }
    #[test]
    fn encounter_parser_requires_exact_fields_and_refuses_conflicts() {
        let expected=EncounterContext{encounter:"Horizon's Chart".into(),players:10,difficulty:"Hard".into()};
        assert_eq!(encounter_context("Horizon's Chart · 10 Players · Hard","05:10"),EncounterReading::Confirmed(expected.clone()));
        assert_eq!(encounter_context("Encounter: Horizon's Chart\nRaid Size: 10","Difficulty: Hard"),EncounterReading::Confirmed(expected));
        assert!(matches!(encounter_context("Encounter: Horizon's Chart\nMode: 10-player","Difficulty: Hard"),EncounterReading::Confirmed(_)));
        for top in ["Wayfarer","Horizon's Chart\n10\nHard","Ye Wanshan\nPlayers: 5\nDifficulty: Hard","Encounter: Horizon's Chart\nPlayers: 10\nDifficulty: Hard","Encounter: Horizon's Chart\n10 Players\nDifficulty: Hard","Attack at Horizon's Chart!"] {
            assert_eq!(encounter_context(top,"00:10"),EncounterReading::Unknown);
        }
        assert_eq!(encounter_context("Horizon's Chart · 10 Players · Hard","Difficulty: Normal"),EncounterReading::Ambiguous);
        assert_eq!(encounter_context("Horizon's Chart · 10 Players · Hard","Raid Size: 5"),EncounterReading::Ambiguous);
        assert_eq!(encounter_context("Encounter: unknown\nPlayers: 10\nDifficulty: Hard",""),EncounterReading::Ambiguous);
    }
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rect {
    pub x: u32,
    pub y: u32,
    pub w: u32,
    pub h: u32,
}
/// One small top-centre GPU crop; avoids reading the full 4K texture.
pub fn boss_roi(w: u32, h: u32) -> Option<Rect> {
    if w < 480 || h < 270 {
        return None;
    }
    let cw = (w * 3 / 5).min(2600);
    let ch = (h * 11 / 100).clamp(22, 250);
    Some(Rect {
        x: (w - cw) / 2,
        y: h / 100,
        w: cw,
        h: ch.min(h - h / 100),
    })
}
/// Anchor timer detection to the actual right edge, not a centered third (which misses the outermost pixels at 4K).
/// The actual Global client places the name *above* the full HP bar, near 2–3% of
/// the screen height. On 1440p/4K the old capped centered region cut it away.
pub fn boss_name_roi(w: u32, h: u32) -> Option<Rect> {
    if w < 320 || h < 200 { return None; }
    let cw=(w * 2 / 5).clamp(160, 1600).min(w);
    let ch=(h * 45 / 1000).clamp(24, 130).min(h);
    Some(Rect{x:(w-cw)/2,y:0,w:cw,h:ch})
}
/// Tighter title strip for small or compressed HUD labels. The fallback is
/// evaluated only with an independently verified HP bar; the primary exact
/// title path remains unchanged for pre-pull detection.
pub fn boss_title_roi(w:u32,h:u32)->Option<Rect>{
    if w<480||h<270{return None;}
    let cw=(w*12/100).clamp(100,560).min(w);
    let y=h*12/1000;
    let bottom=(h*45/1000).max(y+12).min(h);
    Some(Rect{x:(w-cw)/2,y,w:cw,h:bottom-y})
}
/// Separate centre-screen mechanic cue band: no bottom chat or side panels.
/// The second crop is used only if the first has no exact match.
pub fn mechanic_rois(w: u32, h: u32) -> Vec<Rect> {
    if w < 480 || h < 270 { return vec![]; }
    let cw=(w * 2 / 5).clamp(240,1280).min(w);
    let ch=(h / 4).clamp(90,540).min(h);
    [h/8, h*3/8].into_iter().map(|y| Rect{x:(w-cw)/2,y:y.min(h-ch),w:cw,h:ch}).collect()
}
pub fn timer_roi(w: u32, h: u32) -> Option<Rect> {
    if w < 480 || h < 270 {
        return None;
    }
    let cw = (w / 4).clamp(160, 850).min(w);
    let ch = (h / 5).clamp(90, 300).min(h);
    Some(Rect {
        x: w - cw,
        y: 0,
        w: cw,
        h: ch,
    })
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Bar {
    pub rect: Rect,
    pub fill_tenths: u64,
    pub rows: u32,
}
#[derive(Debug, Clone, Copy)]
struct Row {
    y: u32,
    l: u32,
    f: u32,
    r: u32,
}
fn is_red(r: i32, g: i32, b: i32) -> bool {
    r > 125 && r - g > 30 && r - b > 30
}
fn is_track(r: i32, g: i32, b: i32) -> bool {
    r + g + b < 270 && (r - g).abs() < 30 && (r - b).abs() < 30
}
fn med(mut a: Vec<u32>) -> u32 {
    a.sort_unstable();
    a[a.len() / 2]
}
fn near(a: u32, b: u32, n: u32) -> bool {
    a.abs_diff(b) <= n
}
/// Detect a single elongated, top-centred red fill and darker remainder across several adjacent rows.
/// Unknown on ambiguous tracks, non-horizontal geometry, obscured/empty bars, or clipped bounds.
/// BGRA input can be a padded mapped D3D staging surface.
pub fn detect_boss_bar(pixels: &[u8], stride: usize, roi: Rect, fw: u32, fh: u32) -> Option<Bar> {
    detect_boss_bar_inner(pixels,stride,roi,fw,fh,false)
}
// A translucent track may vary with the scenery. Only accept a more tolerant
// pass when the complete, partial-fill bar is in a much tighter centered
// geometry. Never replace a valid strict measurement, infer width from the
// blue posture fill, or use a relaxed full/ambiguous bar.
fn detect_boss_bar_inner(pixels: &[u8], stride: usize, roi: Rect, fw: u32, fh: u32, translucent: bool) -> Option<Bar> {
    if fw < 480
        || fh < 270
        || roi.w == 0
        || roi.h == 0
        || roi.x.checked_add(roi.w)? > fw
        || roi.y.checked_add(roi.h)? > fh
        || stride < roi.w as usize * 4
        || pixels.len()
            < stride
                .checked_mul(roi.h.saturating_sub(1) as usize)?
                .checked_add(roi.w as usize * 4)?
    {
        return None;
    }
    let gap = (fw / 260).clamp(3, 15);
    let edge_gap = (fw / 140).clamp(6, 25);
    let xtol = (fw / 250).clamp(3, 18);
    let min_rows = (fh * 4 / 1000).max(3);
    let max_rows = (fh * 26 / 1000).max(6);
    let get = |y: u32, x: u32| {
        let o = y as usize * stride + x as usize * 4;
        (pixels[o + 2] as i32, pixels[o + 1] as i32, pixels[o] as i32)
    };
    let mut rows: Vec<Row> = Vec::new();
    for y in 0..roi.h {
        let global_y = roi.y + y;
        if global_y * 1000 < fh * 19 || global_y * 1000 > fh * 105 {
            continue;
        }
        let mut reds = vec![];
        let mut start = None;
        let mut last = 0u32;
        for x in 0..roi.w {
            let (r, g, b) = get(y, x);
            if is_red(r, g, b) {
                if let Some(s) = start {
                    if x - last > gap {
                        reds.push((s, last));
                        start = Some(x)
                    }
                } else {
                    start = Some(x)
                }
                last = x;
            }
        }
        if let Some(s) = start {
            reds.push((s, last));
        }
        for (lo, hi) in reds {
            let redw = hi - lo + 1;
            if redw < fw / 100 || lo < 2 || hi + 2 >= roi.w {
                continue;
            }
            let gl = roi.x + lo;
            if gl * 100 < fw * 24 || gl * 100 > fw * 43 {
                continue;
            }
            // A genuine partially filled track has darker pixels immediately after the red edge.
            let mut first = None;
            let mut end = hi;
            for x in hi + 1..(hi + edge_gap + 1).min(roi.w) {
                let (r, g, b) = get(y, x);
                if is_track(r, g, b) {
                    first = Some(x);
                    end = x;
                    break;
                }
            }
            if let Some(f) = first {
                let ref_x = (f + gap.min(8)).min(roi.w - 1);
                let (tr, tg, tb) = get(y, ref_x);
                let mut prev = if is_track(tr, tg, tb) { ref_x } else { f };
                end = prev;
                for x in prev + 1..roi.w {
                    let (r, g, b) = get(y, x);
                    let color_close = (r - tr).abs() + (g - tg).abs() + (b - tb).abs() <= if translucent { 80 } else { 35 };
                    if is_track(r, g, b) && color_close {
                        if x - prev > gap {
                            break;
                        }
                        prev = x;
                        end = x
                    } else if x - prev > gap {
                        break;
                    }
                }
            }
            // If the dark candidate extends into the unbounded scene, discard it rather than assuming full.
            let track_ok = first.is_some() && end >= hi + (fw / 180).max(5) && end + 2 < roi.w;
            let fit = |right: u32| {
                let full = right - lo + 1;
                let mid = (roi.x + lo + roi.x + right) / 2;
                full * 100 >= fw * 27
                    && full * 100 <= fw * 49
                    && mid * 100 >= fw * 43
                    && mid * 100 <= fw * 57
            };
            let right = if track_ok && fit(end) {
                end
            } else if !track_ok && fit(hi) {
                // Cold 100% only if an unambiguous edge on both sides is visible: no dark run continuing off the crop.
                if first.is_some() {
                    continue;
                }
                let (lr, lg, lb) = get(y, lo - 2);
                let (rr, rg, rb) = get(y, hi + 2);
                if is_red(lr, lg, lb) || is_red(rr, rg, rb) {
                    continue;
                }
                hi
            } else {
                continue;
            };
            if !fit(right) {
                continue;
            }
            if translucent {
                let full = right - lo + 1;
                let mid = (roi.x + lo + roi.x + right) / 2;
                if !track_ok || right-hi < (full/20).max(5)
                    || full*100 < fw*33 || full*100 > fw*39
                    || mid*100 < fw*48 || mid*100 > fw*52 {
                    continue;
                }
            }
            rows.push(Row {
                y,
                l: lo,
                f: hi,
                r: right,
            });
        }
    }
    // Cluster only adjacent rows with stable left/right edges; multiple tracks are ambiguous.
    let mut clusters: Vec<Vec<Row>> = Vec::new();
    for row in rows {
        if let Some(c) = clusters.iter_mut().find(|c| {
            let a = c.last().unwrap();
            row.y > a.y && row.y <= a.y + 2 && near(row.l, a.l, xtol) && near(row.r, a.r, xtol)
        }) {
            c.push(row)
        } else {
            clusters.push(vec![row])
        }
    }
    let mut candidates = vec![];
    for c in clusters {
        let height = c.last().unwrap().y - c[0].y + 1;
        if c.len() < (min_rows as usize) || height > max_rows || c.len() as u32 * 4 < height * 3 {
            continue;
        }
        let l = med(c.iter().map(|x| x.l).collect());
        let r = med(c.iter().map(|x| x.r).collect());
        let f = med(c.iter().map(|x| x.f).collect());
        if r <= l || f < l || f > r {
            continue;
        }
        if c.iter().any(|x| !near(x.l, l, xtol) || !near(x.r, r, xtol)) {
            continue;
        }
        let fill = ((f - l + 1) as u64 * 1000 + (r - l + 1) as u64 / 2) / (r - l + 1) as u64;
        candidates.push(Bar {
            rect: Rect {
                x: roi.x + l,
                y: roi.y + c[0].y,
                w: r - l + 1,
                h: height,
            },
            fill_tenths: fill.min(1000),
            rows: c.len() as u32,
        });
    }
    if candidates.len() != 1 {
        return None;
    }
    candidates.pop()
}
/// Re-measure a previously confirmed horizontal bar from the current pixels.
/// The geometry is an anchor, never a cached fill estimate. This is useful when
/// a dark/translucent remainder merges with the background and cold detection
/// cannot find its right edge. Require multiple corroborating current rows.
pub fn detect_anchored_bar(
    pixels: &[u8],
    stride: usize,
    roi: Rect,
    fw: u32,
    fh: u32,
    anchor: Rect,
) -> Option<Bar> {
    if fw < 480
        || fh < 270
        || roi.w == 0
        || roi.h == 0
        || roi.x.checked_add(roi.w)? > fw
        || roi.y.checked_add(roi.h)? > fh
        || stride < roi.w as usize * 4
        || pixels.len()
            < stride
                .checked_mul(roi.h.saturating_sub(1) as usize)?
                .checked_add(roi.w as usize * 4)?
        || anchor.w * 100 < fw * 27
        || anchor.w * 100 > fw * 49
        || anchor.h == 0
        || anchor.h > (fh * 26 / 1000).max(6)
        || anchor.x * 100 < fw * 24
        || anchor.x * 100 > fw * 43
        || anchor.y * 1000 < fh * 19
        || anchor.y * 1000 > fh * 105
    {
        return None;
    }
    let left = anchor.x.checked_sub(roi.x)?;
    let top = anchor.y.checked_sub(roi.y)?;
    let right = left.checked_add(anchor.w)?.checked_sub(1)?;
    let wiggle = (fw / 110).clamp(5, 32);
    let gap = (fw / 260).clamp(3, 15);
    let ypad = (fh / 250).max(2);
    let endpoint_tol = (fw / 175).clamp(5, 22);
    if left < wiggle + 1
        || right.checked_add(wiggle + 1)? >= roi.w
        || top < ypad
        || top.checked_add(anchor.h + 2 * ypad)? >= roi.h
    {
        return None;
    }
    let get = |y: u32, x: u32| {
        let o = y as usize * stride + x as usize * 4;
        (pixels[o + 2] as i32, pixels[o + 1] as i32, pixels[o] as i32)
    };
    let red = |y, x| {
        let (r, g, b) = get(y, x);
        is_red(r, g, b)
    };
    let mut groups: Vec<Vec<(u32, u32)>> = Vec::new();
    for y in top - ypad..top + anchor.h + 2 * ypad {
        let Some(mut lo) = (left - wiggle..=left + wiggle).find(|&x| red(y, x)) else {
            continue;
        };
        // The background may be red on the left; the known anchor bounds the fill.
        if (left - wiggle - 1..left - wiggle / 2).all(|x| red(y, x)) {
            lo = left;
        }
        let mut end = lo;
        let mut count = 1u32;
        for x in lo + 1..=right {
            if x - end > gap + 1 {
                break;
            }
            if red(y, x) {
                end = x;
                count += 1;
            }
        }
        let len = end - lo + 1;
        if end < left || len < (anchor.w / 70).max(6) || count * 100 < len * 90 {
            continue;
        }
        // Check the current darker remainder, including mildly red tracks.
        let rem_start = (end + gap.saturating_sub(1)).min(right + 1);
        let rem_len = right + 1 - rem_start;
        if rem_len >= 6 {
            let mut dark = 0;
            let mut red_count = 0;
            for x in rem_start..=right {
                let (r, g, b) = get(y, x);
                if r + g + b < 350 {
                    dark += 1;
                }
                if is_red(r, g, b) {
                    red_count += 1;
                }
            }
            if dark * 100 < rem_len * 75 || red_count * 100 > rem_len * 8 {
                continue;
            }
        } else {
            // A bright strip flowing past the old right edge is not a full bar.
            let beyond = (right + 2..right + wiggle).filter(|&x| red(y, x)).count() as u32;
            if beyond * 100 > (wiggle - 2) * 60 {
                continue;
            }
        }
        if let Some(last) = groups.last_mut() {
            let (prev_y, prev_end) = *last.last().unwrap();
            if y == prev_y + 1 && near(end, prev_end, endpoint_tol) {
                last.push((y, end));
                continue;
            }
        }
        groups.push(vec![(y, end)]);
    }
    let min_rows = (fh * 4 / 1000).max(3) as usize;
    let max_rows = (fh * 26 / 1000).max(6) as usize;
    let mut valid = groups
        .iter()
        .filter(|g| g.len() >= min_rows && g.len() <= max_rows);
    let g = valid.next()?;
    if valid.next().is_some() {
        return None;
    }
    let end = med(g.iter().map(|&(_, e)| e).collect());
    let fill = ((end - left + 1) as u64 * 1000 + anchor.w as u64 / 2) / anchor.w as u64;
    Some(Bar {
        rect: anchor,
        fill_tenths: fill.min(1000),
        rows: g.len() as u32,
    })
}

fn same_geometry(a: Rect, b: Rect, w: u32, h: u32) -> bool {
    near(a.x, b.x, (w / 75).max(5))
        && near(a.w, b.w, (w / 55).max(7))
        && near(a.y, b.y, (h / 70).max(5))
}

#[derive(Default)]
pub struct Tracker {
    prior: Option<Bar>,
    size: Option<(u32, u32)>,
    hits: u8,
    missed: bool,
    anchor: Option<Rect>,
    width_conflict: bool,
}
impl Tracker {
    pub fn reset(&mut self) {
        *self = Self::default();
    }
    /// Reuse an anchor only after two compatible cold measurements. An anchor
    /// expires after two misses, on resize, or when the capture source resets.
    pub fn anchor(&self, w: u32, h: u32) -> Option<Rect> {
        if self.size == Some((w, h)) && self.hits >= 2 {
            self.anchor
        } else {
            None
        }
    }
    /// Cold detection is unchanged for acquisition. While locked, re-measure
    /// using the current pixels; do not overwrite an incompatible new candidate.
    pub fn candidate(
        &mut self,
        pixels: &[u8],
        stride: usize,
        roi: Rect,
        w: u32,
        h: u32,
    ) -> Option<Bar> {
        let cold = detect_boss_bar(pixels, stride, roi, w, h)
            .or_else(|| detect_boss_bar_inner(pixels,stride,roi,w,h,true));
        if let Some(a) = self.anchor(w, h) {
            if cold.is_none_or(|b| same_geometry(a, b.rect, w, h)) {
                self.width_conflict = false;
                return detect_anchored_bar(pixels, stride, roi, w, h, a).or(cold);
            }
            // One contradictory width can be a partly invisible right edge.
            // Only tolerate it if the left and vertical positions agree and
            // current anchored rows independently corroborate the old track.
            // A repeated contradictory geometry forces cold reacquisition.
            let b = cold.unwrap();
            if !self.width_conflict
                && near(a.x, b.rect.x, (w / 75).max(5))
                && near(a.y, b.rect.y, (h / 70).max(5))
            {
                self.width_conflict = true;
                if let Some(current) = detect_anchored_bar(pixels, stride, roi, w, h, a) {
                    return Some(current);
                }
            }
        }
        self.width_conflict = false;
        cold
    }
    pub fn update(&mut self, bar: Option<Bar>, w: u32, h: u32) -> Option<Bar> {
        // A single invisible bar is an absence of measurement, not evidence for
        // a new fight. Retain a previously confirmed geometry for one sample only.
        if self.size != Some((w, h)) {
            self.reset();
        }
        let Some(b) = bar else {
            if self.hits >= 2 && !self.missed {
                self.missed = true;
            } else {
                self.reset();
            }
            return None;
        };
        let basis = self.anchor.or(self.prior.map(|p| p.rect));
        let same =
            self.size == Some((w, h)) && basis.is_some_and(|a| same_geometry(a, b.rect, w, h));
        if !same {
            self.anchor = None;
        }
        self.hits = if same { self.hits.saturating_add(1) } else { 1 };
        if self.hits >= 2 && self.anchor.is_none() {
            self.anchor = Some(b.rect);
        }
        self.prior = Some(b);
        self.size = Some((w, h));
        self.missed = false;
        (self.hits >= 2).then_some(b)
    }
}
/// Only fixed known names and explicit mechanic titles are retained; never store arbitrary OCR text.
/// Script evidence comes from recognized game-window text, not OS locale.
pub fn has_han(text:&str)->bool {text.chars().any(|c|matches!(c as u32,0x3400..=0x4DBF|0x4E00..=0x9FFF|0xF900..=0xFAFF))}
fn compact(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}
const BOSSES: &[&str] = &[
    "Sleeping Daoist",
    "Murong Yuan",
    "Ye Wanshan",
    "Lodestar Swordmaster",
    "Bell Toller",
    "Rosy-Faced Swordsworn",
    "Yelu A'buli",
    "Wayfarer",
    "Peng",
    "Halcyon",
    "Bai Chuyu",
    "Horse Tamer",
    "Feng Ruzhi",
    "Ironheart Centipede",
    "Ci & Cuo",
    "Zheng E",
    "Snowplum Requiem",
    "Dao Lord",
    "Ghost Master",
    "Twin Lions",
    "Sentinel Howlion",
    "Wucan",
    "Gilded Lament",
    "Xiao Han",
    "Cat Emperor",
    "Inkpincer Scorpion",
    "睡道人",
    "驴道人",
    "驢道人",
    "容鸢",
    "叶万山",
    "司南剑客",
    "打更人",
    "桃靨劍姬",
    "桃靥剑姬",
    "耶律阿不里",
    "柏楚玉",
    "天涯客",
    "天涯客丙申",
    "鹏",
    "鵬",
    "青",
    "御猫大王",
    "御貓大王",
    "笃墨蝎",
    "篤墨蠍",
    "篤墨蝎",
    "离思赋",
    "離思賦",
    "萧翰",
    "蕭翰",
    "冯如之",
];
const PROMPTS: &[&str] = &[
    "Illusion Donkey",
    "Stampede of Donkeys",
    "Ferrying Immortality",
    "Core Break",
    "Blood Sacrifice",
    "Bloodbath",
    "幻象驴",
    "幻象驢",
];
fn label_status(lines: &str, labels: &[&'static str]) -> (Option<&'static str>, bool) {
    let mut found = None;
    for line in lines.lines().take(60) {
        let c = compact(line);
        if c.is_empty() {
            continue;
        }
        for &label in labels {
            let key = compact(label);
            if c == key
                || (key.chars().count() >= 8
                    && c.contains(&key)
                    && c.chars().count() <= key.chars().count() + 20)
            {
                if found.is_some_and(|old| old != label) {
                    return (None, true);
                }
                found = Some(label);
            }
        }
    }
    (found, false)
}
fn unique_label(lines: &str, labels: &[&'static str]) -> Option<&'static str> {
    label_status(lines, labels).0
}
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum LabelReading {
    #[default]
    Absent,
    Known(&'static str),
    Ambiguous,
}
impl LabelReading {
    pub fn combine(self, other: Self) -> Self {
        match (self,other) {
            (Self::Ambiguous,_)|(_,Self::Ambiguous)=>Self::Ambiguous,
            (Self::Absent,x)|(x,Self::Absent)=>x,
            (Self::Known(a),Self::Known(b)) if a==b=>Self::Known(a),
            _=>Self::Ambiguous,
        }
    }
    pub fn name(self)->Option<&'static str> {
        if let Self::Known(s)=self {Some(s)} else {None}
    }
}
/// Only full exact name lines in the dedicated crop; the old broad OCR crop
/// is allowed as a compatibility fallback *only with independent bar evidence*.
pub fn boss_label(text: &str, exact_only: bool) -> LabelReading {
    let mut found=LabelReading::Absent;
    for line in text.lines().take(60) {
        let c=compact(line);
        if c.is_empty() { continue; }
        for &label in BOSSES {
            let key=compact(label);
            if c==key || (!exact_only && key.chars().count()>=8 && c.contains(&key)
                && c.chars().count()<=key.chars().count()+20) {
                found=found.combine(LabelReading::Known(crate::assistant::canonical_boss(label)));
            }
        }
    }
    found
}
pub fn boss_name(top_text: &str) -> Option<&'static str> {boss_label(top_text,false).name()}
pub fn ambiguous_boss_name(top_text: &str) -> bool {boss_label(top_text,false)==LabelReading::Ambiguous}
/// Two consecutive matching visible samples; clear immediately on conflict or
/// different identity. A short OCR miss can retain display for one sample,
/// but never carries a calibrated encounter through a foreground pause.
#[derive(Debug, Default)]
pub struct StableLabel {candidate: LabelReading,current: Option<&'static str>,count:u8,pending_miss:bool}
impl StableLabel {
    /// A stable independently verified bar can tolerate one OCR-only miss
    /// during acquisition. Never tolerate contradictory identities, a second
    /// miss, changed bar context, or a gap/focus reset.
    pub fn update_with_bar(&mut self,r:LabelReading,bar_confirmed:bool)->Option<&'static str>{
        if !bar_confirmed && self.pending_miss {self.reset();}
        if bar_confirmed && self.current.is_none() && self.count==1 &&
            self.candidate.name().is_some() && r==LabelReading::Absent && !self.pending_miss {
            self.pending_miss=true;
            return None;
        }
        self.update(r)
    }
    pub fn update(&mut self, r: LabelReading) -> Option<&'static str> {
        self.pending_miss=false;
        if matches!(r,LabelReading::Ambiguous) || matches!((self.current,r),(Some(a),LabelReading::Known(b)) if a!=b) {
            self.current=None;
        }
        if self.candidate==r { self.count=self.count.saturating_add(1); }
        else {self.candidate=r;self.count=1;}
        if self.count>=2 { self.current=r.name(); }
        self.current
    }
    pub fn reset(&mut self) {*self=Self::default();}
}
pub fn prompt(top_center: &str) -> Option<&'static str> {
    unique_label(top_center, PROMPTS)
}
/// A numeral only when found on its own line in the top-right timer crop. Name it visible timer,
/// never assume whether this is fight elapsed time, remaining time, or another in-game clock.
pub fn visible_timer(top_right: &str) -> Option<u64> {
    static P: OnceLock<Regex> = OnceLock::new();
    let p = P.get_or_init(|| {
        Regex::new(r"^\s*(\d{1,3})\s*(?:[:：]|[•·][.．]?)\s*([0-5]\d)\s*$").unwrap()
    });
    let mut result = None;
    for l in top_right.lines().take(60) {
        if let Some(c) = p.captures(l) {
            let v = c[1]
                .parse::<u64>()
                .ok()?
                .checked_mul(60)?
                .checked_add(c[2].parse::<u64>().ok()?)?;
            if result.is_some_and(|x| x != v) {
                return None;
            }
            result = Some(v)
        }
    }
    result
}
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Context {
    pub boss: Option<String>,
    pub prompt: Option<String>,
}
#[cfg(test)]
mod tests {
    use super::*;
    fn sample(w: u32, h: u32, pct: u32, bg: [u8; 4], track: [u8; 4]) -> (Rect, Vec<u8>) {
        let roi = boss_roi(w, h).unwrap();
        let mut px = vec![0; roi.w as usize * roi.h as usize * 4];
        for chunk in px.chunks_exact_mut(4) {
            chunk.copy_from_slice(&bg)
        }
        let l = w * 325 / 1000 - roi.x;
        let bw = w * 365 / 1000;
        let top = h * 46 / 1000 - roi.y;
        let bh = (h * 10 / 1000).max(5);
        for y in top..top + bh {
            for x in l..l + bw {
                let o = (y * roi.w + x) as usize * 4;
                px[o..o + 4].copy_from_slice(if (x - l) * 100 < bw * pct {
                    &[100, 105, 191, 255]
                } else {
                    &track
                });
            }
        }
        (roi, px)
    }
    #[test]
    fn timer_crop_includes_screen_edge() {
        for (w, h) in [(900, 650), (1920, 1080), (3840, 2160)] {
            let r = timer_roi(w, h).unwrap();
            assert_eq!(r.x + r.w, w);
            assert_eq!(r.y, 0);
            assert!(r.w <= 850 && r.h <= 300 && r.h >= h * 7 / 100);
        }
    }
    #[test]
    fn real_geometry_across_sizes() {
        for (w, h) in [
            (886, 498),
            (901, 507),
            (1280, 720),
            (1920, 1080),
            (3840, 2160),
        ] {
            for hp in [15, 50, 66, 75, 95, 100] {
                let (roi, px) = sample(w, h, hp, [105, 105, 105, 255], [51, 51, 53, 255]);
                let b = detect_boss_bar(&px, roi.w as usize * 4, roi, w, h)
                    .unwrap_or_else(|| panic!("no bar {w}x{h} {hp}"));
                assert!(
                    b.fill_tenths.abs_diff(hp as u64 * 10) <= 15,
                    "{b:?} vs {hp}"
                );
            }
        }
    }
    #[test]
    fn translucent_fallback_keeps_strict_priority_and_rejects_wide_dark_run() {
        let (w,h)=(1360,764);
        let (roi, mut pixels)=sample(w,h,50,[105,105,105,255],[50,50,53,255]);
        let stride=roi.w as usize*4;
        let strict=detect_boss_bar(&pixels,stride,roi,w,h).unwrap();
        let l=strict.rect.x-roi.x;let y=strict.rect.y-roi.y;
        // Vary the remainder color enough to split the old single-color run.
        for yy in y..y+strict.rect.h {
            for x in l+strict.rect.w*65/100..l+strict.rect.w {
                let o=(yy*roi.w+x)as usize*4;
                pixels[o..o+4].copy_from_slice(&[72,68,75,255]);
            }
        }
        assert!(detect_boss_bar(&pixels,stride,roi,w,h).is_none());
        let b=detect_boss_bar_inner(&pixels,stride,roi,w,h,true).unwrap();
        assert!(b.fill_tenths.abs_diff(500)<=15);
        // Extend the neutral run far past the normal centered 35%-37% bar.
        for yy in y..y+strict.rect.h {
            for x in l+strict.rect.w..l+w*44/100 {
                let o=(yy*roi.w+x)as usize*4;
                pixels[o..o+4].copy_from_slice(&[72,68,75,255]);
            }
        }
        assert!(detect_boss_bar_inner(&pixels,stride,roi,w,h,true).is_none());
    }
    #[test]
    fn dark_background_and_padded_stride() {
        let (w, h) = (1920, 1080);
        let (roi, px) = sample(w, h, 50, [32, 32, 32, 255], [53, 53, 53, 255]);
        let row = roi.w as usize * 4;
        let stride = row + 64;
        let mut padded = vec![0; stride * roi.h as usize];
        for y in 0..roi.h as usize {
            padded[y * stride..y * stride + row].copy_from_slice(&px[y * row..y * row + row]);
        }
        let b = detect_boss_bar(&padded, stride, roi, w, h)
            .expect("dark track separated by its distinct tone");
        assert!(b.fill_tenths.abs_diff(500) <= 15);
    }
    #[test]
    fn unknown_when_absent_or_ambiguous() {
        let (w, h) = (886, 498);
        for hp in [0, 1] {
            let (roi, px) = sample(w, h, hp, [105, 105, 105, 255], [51, 51, 53, 255]);
            assert!(detect_boss_bar(&px, roi.w as usize * 4, roi, w, h).is_none());
        }
        let (roi, mut px) = sample(w, h, 66, [105, 105, 105, 255], [51, 51, 53, 255]);
        let d = roi.w as usize * 4;
        let top = (h * 46 / 1000 - roi.y) as usize;
        let rows = (h * 10 / 1000).max(5) as usize;
        let clone = px[top * d..(top + rows) * d].to_vec();
        let other = top + rows + 3;
        px[other * d..(other + rows) * d].copy_from_slice(&clone);
        assert!(detect_boss_bar(&px, d, roi, w, h).is_none());
        assert!(detect_boss_bar(&[0; 8], d, roi, w, h).is_none());
    }
    #[test]
    fn locked_geometry_reads_fresh_pixels_in_dark_remainder() {
        for (w, h) in [(890, 500), (1920, 1080), (3840, 2160)] {
            let (roi, first) = sample(w, h, 75, [105, 105, 105, 255], [51, 51, 53, 255]);
            let stride = roi.w as usize * 4;
            let mut t = Tracker::default();
            let cold = t.candidate(&first, stride, roi, w, h);
            assert!(cold.is_some());
            assert_eq!(t.anchor(w, h), None);
            assert!(t.update(cold, w, h).is_none());
            assert!(t.update(cold, w, h).is_some());
            let a = t.anchor(w, h).unwrap();
            for hp in [55, 30, 8] {
                let (_, px) = sample(w, h, hp, [45, 45, 95, 255], [45, 45, 95, 255]);
                let b = detect_anchored_bar(&px, stride, roi, w, h, a)
                    .expect("red fill remains visible");
                assert!(
                    b.fill_tenths.abs_diff(hp as u64 * 10) <= 20,
                    "{w}x{h}: {b:?} vs {hp}"
                );
                let b = t.candidate(&px, stride, roi, w, h);
                assert!(t.update(b, w, h).is_some());
            }
            let (_, empty) = sample(w, h, 0, [45, 45, 95, 255], [45, 45, 95, 255]);
            assert!(detect_anchored_bar(&empty, stride, roi, w, h, a).is_none());
            assert!(t.update(None, w, h).is_none());
            assert!(t.anchor(w, h).is_some());
            assert!(t.update(None, w, h).is_none());
            assert!(t.anchor(w, h).is_none());
            assert!(t.anchor(w, h + 100).is_none());
        }
    }
    #[test]
    fn repeated_width_conflict_does_not_keep_old_anchor() {
        let (w, h) = (890, 500);
        let (roi, first) = sample(w, h, 70, [105, 105, 105, 255], [51, 51, 53, 255]);
        let stride = roi.w as usize * 4;
        let mut t = Tracker::default();
        let b = detect_boss_bar(&first, stride, roi, w, h).unwrap();
        assert!(t.update(Some(b), w, h).is_none());
        assert!(t.update(Some(b), w, h).is_some());
        let original = t.anchor(w, h).unwrap();
        // Render a genuinely narrower bar at the same left/vertical position,
        // with a dark backdrop that could support an old anchored width once.
        let mut px = vec![0; first.len()];
        for c in px.chunks_exact_mut(4) {
            c.copy_from_slice(&[90, 90, 90, 255]);
        }
        let left = original.x - roi.x;
        let top = original.y - roi.y;
        let width = original.w - 32;
        for y in top..top + original.h {
            for x in left..left + width {
                let o = (y * roi.w + x) as usize * 4;
                px[o..o + 4].copy_from_slice(if x - left < width * 7 / 10 {
                    &[100, 105, 191, 255]
                } else {
                    &[51, 51, 53, 255]
                });
            }
        }
        let cold =
            detect_boss_bar(&px, stride, roi, w, h).expect("new width is independently visible");
        assert!(!same_geometry(original, cold.rect, w, h));
        let a = t.candidate(&px, stride, roi, w, h);
        assert!(
            t.update(a, w, h).is_some(),
            "one transient conflict may be corroborated by current pixels"
        );
        let a = t.candidate(&px, stride, roi, w, h);
        assert!(
            t.update(a, w, h).is_none(),
            "repeated contradictory geometry must reacquire"
        );
        assert!(t.anchor(w, h).is_none());
        let a = t.candidate(&px, stride, roi, w, h);
        assert!(t.update(a, w, h).is_some());
        assert_eq!(t.anchor(w, h), Some(cold.rect));
    }

    #[test]
    fn locked_geometry_rejects_clipped_or_incompatible_rows() {
        let (w, h) = (890, 500);
        let (roi, first) = sample(w, h, 75, [105, 105, 105, 255], [51, 51, 53, 255]);
        let stride = roi.w as usize * 4;
        let a = detect_boss_bar(&first, stride, roi, w, h).unwrap().rect;
        assert!(detect_anchored_bar(&first[..64], stride, roi, w, h, a).is_none());
        assert!(detect_anchored_bar(&first, stride, roi, w, h, Rect { x: roi.x, ..a }).is_none());
        let mut px = vec![0; first.len()];
        let lo = a.x - roi.x;
        let y = a.y - roi.y;
        // One red line in the correct area is not enough.
        for x in lo..lo + a.w / 2 {
            let off = (y * roi.w + x) as usize * 4;
            px[off..off + 4].copy_from_slice(&[80, 80, 210, 255]);
        }
        assert!(detect_anchored_bar(&px, stride, roi, w, h, a).is_none());
        // An unrelated wide red surface is not bounded at the right.
        for chunk in px.chunks_exact_mut(4) {
            chunk.copy_from_slice(&[75, 80, 210, 255]);
        }
        assert!(detect_anchored_bar(&px, stride, roi, w, h, a).is_none());
    }
    #[test]
    fn track_requires_two_and_clears() {
        let (w, h) = (886, 498);
        let (roi, px) = sample(w, h, 66, [105, 105, 105, 255], [51, 51, 53, 255]);
        let b = detect_boss_bar(&px, roi.w as usize * 4, roi, w, h);
        let mut t = Tracker::default();
        assert!(t.update(b, w, h).is_none());
        assert!(t.update(b, w, h).is_some());
        assert!(t.update(None, w, h).is_none());
        assert!(t.update(b, w, h).is_some());
        assert!(t.update(None, w, h).is_none());
        assert!(t.update(None, w, h).is_none());
        assert!(t.update(b, w, h).is_none());
        assert!(t.update(b, w, h).is_some());
        let shifted = b.map(|mut bar| {
            bar.rect.x += w / 10;
            bar
        });
        assert!(t.update(None, w, h).is_none());
        assert!(t.update(shifted, w, h).is_none());
        assert!(t.update(shifted, w, h).is_some());
        assert!(t.update(None, w, h).is_none());
        assert!(t.update(shifted, w + 100, h).is_none());
        assert!(t.update(shifted, w + 100, h).is_some());
        t.reset();
        assert!(t.update(shifted, w + 100, h).is_none());
    }
    #[test]
    fn only_known_context_and_bounded_timer() {
        assert_eq!(boss_name("Sleeping Daoist"), Some("Sleeping Daoist"));
        assert_eq!(prompt("Illusion Donkey"), Some("Illusion Donkey"));
        assert_eq!(boss_name("random player name"), None);
        assert_eq!(boss_name("Sleeping Daoist\nMurong Yuan"), None);
        assert_eq!(visible_timer("57:51"), Some(3471));
        assert_eq!(visible_timer("57:51\n10:05"), None);
        assert_eq!(visible_timer("damage 12:20"), None);
    }
}

#[cfg(test)]
mod mechanic_crop_tests {
    use super::*;
    #[test]
    fn combat_name_acquisition_allows_one_ocr_gap_only_with_verified_bar(){
        let mut s=StableLabel::default();
        assert_eq!(s.update_with_bar(LabelReading::Known("Wayfarer"),true),None);
        assert_eq!(s.update_with_bar(LabelReading::Absent,true),None);
        assert_eq!(s.update_with_bar(LabelReading::Known("Wayfarer"),true),Some("Wayfarer"));
        s.reset();
        s.update_with_bar(LabelReading::Known("Wayfarer"),true);
        s.update_with_bar(LabelReading::Absent,true);
        assert_eq!(s.update_with_bar(LabelReading::Known("Peng"),true),None);
        assert_eq!(s.update_with_bar(LabelReading::Known("Peng"),true),Some("Peng"));
        s.reset();
        s.update_with_bar(LabelReading::Known("Wayfarer"),true);
        s.update_with_bar(LabelReading::Absent,true);
        assert_eq!(s.update_with_bar(LabelReading::Known("Wayfarer"),false),None);
        s.reset();
        s.update_with_bar(LabelReading::Known("Wayfarer"),true);
        s.update_with_bar(LabelReading::Absent,true);
        s.update_with_bar(LabelReading::Absent,true);
        assert_eq!(s.update_with_bar(LabelReading::Known("Wayfarer"),true),None);
    }
    #[test]
    fn centre_warning_rois_bounded_for_720p_and_4k() {
        for (w,h) in [(1280,720),(3840,2160)] {
            let r=mechanic_rois(w,h);
            assert_eq!(r.len(),2);
            for x in &r {
                assert!(x.w<=1280&&x.h<=540&&x.x>=w/4&&x.x+x.w<=w*3/4);
                assert!(x.y+x.h<=h*5/8);
            }
            assert!(r[0].y<=h/3&&r[0].y+r[0].h>=h/3);
            let title=boss_title_roi(w,h).unwrap();
            assert!(title.x<=w*45/100&&title.x+title.w>=w*55/100);
            assert!(title.y<=h*2/100&&title.y+title.h>=h*4/100);
        }
    }
}
