// Pure presentation helpers for the local packet-monitor bridge. They gate
// every derived statistic on the producer's health/session flags so stale or
// incomplete captures are never shown as current combat data.

import { BUFF_NAMES, CALCPOINT_NAMES, SKILL_NAMES } from './packet-names.generated.mjs';

export const PACKET_PHASE_LABEL = {
  off: '未开启',
  runtime_missing: '缺少运行时',
  starting: '正在准备',
  waiting: '等待数据包',
  observing: '监控中',
  stale: '数据暂未更新',
  recovering: '正在校验 / 恢复',
  npcap_missing: '缺少 Npcap',
  error: '采集异常',
  stopped: '已停止',
};

const TERMINAL_CODES = [
  'unsupported_client_edition',
  'unsupported_client_build',
  'unsupported_property_resource',
  'game_not_running',
  'game_binding_changed',
  'tunnel_capture_unsupported',
  'binding_transport_changed',
];

const ACTION_LABELS = {
  cast: '施放',
  end: '结束',
  segment: '分段',
  snapshot: '快照',
  boundary: '边界',
  visibility: '可见性',
};

const MAX_ACTORS = 12;
const MAX_EVENTS = 24;
const MAX_BUFFS = 16;
const MAX_OBSERVATION_ROWS = 12;
const LEDGER_TAIL_LIMIT = 320;
const STALE_MS = 8000;

export function cleanText(value) {
  if (typeof value !== 'string') return null;
  const text = value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .trim();
  return text ? text.slice(0, 500) : null;
}

export function numericValue(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim())) {
    const n = Number(value);
    return Number.isFinite(n) && Number.isSafeInteger(Math.round(n)) ? Math.round(n) : null;
  }
  if (value && typeof value === 'object') {
    if (typeof value.value === 'number' && Number.isFinite(value.value)) return value.value;
    if (typeof value.value === 'string' && /^-?\d+$/.test(value.value)) {
      const n = Number(value.value);
      return Number.isSafeInteger(n) ? n : null;
    }
  }
  return null;
}

export function formatNumber(value) {
  const n = numericValue(value);
  return n == null ? '—' : new Intl.NumberFormat('en-US').format(n);
}

export function shortHash(hash) {
  if (typeof hash !== 'string' || !hash) return '未知';
  return hash.length > 10 ? `${hash.slice(0, 8)}…` : hash;
}

export function formatTime(ms) {
  if (!Number.isFinite(ms)) return '—';
  const date = new Date(ms);
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

export function formatSeconds(seconds) {
  if (!Number.isFinite(seconds)) return null;
  const safe = Math.max(0, seconds);
  if (safe >= 60) return `${Math.floor(safe / 60)}分${Math.round(safe % 60)}秒`;
  if (safe >= 10) return `${Math.round(safe)}秒`;
  return `${Math.round(safe * 10) / 10}秒`;
}

export function phaseLabel(phase) {
  return PACKET_PHASE_LABEL[phase] || '未知状态';
}

function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function timeOf(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function terminalStatus(code) {
  return TERMINAL_CODES.some((prefix) => typeof code === 'string' && code.startsWith(prefix));
}

function skillLabel(id) {
  const value = numericValue(id);
  if (value == null || value <= 0) return '未知技能';
  return SKILL_NAMES[value] || `技能 ${value}`;
}

// yyls damage_label: exact effect -> owned skill name -> triggering skill ->
// explicit unresolved fallback. Raw IDs stay in the tooltip.
function damageLabel(rawSkillId, rawCalcpointId) {
  const calcpoint = numericValue(rawCalcpointId);
  if (calcpoint != null && calcpoint > 0 && CALCPOINT_NAMES[calcpoint]) {
    return CALCPOINT_NAMES[calcpoint];
  }
  const skill = numericValue(rawSkillId);
  if (skill != null && skill > 0) return SKILL_NAMES[skill] || `技能 ${skill}`;
  return '未识别伤害';
}

function buffLabel(id) {
  const value = numericValue(id);
  if (value == null) return '未知效果';
  return BUFF_NAMES[value] || `Buff ${value}`;
}

function actorLabel(hash, explicit, context) {
  const name =
    cleanText(explicit) || (typeof hash === 'string' ? cleanText(context.names[hash]) : null);
  if (name) return name;
  if (typeof hash === 'string') {
    if (hash === context.localActor) return '本人';
    if (context.bossHashes.has(hash)) return 'Boss';
    if (context.partyLabels.has(hash)) return context.partyLabels.get(hash);
    if (context.enemyLabels.has(hash)) return context.enemyLabels.get(hash);
    if (context.unknownLabels.has(hash)) return context.unknownLabels.get(hash);
  }
  return hash ? '未知角色' : '未知';
}

function normalizeBuff(entry, context, baseMs, kind, index) {
  const row = object(entry) || {};
  const actor = typeof row.actor === 'string' ? row.actor : null;
  const expiresAt = timeOf(row.expiresAt);
  const visibleUntil = timeOf(row.visibleUntil);
  const deadline = expiresAt ?? visibleUntil;
  const remainingSeconds =
    deadline != null && Number.isFinite(baseMs) ? Math.max(0, (deadline - baseMs) / 1000) : null;
  const stacks = numericValue(row.stacks);
  const buffNo =
    numericValue(row.buffNo) ??
    (typeof row.buffNo === 'string' || typeof row.buffNo === 'number' ? row.buffNo : null);
  return {
    key: `${kind}-${row.buffNo ?? 'x'}-${actor ?? 'x'}-${index}`,
    kind,
    actor,
    actorName: actorLabel(actor, null, context),
    buffNo,
    name: buffLabel(buffNo),
    slot: cleanText(row.slot) || null,
    stacks: stacks != null && stacks > 0 ? stacks : null,
    remainingSeconds,
    untimed: row.untimed === true || row.stackOnly === true,
    healingQualified: row.healingQualified === true,
    providerName: cleanText(row.providerName),
  };
}

function normalizeEvents(status, context) {
  const rows = [];
  const add = (event, stream, index) => {
    const row = object(event);
    if (!row) return;
    const atMs = timeOf(row.observedAt);
    const ordinal = numericValue(row.transportRecordOrdinal);
    const sequence = numericValue(row.sequence);
    const sourceHash = typeof row.sourceActorHash === 'string' ? row.sourceActorHash : null;
    const targetHash = typeof row.targetActorHash === 'string' ? row.targetActorHash : null;
    const sourceName = actorLabel(sourceHash, row.sourceActorName, context);
    const targetName = targetHash ? actorLabel(targetHash, row.targetActorName, context) : null;
    const rawSkillId = numericValue(row.rawSkillId);
    const rawCalcpointId = numericValue(row.rawCalcpointId);
    const skill = stream === 'action' ? skillLabel(rawSkillId) : damageLabel(rawSkillId, rawCalcpointId);
    const rawSkillName = rawSkillId != null && rawSkillId > 0 ? skillLabel(rawSkillId) : null;
    const observed = cleanText(row.observedAt) || '未知';
    const sourceDetail = sourceHash ? `${sourceName}（${sourceHash}）` : sourceName;
    const targetDetail = targetHash ? `${targetName}（${targetHash}）` : targetName;
    const skillDetails = [];
    if (stream === 'action') {
      skillDetails.push(`技能：${skill}${rawSkillId != null && rawSkillId > 0 ? `（ID ${rawSkillId}）` : ''}`);
    } else {
      skillDetails.push(`伤害名称：${skill}`);
      if (rawSkillName && rawSkillName !== skill) {
        skillDetails.push(`原始技能：${rawSkillName}（ID ${rawSkillId}）`);
      } else if (rawSkillId != null && rawSkillId > 0) {
        skillDetails.push(`技能 ID：${rawSkillId}`);
      } else if (rawSkillId != null) {
        skillDetails.push(`原始技能 ID：${rawSkillId}`);
      }
      if (rawCalcpointId != null && rawCalcpointId > 0) {
        skillDetails.push(`计算点：${rawCalcpointId}`);
      }
    }
    const sourceIsPlayer =
      (sourceHash != null && context.playerHashes.has(sourceHash)) ||
      Boolean(cleanText(row.sourceActorName));
    if (stream === 'action') {
      const kind = cleanText(row.actionKind) || 'action';
      // yyls shows player action spans, not internal sync lifecycle signals.
      if (kind !== 'cast' || !sourceIsPlayer || rawSkillId == null || rawSkillId <= 0) return;
      const actionLabel = ACTION_LABELS[kind] || kind;
      rows.push({
        key: `action-${sequence ?? 'x'}-${ordinal ?? 'x'}-${index}`,
        stream,
        kindLabel: '动作',
        atMs,
        time: formatTime(atMs),
        text: `${sourceName} ${actionLabel} ${skill}${targetName ? ` → ${targetName}` : ''}`,
        tooltip: [
          `角色：${sourceDetail}`,
          `动作：${actionLabel}`,
          ...skillDetails,
          targetDetail ? `目标：${targetDetail}` : null,
          `抓包时间：${observed}`,
        ]
          .filter(Boolean)
          .join('\n'),
        tone: 'action',
        sequence,
        ordinal,
      });
      return;
    }
    const amount = numericValue(row.amount ?? row.hurt);
    // yyls counts zero-damage records separately and never presents them as
    // positive hits. Keep the live feed readable by omitting them here.
    if (amount == null || amount <= 0) return;
    // Player damage summaries exclude NPC / unresolved sources.
    if (!sourceIsPlayer) return;
    rows.push({
      key: `damage-${sequence ?? 'x'}-${ordinal ?? 'x'}-${index}`,
      stream,
      kindLabel: '伤害',
      atMs,
      time: formatTime(atMs),
      text: `${sourceName} → ${targetName || '未知目标'} · ${formatNumber(amount)} 伤害 · ${skill}`,
      tooltip: [
        `来源：${sourceDetail}`,
        `目标：${targetDetail || '未知目标'}`,
        ...skillDetails,
        `伤害：${formatNumber(amount)}`,
        `抓包时间：${observed}`,
      ].join('\n'),
      tone: 'damage',
      sequence,
      ordinal,
    });
  };
  array(status.action_events).forEach((event, index) => add(event, 'action', index));
  array(status.damage_events).forEach((event, index) => add(event, 'damage', index));
  rows.sort(
    (a, b) =>
      (b.atMs ?? -Infinity) - (a.atMs ?? -Infinity) ||
      (b.ordinal ?? -1) - (a.ordinal ?? -1) ||
      (b.sequence ?? -1) - (a.sequence ?? -1),
  );
  return rows.slice(0, MAX_EVENTS);
}

function bossCastEvents(events, context) {
  const rows = [];
  const tracked = context.bossHashes.size > 0 ? context.bossHashes : context.enemyHashes;
  array(events).forEach((event, index) => {
    const row = object(event);
    if (!row) return;
    const sourceHash = typeof row.sourceActorHash === 'string' ? row.sourceActorHash : null;
    if (!sourceHash || !tracked.has(sourceHash)) return;
    const kind = cleanText(row.actionKind) || '';
    if (kind !== 'cast' && kind !== 'snapshot') return;
    const rawSkillId = numericValue(row.rawSkillId);
    if (rawSkillId == null || rawSkillId <= 0) return;
    const atMs = timeOf(row.observedAt);
    const sequence = numericValue(row.sequence);
    const ordinal = numericValue(row.transportRecordOrdinal);
    const skill = skillLabel(rawSkillId);
    const sourceName = actorLabel(sourceHash, null, context);
    const targetHash = typeof row.targetActorHash === 'string' ? row.targetActorHash : null;
    const targetName = targetHash ? actorLabel(targetHash, null, context) : null;
    const actionLabel = kind === 'snapshot' ? '已在施放' : '施放';
    rows.push({
      key: `boss-${sequence ?? 'x'}-${ordinal ?? 'x'}-${index}`,
      atMs,
      time: formatTime(atMs),
      kindLabel: '动作',
      text: `${sourceName} ${actionLabel} ${skill}${targetName ? ` → ${targetName}` : ''}`,
      tooltip: [
        `角色：${sourceName}（${sourceHash}）`,
        `动作：${actionLabel}`,
        `技能：${skill}（ID ${rawSkillId}）`,
        targetHash ? `目标：${targetName}（${targetHash}）` : null,
        `抓包时间：${cleanText(row.observedAt) || '未知'}`,
      ]
        .filter(Boolean)
        .join('\n'),
      tone: 'boss',
      sequence,
      ordinal,
    });
  });
  rows.sort(
    (a, b) =>
      (b.atMs ?? -Infinity) - (a.atMs ?? -Infinity) ||
      (b.ordinal ?? -1) - (a.ordinal ?? -1) ||
      (b.sequence ?? -1) - (a.sequence ?? -1),
  );
  return { rows, tail_limited: array(events).length >= LEDGER_TAIL_LIMIT };
}

function incomingDamage(events, context, summary) {
  const result = {
    total: 0,
    count: 0,
    events: [],
    sources: [],
    friendly_total: 0,
    friendly_count: 0,
    tail_limited: array(events).length >= LEDGER_TAIL_LIMIT,
    full_summary: false,
    summary_scope: null,
  };
  if (!context.localActor) return result;
  const summaryValue = object(summary);
  const summarySources =
    summaryValue &&
    typeof summaryValue.local_actor === 'string' &&
    summaryValue.local_actor === context.localActor &&
    Array.isArray(summaryValue.incoming_by_source)
      ? summaryValue.incoming_by_source
      : null;
  const sourceTotals = new Map();
  if (summarySources) {
    // The root ledger covers every pull in the session, not just the bounded
    // tail shown in the live feed. Classify each source exactly like a tail
    // row so a teammate's friendly effect stays out of "承伤".
    result.full_summary = true;
    result.summary_scope = cleanText(summaryValue.scope) || null;
    for (const item of summarySources) {
      const source = object(item);
      if (!source) continue;
      const amount = numericValue(source.amount);
      const count = numericValue(source.count);
      if (amount == null || amount <= 0 || count == null || count <= 0) continue;
      const sourceHash =
        typeof source.sourceActorHash === 'string' ? source.sourceActorHash : null;
      if (sourceHash && context.playerHashes.has(sourceHash)) {
        result.friendly_total += amount;
        result.friendly_count += count;
      } else {
        result.total += amount;
        result.count += count;
        const bucket = sourceTotals.get(sourceHash) || {
          hash: sourceHash,
          amount: 0,
          count: 0,
        };
        bucket.amount += amount;
        bucket.count += count;
        sourceTotals.set(sourceHash, bucket);
      }
    }
  }
  const localName = actorLabel(context.localActor, null, context);
  const rows = [];
  array(events).forEach((event, index) => {
    const row = object(event);
    if (!row) return;
    if (row.targetActorHash !== context.localActor) return;
    const amount = numericValue(row.amount ?? row.hurt);
    if (amount == null || amount <= 0) return;
    const sourceHash = typeof row.sourceActorHash === 'string' ? row.sourceActorHash : null;
    // A damage notification can be attributed to a teammate (or the local
    // player) as well as an enemy. Keep that friendly/self amount out of
    // "承伤" so a healer's 6.8M friendly effect is not reported as damage
    // taken; it remains in the raw ledger and is counted separately.
    const friendly = sourceHash && context.playerHashes.has(sourceHash);
    if (!summarySources) {
      if (friendly) {
        result.friendly_count += 1;
        result.friendly_total += amount;
      } else {
        result.count += 1;
        result.total += amount;
        const bucket = sourceTotals.get(sourceHash) || {
          hash: sourceHash,
          amount: 0,
          count: 0,
        };
        bucket.amount += amount;
        bucket.count += 1;
        sourceTotals.set(sourceHash, bucket);
      }
    }
    if (friendly) {
      return;
    }
    const sourceName = actorLabel(sourceHash, row.sourceActorName, context);
    const rawSkillId = numericValue(row.rawSkillId);
    const rawCalcpointId = numericValue(row.rawCalcpointId);
    const skill = damageLabel(rawSkillId, rawCalcpointId);
    const rawSkillName = rawSkillId != null && rawSkillId > 0 ? skillLabel(rawSkillId) : null;
    const atMs = timeOf(row.observedAt);
    const sequence = numericValue(row.sequence);
    const ordinal = numericValue(row.transportRecordOrdinal);
    const skillDetails = [`伤害名称：${skill}`];
    if (rawSkillName && rawSkillName !== skill) {
      skillDetails.push(`原始技能：${rawSkillName}（ID ${rawSkillId}）`);
    } else if (rawSkillId != null && rawSkillId > 0) {
      skillDetails.push(`技能 ID：${rawSkillId}`);
    } else if (rawSkillId != null) {
      skillDetails.push(`原始技能 ID：${rawSkillId}`);
    }
    if (rawCalcpointId != null && rawCalcpointId > 0) {
      skillDetails.push(`计算点：${rawCalcpointId}`);
    }
    rows.push({
      key: `incoming-${sequence ?? 'x'}-${ordinal ?? 'x'}-${index}`,
      atMs,
      time: formatTime(atMs),
      kindLabel: '承伤',
      text: `${sourceName} → ${localName} · ${formatNumber(amount)} 承伤 · ${skill}`,
      tooltip: [
        `来源：${sourceHash ? `${sourceName}（${sourceHash}）` : sourceName}`,
        `目标：${localName}（${context.localActor}）`,
        ...skillDetails,
        `承伤：${formatNumber(amount)}`,
        `抓包时间：${cleanText(row.observedAt) || '未知'}`,
      ].join('\n'),
      tone: 'incoming',
      sequence,
      ordinal,
    });
  });
  rows.sort(
    (a, b) =>
      (b.atMs ?? -Infinity) - (a.atMs ?? -Infinity) ||
      (b.ordinal ?? -1) - (a.ordinal ?? -1) ||
      (b.sequence ?? -1) - (a.sequence ?? -1),
  );
  result.events = rows.slice(0, MAX_OBSERVATION_ROWS);
  const mergedSources = new Map();
  for (const source of sourceTotals.values()) {
    const name = source.hash ? actorLabel(source.hash, null, context) : '未知来源';
    const existing = mergedSources.get(name);
    if (existing) {
      existing.amount += source.amount;
      existing.count += source.count;
      if (source.hash) existing.hashes.push(source.hash);
    } else {
      mergedSources.set(name, {
        name,
        amount: source.amount,
        count: source.count,
        hash: source.hash,
        hashes: source.hash ? [source.hash] : [],
      });
    }
  }
  result.sources = [...mergedSources.values()]
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
    .slice(0, MAX_OBSERVATION_ROWS);
  return result;
}

function skillCadence(events, context, summary) {
  const local = context.localActor;
  const result = {
    rows: [],
    tail_limited: array(events).length >= LEDGER_TAIL_LIMIT,
    total_skills: 0,
    full_summary: false,
    summary_scope: null,
  };
  if (!local) return result;
  const summaryValue = object(summary);
  const summaryCasts =
    summaryValue &&
    summaryValue.local_actor === local &&
    Array.isArray(summaryValue.local_casts)
      ? summaryValue.local_casts
      : null;
  if (summaryCasts) {
    const rows = [];
    for (const item of summaryCasts) {
      const group = object(item);
      if (!group) continue;
      const skillId = numericValue(group.rawSkillId);
      const count = numericValue(group.count);
      const lastAt = timeOf(group.lastObservedAt);
      if (skillId == null || skillId <= 0 || count == null || count <= 0 || lastAt == null) {
        continue;
      }
      const previousAt = timeOf(group.previousObservedAt);
      rows.push({
        skillId,
        name: skillLabel(skillId),
        count,
        lastAt,
        lastTime: formatTime(lastAt),
        intervalSeconds:
          previousAt != null && Number.isFinite(lastAt) ? (lastAt - previousAt) / 1000 : null,
      });
    }
    rows.sort((a, b) => (b.lastAt ?? -Infinity) - (a.lastAt ?? -Infinity) || b.skillId - a.skillId);
    result.rows = rows.slice(0, MAX_OBSERVATION_ROWS);
    result.total_skills = rows.length;
    result.tail_limited = rows.length > result.rows.length;
    result.full_summary = true;
    result.summary_scope = cleanText(summaryValue.scope) || null;
    return result;
  }
  const groups = new Map();
  for (const event of array(events)) {
    const row = object(event);
    if (!row || row.actionKind !== 'cast' || row.sourceActorHash !== local) continue;
    const rawSkillId = numericValue(row.rawSkillId);
    const atMs = timeOf(row.observedAt);
    if (rawSkillId == null || rawSkillId <= 0 || atMs == null) continue;
    if (!groups.has(rawSkillId)) {
      groups.set(rawSkillId, { skillId: rawSkillId, name: skillLabel(rawSkillId), times: [] });
    }
    groups.get(rawSkillId).times.push(atMs);
  }
  const rows = [...groups.values()].map((group) => {
    group.times.sort((a, b) => a - b);
    const lastAt = group.times.at(-1);
    const previousAt = group.times.length > 1 ? group.times.at(-2) : null;
    return {
      skillId: group.skillId,
      name: group.name,
      count: group.times.length,
      lastAt,
      lastTime: formatTime(lastAt),
      intervalSeconds:
        previousAt != null && Number.isFinite(lastAt) ? (lastAt - previousAt) / 1000 : null,
    };
  });
  rows.sort((a, b) => (b.lastAt ?? -Infinity) - (a.lastAt ?? -Infinity));
  result.rows = rows.slice(0, MAX_OBSERVATION_ROWS);
  return result;
}

function bossSnapshot(latest, context, battle) {
  const healthRow =
    [
      ...array(latest?.bossHealth?.rows),
      ...array(battle?.statistics?.bossHealth?.rows),
      ...array(battle?.bossHealth?.rows),
    ].find(
      (row) => row && typeof row.actorHash === 'string' && context.bossHashes.has(row.actorHash),
    ) || null;
  const resources =
    object(latest?.bossResources) || object(battle?.statistics?.bossResources);
  const current = numericValue(healthRow?.currentHp) ?? numericValue(resources?.hpCurrent);
  const max = numericValue(healthRow?.maxHp) ?? numericValue(resources?.hpMax);
  const qi = numericValue(resources?.qi);
  return {
    hash: typeof healthRow?.actorHash === 'string' ? healthRow.actorHash : null,
    hp: current != null && max != null && max > 0 ? { current, max } : null,
    qi: qi != null && qi >= 0 && qi <= 1 ? qi : null,
    in_battle: object(latest?.battleTimer)?.phase === 'active',
  };
}

function localCharacter(buffs, context) {
  const value = object(buffs?.localCharacter);
  if (!value) return null;
  if (value.conflict === true) return { name: null, conflict: true };
  const name =
    cleanText(value.name) ||
    (typeof value.actor === 'string' ? actorLabel(value.actor, null, context) : null);
  return name ? { name, conflict: false } : null;
}

export function buildPacketView(status, nowMs = Date.now()) {
  const raw = object(status) || {};
  const state = cleanText(raw.state) || 'off';
  const runtimeAvailable = raw.runtime_available === true;
  const npcapAvailable = raw.npcap_available !== false;
  const runtimeRoot = cleanText(raw.runtime_root);
  const runtimeHint = cleanText(raw.runtime_hint);
  const message = cleanText(raw.message);
  const detail = cleanText(raw.detail);
  const statusCode = cleanText(raw.status_code);
  const latest = object(raw.latest);
  const health = object(raw.health) || object(latest?.health);
  const buffs = object(raw.buffs);
  const manifest = object(raw.manifest);
  const names = {};
  const actorNames = object(buffs?.actorNames);
  if (actorNames) {
    for (const [hash, name] of Object.entries(actorNames)) {
      const clean = cleanText(name);
      if (clean) names[hash] = clean;
    }
  }
  for (const actor of array(latest?.actors)) {
    const row = object(actor);
    if (row && typeof row.idHash === 'string' && cleanText(row.name)) {
      names[row.idHash] = cleanText(row.name);
    }
  }
  for (const row of [
    ...array(raw.battle?.statistics?.actors),
    ...array(raw.battle?.identities),
  ]) {
    const entry = object(row);
    if (entry && typeof entry.idHash === 'string' && cleanText(entry.name)) {
      names[entry.idHash] = cleanText(entry.name);
    }
  }
  for (const row of array(raw.identities?.names)) {
    const entry = object(row);
    if (entry && typeof entry.idHash === 'string' && cleanText(entry.name)) {
      names[entry.idHash] = cleanText(entry.name);
    }
  }
  const localActor =
    typeof latest?.localActor === 'string'
      ? latest.localActor
      : typeof buffs?.localCharacter?.actor === 'string'
        ? buffs.localCharacter.actor
        : null;
  const eventSummary = object(raw.event_summary);
  const npcRows = [
    ...array(latest?.encounterIdentity?.npcs),
    ...array(latest?.encounterClock?.identityContext?.npcs),
    ...array(raw.battle?.clock?.identityContext?.npcs),
    ...array(raw.battle?.identityContext?.npcs),
  ];
  const enemyHashes = new Set();
  for (const row of npcRows) {
    if (row && typeof row.actorHash === 'string') enemyHashes.add(row.actorHash);
  }
  const playerHashes = new Set();
  if (localActor) playerHashes.add(localActor);
  for (const hash of Object.keys(names)) playerHashes.add(hash);
  for (const row of array(latest?.actors)) {
    if (row && typeof row.idHash === 'string') playerHashes.add(row.idHash);
  }
  for (const row of array(raw.battle?.statistics?.actors)) {
    if (row && typeof row.idHash === 'string') playerHashes.add(row.idHash);
  }
  for (const hash of Object.keys(actorNames || {})) playerHashes.add(hash);
  const bossHashes = new Set();
  for (const row of array(latest?.bossHealth?.rows)) {
    if (row && typeof row.actorHash === 'string') bossHashes.add(row.actorHash);
  }
  for (const row of [
    ...array(raw.battle?.statistics?.bossHealth?.rows),
    ...array(raw.battle?.bossHealth?.rows),
  ]) {
    if (row && typeof row.actorHash === 'string') bossHashes.add(row.actorHash);
  }
  if (typeof buffs?.bossActor === 'string') bossHashes.add(buffs.bossActor);
  for (const hash of array(eventSummary?.boss_hashes)) {
    if (typeof hash === 'string' && hash) bossHashes.add(hash);
  }
  if (bossHashes.size === 0) {
    const identified = npcRows.filter(
      (row) => row && row.dungeonSerialId === 1 && typeof row.actorHash === 'string',
    );
    if (identified.length === 1) bossHashes.add(identified[0].actorHash);
  }
  // A verified Boss actor is never treated as a friendly player even if a
  // malformed counter roster happens to include it.
  for (const hash of bossHashes) playerHashes.delete(hash);
  const partyLabels = new Map();
  let partyIndex = 0;
  for (const row of array(latest?.actors)) {
    const hash = row?.idHash;
    if (
      typeof hash !== 'string' ||
      !hash ||
      hash === localActor ||
      names[hash] ||
      bossHashes.has(hash) ||
      partyLabels.has(hash)
    ) {
      continue;
    }
    partyLabels.set(hash, `队友 ${++partyIndex}`);
  }
  // Infer enemies only from combat evidence: explicit encounter NPCs,
  // non-roster targets of player damage, or non-roster attackers hitting the
  // local roster. This keeps 5-player parties readable when only the local
  // character has a resolved nickname.
  for (const event of array(raw.damage_events)) {
    const row = object(event);
    if (!row) continue;
    const amount = numericValue(row.amount ?? row.hurt);
    if (amount == null || amount <= 0) continue;
    const source = typeof row.sourceActorHash === 'string' ? row.sourceActorHash : null;
    const target = typeof row.targetActorHash === 'string' ? row.targetActorHash : null;
    if (source && target && playerHashes.has(source) && !playerHashes.has(target)) {
      enemyHashes.add(target);
    }
    if (source && target && playerHashes.has(target) && !playerHashes.has(source)) {
      enemyHashes.add(source);
    }
  }
  for (const event of array(raw.action_events)) {
    const row = object(event);
    if (!row || (row.actionKind !== 'cast' && row.actionKind !== 'snapshot')) continue;
    const source = typeof row.sourceActorHash === 'string' ? row.sourceActorHash : null;
    const target = typeof row.targetActorHash === 'string' ? row.targetActorHash : null;
    if (source && target && playerHashes.has(target) && !playerHashes.has(source)) {
      enemyHashes.add(source);
    }
  }
  for (const hash of playerHashes) {
    if (!bossHashes.has(hash)) enemyHashes.delete(hash);
  }
  // Full-ledger incoming sources are combat evidence too. This keeps an
  // attacker that only appears in an earlier pull labelled 敌方 instead of
  // falling back to 未知 when the bounded tail no longer contains it.
  if (eventSummary && eventSummary.local_actor === localActor) {
    for (const item of array(eventSummary.incoming_by_source)) {
      const source = object(item);
      const hash =
        typeof source?.sourceActorHash === 'string' ? source.sourceActorHash : null;
      if (hash && !playerHashes.has(hash)) enemyHashes.add(hash);
    }
  }
  // Number the enemies that actually show up in incoming damage first (the
  // full-ledger sources arrive ordered by amount), so a raid's main attackers
  // read as 敌方 1/2/3 instead of inheriting an arbitrary index among hundreds
  // of encounter NPCs.
  const enemyOrder = [];
  const orderedEnemies = new Set();
  const addEnemy = (hash) => {
    if (
      typeof hash === 'string' &&
      hash &&
      enemyHashes.has(hash) &&
      !orderedEnemies.has(hash)
    ) {
      orderedEnemies.add(hash);
      enemyOrder.push(hash);
    }
  };
  if (eventSummary && eventSummary.local_actor === localActor) {
    for (const item of array(eventSummary.incoming_by_source)) {
      addEnemy(object(item)?.sourceActorHash);
    }
  }
  for (const event of array(raw.damage_events)) {
    const row = object(event);
    if (!row) continue;
    const amount = numericValue(row.amount ?? row.hurt);
    if (amount == null || amount <= 0) continue;
    const source = typeof row.sourceActorHash === 'string' ? row.sourceActorHash : null;
    const target = typeof row.targetActorHash === 'string' ? row.targetActorHash : null;
    if (source && target && playerHashes.has(target) && !playerHashes.has(source)) {
      addEnemy(source);
    }
    if (source && target && playerHashes.has(source) && !playerHashes.has(target)) {
      addEnemy(target);
    }
  }
  for (const event of array(raw.action_events)) {
    const row = object(event);
    if (!row || (row.actionKind !== 'cast' && row.actionKind !== 'snapshot')) continue;
    const source = typeof row.sourceActorHash === 'string' ? row.sourceActorHash : null;
    const target = typeof row.targetActorHash === 'string' ? row.targetActorHash : null;
    if (source && target && playerHashes.has(target) && !playerHashes.has(source)) {
      addEnemy(source);
    }
  }
  for (const hash of [...enemyHashes].sort()) addEnemy(hash);
  const enemyLabels = new Map(
    enemyOrder
      .filter(
        (hash) =>
          !names[hash] &&
          hash !== localActor &&
          !bossHashes.has(hash) &&
          !partyLabels.has(hash),
      )
      .map((hash, index) => [hash, `敌方 ${index + 1}`]),
  );
  const actorHashes = new Set();
  const remember = (hash) => {
    if (typeof hash === 'string' && hash) actorHashes.add(hash);
  };
  for (const hash of Object.keys(names)) remember(hash);
  for (const row of array(raw.identities?.names)) remember(row?.idHash);
  for (const row of array(latest?.actors)) remember(row?.idHash);
  for (const row of array(raw.action_events)) {
    remember(row?.sourceActorHash);
    remember(row?.targetActorHash);
  }
  for (const row of array(raw.damage_events)) {
    remember(row?.sourceActorHash);
    remember(row?.targetActorHash);
  }
  if (eventSummary && eventSummary.local_actor === localActor) {
    for (const item of array(eventSummary.incoming_by_source)) {
      remember(object(item)?.sourceActorHash);
    }
  }
  for (const row of array(buffs?.buffs)) remember(row?.actor);
  for (const row of array(buffs?.bossDebuffs)) remember(row?.actor);
  remember(localActor);
  for (const hash of bossHashes) remember(hash);
  for (const hash of enemyHashes) remember(hash);
  for (const hash of partyLabels.keys()) remember(hash);
  const unknownLabels = new Map(
    [...actorHashes]
      .filter(
        (hash) =>
          !names[hash] &&
          hash !== localActor &&
          !bossHashes.has(hash) &&
          !partyLabels.has(hash) &&
          !enemyLabels.has(hash),
      )
      .sort()
      .map((hash, index) => [hash, `未知 ${index + 1}`]),
  );
  const actorContext = {
    names,
    localActor,
    bossHashes,
    enemyHashes,
    partyLabels,
    enemyLabels,
    unknownLabels,
    playerHashes,
  };

  const sessionId =
    cleanText(raw.session_id) ||
    cleanText(manifest?.source?.sessionId) ||
    cleanText(latest?.source?.sessionId) ||
    cleanText(buffs?.source?.sessionId);
  const lastUpdateMs =
    timeOf(latest?.publishedAt) ??
    timeOf(health?.at) ??
    timeOf(buffs?.publishedAt) ??
    timeOf(raw.service?.at);
  const staleByAge = lastUpdateMs != null && nowMs - lastUpdateMs > STALE_MS;
  const gap = health?.gap === true;
  const invalid = health?.session === 'invalid' || health?.status === 'invalid';
  const validSession = health?.session === 'valid' && !invalid;
  const terminal = terminalStatus(statusCode);
  const enabled = raw.enabled === true;
  const running = state === 'running';
  const hasRawData =
    array(latest?.actors).length > 0 ||
    array(raw.action_events).length > 0 ||
    array(raw.damage_events).length > 0;

  let phase = 'off';
  if (state === 'runtime_missing') phase = 'runtime_missing';
  else if (state === 'off' && runtimeAvailable && !npcapAvailable) phase = 'npcap_missing';
  else if (state === 'off') phase = 'off';
  else if (state === 'error') phase = 'error';
  else if (running) {
    if (!npcapAvailable) {
      phase = 'npcap_missing';
    } else if (!health) {
      phase = statusCode ? (terminal ? 'error' : 'recovering') : 'starting';
    } else if (terminal) {
      phase = 'error';
    } else if (invalid || gap) {
      phase = 'recovering';
    } else if (health.session === 'pending' || health.status === 'starting') {
      phase = 'starting';
    } else if (health.session === 'stopped' || health.status === 'stopped') {
      phase = 'stopped';
    } else if (validSession) {
      if (health.status === 'healthy') phase = health.stale === true || staleByAge ? 'stale' : 'observing';
      else if (health.status === 'waiting') phase = 'waiting';
      else phase = 'recovering';
    } else {
      phase = 'starting';
    }
    if (statusCode && phase !== 'observing') {
      phase = terminal ? 'error' : phase === 'starting' || phase === 'waiting' ? 'recovering' : phase;
    }
  }

  const captureGate =
    running &&
    npcapAvailable &&
    validSession &&
    !gap &&
    !terminal &&
    health?.status !== 'invalid' &&
    health?.stale !== true &&
    !staleByAge;

  const warnings = [];
  if (state === 'runtime_missing') warnings.push(runtimeHint || '未找到本地 packet 运行时。');
  else if (!npcapAvailable) {
    warnings.push('未检测到 Npcap（System32\\Npcap\\wpcap.dll）。请先安装 Npcap，并以管理员身份运行 Overlay。');
  }
  else if (state === 'error') warnings.push(message || '数据包服务已退出，请检查日志与运行环境。');
  if (terminal) {
    warnings.push(message || '当前客户端版本或连接未通过版本 / 解码校验，已停止展示监控数据。');
  } else if (running && gap) {
    warnings.push('检测到传输缺口，已隐藏旧统计并等待重新对齐。');
  } else if (running && invalid) {
    warnings.push(message || '解码会话无效，已暂停展示监控数据。');
  } else if (
    running &&
    validSession &&
    (staleByAge || (health?.stale === true && hasRawData))
  ) {
    warnings.push('数据超过 8 秒未更新，已隐藏旧统计，避免把历史数据当作当前战斗。');
  } else if (running && !health && phase !== 'starting') {
    warnings.push(message || detail || '正在初始化抓包与 RC4 对齐，此时请勿开战。');
  } else if (running && health && (phase === 'starting' || phase === 'recovering')) {
    warnings.push(message || detail || '正在初始化抓包与 RC4 对齐，此时请勿开战。');
  }
  const rejectedEvents = numericValue(health?.rejectedEvents ?? latest?.coverage?.rejectedEventCount) || 0;
  if (captureGate && rejectedEvents > 0) {
    warnings.push(`有 ${rejectedEvents} 条事件未通过解码校验，当前统计可能不完整。`);
  }
  if (running && phase === 'waiting' && !warnings.length) {
    warnings.push(message || detail || '等待进入战斗并收到服务器统计包。');
  }

  const actors = [];
  let stats = { damage: 0, heal: 0, absorb: 0, actors: 0 };
  if (captureGate) {
    const battleStats = object(raw.battle?.statistics);
    const battleClock = object(raw.battle?.clock);
    const latestTimer = object(latest?.battleTimer);
    // After a pull settles, some servers send a trailing counter with the
    // local player's row zeroed after the character leaves. The battle
    // archive retains the validated final roster, so use it for a finalized
    // battle instead of letting that trailing snapshot replace real numbers.
    const useFinalBattleStats =
      Boolean(battleStats && array(battleStats.actors).length) &&
      latestTimer?.phase === 'finalized' &&
      (!battleClock?.startObservedAt ||
        !latestTimer.startObservedAt ||
        battleClock.startObservedAt === latestTimer.startObservedAt);
    const statActors = useFinalBattleStats ? array(battleStats.actors) : array(latest?.actors);
    const seen = new Set();
    for (const actor of statActors) {
      const row = object(actor);
      if (!row || typeof row.idHash !== 'string' || seen.has(row.idHash)) continue;
      seen.add(row.idHash);
      const damage = Math.max(0, numericValue(row.damage) || 0);
      const heal = Math.max(0, numericValue(row.heal) || 0);
      const absorb = Math.max(0, numericValue(row.absorbDmg) || 0);
      stats.damage += damage;
      stats.heal += heal;
      stats.absorb += absorb;
      actors.push({
        hash: row.idHash,
        name: actorLabel(row.idHash, row.name, actorContext),
        damage,
        heal,
        absorb,
        local: localActor === row.idHash,
      });
    }
    actors.sort((a, b) => b.damage - a.damage || b.heal - a.heal || a.name.localeCompare(b.name));
    stats.actors = actors.length;
  }

  // The buff monitor has its own observing gate and can be useful while the
  // first server statistic is still pending. It still requires a valid
  // session, no gap, a non-terminal build and a fresh snapshot.
  const buffsReady =
    running &&
    npcapAvailable &&
    validSession &&
    !gap &&
    !terminal &&
    !staleByAge &&
    buffs?.status === 'observing';
  const baseMs = nowMs;
  const playerBuffs = buffsReady
    ? array(buffs?.buffs)
        .slice(0, MAX_BUFFS)
        .map((entry, index) => normalizeBuff(entry, actorContext, baseMs, 'buff', index))
    : [];
  const bossDebuffs = buffsReady
    ? array(buffs?.bossDebuffs)
        .slice(0, MAX_BUFFS)
        .map((entry, index) => normalizeBuff(entry, actorContext, baseMs, 'boss', index))
    : [];
  const events = captureGate ? normalizeEvents(raw, actorContext) : [];
  const bossCasts = captureGate
    ? bossCastEvents(raw.action_events, actorContext)
    : { rows: [], tail_limited: false };
  const incoming = captureGate
    ? incomingDamage(raw.damage_events, actorContext, eventSummary)
    : {
        total: 0,
        count: 0,
        events: [],
        sources: [],
        friendly_total: 0,
        friendly_count: 0,
        tail_limited: false,
      };
  const cadence = captureGate
    ? skillCadence(raw.action_events, actorContext, eventSummary)
    : {
        rows: [],
        tail_limited: false,
        total_skills: 0,
        full_summary: false,
        summary_scope: null,
      };
  const bossState = captureGate
    ? bossSnapshot(latest, actorContext, raw.battle)
    : { hash: null, hp: null, qi: null, in_battle: false };
  const local =
    captureGate || buffsReady
      ? localCharacter(buffs, actorContext) ||
        (localActor
          ? { name: actorLabel(localActor, null, actorContext), conflict: false }
          : null)
      : null;
  const countersRaw = object(health) || {};

  return {
    state,
    enabled,
    phase,
    phase_label: phaseLabel(phase),
    runtime_available: runtimeAvailable,
    npcap_available: npcapAvailable,
    runtime_root: runtimeRoot,
    runtime_hint: runtimeHint,
    message,
    detail,
    status_code: statusCode,
    session_id: sessionId,
    ready: captureGate,
    buff_ready: buffsReady,
    warning: warnings[0] || null,
    warnings,
    can_start: runtimeAvailable && npcapAvailable && !enabled && !running,
    can_stop: enabled || running,
    local_character: local,
    actors,
    boss_debuffs: bossDebuffs,
    buffs: playerBuffs,
    events,
    boss: {
      ...bossState,
      casts: bossCasts.rows.slice(0, MAX_OBSERVATION_ROWS),
      cast_count: bossCasts.rows.length,
      tail_limited: bossCasts.tail_limited,
    },
    incoming,
    skill_cadence: cadence,
    storage: {
      root: cleanText(raw.storage_root),
      capture: cleanText(raw.capture_dir),
      archive: cleanText(raw.archive_root),
    },
    stats,
    counters: {
      packets: numericValue(countersRaw.packets) || 0,
      blocks: numericValue(countersRaw.blocks) || 0,
      statistics: numericValue(countersRaw.statistics) || 0,
      damageEvents: numericValue(countersRaw.damageEvents) || 0,
      buffEvents: numericValue(countersRaw.buffEvents) || 0,
      actionEvents: numericValue(countersRaw.actionEvents) || 0,
      syncEvents: numericValue(countersRaw.syncEvents) || 0,
      settlements: numericValue(countersRaw.settlements) || 0,
      rejectedEvents,
      backlogBytes: numericValue(countersRaw.rawBacklogBytes) || 0,
      pendingProto: numericValue(countersRaw.pendingProto) || 0,
    },
    health_status: cleanText(health?.status),
    buff_status: cleanText(buffs?.status),
    last_update_ms: lastUpdateMs,
    last_update: formatTime(lastUpdateMs),
  };
}
