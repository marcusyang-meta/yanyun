//! Bounded, read-only visual HUD recognition. The result is a pixel fill estimate, not exact game HP.
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;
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
                    let color_close = (r - tr).abs() + (g - tg).abs() + (b - tb).abs() <= 35;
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
#[derive(Default)]
pub struct Tracker {
    prior: Option<Bar>,
    size: Option<(u32, u32)>,
    hits: u8,
}
impl Tracker {
    pub fn update(&mut self, bar: Option<Bar>, w: u32, h: u32) -> Option<Bar> {
        let Some(b) = bar else {
            self.prior = None;
            self.hits = 0;
            return None;
        };
        let same = self.size == Some((w, h))
            && self.prior.is_some_and(|p| {
                near(p.rect.x, b.rect.x, (w / 75).max(5))
                    && near(p.rect.w, b.rect.w, (w / 55).max(7))
                    && near(p.rect.y, b.rect.y, (h / 70).max(5))
            });
        self.hits = if same { self.hits.saturating_add(1) } else { 1 };
        self.prior = Some(b);
        self.size = Some((w, h));
        (self.hits >= 2).then_some(b)
    }
}
/// Only fixed known names and explicit mechanic titles are retained; never store arbitrary OCR text.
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
    "睡道人",
    "容鸢",
    "叶万山",
    "司南剑客",
    "打更人",
    "桃靨劍姬",
    "桃靥剑姬",
    "耶律阿不里",
    "柏楚玉",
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
fn unique_label(lines: &str, labels: &[&'static str]) -> Option<&'static str> {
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
                    return None;
                }
                found = Some(label);
            }
        }
    }
    found
}
pub fn boss_name(top_text: &str) -> Option<&'static str> {
    unique_label(top_text, BOSSES)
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
    fn track_requires_two_and_clears() {
        let (w, h) = (886, 498);
        let (roi, px) = sample(w, h, 66, [105, 105, 105, 255], [51, 51, 53, 255]);
        let b = detect_boss_bar(&px, roi.w as usize * 4, roi, w, h);
        let mut t = Tracker::default();
        assert!(t.update(b, w, h).is_none());
        assert!(t.update(b, w, h).is_some());
        assert!(t.update(None, w, h).is_none());
        assert!(t.update(b, w, h).is_none());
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
