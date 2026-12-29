/* Boss mechanic cheat-sheet derivation (variant B, chosen by marcus
 * 2026-12-28): the mechanics tab used to render every structured
 * guide entry as an equal-weight card — source note first, then a
 * wall of 核心/机制 cards. The cheat sheet instead leads with the
 * core loop in one line, then a dense table （机制 / 看到什么 /
 * 怎么做 / 危险度）, with the source note demoted to a footer.
 *
 * Everything here is a deterministic projection of the existing
 * structured mechanics (title + description, as parseGuideStructured
 * or the stored columns produce them); no guide text is rewritten
 * and no per-boss facts are invented:
 * - 说明/来源 entries become the footer source note, never a row.
 * - The core entry （核心：… title, or a （核心）/（核心机制） suffix)
 *   becomes the one-line banner: the opening sentences of its
 *   怎么做 (or of its whole description when unlabeled). The entry
 *   itself leaves the table, as in the chosen mock.
 * - With no core entry, a 整场/全程围绕… sentence in the source
 *   note is promoted to the banner and removed from the footer so
 *   it is not printed twice. With neither, coreLine is null and
 *   the clients render the table alone.
 * - Each remaining entry's description splits on its 看到什么：/
 *   怎么做：/注意： line labels (half- or full-width colon);
 *   unlabeled entries keep their whole text in the 怎么做 column
 *   so nothing is dropped.
 * - Danger level is a keyword heuristic over title + description,
 *   in strict precedence CRITICAL > HIGH > KEY > NORMAL. It only
 *   surfaces severity the guide text itself states （团灭/致命/…);
 *   the labels are backend copy, resolved by the clients from the
 *   level. */

export type MechanicDangerLevel = 'CRITICAL' | 'HIGH' | 'KEY' | 'NORMAL';

export interface MechanicEntryInput {
  phase?: string;
  title: string;
  description: string;
}

export interface MechanicTableRow {
  phase: string;
  title: string;
  description: string;
  seeText: string;
  doText: string;
  noteText: string;
  dangerLevel: MechanicDangerLevel;
}

export interface MechanicTable {
  coreLine: string | null;
  sourceNote: string | null;
  rows: MechanicTableRow[];
}

const SOURCE_TITLES = /^(说明|来源|攻略说明)$/;
const CORE_TITLE = /^核心|[（(]核心(机制)?[)）]/;

/* Severity the guide states outright: a wipe, a lethal hit, a
 * one-shot. Checked first so e.g. 致命尖啸 outranks the 尖啸 row's
 * ordinary damage wording. */
const CRITICAL_KEYWORDS = /团灭|灭团|生死线|致命|必杀|秒杀|直接被秒|会被秒|秒人|直接灭|就灭|全灭/;
/* Heavy group-wide punishment or a stated top priority, short of a
 * wipe. */
const HIGH_KEYWORDS = /全团伤害|全团掉血|全屏|高伤|重伤|最高优先级|铁律|最重要|杀错|重开|压力最大/;
/* Coordination beats the raid must execute together: shield breaks,
 * interrupts, rescues, rotations, damage windows. */
const KEY_KEYWORDS = /破盾|打断|救人|救队友|分摊|轮换|顺序|输出窗口|爆发窗口|气竭|力竭|增伤|反应|站位|集合|核心/;

export function deriveDangerLevel(title: string, description: string): MechanicDangerLevel {
  const text = `${title}\n${description}`;
  if (CRITICAL_KEYWORDS.test(text)) return 'CRITICAL';
  if (HIGH_KEYWORDS.test(text)) return 'HIGH';
  if (KEY_KEYWORDS.test(text)) return 'KEY';
  return 'NORMAL';
}

const LABEL_LINE = /^(看到什么|怎么做|注意)\s*[:：]\s?(.*)$/;

/* Split one mechanic description into its 看到什么 / 怎么做 / 注意
 * buckets. Continuation lines stay with the bucket they follow;
 * lines before the first label are context for what you see. An
 * entry with no labels at all （战前分工 bullet lists, legacy prose)
 * keeps its whole text as the action column. */
export function splitMechanicDescription(description: string): {
  seeText: string;
  doText: string;
  noteText: string;
} {
  const buckets: Record<'see' | 'do' | 'note', string[]> = { see: [], do: [], note: [] };
  let current: 'see' | 'do' | 'note' | null = null;
  let sawLabel = false;
  for (const raw of String(description || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(LABEL_LINE);
    if (m) {
      sawLabel = true;
      current = m[1] === '看到什么' ? 'see' : m[1] === '怎么做' ? 'do' : 'note';
      if (m[2].trim()) buckets[current].push(m[2].trim());
    } else if (current) {
      buckets[current].push(line);
    } else {
      buckets.see.push(line);
    }
  }
  if (!sawLabel) {
    return { seeText: '', doText: buckets.see.join('\n'), noteText: '' };
  }
  return {
    seeText: buckets.see.join('\n'),
    doText: buckets.do.join('\n'),
    noteText: buckets.note.join('\n'),
  };
}

/* Opening sentences of a text, accumulated until the line carries
 * enough to stand alone as the core banner (a terse first sentence
 * like 颜色配对。 pulls in the next one), capped so a single run-on
 * sentence cannot flood the banner. */
export function coreLineOf(text: string): string | null {
  const flat = String(text || '').replace(/\s*\n\s*/g, '');
  if (!flat) return null;
  const sentences = flat.match(/[^。！？]+[。！？]?/g) || [flat];
  let out = '';
  for (const s of sentences) {
    out += s;
    if (out.length >= 24) break;
  }
  if (out.length > 140) out = out.slice(0, 139) + '…';
  return out || null;
}

const CORE_SENTENCE = /[^。！？]*(?:整场|全程|全场)[^。！？]*(?:围绕|绕|打转|核心)[^。！？]*[。！？]/;

export function deriveMechanicTable(mechanics: MechanicEntryInput[]): MechanicTable {
  const entries = mechanics || [];
  const sourceParts: string[] = [];
  let coreEntry: MechanicEntryInput | null = null;
  const rest: MechanicEntryInput[] = [];
  for (const e of entries) {
    const title = String(e.title || '').trim();
    if (SOURCE_TITLES.test(title)) {
      if (String(e.description || '').trim()) sourceParts.push(String(e.description).trim());
    } else if (!coreEntry && CORE_TITLE.test(title)) {
      coreEntry = e;
    } else {
      rest.push(e);
    }
  }

  let sourceNote = sourceParts.length ? sourceParts.join('\n\n') : null;
  let coreLine: string | null = null;
  if (coreEntry) {
    const split = splitMechanicDescription(coreEntry.description);
    coreLine = coreLineOf(split.doText || coreEntry.description);
    /* A core entry whose text yields no banner stays in the table
     * rather than vanishing. */
    if (!coreLine) rest.unshift(coreEntry);
  } else if (sourceNote) {
    const m = sourceNote.match(CORE_SENTENCE);
    if (m) {
      coreLine = coreLineOf(m[0]);
      sourceNote = sourceNote.replace(m[0], '').trim() || null;
    }
  }

  const rows = rest.map((e) => {
    const split = splitMechanicDescription(e.description);
    return {
      phase: e.phase || '',
      title: e.title,
      description: e.description,
      seeText: split.seeText,
      doText: split.doText,
      noteText: split.noteText,
      dangerLevel: deriveDangerLevel(e.title, e.description),
    };
  });
  return { coreLine, sourceNote, rows };
}
