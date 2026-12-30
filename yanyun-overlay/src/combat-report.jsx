import React, { useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Action } from './astryx-primitives.jsx';
import {
  EVENT_TYPES, abilityBreakdown, abilityName, buildReport, queryEvents, segments,
} from './combat-report.mjs';
import { formatNumber } from './packet-monitor.mjs';

const fmtT = ds => { const s = ds / 10; return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`; };

export function CombatReportPanel({ native, disabled = false }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [fightIdx, setFightIdx] = useState(0);
  const [tab, setTab] = useState('overview');
  const [scope, setScope] = useState({ source: null, target: null, side: 'all', phase: 'all', types: [], search: '', minAmount: null, ability: null });
  const [saved, setSaved] = useState([]);
  const [page, setPage] = useState(0);

  async function generate() {
    setPending(true); setError('');
    try {
      const payload = await invoke('packet_combat_report');
      const built = buildReport(payload);
      setReport(built); setFightIdx(Math.max(0, built.fights.findIndex(f => f.outcome === 'kill')));
      setTab('overview'); setPage(0);
    } catch (e) { setError(String(e)); } finally { setPending(false); }
  }
  const fight = report?.fights[fightIdx];
  const events = useMemo(() => (fight ? queryEvents(fight, { ...scope, saved }) : null), [fight, scope, saved]);
  const drill = useMemo(() => (fight && scope.ability != null ? abilityBreakdown(fight, scope.ability, scope) : null), [fight, scope]);
  const set = patch => { setScope(s => ({ ...s, ...patch })); setPage(0); };

  return (
    <div className="packet-section combat-report">
      <div className="listhead">
        <strong>战斗报告</strong>
        <small>Insights + 竞速 + 鼓增/伞增/血祭 + WCL 式完整日志</small>
      </div>
      <div className="packet-controls">
        <Action className="primary" disabled={disabled || !native || pending} onClick={generate}>
          {pending ? '生成中…' : '生成战斗报告'}
        </Action>
        {!native && <small className="packet-runtime-state">桌面版可用</small>}
      </div>
      {error && <p className="warning" role="alert">{error}</p>}
      {report && (
        <>
          <p className="packet-totals">
            {report.insights.total} 场 · 击杀 {report.insights.kills} · 零死亡重置 {report.insights.resets} · {report.limits}
          </p>
          <div className="packet-subhead"><strong>Insights</strong></div>
          <ul className="packet-buff-list">
            {report.insights.ranking.map(r => (
              <li key={r.name}><b>{r.name}</b><small>平均 DPS {formatNumber(r.avg_dps)}</small><span>平均治疗 {formatNumber(r.avg_heal)}</span></li>
            ))}
          </ul>
          {report.insights.deaths.length > 0 && (
            <p className="note">死亡 {report.insights.deaths.length} 次：
              {report.insights.deaths.map(d => `${d.player} ${d.t}s${d.killing?.[0] ? `（${abilityName(d.killing[0].skill) || d.killing[0].skill} ${formatNumber(d.killing[0].hurt)}）` : ''}`).join('；')}
            </p>
          )}
          <div className="packet-subhead"><strong>竞速 Insights</strong></div>
          <ul className="packet-buff-list">
            {report.insights.speedrun.filter(s => s.kills).map(s => (
              <li key={s.boss}><b>{s.boss}</b>
                <small>最好 {s.best}s · 拼段理论 {s.theoretical}s · 可省 {s.savable}s</small>
                <span>最大退步段 {s.worstSeg.label} +{s.worstSeg.delta}s</span></li>
            ))}
          </ul>
          <div className="packet-subhead"><strong>关键增益（爆发窗覆盖）</strong></div>
          {report.insights.buffs.map((b, i) => (
            <div key={i}>
              <p className="packet-totals">{b.boss} {b.dur}s</p>
              <ul className="packet-buff-list">
                {b.report.map(p => (
                  <li key={p.key} title={p.note}><b>{p.label}</b>
                    <small>全程 {p.avg_cov ?? '—'}% · 爆发窗 {p.burst[0]}–{p.burst[1]}s 覆盖 {p.avg_burst ?? '—'}%</small>
                    <span>{Object.entries(p.byTarget).map(([n, v]) => `${n} ${v ? `${v.cov_pct}%/${v.burst_pct}%` : '无'}`).join(' · ')}</span></li>
                ))}
              </ul>
            </div>
          ))}
          <div className="packet-controls">
            <select aria-label="场次" value={fightIdx} onChange={e => { setFightIdx(Number(e.target.value)); setPage(0); }}>
              {report.fights.map((f, i) => (
                <option key={i} value={i}>#{f.idx} {f.boss} {f.outcome === 'kill' ? '击杀' : f.outcome} {f.dur}s DPS {formatNumber(f.team_dps)}</option>
              ))}
            </select>
            {[['overview', '概览'], ['buff', 'Buff 覆盖'], ['events', '完整日志']].map(([k, v]) => (
              <Action key={k} className={tab === k ? 'primary' : 'subtle'} onClick={() => setTab(k)}>{v}</Action>
            ))}
          </div>
          {fight && tab === 'overview' && (
            <>
              {segments(fight) && <p className="packet-totals">分段：{segments(fight).map(s => `${s.label} ${s.seconds}s`).join(' · ')}</p>}
              <div className="packet-table-wrap"><table className="packet-table" aria-label="结算">
                <thead><tr><th>角色</th><th>伤害</th><th>DPS</th><th>治疗</th><th>吸收</th><th>承伤</th></tr></thead>
                <tbody>{Object.entries(fight.settle).sort((a, b) => b[1].damage - a[1].damage).map(([n, a]) => (
                  <tr key={n}><td>{n}</td><td>{formatNumber(a.damage)}</td><td>{formatNumber(fight.dur ? Math.round(a.damage / fight.dur) : 0)}</td>
                    <td>{formatNumber(a.heal)}</td><td>{formatNumber(a.absorb)}</td><td>{formatNumber(Math.round(fight.taken[n] || 0))}</td></tr>
                ))}</tbody></table></div>
            </>
          )}
          {fight && tab === 'buff' && (
            <ul className="packet-buff-list">
              {fight.buff_cov.slice(0, 60).map((b, i) => (
                <li key={i} title={b.intervals.map(([a, z]) => `${a}–${z}s`).join(' ')}><b>{b.target} · {b.name}</b>
                  <small>{b.cov_pct}%</small><span>断档 {b.gaps.length} 次{b.gaps.length ? `（${b.gaps.map(g => `${g[0]}–${g[1]}s`).join('、')}）` : ''}</span></li>
              ))}
            </ul>
          )}
          {fight && tab === 'events' && events && (
            <>
              <div className="packet-controls">
                <select aria-label="来源" value={scope.source ?? ''} onChange={e => set({ source: e.target.value === '' ? null : Number(e.target.value) })}>
                  <option value="">Source 全部</option>{fight.actors.map((a, i) => <option key={i} value={i}>{a}</option>)}
                </select>
                <select aria-label="目标" value={scope.target ?? ''} onChange={e => set({ target: e.target.value === '' ? null : Number(e.target.value) })}>
                  <option value="">Target 全部</option>{fight.actors.map((a, i) => <option key={i} value={i}>{a}</option>)}
                </select>
                <select aria-label="阵营" value={scope.side} onChange={e => set({ side: e.target.value })}>
                  <option value="all">Friendlies+Enemies</option><option value="friendlies">Friendlies</option><option value="enemies">Enemies</option>
                </select>
                <select aria-label="阶段" value={scope.phase} onChange={e => set({ phase: e.target.value })}>
                  <option value="all">Phase 全部</option><option value="p1">100–75%</option><option value="p2">75–50%</option>
                  <option value="p3">50–25%</option><option value="p4">25–0%</option>
                </select>
                <input aria-label="搜索" placeholder="搜技能/玩家/id" value={scope.search} onChange={e => set({ search: e.target.value })} />
                <input aria-label="最小数值" placeholder="数值≥" type="number" onChange={e => set({ minAmount: e.target.value ? Number(e.target.value) : null })} />
              </div>
              <div className="packet-controls">
                {EVENT_TYPES.map((t, i) => (
                  <label key={t}><input type="checkbox" checked={scope.types.includes(i)}
                    onChange={e => set({ types: e.target.checked ? [...scope.types, i] : scope.types.filter(x => x !== i) })} />{t}</label>
                ))}
              </div>
              <div className="packet-controls">
                <Action className="subtle" onClick={() => setSaved(s => [...s, { type: scope.types[0] ?? null, source: scope.source, target: scope.target, ability: scope.ability, minAmount: scope.minAmount, text: scope.search || null }])}>
                  保存为 Query
                </Action>
                {saved.map((s, i) => (
                  <Action key={i} className="subtle" onClick={() => setSaved(x => x.filter((_, j) => j !== i))}>
                    Query {i + 1} ✕
                  </Action>
                ))}
                <span className="packet-totals">共 {formatNumber(events.count)} 条 · 数值合计 {formatNumber(events.total)} · 窗口 {events.window[0]}–{events.window[1]}s</span>
              </div>
              {drill && <p className="note">{drill.name}：{drill.hits} 次 · 合计 {formatNumber(drill.total)} · 平均 {formatNumber(drill.avg)} · 最大 {formatNumber(drill.max)}
                {' '}来源 {drill.bySource.map(x => `${x.name} ${formatNumber(x.value)}`).join('、')}
                <Action className="subtle" onClick={() => set({ ability: null })}>清除技能</Action></p>}
              <div className="packet-table-wrap"><table className="packet-table" aria-label="完整日志">
                <thead><tr><th>时刻</th><th>类型</th><th>来源</th><th>目标</th><th>技能</th><th>数值</th><th>备注</th></tr></thead>
                <tbody>{events.rows.slice(page * 200, page * 200 + 200).map((r, i) => (
                  <tr key={i}><td>{fmtT(r[0])}</td><td>{EVENT_TYPES[r[1]]}</td><td>{fight.actors[r[2]]}</td><td>{fight.actors[r[3]]}</td>
                    <td>{r[4] ? <button type="button" title={`ID ${r[4]}`} onClick={() => set({ ability: r[4] })}>{abilityName(r[4]) || r[4]}</button> : '—'}</td>
                    <td>{r[5] ? formatNumber(r[5]) : ''}</td><td>{r[6] || ''}</td></tr>
                ))}</tbody></table></div>
              <div className="packet-controls">
                <Action className="subtle" disabled={page === 0} onClick={() => setPage(p => p - 1)}>上一页</Action>
                <span>{page + 1} / {Math.max(1, Math.ceil(events.count / 200))}</span>
                <Action className="subtle" disabled={(page + 1) * 200 >= events.count} onClick={() => setPage(p => p + 1)}>下一页</Action>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
