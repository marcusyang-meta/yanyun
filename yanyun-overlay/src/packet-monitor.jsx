import React, { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Action, Surface } from './astryx-primitives.jsx';
import {
  buildPacketView,
  formatNumber,
  formatSeconds,
} from './packet-monitor.mjs';
import { CombatReportPanel } from './combat-report.jsx';

function buffLabel(buff) {
  const parts = [buff.name || '未知效果'];
  if (buff.stacks) parts.push(`×${buff.stacks}`);
  if (buff.remainingSeconds != null) parts.push(formatSeconds(buff.remainingSeconds));
  else if (buff.untimed) parts.push('仅层数');
  return parts.join(' · ');
}

function BuffList({ items, empty }) {
  if (!items.length) return <p className="note">{empty}</p>;
  return (
    <ul className="packet-buff-list">
      {items.map((buff) => (
        <li key={buff.key} title={`${buff.actorName} · ${buff.name}（ID ${buff.buffNo ?? '—'}）`}>
          <b>{buff.actorName}</b>
          {buff.providerName && <small>来源 {buff.providerName}</small>}
          <span>{buffLabel(buff)}</span>
        </li>
      ))}
    </ul>
  );
}

function EventRows({ items, compact = false }) {
  return (
    <ol className={`packet-events${compact ? ' compact' : ''}`}>
      {items.map((event) => (
        <li
          key={event.key}
          className={`packet-event ${event.tone}`}
          title={event.tooltip}
        >
          <time>{event.time}</time>
          <span>
            <b>{event.kindLabel}</b> {event.text}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function PacketMonitorPanel({ native, disabled = false }) {
  const [raw, setRaw] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!native) return undefined;
    let live = true;
    let busy = false;
    async function refresh() {
      if (!live || busy || document.hidden) return;
      busy = true;
      try {
        const status = await invoke('packet_status');
        if (live) {
          setRaw(status);
          setLoaded(true);
          setNow(Date.now());
        }
      } catch (e) {
        if (live) setError(String(e));
      } finally {
        busy = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 1200);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [native]);

  const view = useMemo(() => buildPacketView(raw, now), [raw, now]);
  const busy = pending || disabled || !native;
  const controlsDisabled = busy || (view.can_stop ? false : !view.can_start);

  async function refreshOnce() {
    const status = await invoke('packet_status');
    setRaw(status);
    setLoaded(true);
    setNow(Date.now());
  }

  async function toggle() {
    if (controlsDisabled) return;
    setPending(true);
    setError('');
    try {
      await invoke(view.can_stop ? 'packet_stop' : 'packet_start');
      await refreshOnce();
    } catch (e) {
      setError(String(e));
    } finally {
      setPending(false);
    }
  }

  async function openStorage() {
    if (!native) return;
    setError('');
    try {
      await invoke('packet_open_storage');
    } catch (e) {
      setError(String(e));
    }
  }

  const statusText = !native
    ? '桌面版可用'
    : !loaded
      ? '正在检查'
      : view.phase_label;
  const showData = view.ready;
  const showBuffs = view.buff_ready || showData;
  const hasData =
    view.actors.length > 0 ||
    view.events.length > 0 ||
    view.boss.casts.length > 0 ||
    view.incoming.count > 0 ||
    view.skill_cadence.rows.length > 0 ||
    view.buffs.length > 0 ||
    view.boss_debuffs.length > 0;

  return (
    <section className="packet-monitor" aria-label="数据包监控">
      <Surface className="packet-card">
        <div className="packet-head">
          <div>
            <div className="eyebrow">PACKET MONITOR · 只读入站数据</div>
            <h3>数据包监控</h3>
          </div>
          <span className={'comp-status ' + (view.phase === 'observing' ? 'live' : '')}>
            {statusText}
          </span>
        </div>
        <p>
          通过本地参考运行时读取已对齐、已解码的入站数据包，显示伤害 / 治疗、动作与 Buff。
          数据包用于更完整的战斗统计；画面识别仍只负责可见提示，两者不混用。
        </p>
        {!native && <p className="note">仅 Windows 桌面版支持数据包监控。</p>}
        {error && (
          <p className="warning" role="alert">
            数据包监控操作失败：{error}
          </p>
        )}
        {view.warnings.map((warning) => (
          <p className="packet-warning" role="status" key={warning}>
            {warning}
          </p>
        ))}
        {view.detail && view.detail !== view.warning && (
          <p className="note packet-detail">{view.detail}</p>
        )}
        <div className="packet-controls">
          <Action
            className={view.can_stop ? 'subtle' : 'primary'}
            disabled={controlsDisabled}
            onClick={toggle}
          >
            {pending
              ? '正在切换…'
              : view.can_stop
                ? '停止数据包监控'
                : '开启数据包监控'}
          </Action>
          <small className="packet-runtime-state">
            本地运行时：{view.runtime_available ? '已就绪' : '未找到'}
          </small>
        </div>
        {!view.runtime_available && view.runtime_hint && view.runtime_hint !== view.warning && (
          <p className="note">{view.runtime_hint}</p>
        )}
        {(view.enabled || view.ready) && (
          <div className="packet-summary">
            <div>
              <span>会话</span>
              <b title={view.session_id || ''}>
                {view.session_id ? `${view.session_id.slice(0, 10)}…` : '—'}
              </b>
            </div>
            <div>
              <span>数据包</span>
              <b>{formatNumber(view.counters.packets)}</b>
            </div>
            <div>
              <span>统计记录</span>
              <b>{formatNumber(view.counters.statistics)}</b>
            </div>
            <div>
              <span>最近更新</span>
              <b>{view.last_update}</b>
            </div>
          </div>
        )}
        {(showData || view.buff_ready) && view.local_character && (
          <p className="note">
            本地角色：
            {view.local_character.conflict
              ? '身份存在冲突，未绑定'
              : view.local_character.name}
            {view.health_status === 'healthy' ? ' · 正在监控当前会话' : ''}
          </p>
        )}
        {showData && view.actors.length > 0 && (
          <div className="packet-section">
            <div className="listhead">
              <strong>角色统计</strong>
              <small>当前客户端可见数据，不代表完整队伍或精确 rDPS</small>
            </div>
            <div className="packet-table-wrap">
              <table className="packet-table" aria-label="数据包角色统计">
                <thead>
                  <tr>
                    <th>角色</th>
                    <th>伤害</th>
                    <th>治疗</th>
                    <th>吸收</th>
                  </tr>
                </thead>
                <tbody>
                  {view.actors.map((actor) => (
                    <tr key={actor.hash}>
                    <td title={actor.hash}>
                      {actor.name}
                      {actor.local && actor.name !== '本人' ? '（本人）' : ''}
                      </td>
                      <td>{formatNumber(actor.damage)}</td>
                      <td>{formatNumber(actor.heal)}</td>
                      <td>{formatNumber(actor.absorb)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="packet-totals">
              合计：伤害 {formatNumber(view.stats.damage)} · 治疗{' '}
              {formatNumber(view.stats.heal)} · 吸收 {formatNumber(view.stats.absorb)}
            </p>
          </div>
        )}
        {showBuffs && (
          <div className="packet-buffs">
            <div>
              <div className="packet-subhead">
                <strong>Boss 减益</strong>
                <small>归因未完全验证</small>
              </div>
              <BuffList
                items={view.boss_debuffs}
                empty={
                  view.buff_status === 'observing'
                    ? '当前没有可显示的 Boss 减益。'
                    : 'Buff 监控尚未就绪。'
                }
              />
            </div>
            <div>
              <div className="packet-subhead">
                <strong>角色 Buff</strong>
                <small>仅运行时监控项，缺失不等于不存在</small>
              </div>
              <BuffList
                items={view.buffs}
                empty={
                  view.buff_status === 'observing'
                    ? '当前没有可显示的角色 Buff。'
                    : 'Buff 监控尚未就绪。'
                }
              />
            </div>
          </div>
        )}
        {showData && (
          <div className="packet-section">
            <div className="listhead">
              <strong>Boss / 敌方动向（已观测）</strong>
              <small>未识别 Boss 时显示敌方施放；当前解码没有“下一招”字段，不猜测</small>
            </div>
            {(view.boss.hp || view.boss.qi != null) && (
              <p className="packet-totals">
                {view.boss.in_battle ? '当前战斗中' : '最近战斗资源'}
                {view.boss.hp
                  ? ` · 血量 ${formatNumber(view.boss.hp.current)} / ${formatNumber(view.boss.hp.max)}`
                  : ''}
                {view.boss.qi != null ? ` · 真气 ${Math.round(view.boss.qi * 100)}%` : ''}
              </p>
            )}
            {view.boss.casts.length > 0 ? (
              <>
                <EventRows items={view.boss.casts} compact />
                {view.boss.cast_count > view.boss.casts.length && (
                  <p className="packet-totals">
                    最近账本中 Boss 施放 {view.boss.cast_count} 次；界面显示最近{' '}
                    {view.boss.casts.length} 次，完整记录在归档。
                  </p>
                )}
                {view.boss.tail_limited && view.boss.cast_count <= view.boss.casts.length && (
                  <p className="packet-totals">
                    当前仅读取最近账本尾部；更早的 Boss / 敌方逐条施放记录在归档。
                  </p>
                )}
              </>
            ) : (
              <p className="note">
                当前没有已观测到的 Boss / 敌方施放；没有下一招字段时不会猜测。
              </p>
            )}
          </div>
        )}
        {showData && (
          <div className="packet-panes">
            <div>
              <div className="packet-subhead">
                <strong>承伤</strong>
                <small>
                  {view.incoming.full_summary ? '全量账本' : '账本'}中敌方来源指向本地角色的正伤害
                </small>
              </div>
              {view.incoming.count > 0 ? (
                <>
                  <p className="packet-totals">
                    合计 {formatNumber(view.incoming.total)} · {view.incoming.count} 次
                    {view.incoming.full_summary
                      ? `（${view.incoming.summary_scope === 'session' ? '全量会话账本' : '当前战斗账本'}）`
                      : view.incoming.tail_limited
                        ? '（最近账本）'
                        : ''}
                  </p>
                  {view.incoming.sources.length > 0 && (
                    <>
                      <p className="packet-totals">
                        按来源{view.incoming.full_summary ? '（全量账本）' : '（最近账本）'}
                      </p>
                      <ul className="packet-buff-list">
                        {view.incoming.sources.map((source, index) => (
                          <li
                            key={`${source.name}-${index}`}
                            title={
                              source.hashes?.length
                                ? `角色哈希 ${source.hashes.join('、')}`
                                : source.hash
                                  ? `角色哈希 ${source.hash}`
                                  : '来源哈希缺失'
                            }
                          >
                            <b>{source.name}</b>
                            <small>{formatNumber(source.amount)}</small>
                            <span>{source.count} 次</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <EventRows items={view.incoming.events} compact />
                  {view.incoming.events.length === 0 && (
                    <p className="note">最近账本尾部没有逐条承伤记录；合计来自全量账本。</p>
                  )}
                  {view.incoming.events.length > 0 &&
                    view.incoming.count > view.incoming.events.length && (
                      <p className="packet-totals">
                        逐条列表显示最近 {view.incoming.events.length} 条；完整逐条记录在归档。
                      </p>
                    )}
                </>
              ) : (
                <p className="note">当前没有敌方来源指向本地角色的受击记录。</p>
              )}
              {view.incoming.friendly_count > 0 && (
                <p className="packet-totals">
                  友方/自身来源：{formatNumber(view.incoming.friendly_total)} ·{' '}
                  {view.incoming.friendly_count} 次（保留在账本，不计入承伤）
                </p>
              )}
            </div>
            <div>
              <div className="packet-subhead">
                <strong>本人技能施放节奏</strong>
                <small>
                  {view.skill_cadence.full_summary ? '全量账本 · ' : ''}观测间隔，不是游戏 CD 字段
                </small>
              </div>
              {view.skill_cadence.rows.length > 0 ? (
                <ul className="packet-buff-list">
                  {view.skill_cadence.rows.map((skill) => (
                    <li key={skill.skillId} title={`技能 ID ${skill.skillId}`}>
                      <b>{skill.name}</b>
                      <small>{skill.count} 次</small>
                      <span>
                        {skill.intervalSeconds != null
                          ? `最近间隔 ${formatSeconds(skill.intervalSeconds)}`
                          : '仅记录 1 次'}{' '}
                        · {skill.lastTime}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="note">最近账本中没有本地角色的施放记录。</p>
              )}
              {view.skill_cadence.tail_limited && (
                <p className="packet-totals">
                  {view.skill_cadence.full_summary
                    ? `全量账本共 ${view.skill_cadence.total_skills} 个技能分组；界面显示最近 ${view.skill_cadence.rows.length} 个。`
                    : '仅统计最近账本尾部；完整施放记录在归档。'}
                </p>
              )}
            </div>
          </div>
        )}
        {showData && view.events.length > 0 && (
          <div className="packet-section">
            <div className="listhead">
              <strong>最近动作 / 伤害</strong>
              <small>仅玩家施放与正伤害 · 账本与统计快照口径可能不同 · 抓包完成时间</small>
            </div>
            <EventRows items={view.events} />
          </div>
        )}
        {showData && view.events.length === 0 && view.actors.length > 0 && (
          <p className="note">
            当前没有可显示的玩家施放或正伤害事件；内部同步信号与 0 伤害已过滤。
          </p>
        )}
        {showData && !hasData && (
          <p className="note">
            数据包会话已就绪；等待进入战斗并收到可显示的统计、动作或 Buff。
          </p>
        )}
        {view.storage.root && (
          <div className="packet-section">
            <div className="listhead">
              <strong>完整记录</strong>
              <small>停止或下次开启时自动归档；不保存原始密文</small>
            </div>
            {(view.enabled || view.ready) && (
              <p className="packet-totals">
                已记录：动作 {formatNumber(view.counters.actionEvents)} · 伤害/承伤{' '}
                {formatNumber(view.counters.damageEvents)} · Buff{' '}
                {formatNumber(view.counters.buffEvents)} · 统计{' '}
                {formatNumber(view.counters.statistics)} · 结算{' '}
                {formatNumber(view.counters.settlements)} · 同步{' '}
                {formatNumber(view.counters.syncEvents)}
              </p>
            )}
            {view.storage.capture && (
              <p className="note packet-path" title={view.storage.capture}>
                本次会话：{view.storage.capture}
              </p>
            )}
            {view.storage.archive && (
              <p className="note packet-path" title={view.storage.archive}>
                历史归档：{view.storage.archive}
              </p>
            )}
            <div className="packet-controls">
              <Action className="subtle" disabled={disabled || !native} onClick={openStorage}>
                打开记录目录
              </Action>
              <small className="packet-runtime-state">
                归档含全部解码流，YLZ1 同时展开为 .jsonl
              </small>
            </div>
          </div>
        )}
        <CombatReportPanel native={native} disabled={disabled} />
        <small className="packet-footnote">
          仅读取本地运行时发布的已解码结果，不显示或上传原始密文与抓包文件。
          技能 / Buff 名称来自本地 yyls 名称表；伤害按技能 ID、计算点归属与已验证效果名解析，未匹配时显示兜底名称；悬停可看完整角色哈希与编号。
          停止监控会结束本 overlay 启动的本地数据包服务；版本与支持范围以运行时配置为准。
        </small>
      </Surface>
    </section>
  );
}
