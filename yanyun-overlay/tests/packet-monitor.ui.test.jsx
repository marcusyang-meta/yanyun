// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PacketMonitorPanel } from '../src/packet-monitor.jsx';

const NOW = Date.now();
const iso = (offset = 0) => new Date(NOW + offset).toISOString();

function observing(overrides = {}) {
  return {
    enabled: true,
    state: 'running',
    runtime_available: true,
    npcap_available: true,
    runtime_root: 'C:/packet-runtime',
    session_id: 'session-1234567890abcdef',
    manifest: { source: { sessionId: 'session-1234567890abcdef' } },
    latest: {
      publishedAt: iso(-100),
      localActor: 'aaaaaaaaaaaaaaaa',
      actors: [
        { idHash: 'aaaaaaaaaaaaaaaa', name: '本地角色', damage: 1000, heal: 0, absorbDmg: 0 },
        { idHash: 'bbbbbbbbbbbbbbbb', name: '队友', damage: 2000, heal: 300, absorbDmg: 10 },
      ],
      health: { status: 'healthy', stale: false, session: 'valid', gap: false },
    },
    health: {
      status: 'healthy',
      stale: false,
      session: 'valid',
      gap: false,
      packets: 42,
      statistics: 3,
      damageEvents: 1,
      rejectedEvents: 0,
      at: iso(-100),
    },
    buffs: {
      status: 'observing',
      publishedAt: NOW - 100,
      actorNames: { aaaaaaaaaaaaaaaa: '本地角色' },
      localCharacter: { name: '本地角色' },
      bossActor: 'bbbbbbbbbbbbbbbb',
      bossDebuffs: [{ actor: 'bbbbbbbbbbbbbbbb', buffNo: 200172, expiresAt: NOW + 20000, stacks: 2 }],
      buffs: [
        {
          actor: 'aaaaaaaaaaaaaaaa',
          slot: 'blood',
          buffNo: 1870156,
          expiresAt: NOW + 12500,
          stacks: 1,
        },
      ],
    },
    action_events: [],
    damage_events: [
      {
        amount: 1234,
        rawSkillId: 20201010,
        sourceActorHash: 'aaaaaaaaaaaaaaaa',
        targetActorHash: 'bbbbbbbbbbbbbbbb',
        sourceActorName: '本地角色',
        observedAt: iso(-50),
        transportRecordOrdinal: 5,
        sequence: 1,
      },
    ],
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('packet monitor panel', () => {
  it('starts and stops the local packet service, then renders decoded monitoring data', async () => {
    let running = false;
    const invoke = vi.fn(async (cmd) => {
      if (cmd === 'packet_status') {
        return running
          ? observing()
          : {
              enabled: false,
              state: 'off',
              runtime_available: true,
              npcap_available: true,
              runtime_root: 'C:/packet-runtime',
            };
      }
      if (cmd === 'packet_start') {
        running = true;
        return null;
      }
      if (cmd === 'packet_stop') {
        running = false;
        return null;
      }
      throw new Error(`unexpected command ${cmd}`);
    });
    vi.stubGlobal('__TAURI_INTERNALS__', { invoke });

    render(<PacketMonitorPanel native />);
    const start = await screen.findByRole('button', { name: '开启数据包监控' });
    expect(start.disabled).toBe(false);
    expect(screen.getByText('未开启')).toBeTruthy();

    fireEvent.click(start);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '停止数据包监控' })).toBeTruthy(),
    );
    expect(invoke).toHaveBeenCalledWith('packet_start', {}, undefined);
    expect(screen.getByText('监控中')).toBeTruthy();
    expect(screen.getByTitle('aaaaaaaaaaaaaaaa').textContent).toContain('本地角色');
    expect(screen.getByText(/2,000/)).toBeTruthy();
    expect(screen.getByText(/合计：伤害 3,000/)).toBeTruthy();
    expect(screen.getByText(/气竭层数标记 · ×2 · 20秒/)).toBeTruthy();
    expect(screen.getByText(/1,234 伤害 · 剑·闪避/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '停止数据包监控' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '开启数据包监控' })).toBeTruthy(),
    );
    expect(invoke).toHaveBeenCalledWith('packet_stop', {}, undefined);
  });

  it('does not render stale rows after the producer reports a capture gap', async () => {
    const status = observing();
    status.health = { ...status.health, status: 'invalid', session: 'invalid', gap: true };
    status.latest = {
      ...status.latest,
      health: { status: 'invalid', stale: true, session: 'invalid', gap: true },
    };
    const invoke = vi.fn(async (cmd) => {
      if (cmd === 'packet_status') return status;
      throw new Error(`unexpected command ${cmd}`);
    });
    vi.stubGlobal('__TAURI_INTERNALS__', { invoke });

    render(<PacketMonitorPanel native />);
    await waitFor(() => expect(screen.getByText(/传输缺口/)).toBeTruthy());
    expect(screen.queryByText('队友')).toBeNull();
    expect(screen.queryByText(/#200172/)).toBeNull();
    expect(screen.queryByText(/1,234 伤害/)).toBeNull();
  });

  it('disables start and explains the staging requirement when no runtime is installed', async () => {
    const invoke = vi.fn(async (cmd) => {
      if (cmd === 'packet_status') {
        return {
          enabled: false,
          state: 'runtime_missing',
          runtime_available: false,
          runtime_hint: '未找到 packet 运行时。请配置本地运行时。',
        };
      }
      throw new Error(`unexpected command ${cmd}`);
    });
    vi.stubGlobal('__TAURI_INTERNALS__', { invoke });

    render(<PacketMonitorPanel native />);
    const start = await screen.findByRole('button', { name: '开启数据包监控' });
    await waitFor(() => expect(start.disabled).toBe(true));
    expect(screen.getByText(/未找到 packet 运行时/)).toBeTruthy();
    expect(screen.getByText('缺少运行时')).toBeTruthy();
  });

  it('shows observed boss casts, incoming damage and opens the local record directory', async () => {
    const status = observing();
    status.latest = {
      ...status.latest,
      actors: [
        { idHash: 'aaaaaaaaaaaaaaaa', name: '本地角色', damage: 1000, heal: 0, absorbDmg: 0 },
      ],
      bossHealth: { rows: [] },
      bossResources: { qi: 0.5, hpCurrent: 800, hpMax: 1000 },
      battleTimer: { phase: 'active' },
      encounterIdentity: {
        npcs: [
          {
            actorHash: 'bbbbbbbbbbbbbbbb',
            entityClass: 'Npc',
            npcTemplateNo: 22000000,
            dungeonSerialId: 1,
          },
        ],
      },
    };
    status.action_events = [
      {
        actionKind: 'cast',
        rawSkillId: 77031211,
        sourceActorHash: 'bbbbbbbbbbbbbbbb',
        targetActorHash: 'aaaaaaaaaaaaaaaa',
        observedAt: iso(-100000),
        transportRecordOrdinal: 1,
        sequence: 1,
      },
      {
        actionKind: 'cast',
        rawSkillId: 20201010,
        sourceActorHash: 'aaaaaaaaaaaaaaaa',
        targetActorHash: 'bbbbbbbbbbbbbbbb',
        observedAt: iso(-90000),
        transportRecordOrdinal: 2,
        sequence: 2,
      },
      {
        actionKind: 'cast',
        rawSkillId: 20201010,
        sourceActorHash: 'aaaaaaaaaaaaaaaa',
        targetActorHash: 'bbbbbbbbbbbbbbbb',
        observedAt: iso(-60000),
        transportRecordOrdinal: 3,
        sequence: 3,
      },
    ];
    status.damage_events = [
      {
        amount: 13,
        rawSkillId: 77031211,
        sourceActorHash: 'bbbbbbbbbbbbbbbb',
        targetActorHash: 'aaaaaaaaaaaaaaaa',
        observedAt: iso(-80000),
        transportRecordOrdinal: 4,
        sequence: 1,
      },
      {
        amount: 1000,
        rawSkillId: 20201010,
        sourceActorHash: 'aaaaaaaaaaaaaaaa',
        targetActorHash: 'bbbbbbbbbbbbbbbb',
        observedAt: iso(-70000),
        transportRecordOrdinal: 5,
        sequence: 2,
      },
    ];
    status.storage_root = 'C:/packet-data';
    status.capture_dir = 'C:/packet-data/sessions/one/capture';
    status.archive_root = 'C:/packet-data/archive';
    status.health = {
      ...status.health,
      actionEvents: 3,
      damageEvents: 2,
      syncEvents: 4,
      settlements: 1,
    };
    const invoke = vi.fn(async (cmd) => {
      if (cmd === 'packet_status') return status;
      if (cmd === 'packet_open_storage') return null;
      throw new Error(`unexpected command ${cmd}`);
    });
    vi.stubGlobal('__TAURI_INTERNALS__', { invoke });

    render(<PacketMonitorPanel native />);
    await screen.findByText('Boss / 敌方动向（已观测）');
    expect(screen.getByText(/Boss 施放 风云无相 → 本地角色/)).toBeTruthy();
    expect(screen.getByText('当前战斗中 · 血量 800 / 1,000 · 真气 50%')).toBeTruthy();
    expect(screen.getByText(/Boss → 本地角色 · 13 承伤 · 风云无相/)).toBeTruthy();
    expect(screen.getByText('合计 13 · 1 次')).toBeTruthy();
    const expectedDate = new Date(NOW - 60000);
    const expectedTime = [
      expectedDate.getHours(),
      expectedDate.getMinutes(),
      expectedDate.getSeconds(),
    ]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
    expect(screen.getByText(`最近间隔 30秒 · ${expectedTime}`)).toBeTruthy();
    expect(screen.getByText(/历史归档：C:\/packet-data\/archive/)).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: '打开记录目录' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('packet_open_storage', {}, undefined));
  });

  it('shows full-session totals and keeps friendly sources out of incoming damage', async () => {
    const status = observing();
    status.buffs = {
      ...status.buffs,
      bossActor: 'eeeeeeeeeeeeeeee',
      bossDebuffs: [],
    };
    status.action_events = [];
    status.damage_events = [];
    status.event_summary = {
      schema_version: 1,
      scope: 'session',
      session_wide: true,
      local_actor: 'aaaaaaaaaaaaaaaa',
      local_casts: [
        {
          rawSkillId: 20201010,
          count: 2,
          lastObservedAt: iso(-60000),
          previousObservedAt: iso(-90000),
        },
      ],
      incoming_by_source: [
        { sourceActorHash: 'bbbbbbbbbbbbbbbb', amount: 6812792, count: 10 },
        { sourceActorHash: 'dddddddddddddddd', amount: 2441754, count: 4 },
      ],
    };
    const invoke = vi.fn(async (cmd) => {
      if (cmd === 'packet_status') return status;
      throw new Error(`unexpected command ${cmd}`);
    });
    vi.stubGlobal('__TAURI_INTERNALS__', { invoke });

    render(<PacketMonitorPanel native />);
    await screen.findByText('合计 2,441,754 · 4 次（全量会话账本）');
    expect(
      screen.getByText('友方/自身来源：6,812,792 · 10 次（保留在账本，不计入承伤）'),
    ).toBeTruthy();
    expect(screen.getByText(/最近账本尾部没有逐条承伤记录/)).toBeTruthy();
    expect(screen.getByText('按来源（全量账本）')).toBeTruthy();
    expect(screen.getByText('敌方 1')).toBeTruthy();
    expect(screen.getByText('全量账本 · 观测间隔，不是游戏 CD 字段')).toBeTruthy();
  });
});
