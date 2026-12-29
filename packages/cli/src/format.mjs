// Human-readable rendering: aligned tables (CJK-aware widths),
// local times, grouping blocks. Machine output never goes through
// here — commands emit JSON payloads directly in --json mode.

import { TYPES, normalizeType, startsAtEpoch } from './domain.mjs';

const WIDE = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/;

export function displayWidth(str) {
  let width = 0;
  for (const ch of String(str)) width += WIDE.test(ch) ? 2 : 1;
  return width;
}

function pad(str, width) {
  const gap = width - displayWidth(str);
  return gap > 0 ? str + ' '.repeat(gap) : str;
}

/** Render rows of strings as a space-aligned table. */
export function table(rows) {
  if (!rows.length) return '';
  const widths = rows[0].map((_, col) => Math.max(...rows.map((r) => displayWidth(r[col] ?? ''))));
  return rows
    .map((row) => row.map((cell, col) => pad(String(cell ?? ''), widths[col])).join('  ').trimEnd())
    .join('\n');
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** Local time, no zone label (platform ruling: local time first). */
export function fmtTime(epochSec) {
  if (!epochSec) return '时间未定';
  const d = new Date(epochSec * 1000);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd} ${WEEKDAYS[d.getDay()]} ${hh}:${mi}`;
}

export function fmtTimeShort(epochSec) {
  if (!epochSec) return '时间未定';
  const d = new Date(epochSec * 1000);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${WEEKDAYS[d.getDay()]} ${hh}:${mi}`;
}

export const STATUS_LABELS = {
  open: '报名中',
  closed: '已关闭',
  completed: '已完成',
  draft: '草稿',
};

export function typeLabel(type) {
  const key = normalizeType(type);
  return key ? TYPES[key].label : String(type || '');
}

export function occupancy(grouping) {
  return `${grouping.occupiedCount}/${grouping.maxSlots}`;
}

/** One-line-per-car table for `cars list`. */
export function groupingListTable(groupings) {
  const rows = [['ID', '出发时间', '标题', '类型', '副本', '占用', '状态']];
  for (const g of groupings) {
    rows.push([
      String(g.id),
      fmtTimeShort(startsAtEpoch(g)),
      g.title,
      typeLabel(g.type),
      g.dungeon?.name || '-',
      occupancy(g),
      STATUS_LABELS[g.status] || g.status,
    ]);
  }
  return table(rows);
}

/** Full detail block for `cars show` and write readbacks. */
export function groupingDetail(grouping, url = null) {
  const lines = [
    `${grouping.title}（ID ${grouping.id}）`,
    `类型：${typeLabel(grouping.type)}　出发：${fmtTime(startsAtEpoch(grouping))}`
      + `　状态：${STATUS_LABELS[grouping.status] || grouping.status}`
      + `　占用：${occupancy(grouping)}`,
  ];
  if (grouping.dungeon?.name) lines.push(`副本：${grouping.dungeon.name}`);
  if (url) lines.push(`链接：${url}`);
  lines.push('座位：');
  const seats = [...(grouping.seats || [])].sort((a, b) => a.index - b.index);
  for (const seat of seats) {
    if (!seat.occupied) {
      lines.push(`  ${seat.index + 1}. 空位`);
    } else {
      const mine = seat.mine ? '（我）' : '';
      const role = seat.role ? ` · ${seat.role}` : '';
      lines.push(`  ${seat.index + 1}. ${seat.nickname || ''}${mine} · ${seat.weapon || ''}${role}`);
    }
  }
  if (grouping.customFields?.length) {
    lines.push('报名表字段（报名时用 --answer <字段ID>=<值> 作答）：');
    for (const field of grouping.customFields) {
      const required = field.required ? '必填' : '选填';
      const options = field.options?.length ? `，选项：${field.options.join(' / ')}` : '';
      lines.push(`  ${field.id}　${field.label}（${required}${options}）`);
    }
  }
  return lines.join('\n');
}
